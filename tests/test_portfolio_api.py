import unittest

from fastapi import FastAPI
from fastapi.testclient import TestClient

from backtest_api import router

app = FastAPI()
app.include_router(router)
client = TestClient(app)


class PortfolioApiTests(unittest.TestCase):
    def run_scenario(self, rows, **overrides):
        payload = {
            'csv_text': 'date,symbol,open,close,split_ratio,dividend\n' + rows,
            'initial_cash': 100,
            'start_date': '2024-01-06',
            'target_bps': {'TEST': 10000},
        }
        return client.post('/api/backtests', json=payload | overrides)

    def test_weekend_buy_keeps_cash_and_reports_extremes(self):
        rows = '2024-01-08,TEST,30,40\n2024-01-09,TEST,35,20'
        response = self.run_scenario(rows)
        self.assertEqual(response.status_code, 200, response.text)
        result = response.json()['result']
        self.assertEqual(result['start_session'], '2024-01-08')
        self.assertEqual(response.json()['symbols_with_late_coverage'], ['TEST'])
        self.assertEqual(result['positions'], {'TEST': 3})
        self.assertEqual(result['cash'], 10)
        self.assertEqual(result['ending_value'], 70)
        self.assertEqual(result['high'], {'date': '2024-01-08', 'value': 130})
        self.assertEqual(result['low'], {'date': '2024-01-09', 'value': 70})
        self.assertEqual(result['max_drawdown_pct'], 46.15)
        self.assertEqual(response.json(), self.run_scenario(rows).json())

    def test_next_open_execution_is_independent_of_future_closes(self):
        rows = '2024-01-08,TEST,10,10\n2024-01-09,TEST,11,12\n2024-01-10,TEST,20,'
        before, after = [self.run_scenario(rows + close, strategy='moving_average', lookback=2).json()
                         for close in ('15', '25')]
        self.assertEqual(before['result']['trades'], after['result']['trades'])
        self.assertEqual(before['result']['trades'], [{
            'symbol': 'TEST', 'side': 'buy', 'shares': 5, 'price': 20, 'fee': 0,
            'date': '2024-01-10', 'signal_date': '2024-01-09',
        }])
        self.assertNotEqual(before['snapshot_id'], after['snapshot_id'])
        self.assertIsNotNone(before['buy_and_hold'])

    def test_split_and_dividend_are_applied_to_existing_holdings(self):
        response = self.run_scenario('2024-01-08,TEST,50,50\n2024-01-09,TEST,25,25,2,1')
        self.assertEqual(response.status_code, 200, response.text)
        result = response.json()['result']
        self.assertEqual(result['positions'], {'TEST': 4})
        self.assertEqual(result['cash'], 2)
        self.assertEqual(result['ending_value'], 102)

    def test_quarterly_rebalance_executes_at_the_first_open_of_new_quarter(self):
        rows = '\n'.join((
            '2024-03-28,TEST,10,10', '2024-03-28,BOND,10,10',
            '2024-04-01,TEST,20,20', '2024-04-01,BOND,10,10',
        ))
        response = self.run_scenario(rows, strategy='quarterly', target_bps={'TEST': 5000, 'BOND': 5000})
        self.assertEqual(response.status_code, 200, response.text)
        result = response.json()['result']
        self.assertEqual(result['positions'], {'TEST': 4, 'BOND': 7})
        self.assertEqual(result['cash'], 0)
        self.assertEqual(result['trades'][-1]['signal_date'], '2024-03-28')
        self.assertEqual(result['trades'][-1]['date'], '2024-04-01')

    def test_rejects_an_unaligned_asset_instead_of_using_a_stale_fill(self):
        response = self.run_scenario('2024-01-08,TEST,10,10\n2024-01-09,BOND,10,10',
                                     target_bps={'TEST': 5000, 'BOND': 5000})
        self.assertEqual(response.status_code, 422)
        self.assertIn('do not match', response.json()['detail'])

    def test_rebalance_fees_reduce_affordable_whole_shares(self):
        holdings = [
            {'symbol': 'TEST', 'shares': 7, 'price': 100, 'target_bps': 6000},
            {'symbol': 'BOND', 'shares': 3, 'price': 100, 'target_bps': 4000},
        ]
        response = client.post('/api/rebalance', json={'holdings': holdings, 'fee_bps': 100})
        self.assertEqual(response.status_code, 200, response.text)
        result = response.json()
        self.assertEqual(result['positions'], {'TEST': 6, 'BOND': 3})
        self.assertEqual(result['remaining_cash'], 99)
        self.assertEqual(result['fees'], 1)

    def test_buy_only_spends_new_cash_without_selling(self):
        holdings = [
            {'symbol': 'TEST', 'shares': 7, 'price': 100, 'target_bps': 6000},
            {'symbol': 'BOND', 'shares': 3, 'price': 100, 'target_bps': 4000},
        ]
        response = client.post('/api/rebalance', json={'holdings': holdings, 'new_cash': 200, 'buy_only': True})
        self.assertEqual(response.status_code, 200, response.text)
        result = response.json()
        self.assertEqual(result['positions'], {'TEST': 7, 'BOND': 4})
        self.assertEqual(result['remaining_cash'], 100)
        self.assertEqual([trade['side'] for trade in result['trades']], ['buy'])

    def test_small_portfolio_keeps_its_share_when_both_targets_are_fractional(self):
        holdings = [
            {'symbol': 'TEST', 'shares': 1, 'price': 100, 'target_bps': 5000},
            {'symbol': 'BOND', 'shares': 0, 'price': 100, 'target_bps': 5000},
        ]
        response = client.post('/api/rebalance', json={'holdings': holdings})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()['positions'], {'TEST': 1, 'BOND': 0})
        self.assertEqual(response.json()['trades'], [])
