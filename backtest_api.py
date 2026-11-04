"""HTTP boundary for the portfolio tools."""

from datetime import date, timedelta
from decimal import Decimal
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator

from backtesting import (
    ENGINE_VERSION, SYMBOL, allocate, allocation_weights, read_bars, simulate, snapshot_id,
)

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

    @model_validator(mode='after')
    def validate_scenario(self):
        if self.initial_cash <= 0:
            raise ValueError('Starting cash must be positive.')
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


@router.post('/backtests')
def run_backtest(request: BacktestRequest):
    source = SAMPLE_CSV if request.csv_text is None else request.csv_text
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
        'data_source': 'synthetic' if request.csv_text is None else 'uploaded CSV',
        'symbols_with_late_coverage': sorted(
            symbol for symbol, bars in history.items() if min(bars) > request.start_date
        ),
        'snapshot_id': snapshot_id(source),
        'engine_version': ENGINE_VERSION,
        'settings': request.model_dump(exclude={'csv_text'}),
        'result': result,
        'buy_and_hold': baseline,
    }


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
