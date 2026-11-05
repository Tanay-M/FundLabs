"""Measure a fixed HTTP backtest workload on an already running local API."""

import argparse
import json
import math
import time
from concurrent.futures import ThreadPoolExecutor

import httpx


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--url', default='http://127.0.0.1:8000')
    parser.add_argument('--requests', type=int, default=40)
    parser.add_argument('--concurrency', type=int, default=4)
    options = parser.parse_args()
    if not (1 <= options.requests <= 1000 and 1 <= options.concurrency <= 20):
        parser.error('Use 1–1000 requests and 1–20 concurrent callers.')
    payload = {
        'initial_cash': 100000, 'start_date': '2024-01-01', 'strategy': 'quarterly',
        'target_bps': {'DEMO-EQUITY': 6000, 'DEMO-BOND': 4000},
    }
    with httpx.Client(base_url=options.url, timeout=30, trust_env=False) as client:
        client.post('/api/backtests', json=payload).raise_for_status()
        def call(_):
            start = time.perf_counter()
            response = client.post('/api/backtests', json=payload)
            return (time.perf_counter() - start) * 1000, response.status_code
        start = time.perf_counter()
        with ThreadPoolExecutor(max_workers=options.concurrency) as pool:
            results = list(pool.map(call, range(options.requests)))
        elapsed = time.perf_counter() - start
    durations = sorted(duration for duration, _ in results)
    print(json.dumps({
        'workload': 'Synthetic 2024, two assets, quarterly, no saved run or AI generation',
        'requests': options.requests, 'concurrency': options.concurrency,
        'p95_ms': round(durations[math.ceil(0.95 * len(durations)) - 1], 2),
        'requests_per_second': round(options.requests / elapsed, 2),
        'failures': sum(status != 200 for _, status in results),
    }, indent=2))


if __name__ == '__main__':
    main()
