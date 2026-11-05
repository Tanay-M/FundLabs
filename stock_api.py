"""Stock research and purchase tracking from public Indian stock data."""

from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta
from decimal import Decimal
from functools import lru_cache
import math
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, model_validator

from backtesting import money
from market_data import IST, MarketDataUnavailable, PublicMarketData
from stock_analysis import analyze_purchase, compare_peers
from stock_directory import SYMBOL_PATTERN

router = APIRouter(prefix='/api/stocks', tags=['Stock desk'])
StockSymbol = Annotated[str, Field(pattern=SYMBOL_PATTERN)]
research_pool = ThreadPoolExecutor(max_workers=6, thread_name_prefix='stock-research')
ISSUER_LINKS = {
    'TATACAP.NS': 'https://www.tatacapital.com/about-us/investor-information-and-financials.html',
    'TATACAP.BO': 'https://www.tatacapital.com/about-us/investor-information-and-financials.html',
}
# Dated, source-checked examples from public reporting. Separate from the vendor consensus.
TATA_CAPITAL_BROKER_NOTES = (
    {'firm': 'Nuvama', 'rating': 'Buy', 'target': 400, 'date': '2026-10-28', 'publisher': 'Business Today',
     'url': 'https://www.businesstoday.in/amp/markets/stocks/story/tata-capital-confident-of-meeting-fy28-guidance-brokerages-share-price-targets-post-q2-earnings-564139-2026-10-28'},
    {'firm': 'Motilal Oswal', 'rating': 'Neutral', 'target': 340, 'date': '2026-10-27', 'publisher': 'Moneycontrol',
     'url': 'https://www.moneycontrol.com/news/business/earnings/neutral-tata-capital-target-of-rs-340-motilal-oswal-14062358.html'},
)


@lru_cache(maxsize=1)
def get_market_data():
    return PublicMarketData()


class StockPurchase(BaseModel):
    symbol: StockSymbol
    buy_date: date | None = None
    buy_price: Decimal = Field(gt=0, le=10_000_000, decimal_places=2)
    quantity: int = Field(default=1, ge=1, le=1_000_000)
    peers: list[StockSymbol] | None = Field(default=None, max_length=3)

    @model_validator(mode='after')
    def distinct_peers(self):
        if self.peers and (self.symbol in self.peers or len(set(self.peers)) != len(self.peers)):
            raise ValueError('Select distinct peers that differ from the purchased stock.')
        return self


@router.get('/search')
def search_stocks(q: str = Query(min_length=2, max_length=80), provider=Depends(get_market_data)):
    try:
        return provider.search(q)
    except MarketDataUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


def price_document(provider, symbol, start):
    try:
        return provider.history(symbol, start)
    except MarketDataUnavailable as exc:
        raise HTTPException(status_code=503, detail=f'The free price feed could not provide data for {symbol}. Try the other exchange listing if available.') from exc


def quote_fields(stock):
    return {
        'symbol': stock['symbol'], 'company_name': stock['name'],
        'latest_quote': stock['latest_quote'], 'quote_time': stock['quote_time'],
        'price_metrics': {key: stock[key] for key in (
            'fifty_two_week_high', 'fifty_two_week_low', 'volume', 'sma50', 'sma200',
        )},
        'source': {'name': 'Yahoo Finance', 'url': stock['source_url'], 'fetched_at': stock['fetched_at'],
                   'stale': stock['stale'], 'snapshot_id': stock['snapshot_id']},
        'issuer_reports_url': ISSUER_LINKS.get(stock['symbol']),
    }


def peer_pipeline(provider, stock, start, comparison_start, candidates=None, include_curve=False):
    if candidates is None:
        try:
            candidates = [row['symbol'] for row in provider.peer_candidates(stock['symbol'], stock['name'])]
        except MarketDataUnavailable:
            candidates = []
    peers, warnings = [], []
    for symbol in candidates:
        try:
            peer = provider.history(symbol, start)
            if compare_peers(stock, [*peers, peer], comparison_start):
                peers.append(peer)
        except (MarketDataUnavailable, ValueError):
            warnings.append(f'Price history for peer {symbol} is unavailable.')
    if any(peer['stale'] for peer in peers):
        warnings.append('At least one peer uses a cached response after a refresh failure.')
    return (compare_peers(stock, peers, comparison_start, include_curve) if peers else None), warnings


def optional_section(function, *args):
    try:
        return function(*args)
    except (MarketDataUnavailable, ValueError, KeyError, TypeError):
        return None


@router.get('/{symbol}/overview')
def stock_overview(symbol: StockSymbol, provider=Depends(get_market_data)):
    today = datetime.fromtimestamp(provider.clock(), IST).date()
    stock = price_document(provider, symbol, today - timedelta(days=450))
    quote_day = datetime.fromtimestamp(stock['quote_time'], IST).date().isoformat() if stock['quote_time'] else None
    previous = next((bar['close'] for bar in reversed(stock['bars']) if quote_day and bar['date'] < quote_day), None)
    latest = stock['latest_quote']
    return {**quote_fields(stock), 'daily': stock['bars'], 'previous_close': previous,
            'quote_change_pct': round((latest / previous - 1) * 100, 2) if latest and previous else None}


@router.get('/{symbol}/research')
def stock_research(symbol: StockSymbol, provider=Depends(get_market_data)):
    today = datetime.fromtimestamp(provider.clock(), IST).date()
    start = today - timedelta(days=450)
    stock = price_document(provider, symbol, start)
    jobs = {
        'analysts': (provider.analyst_snapshot, symbol),
        'quarters': (provider.quarters, symbol),
        'news': (provider.news, stock['name']),
        'broker_news': (provider.news, stock['name'], True),
        'peers': (peer_pipeline, provider, stock, start, today - timedelta(days=365), None, True),
    }
    pending = {name: research_pool.submit(optional_section, function, *args)
               for name, (function, *args) in jobs.items()}
    result = {name: future.result() for name, future in pending.items()}
    peers, warnings = result.pop('peers') or (None, ['Peer data is unavailable from the feed.'])
    published_calls = TATA_CAPITAL_BROKER_NOTES if symbol in {'TATACAP.NS', 'TATACAP.BO'} else ()
    return {**result, 'peer_comparison': peers, 'published_calls': published_calls, 'warnings': warnings}


@router.post('/analyze')
def analyze_stock(payload: StockPurchase, provider=Depends(get_market_data), include_research: bool = True):
    today = datetime.fromtimestamp(provider.clock(), IST).date()
    buy_date = payload.buy_date
    if buy_date and not today - timedelta(days=20 * 366) <= buy_date <= today:
        raise HTTPException(status_code=422, detail='Use a purchase date within the past 20 years.')
    comparison_start = buy_date or today - timedelta(days=365)
    start = min(comparison_start - timedelta(days=10), today - timedelta(days=450))
    try:
        stock = price_document(provider, payload.symbol, start)
        quote_date = (datetime.fromtimestamp(stock['quote_time'], IST).date()
                      if stock['quote_time'] else None)
        if buy_date:
            position = analyze_purchase(stock['bars'], stock['splits'], payload.symbol,
                                        buy_date, payload.buy_price, payload.quantity,
                                        allow_no_close=buy_date == today == quote_date)
        else:
            # With no purchase date the entered quantity and price are on today's share basis.
            position = analyze_purchase([], [], payload.symbol, today, payload.buy_price,
                                        payload.quantity, allow_no_close=True)
            position['buy_date'] = None
            if stock['bars']:
                close = stock['bars'][-1]
                position['as_of'] = close['date']
                position['ending_value'] = money(Decimal(str(close['close'])) * payload.quantity)
                position['pnl'] = position['ending_value'] - position['invested']
                position['return_pct'] = money(position['pnl'] / position['invested'] * 100)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    warnings = []
    empty = {'items': [], 'stale': False, 'fetched_at': None}
    comparison, quarters, news = None, empty, empty
    if include_research:
        comparison, warnings = peer_pipeline(provider, stock, start, comparison_start, payload.peers)
        quarters = optional_section(provider.quarters, payload.symbol)
        news = optional_section(provider.news, stock['name'])
        if quarters is None:
            warnings.append('Quarterly data is unavailable from this feed.')
        if news is None:
            warnings.append('Headlines are unavailable from this feed.')
    current_value, current_pnl = None, None
    quote = stock['latest_quote']
    if isinstance(quote, (int, float)) and math.isfinite(quote) and quote > 0:
        current_value = money(Decimal(str(quote)) * position['current_shares'])
        current_pnl = current_value - position['invested']
    if stock['stale']:
        warnings.append('The price source failed to refresh. Values use a cached response with its original timestamp.')
    return {
        **quote_fields(stock), 'position': position,
        'current_value': current_value, 'current_pnl': current_pnl,
        'peer_comparison': comparison, 'quarters': quarters or empty, 'news': news or empty, 'warnings': warnings,
    }
