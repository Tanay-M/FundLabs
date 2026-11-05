# RollingReturns / FundLabs

Compare Indian mutual funds, track a recorded stock purchase, and run daily stock or ETF simulations. **Stock Desk** provides company lookup, historical position P/L, peer price comparisons, and available quarterly figures without a broker login. **Portfolio Lab** provides configurable backtests and target-weight rebalancing.

See [data sources and a worked demo](docs/STOCK_DATA_AND_DEMO.md). Stock Desk uses public Yahoo endpoints for local personal research. Each result shows the source and timestamps, and marks missing or stale data.

## Run locally

In the project root, with Python and Node.js installed:

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python -m uvicorn main:app --reload
```

In a second terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Open the Vite URL printed in the terminal and choose **Portfolio Lab**. The default backend is `http://localhost:8000`, with OpenAPI docs at `/docs`. The portfolio tools work with synthetic or user-provided data and require no API keys. The existing fund, sign-in, and AI screens have separate integrations.

## Backtest and rebalance

- **Buy and hold** enters at the first available opening price on or after the requested date. Daily closes determine ending value, high and low, and drawdown. The starting cash also counts as the initial drawdown peak.
- **Quarterly rebalancing** uses the first available session of the quarter. **Drift rebalancing** uses the next opening price after a close crosses the configured allocation gap. The **moving-average rule** uses one asset and fills at the next open after a close-based signal. The model uses the opening prices to size orders and simulate their fills, with the configured slippage. Each strategy can be compared with buy and hold on the same inputs.
- **Rebalance preview** estimates sells and buys for current holdings. It sells excess whole shares first and buys the largest shortfalls while cash allows. Fees, whole-share rounding, and limited cash can leave a residual allocation gap. Buy-only mode uses available cash and any entered contribution.

To use your own daily series, upload a CSV such as:

```csv
date,symbol,open,close,split_ratio,dividend
2024-01-08,EXAMPLE,100.00,110.00,1,0
2024-01-09,EXAMPLE,55.00,56.00,2,1.00
```

Enter `EXAMPLE 100` for the target and choose a start date covered by the file. Use raw prices in INR and add applicable corporate actions. The model credits dividends per pre-split share on the supplied event date, applies the split before the open, and rejects fractional shares created by a corporate action. The moving-average window starts over after a split. Multi-asset backtests require aligned sessions. The file defines the calendar, so keep it complete and verify the data-through date before interpreting results. The simulation uses whole shares, explicit fees and slippage, and daily close valuations. It omits taxes and intraday execution.

The downloadable result includes run settings, the engine version, the SHA-256 of the exact CSV text, and the trade log. Portfolio Lab saves the original input and output in its browser workspace. Saved runs can be reopened and replayed after a data refresh or API restart. Keep the app on loopback for personal use.

## Market snapshots and the local RAG explainer

Use **Market datasets** to publish or reopen a complete CSV by name, then select the dataset in the backtest form. Invalid imports preserve the previous valid snapshot. Each run pins one immutable dataset version, even during a refresh. Duplicate imports reuse the content hash, and conditional updates prevent older publications from overwriting newer ones.

Open a result and use **Explain this run** to retrieve calculation rules, run values, and trade records. Optional local embeddings and Microsoft Foundry Local select an explanation from exact evidence quotes. The API verifies each quote against its cited source. If local selection is unavailable or fails verification, the app shows retrieved evidence.

See [local storage, model setup, and verification](docs/LOCAL_SETUP.md) for Azurite, local model downloads, ownership checks, and performance measurements. All downloads and generated data belong outside OneDrive.

## Interview notes

- **Data structures and algorithms.** Binary search locates the first eligible date in a sorted list. Dictionaries look up bars and holdings. A deque and running sum update the moving average in constant time per session. After parsing and sorting, the daily simulation visits each selected asset per session, plus allocation work on trade days.
- **API and modular design.** React submits validated inputs to FastAPI. The engine runs without HTTP or network access. The preview and simulator share one allocation function so fees and rounding follow the same rules.
- **Reliability and testing.** Close-based signals only affect later fills. Compare a hand-calculated scenario with the API result and change a later close to check that it cannot affect an earlier fill. An input hash and engine version make the result traceable to a specific dataset and ruleset.
- **Storage and concurrency.** Publish immutable snapshot objects, update the latest pointer conditionally, and pin each run to one input version. Tests cover conflicting imports and a refresh while a run is in progress.
- **Capacity and trade-offs.** Bounded daily runs are synchronous. Measure latency before introducing caching or workers. Azurite verifies the Blob integration locally. The API, workspace index, and local model currently run on one machine. Hosted Azure deployment is separate work.

**Resume wording:** Built a React/FastAPI portfolio backtester and rebalancer with next-session trade simulation, transaction costs, and reproducible runs from content-hashed market data.

```powershell
.\.venv\Scripts\python -m unittest discover -s tests -v
```
