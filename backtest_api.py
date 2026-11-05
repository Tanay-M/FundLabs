"""HTTP boundary for the portfolio tools."""

from datetime import date, timedelta
from decimal import Decimal
from typing import Annotated, Literal

import json
import os
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from fastapi.encoders import jsonable_encoder
from pydantic import BaseModel, ConfigDict, Field, model_validator

from backtesting import (
    ENGINE_VERSION, SYMBOL, allocate, allocation_weights, read_bars, simulate, snapshot_id,
)
from portfolio_services import COOKIE_NAME, PortfolioServices, get_services, workspace
from run_explainer import explain
from snapshot_store import PublicationConflict, json_bytes

router = APIRouter(prefix='/api', tags=['Portfolio lab'])
Symbol = Annotated[str, Field(pattern=f'^{SYMBOL.pattern}$')]
Cash = Annotated[Decimal, Field(ge=0, le=1_000_000_000, decimal_places=2)]
Price = Annotated[Decimal, Field(ge=Decimal('0.01'), le=10_000_000, decimal_places=2)]
Weight = Annotated[int, Field(ge=0, le=10_000)]
Cost = Annotated[int, Field(ge=0, le=1_000)]


class BacktestRequest(BaseModel):
    model_config = ConfigDict(extra='forbid')

    initial_cash: Cash
    start_date: date
    end_date: date | None = None
    strategy: Literal['buy_and_hold', 'quarterly', 'drift', 'moving_average'] = 'buy_and_hold'
    target_bps: dict[Symbol, Weight] = Field(min_length=1, max_length=12)
    fee_bps: Cost = 0
    slippage_bps: Cost = 0
    drift_bps: int = Field(default=500, ge=1, le=10_000)
    lookback: int = Field(default=20, ge=2, le=250)
    csv_text: str | None = Field(default=None, min_length=1, max_length=1_000_000)
    dataset_name: str | None = Field(default=None, pattern=r'^[a-z][a-z0-9-]{0,47}$')
    snapshot: str | None = Field(default=None, pattern=r'^[0-9a-f]{64}$')
    save_run: bool = False

    @model_validator(mode='after')
    def validate_scenario(self):
        if self.initial_cash <= 0:
            raise ValueError('Starting cash must be positive.')
        if self.csv_text is not None and self.dataset_name is not None:
            raise ValueError('Choose either a CSV upload or a published dataset.')
        if self.snapshot and not self.dataset_name:
            raise ValueError('A snapshot ID requires a dataset name.')
        if self.end_date is not None and self.end_date < self.start_date:
            raise ValueError('End date must be on or after the start date.')
        if sum(self.target_bps.values()) != 10_000:
            raise ValueError('Target weights must add up to 100%.')
        if self.strategy == 'moving_average' and len(self.target_bps) != 1:
            raise ValueError('The moving-average strategy uses one symbol.')
        return self


class Holding(BaseModel):
    model_config = ConfigDict(extra='forbid')

    symbol: Symbol
    shares: int = Field(ge=0, le=1_000_000_000)
    price: Price
    target_bps: Weight


class RebalanceRequest(BaseModel):
    model_config = ConfigDict(extra='forbid')

    cash: Cash = Decimal('0')
    new_cash: Cash = Decimal('0')
    fee_bps: Cost = 0
    slippage_bps: Cost = 0
    buy_only: bool = False
    holdings: list[Holding] = Field(min_length=1, max_length=12)

    @model_validator(mode='after')
    def validate_holdings(self):
        if len({holding.symbol for holding in self.holdings}) != len(self.holdings):
            raise ValueError('Enter each symbol once.')
        if sum(holding.target_bps for holding in self.holdings) != 10_000:
            raise ValueError('Target weights must add up to 100%.')
        return self


def sample_csv():
    """Fixed, synthetic data spanning several quarters."""
    rows = ['date,symbol,open,close']
    day = date(2024, 1, 1)
    index = 0
    while day.year == 2024:
        if day.weekday() < 5:
            equity = 100 + index // 4 + abs(index % 64 - 32)
            bond = 100 + index // 12
            rows.append(f'{day},DEMO-EQUITY,{equity},{equity + index % 5 - 2}')
            rows.append(f'{day},DEMO-BOND,{bond},{bond}')
            index += 1
        day += timedelta(days=1)
    return '\n'.join(rows) + '\n'


SAMPLE_CSV = sample_csv()


def calculate_backtest(request: BacktestRequest, source, label):
    try:
        history = read_bars(source, request.target_bps)
        result = simulate(history, request)
        baseline = None
        if request.strategy != 'buy_and_hold':
            baseline_request = request.model_copy(update={'strategy': 'buy_and_hold'})
            baseline = simulate(history, baseline_request)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return {
        'data_source': label,
        'symbols_with_late_coverage': sorted(
            symbol for symbol, bars in history.items() if min(bars) > request.start_date
        ),
        'snapshot_id': snapshot_id(source),
        'engine_version': ENGINE_VERSION,
        'settings': request.model_dump(exclude={'csv_text', 'save_run'}),
        'result': result,
        'buy_and_hold': baseline,
    }


@router.post('/backtests')
def run_backtest(
    payload: BacktestRequest, request: Request,
    services: PortfolioServices = Depends(get_services),
):
    owner = None
    if payload.save_run or payload.dataset_name:
        owner = workspace(request, services)
    source = SAMPLE_CSV if payload.csv_text is None else payload.csv_text
    label = 'synthetic' if payload.csv_text is None else 'uploaded CSV'
    if payload.dataset_name:
        collection = f'{owner}/datasets/{payload.dataset_name}'
        pointer = services.snapshots.latest(collection)
        if pointer is None:
            raise HTTPException(status_code=404, detail='Dataset was not found.')
        version = payload.snapshot or pointer['snapshot_id']
        try:
            snapshot = services.snapshots.get(collection, version)
        except KeyError as exc:
            raise HTTPException(status_code=404, detail='Snapshot was not found.') from exc
        source, label = snapshot['csv_text'], f'Published dataset {payload.dataset_name}'
    response = calculate_backtest(payload, source, label)
    if payload.save_run:
        identifier = uuid4().hex
        encoded = jsonable_encoder(response)
        services.objects.create(f'{owner}/run-inputs/{response["snapshot_id"]}.csv', source.encode())
        services.objects.create(f'{owner}/runs/{identifier}.json', json_bytes(encoded))
        services.workspaces.record(owner, identifier, encoded)
        response['run_id'] = identifier
    return response


@router.post('/workspace')
def open_workspace(request: Request, response: Response, services: PortfolioServices = Depends(get_services)):
    if request.headers.get('X-Portfolio-Request') != '1':
        raise HTTPException(status_code=403, detail='Use the portfolio client request header.')
    if services.workspaces.owner(request.cookies.get(COOKIE_NAME)) is None:
        token = services.workspaces.new_session()
        response.set_cookie(COOKIE_NAME, token, httponly=True, samesite='strict',
                            secure=os.getenv('COOKIE_SECURE') == '1', max_age=30 * 86400, path='/api')
    return {'session': 'ready'}


class DatasetImport(BaseModel):
    model_config = ConfigDict(extra='forbid')
    csv_text: str = Field(min_length=1, max_length=1_000_000)
    revision: int = Field(default=1, ge=1, le=1_000_000)


DatasetName = Annotated[str, Field(pattern=r'^[a-z][a-z0-9-]{0,47}$')]


@router.post('/datasets/{name}')
def publish_dataset(
    name: DatasetName, payload: DatasetImport, owner: str = Depends(workspace),
    services: PortfolioServices = Depends(get_services),
):
    try:
        return services.snapshots.publish(
            f'{owner}/datasets/{name}', payload.csv_text, payload.revision, label=f'Published dataset {name}',
        )
    except PublicationConflict as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.get('/datasets/{name}')
def dataset_status(name: DatasetName, owner: str = Depends(workspace),
                   services: PortfolioServices = Depends(get_services)):
    pointer = services.snapshots.latest(f'{owner}/datasets/{name}')
    if pointer is None:
        raise HTTPException(status_code=404, detail='Dataset was not found.')
    return pointer


@router.get('/runs')
def list_runs(
    limit: int = Query(default=10, ge=1, le=50),
    cursor: str | None = Query(default=None, pattern=r'^[0-9]{1,19}:[0-9a-f]{32}$'),
    owner: str = Depends(workspace), services: PortfolioServices = Depends(get_services),
):
    try:
        return services.workspaces.list_runs(owner, limit, cursor)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


def saved_run(owner, run_id, services):
    identifier = run_id.hex
    if not services.workspaces.owns_run(owner, identifier):
        raise HTTPException(status_code=404, detail='Run was not found.')
    stored = services.objects.read(f'{owner}/runs/{identifier}.json')
    if stored is None:
        raise HTTPException(status_code=404, detail='Run output was not found.')
    return dict(json.loads(stored.content), run_id=identifier)


@router.get('/runs/{run_id}')
def get_run(run_id: UUID, owner: str = Depends(workspace),
            services: PortfolioServices = Depends(get_services)):
    return saved_run(owner, run_id, services)


@router.post('/runs/{run_id}/replay')
def replay_run(run_id: UUID, owner: str = Depends(workspace),
               services: PortfolioServices = Depends(get_services)):
    recorded = saved_run(owner, run_id, services)
    if recorded['engine_version'] != ENGINE_VERSION:
        raise HTTPException(status_code=409, detail='This run needs its original engine version to replay.')
    source = services.objects.read(f'{owner}/run-inputs/{recorded["snapshot_id"]}.csv')
    if source is None or snapshot_id(source.content.decode()) != recorded['snapshot_id']:
        raise HTTPException(status_code=409, detail='The original input is missing or failed its integrity check.')
    payload = BacktestRequest(**recorded['settings'])
    return dict(calculate_backtest(payload, source.content.decode(), recorded['data_source']), replayed_from=run_id.hex)


class ExplanationRequest(BaseModel):
    question: str = Field(min_length=3, max_length=1000)


@router.post('/runs/{run_id}/explanation')
def explain_run(run_id: UUID, payload: ExplanationRequest, owner: str = Depends(workspace),
                services: PortfolioServices = Depends(get_services)):
    run = saved_run(owner, run_id, services)
    if run['engine_version'] != ENGINE_VERSION:
        raise HTTPException(status_code=409, detail='The explainer requires matching engine rules.')
    try:
        return explain(run, payload.question, services.search)
    except (OSError, ValueError, ImportError) as exc:
        raise HTTPException(status_code=503, detail='Local retrieval is unavailable. Check the embedding setup.') from exc


@router.post('/rebalance')
def preview_rebalance(request: RebalanceRequest):
    positions = {item.symbol: item.shares for item in request.holdings}
    prices = {item.symbol: item.price for item in request.holdings}
    targets = {item.symbol: item.target_bps for item in request.holdings}
    cash = request.cash + request.new_cash
    new_positions, new_cash, trades = allocate(
        positions, cash, prices, targets, request.fee_bps, request.slippage_bps, request.buy_only,
    )
    return {
        'positions': new_positions,
        'before_weights_pct': allocation_weights(positions, request.cash, prices),
        'after_weights_pct': allocation_weights(new_positions, new_cash, prices),
        'remaining_cash': new_cash,
        'fees': sum(trade['fee'] for trade in trades),
        'trades': trades,
    }
