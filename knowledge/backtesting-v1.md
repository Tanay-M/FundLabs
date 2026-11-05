# Backtest rules for engine version 1

## execution | Trade timing and the next opening price
Buy and hold enters at the first available opening price on or after the requested start date. If the request starts on a holiday or before the file begins, the first recorded session can be later. A moving-average or drift signal evaluated at a daily close can affect the next recorded session's open. Signal date and fill date are separate fields in the trade log. The simulator uses opening prices to size and fill orders, with configured slippage. A missing trading day in a file is not repaired automatically.

## rounding | Whole shares and residual cash
The simulator holds whole shares. Buying one more share requires enough cash for its full fill price and rounded transaction fee. Uninvested cash is money left after whole shares and fees are paid; it stays in the portfolio. Rebalancing sells only whole shares of excess and buys whole shares toward targets, so target weights may remain approximate. A small portfolio can retain a share when its exact target is fractional. Buy-only mode keeps existing holdings and uses cash or a new contribution.

## costs | Fees and slippage
One basis point is one hundredth of a percent. A fee of 10 basis points is 0.1 percent of the trade value. Slippage raises a simulated purchase price and lowers a simulated sale price. A fee is deducted for each buy or sell. Fees are rounded to INR paise. The engine includes the configured costs but does not calculate taxes or actual brokerage schedules.

## drawdown | Peak-to-trough loss and daily highs and lows
Maximum drawdown measures the largest percentage fall from a prior portfolio peak to a later value. Starting cash counts as the initial peak. Daily closes determine portfolio value, including uninvested cash. The reported high and low are daily closing portfolio values with their dates, not intraday share prices. Ending value is as of the last eligible close in the supplied dataset, which can be earlier than today.

## strategies | Strategy choices and the moving average
Buy and hold makes the initial allocation and keeps the shares. Quarterly rebalancing trades at the first recorded session of each calendar quarter. Drift rebalancing is triggered by an asset's allocation gap at a close and trades at the next open. The moving-average rule uses one symbol: it signals an entry when the close is above the average and an exit when below it, after enough lookback sessions. Equality produces no signal. A buy-and-hold baseline uses the same cash, dates, target weights, and costs.

## actions | Splits and dividends
Uploaded stock data uses raw prices. A split ratio of 2 doubles existing shares before the open. Dividends are credited as cash per pre-split share on the supplied event date. Corporate actions that create fractional shares are rejected. A split restarts the moving-average window. Missing split or dividend events make a stock simulation incomplete.

## coverage | What the data can establish
The file defines the available trading sessions. All selected assets must have aligned sessions. A snapshot hash identifies the exact CSV bytes, while an engine version identifies calculation rules. A hash cannot establish that prices are financially correct. This is a historical scenario on the supplied assets and data. It cannot establish future returns, find an optimal investment, or rank all stocks without an appropriate historical universe.
