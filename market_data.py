"""Account-free, personal-use Yahoo data with a bounded cache and explicit staleness."""

from collections import OrderedDict
from datetime import datetime
from email.utils import parsedate_to_datetime
from hashlib import sha256
import json
import math
import re
from threading import Lock
import time
from urllib.parse import quote, urlparse
from xml.etree import ElementTree
from zoneinfo import ZoneInfo

import httpx

from stock_directory import StockDirectory, SYMBOL_PATTERN, search_key

IST = ZoneInfo('Asia/Kolkata')
FINANCIAL_FIELDS = ('quarterlyTotalRevenue', 'quarterlyNetIncome', 'quarterlyDilutedEPS')


class MarketDataUnavailable(RuntimeError):
    pass


class PublicMarketData:
    def __init__(self, transport=None, clock=time.time):
        self.clock = clock
        self.client = httpx.Client(
            headers={'User-Agent': 'FundLabs personal research'},
            timeout=httpx.Timeout(12, connect=3), trust_env=False, transport=transport,
            limits=httpx.Limits(max_connections=4, max_keepalive_connections=4),
        )
        self.cache = OrderedDict()
        self.lock = Lock()
        self.directory = StockDirectory(self.client)

    def fetch(self, path, params, ttl=900, logical_key=None, validate=None, rss=False):
        origin = 'https://news.google.com' if rss else 'https://query1.finance.yahoo.com'
        key = logical_key or (origin + path, tuple(sorted(params.items())))
        now = self.clock()
        with self.lock:
            cached = self.cache.get(key)
            if cached:
                self.cache.move_to_end(key)
                if now - cached['fetched_at'] <= ttl:
                    return dict(cached, stale=False)
        try:
            response = self.client.get(origin + path, params=params)
            response.raise_for_status()
            payload = self._rss_payload(response.content) if rss else response.json()
            if not isinstance(payload, dict):
                raise ValueError('Unexpected response format.')
            if validate is not None:
                validate(payload, now)
        except (httpx.HTTPError, ValueError, ElementTree.ParseError, MarketDataUnavailable) as exc:
            if cached:
                return dict(cached, stale=True)
            raise MarketDataUnavailable('The free data source is unavailable or rate limited. Try again later.') from exc
        value = {'payload': payload, 'fetched_at': now}
        with self.lock:
            self.cache[key] = value
            self.cache.move_to_end(key)
            if len(self.cache) > 64:
                self.cache.popitem(last=False)
        return dict(value, stale=False)

    def search(self, query):
        try:
            quotes = self._search_quotes(query)
        except MarketDataUnavailable:
            quotes = []
        listings = self.directory.search(query)
        results = {row['symbol']: row for row in listings}
        suffix = query.strip().upper()[-3:]
        for row in quotes:
            symbol = row['symbol']
            if suffix in {'.NS', '.BO'} and not symbol.endswith(suffix):
                continue
            results[symbol] = {**results.get(symbol, {}), **{key: value for key, value in row.items() if value}}
        return list(results.values())[:12]

    def _search_quotes(self, query):
        fetched = self.fetch('/v1/finance/search', {'q': query, 'quotesCount': 8, 'newsCount': 0})
        return [
            {'symbol': item['symbol'], 'name': item.get('longname') or item.get('shortname'),
             'exchange': 'NSE' if item['symbol'].endswith('.NS') else 'BSE', 'industry': item.get('industry')}
            for item in fetched['payload'].get('quotes') or []
            if item.get('quoteType') == 'EQUITY' and re.fullmatch(SYMBOL_PATTERN, item.get('symbol') or '')
        ][:8]

    def peer_candidates(self, symbol, company):
        listings = self.directory.search(symbol)
        isin = next((row['isin'] for row in listings if row['symbol'] == symbol), None)
        aliases = self.directory.search(isin) if isin else []
        own_symbols = {symbol, *(row['symbol'] for row in aliases)}
        own_symbols.update({symbol[:-3] + '.NS', symbol[:-3] + '.BO'})
        profile = self._search_quotes(symbol)
        industry = next((row['industry'] for row in profile
                         if row['symbol'] == symbol and row['industry']), None)
        if not industry:
            profile = self._search_quotes(company)
            industry = next((row['industry'] for row in profile
                             if row['symbol'] in own_symbols and row['industry']), None)
        if not industry:
            return []

        suggestions = {}
        seen_companies = {search_key(company)}
        for source in dict.fromkeys([symbol, *(row['symbol'] for row in aliases)]):
            try:
                fetched = self.fetch('/v6/finance/recommendationsbysymbol/' + quote(source, safe=''), {}, ttl=86400)
            except MarketDataUnavailable:
                continue
            records = (fetched['payload'].get('finance') or {}).get('result') or []
            for record in records:
                for item in record.get('recommendedSymbols') or []:
                    candidate = item.get('symbol') or ''
                    if candidate not in own_symbols and re.fullmatch(SYMBOL_PATTERN, candidate):
                        suggestions.setdefault(candidate[:-3], candidate)
        peers = []
        for candidate in list(suggestions.values())[:10]:
            try:
                profile = next((row for row in self._search_quotes(candidate) if row['symbol'] == candidate), None)
            except MarketDataUnavailable:
                continue
            if not profile or profile['industry'] != industry or not profile['name']:
                continue
            name = search_key(profile['name'])
            if name in seen_companies:
                continue
            seen_companies.add(name)
            peers.append(profile)
            if len(peers) == 3:
                break
        return peers

    def history(self, symbol, start):
        now = self.clock()
        fetched = self.fetch('/v8/finance/chart/' + quote(symbol, safe=''), {
            'period1': int(datetime.combine(start, datetime.min.time(), IST).timestamp()),
            'period2': int(now), 'interval': '1d', 'events': 'splits,div',
        }, logical_key=('history', symbol, start.isoformat()),
            validate=lambda payload, as_of: self._history_document(payload, symbol, as_of))
        document = self._history_document(fetched['payload'], symbol, fetched['fetched_at'])
        return dict(document, fetched_at=fetched['fetched_at'], stale=fetched['stale'])

    def _history_document(self, payload, symbol, now):
        try:
            result = payload['chart']['result'][0]
            metadata = result['meta']
            if metadata.get('currency') != 'INR':
                raise ValueError('Only INR-denominated Indian shares are supported.')
            if metadata.get('symbol') != symbol:
                raise ValueError('The price source returned a different instrument.')
            quotes = result['indicators']['quote'][0]
            bars = []
            regular_end = ((metadata.get('currentTradingPeriod') or {}).get('regular') or {}).get('end')
            today = datetime.fromtimestamp(now, IST).date().isoformat()
            for timestamp, close in zip(result.get('timestamp', []), quotes['close']):
                session = datetime.fromtimestamp(timestamp, IST).date().isoformat()
                if close is None:
                    continue
                if not math.isfinite(close) or close <= 0:
                    raise ValueError('The source supplied an invalid closing price.')
                if session == today and (regular_end is None or now < regular_end):
                    continue
                bars.append({'date': session, 'close': close})
            bars.sort(key=lambda bar: bar['date'])
            if len({bar['date'] for bar in bars}) != len(bars):
                raise ValueError('Complete daily closing history is unavailable.')
            latest = metadata.get('regularMarketPrice')
            has_quote = isinstance(latest, (int, float)) and math.isfinite(latest) and latest > 0
            if not bars and not has_quote:
                raise ValueError('The source has no completed sessions or latest quote.')
            splits = []
            for item in ((result.get('events') or {}).get('splits') or {}).values():
                ratio = item['numerator'] / item['denominator']
                if not math.isfinite(ratio) or ratio <= 0:
                    raise ValueError('Invalid split event.')
                split_date = datetime.fromtimestamp(item['date'], IST).date().isoformat()
                if split_date <= today:
                    splits.append({'date': split_date,
                                   'numerator': item['numerator'], 'denominator': item['denominator']})
        except (KeyError, IndexError, TypeError, ZeroDivisionError) as exc:
            raise MarketDataUnavailable('The source has no usable history for this symbol.') from exc
        closes = [bar['close'] for bar in bars]
        def number(key):
            value = metadata.get(key)
            return value if isinstance(value, (int, float)) and math.isfinite(value) else None
        return {
            'symbol': symbol, 'name': metadata.get('longName') or metadata.get('shortName') or symbol,
            'bars': bars, 'splits': splits,
            'latest_quote': number('regularMarketPrice') if has_quote else None,
            'quote_time': number('regularMarketTime'),
            'fifty_two_week_high': number('fiftyTwoWeekHigh'),
            'fifty_two_week_low': number('fiftyTwoWeekLow'),
            'volume': number('regularMarketVolume'),
            'sma50': round(sum(closes[-50:]) / 50, 2) if len(closes) >= 50 else None,
            'sma200': round(sum(closes[-200:]) / 200, 2) if len(closes) >= 200 else None,
            'snapshot_id': sha256(json.dumps(result, sort_keys=True).encode()).hexdigest(),
            'source_url': f'https://finance.yahoo.com/quote/{quote(symbol, safe="")}/',
        }

    def news(self, company):
        company = company.replace('"', '').strip()
        for suffix in (' Limited', ' Ltd.', ' Ltd'):
            if company.lower().endswith(suffix.lower()):
                company = company[:-len(suffix)]
                break
        fetched = self.fetch('/rss/search', {
            'q': f'"{company}" stock when:30d', 'hl': 'en-IN', 'gl': 'IN', 'ceid': 'IN:en',
        }, ttl=1800, rss=True)
        return {'items': fetched['payload']['items'], 'stale': fetched['stale'],
                'fetched_at': fetched['fetched_at'], 'source': 'Google News'}

    @staticmethod
    def _rss_payload(content):
        if len(content) > 1_000_000 or b'<!DOCTYPE' in content.upper():
            raise ValueError('Unexpected news feed format.')
        root = ElementTree.fromstring(content)
        if root.find('channel') is None:
            raise ValueError('Missing news feed channel.')
        articles = {}
        for item in root.findall('./channel/item'):
            url = item.findtext('link', '').strip()
            title = item.findtext('title', '').strip()
            if not title or urlparse(url).netloc != 'news.google.com' or urlparse(url).scheme != 'https':
                continue
            try:
                published_at = int(parsedate_to_datetime(item.findtext('pubDate', '')).timestamp())
            except (TypeError, ValueError, OverflowError):
                continue
            articles[url] = {'title': title, 'url': url, 'publisher': item.findtext('source'),
                             'published_at': published_at}
        return {'items': sorted(articles.values(), key=lambda article: article['published_at'], reverse=True)[:6]}

    def quarters(self, symbol):
        now = self.clock()
        fetched = self.fetch('/ws/fundamentals-timeseries/v1/finance/timeseries/' + quote(symbol, safe=''), {
            'symbol': symbol, 'type': ','.join(FINANCIAL_FIELDS),
            'period1': int(now - 2 * 366 * 86400), 'period2': int(now),
        }, ttl=86400, logical_key=('quarters', symbol),
            validate=lambda payload, _: self._quarter_rows(payload))
        return {'items': self._quarter_rows(fetched['payload']),
                'stale': fetched['stale'], 'fetched_at': fetched['fetched_at'],
                'basis': 'Vendor-normalized quarterly figures in INR. These may differ from issuer presentation line items.'}

    def _quarter_rows(self, payload):
        series_data = payload.get('timeseries') or {}
        if series_data.get('error') or not isinstance(series_data.get('result'), list):
            raise MarketDataUnavailable('The free feed has no usable quarterly data.')
        rows = {}
        for series in series_data['result']:
            for field in FINANCIAL_FIELDS:
                for item in series.get(field) or []:
                    if item.get('currencyCode') != 'INR' or item.get('periodType') != '3M':
                        continue
                    value = (item.get('reportedValue') or {}).get('raw')
                    if not isinstance(value, (int, float)) or not math.isfinite(value):
                        continue
                    day = item.get('asOfDate')
                    if isinstance(day, str):
                        rows.setdefault(day, {'period_end': day})[field] = value
        return [rows[day] for day in sorted(rows, reverse=True)[:5]]
