"""Manual purchase tracking from public Indian stock prices. No broker account."""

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

router = APIRouter(prefix='/api/stocks', tags=['Stock desk'])
StockSymbol = Annotated[str, Field(pattern=r'^[A-Z0-9][A-Z0-9&_.-]{0,25}\.(NS|BO)$')]
ISSUER_LINKS = {
    'TATACAP.NS': 'https://www.tatacapital.com/about-us/investor-information-and-financials.html',
    'TATACAP.BO': 'https://www.tatacapital.com/about-us/investor-information-and-financials.html',
}


@lru_cache(maxsize=1)
def get_market_data():
    return PublicMarketData()


class StockPurchase(BaseModel):
    symbol: StockSymbol
    buy_date: date
    buy_price: Decimal = Field(gt=0, le=10_000_000, decimal_places=2)
    quantity: int = Field(default=1, ge=1, le=1_000_000)
    peers: list[StockSymbol] = Field(default_factory=list, max_length=3)

    @model_validator(mode='after')
    def distinct_peers(self):
        if self.symbol in self.peers or len(set(self.peers)) != len(self.peers):
            raise ValueError('Select distinct peers that differ from the purchased stock.')
        return self


@router.get('/search')
def search_stocks(q: str = Query(min_length=2, max_length=80), provider=Depends(get_market_data)):
    try:
        return provider.search(q)
    except MarketDataUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post('/analyze')
def analyze_stock(payload: StockPurchase, provider=Depends(get_market_data)):
    today = datetime.fromtimestamp(provider.clock(), IST).date()
    if not today - timedelta(days=20 * 366) <= payload.buy_date <= today:
        raise HTTPException(status_code=422, detail='Use a purchase date within the past 20 years.')
    # Also fetch enough sessions for the 50/200-day moving averages.
    start = min(payload.buy_date - timedelta(days=10), today - timedelta(days=450))
    try:
        stock = provider.history(payload.symbol, start)
        quote_date = (datetime.fromtimestamp(stock['quote_time'], IST).date()
                      if stock['quote_time'] else None)
        position = analyze_purchase(stock['bars'], stock['splits'], payload.symbol,
                                    payload.buy_date, payload.buy_price, payload.quantity,
                                    allow_no_close=payload.buy_date == today == quote_date)
    except MarketDataUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    warnings = []
    peers = []
    for symbol in payload.peers:
        try:
            peers.append(provider.history(symbol, start))
        except (MarketDataUnavailable, ValueError):
            warnings.append(f'Price history for peer {symbol} is unavailable.')
    try:
        quarters = provider.quarters(payload.symbol)
    except (MarketDataUnavailable, ValueError, KeyError, TypeError):
        quarters = {'items': [], 'stale': False, 'fetched_at': None}
        warnings.append('Quarterly data is unavailable from this feed.')
    try:
        news = provider.news(stock['name'])
    except (MarketDataUnavailable, ValueError, KeyError, TypeError):
        news = {'items': [], 'stale': False, 'fetched_at': None}
        warnings.append('Headlines are unavailable from this feed.')
    current_value, current_pnl = None, None
    quote = stock['latest_quote']
    if isinstance(quote, (int, float)) and math.isfinite(quote) and quote > 0:
        current_value = money(Decimal(str(quote)) * position['current_shares'])
        current_pnl = current_value - position['invested']
    if stock['stale']:
        warnings.append('The price source failed to refresh. Values use a cached response with its original timestamp.')
    if any(peer['stale'] for peer in peers):
        warnings.append('At least one peer uses a cached response after a refresh failure.')
    return {
        'position': position,
        'company_name': stock['name'],
        'latest_quote': quote, 'quote_time': stock['quote_time'],
        'current_value': current_value, 'current_pnl': current_pnl,
        'price_metrics': {key: stock[key] for key in (
            'fifty_two_week_high', 'fifty_two_week_low', 'volume', 'sma50', 'sma200',
        )},
        'peer_comparison': compare_peers(stock, peers, payload.buy_date) if peers else None,
        'quarters': quarters, 'news': news, 'warnings': warnings,
        'source': {'name': 'Yahoo Finance, personal-use unofficial endpoint',
                   'url': stock['source_url'], 'fetched_at': stock['fetched_at'],
                   'stale': stock['stale'], 'snapshot_id': stock['snapshot_id']},
        'issuer_reports_url': ISSUER_LINKS.get(payload.symbol),
    }
