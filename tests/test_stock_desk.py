from datetime import date, datetime, timezone
from decimal import Decimal
import unittest

from fastapi import FastAPI
from fastapi.testclient import TestClient
import httpx

from market_data import MarketDataUnavailable, PublicMarketData
from stock_analysis import analyze_purchase, compare_peers
from stock_api import get_market_data, router


class PurchaseAnalysisTests(unittest.TestCase):
    def test_recorded_cost_uses_quantity_and_actual_buy_price(self):
        bars = [{'date': '2024-01-08', 'close': 40}, {'date': '2024-01-09', 'close': 20},
                {'date': '2024-01-10', 'close': 35}]
        result = analyze_purchase(bars, [], 'TEST.NS', date(2024, 1, 8), Decimal('30'), 3)
        self.assertEqual(result['invested'], 90)
        self.assertEqual(result['ending_value'], 105)
        self.assertEqual(result['pnl'], 15)
        self.assertEqual(result['peak']['pnl'], 30)
        self.assertEqual(result['trough']['pnl'], -30)
        self.assertEqual(result['best_historical_exit']['date'], '2024-01-08')
        self.assertEqual(result['max_drawdown_pct'], 50)

    def test_split_normalized_prices_do_not_double_count_the_split(self):
        bars = [{'date': '2024-01-08', 'close': 50}, {'date': '2024-01-09', 'close': 60}]
        splits = [{'date': '2024-01-09', 'numerator': 2, 'denominator': 1}]
        result = analyze_purchase(bars, splits, 'TEST.NS', date(2024, 1, 8), Decimal('100'), 10)
        self.assertEqual(result['current_shares'], 20)
        self.assertEqual(result['curve'][0]['value'], 1000)
        self.assertEqual(result['ending_value'], 1200)
        self.assertEqual(result['pnl'], 200)
        same_day = analyze_purchase(bars, splits, 'TEST.NS', date(2024, 1, 9), Decimal('60'), 10)
        self.assertEqual(same_day['current_shares'], 10)
        self.assertEqual(same_day['pnl'], 0)

    def test_reverse_split_uses_an_exact_fraction(self):
        bars = [{'date': '2024-01-08', 'close': 300}, {'date': '2024-01-09', 'close': 330}]
        splits = [{'date': '2024-01-09', 'numerator': 1, 'denominator': 3}]
        result = analyze_purchase(bars, splits, 'TEST.NS', date(2024, 1, 8), Decimal('100'), 3)
        self.assertEqual(result['current_shares'], 1)
        self.assertEqual(result['ending_value'], 330)

    def test_peer_returns_use_the_common_date_window(self):
        primary = {'symbol': 'TEST.NS', 'bars': [
            {'date': '2024-01-08', 'close': 10}, {'date': '2024-01-09', 'close': 20},
            {'date': '2024-01-10', 'close': 30},
        ]}
        peer = {'symbol': 'PEER.NS', 'bars': [
            {'date': '2024-01-09', 'close': 10}, {'date': '2024-01-10', 'close': 15},
        ]}
        result = compare_peers(primary, [peer], date(2024, 1, 8))
        self.assertEqual(result['from'], '2024-01-09')
        self.assertEqual(result['returns'], {'TEST.NS': 50, 'PEER.NS': 50})

    def test_purchase_before_listing_is_rejected(self):
        with self.assertRaisesRegex(ValueError, 'predates'):
            analyze_purchase([{'date': '2025-10-13', 'close': 300}], [], 'TEST.NS',
                             date(2024, 1, 1), Decimal('100'), 1)


class MarketCacheTests(unittest.TestCase):
    def test_news_feed_orders_dated_headlines_and_ignores_unexpected_links(self):
        rss = b"""<rss><channel>
          <item><title>Older</title><link>https://news.google.com/rss/articles/old</link>
            <pubDate>Mon, 08 Jan 2024 07:00:00 GMT</pubDate></item>
          <item><title>Latest</title><link>https://news.google.com/rss/articles/new</link>
            <pubDate>Tue, 09 Jan 2024 07:00:00 GMT</pubDate><source>Publisher</source></item>
          <item><title>Unexpected</title><link>https://other.example/new</link>
            <pubDate>Tue, 09 Jan 2024 07:00:00 GMT</pubDate></item>
        </channel></rss>"""
        provider = PublicMarketData(transport=httpx.MockTransport(
            lambda request: httpx.Response(200, content=rss)))
        self.addCleanup(provider.client.close)
        result = provider.news('Test India Limited')
        self.assertEqual([item['title'] for item in result['items']], ['Latest', 'Older'])
        self.assertEqual(result['items'][0]['publisher'], 'Publisher')

    def test_chart_cache_ignores_moving_end_time_and_rejects_bad_refresh(self):
        clock = [datetime(2024, 1, 11, 12, tzinfo=timezone.utc).timestamp()]
        timestamp = datetime(2024, 1, 10, 9, tzinfo=timezone.utc).timestamp()
        calls = []
        valid = {'chart': {'result': [{
            'meta': {'currency': 'INR', 'symbol': 'TEST.NS', 'currentTradingPeriod': None},
            'timestamp': [timestamp], 'indicators': {'quote': [{'close': [35]}]},
        }]}}
        def upstream(request):
            calls.append(request)
            return httpx.Response(200, json=valid if len(calls) == 1 else {'chart': {'result': None}})
        provider = PublicMarketData(transport=httpx.MockTransport(upstream), clock=lambda: clock[0])
        self.addCleanup(provider.client.close)
        start = date(2024, 1, 8)
        first = provider.history('TEST.NS', start)
        clock[0] += 1
        self.assertEqual(provider.history('TEST.NS', start), first)
        self.assertEqual(len(calls), 1)
        clock[0] += 901
        fallback = provider.history('TEST.NS', start)
        self.assertEqual(fallback, dict(first, stale=True))

    def test_expired_cache_keeps_its_timestamp_and_is_marked_stale_on_failure(self):
        clock = [1000]
        calls = []
        def upstream(request):
            calls.append(request)
            return httpx.Response(200, json={'quotes': []}) if len(calls) == 1 else httpx.Response(503)
        provider = PublicMarketData(transport=httpx.MockTransport(upstream), clock=lambda: clock[0])
        self.addCleanup(provider.client.close)
        first = provider.fetch('/v1/finance/search', {'q': 'TEST'})
        self.assertFalse(first['stale'])
        self.assertFalse(provider.fetch('/v1/finance/search', {'q': 'TEST'})['stale'])
        self.assertEqual(len(calls), 1)
        clock[0] = 2000
        fallback = provider.fetch('/v1/finance/search', {'q': 'TEST'})
        self.assertTrue(fallback['stale'])
        self.assertEqual(fallback['fetched_at'], 1000)
        with self.assertRaises(MarketDataUnavailable):
            provider.fetch('/v1/finance/search', {'q': 'OTHER'})

    def test_search_filters_out_non_indian_and_non_equity_matches(self):
        payload = {'quotes': [
            {'symbol': 'TEST.NS', 'quoteType': 'EQUITY', 'longname': 'Test India'},
            {'symbol': 'TEST', 'quoteType': 'EQUITY'},
            {'symbol': 'FUND.NS', 'quoteType': 'ETF'},
        ]}
        provider = PublicMarketData(transport=httpx.MockTransport(lambda request: httpx.Response(200, json=payload)))
        self.addCleanup(provider.client.close)
        self.assertEqual([item['symbol'] for item in provider.search('test')], ['TEST.NS'])


class StockApiTests(unittest.TestCase):
    def setUp(self):
        class Provider:
            def clock(self):
                return datetime(2024, 1, 11, 12, tzinfo=timezone.utc).timestamp()
            def history(self, symbol, start):
                return {
                    'symbol': symbol, 'name': 'Test India', 'bars': [
                        {'date': '2024-01-08', 'close': 40}, {'date': '2024-01-09', 'close': 20},
                        {'date': '2024-01-10', 'close': 35},
                    ], 'splits': [], 'latest_quote': 36, 'quote_time': self.clock(),
                    'fifty_two_week_high': 45, 'fifty_two_week_low': 15, 'volume': 100,
                    'sma50': None, 'sma200': None, 'stale': False, 'fetched_at': self.clock(),
                    'snapshot_id': 'test', 'source_url': 'https://finance.yahoo.com/quote/TEST.NS/',
                }
            def quarters(self, symbol):
                raise MarketDataUnavailable('No quarterly figures')
            def news(self, symbol):
                return {'items': [], 'stale': False, 'fetched_at': self.clock()}
        app = FastAPI()
        app.include_router(router)
        app.dependency_overrides[get_market_data] = Provider
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def test_missing_optional_financials_does_not_hide_the_price_analysis(self):
        response = self.client.post('/api/stocks/analyze', json={
            'symbol': 'TEST.NS', 'buy_date': '2024-01-08', 'buy_price': 30, 'quantity': 3,
        })
        self.assertEqual(response.status_code, 200, response.text)
        result = response.json()
        self.assertEqual(result['position']['ending_value'], 105)
        self.assertEqual(result['current_value'], 108)
        self.assertEqual(result['current_pnl'], 18)
        self.assertEqual(result['quarters']['items'], [])
        self.assertEqual(len(result['warnings']), 1)

    def test_future_purchase_and_unbounded_peer_lists_are_rejected(self):
        payload = {'symbol': 'TEST.NS', 'buy_date': '2025-01-08', 'buy_price': 30}
        self.assertEqual(self.client.post('/api/stocks/analyze', json=payload).status_code, 422)
        payload['buy_date'] = '2024-01-08'
        payload['peers'] = ['A.NS', 'B.NS', 'C.NS', 'D.NS']
        self.assertEqual(self.client.post('/api/stocks/analyze', json=payload).status_code, 422)

    def test_purchase_today_can_be_valued_before_the_first_close(self):
        response = self.client.post('/api/stocks/analyze', json={
            'symbol': 'TEST.NS', 'buy_date': '2024-01-11', 'buy_price': 35, 'quantity': 3,
        })
        self.assertEqual(response.status_code, 200, response.text)
        result = response.json()
        self.assertEqual(result['current_pnl'], 3)
        self.assertIsNone(result['position']['peak'])
        self.assertIsNone(result['position']['max_drawdown_pct'])
