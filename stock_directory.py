"""Public NSE/BSE instrument files for discovery by symbol, name, code, or ISIN."""

import gzip
import json
import re
import time
from threading import Lock

import httpx

SYMBOL_PATTERN = r'^[A-Z0-9][A-Z0-9&_.-]{0,25}\.(NS|BO)$'
LISTINGS_URL = 'https://assets.upstox.com/market-quote/instruments/exchange'
ORDINARY_EQUITY = re.compile(r'INE[A-Z0-9]{4}01[A-Z0-9]{3}')


def search_key(value):
    return re.sub(r'[^A-Z0-9]', '', value.upper())


class StockDirectory:
    def __init__(self, client, clock=time.monotonic):
        self.client = client
        self.clock = clock
        self.cache = {}
        self.lock = Lock()

    def listings(self, exchange):
        with self.lock:
            cached_at, cached = self.cache.get(exchange, (0, []))
            now = self.clock()
            if exchange in self.cache and now - cached_at < 86400:
                return cached
            try:
                response = self.client.get(f'{LISTINGS_URL}/{exchange}.json.gz', timeout=5)
                response.raise_for_status()
                rows = json.loads(gzip.decompress(response.content))
                if not isinstance(rows, list) or not rows:
                    raise ValueError('The instrument directory is empty or malformed.')
            except (httpx.HTTPError, OSError, EOFError, ValueError):
                # Back off on an outage and keep the last usable directory.
                self.cache[exchange] = (now - 86400 + 300, cached)
                return cached
            suffix = '.NS' if exchange == 'NSE' else '.BO'
            listings = {}
            for row in rows:
                isin = row.get('isin') or ''
                if row.get('segment') != f'{exchange}_EQ' or not ORDINARY_EQUITY.fullmatch(isin):
                    continue
                ticker = (row.get('trading_symbol') or '').upper()
                symbol = ticker + suffix
                if not re.fullmatch(SYMBOL_PATTERN, symbol):
                    continue
                listings[symbol] = {
                    'symbol': symbol, 'name': row.get('name') or ticker, 'exchange': exchange,
                    'isin': isin, 'scrip_code': str(row.get('exchange_token', '')) if exchange == 'BSE' else None,
                }
            result = list(listings.values())
            self.cache[exchange] = (now, result) if result else (now - 86400 + 300, cached)
            return result or cached

    def search(self, query):
        query = query.upper().strip()
        exchange = 'NSE' if query.endswith('.NS') else 'BSE' if query.endswith('.BO') else None
        needle = search_key(query[:-3] if exchange else query)
        if not needle:
            return []
        matches = []
        for market in (exchange,) if exchange else ('NSE', 'BSE'):
            for row in self.listings(market):
                symbol = search_key(row['symbol'][:-3])
                name = search_key(row['name'])
                if needle in {symbol, row['isin'], row['scrip_code']}:
                    rank = 0
                elif symbol.startswith(needle) or name.startswith(needle):
                    rank = 1
                elif needle in name:
                    rank = 2
                else:
                    continue
                matches.append((rank, row['symbol'], row))
        return [item[2] for item in sorted(matches)[:12]]
