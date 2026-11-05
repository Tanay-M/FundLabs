# Stock Desk data research and demo

Verified on 5 November 2026. This implementation is for local personal research.

## Comparable products

- Screener's Tata Capital page exposes company metrics, peer comparisons, quarterly statements, ratios, and issuer documents. https://www.screener.in/company/TATACAP/consolidated/
- Tickertape's Tata Capital page organizes overview, financials, peers, events, and news. Some scores and ranks require Pro. https://www.tickertape.in/stocks/tata-capital-TATAC
- Groww has a Tata Capital page with company fundamentals and market information. https://groww.in/stocks/tata-capital-ltd

The project adopts the public workflow of company lookup, position analysis, peer comparison, and financial context. Provider adapters fetch public data directly. Proprietary screens, protected endpoints, scores, and paid features are not copied.

## Free data findings

Yahoo chart, search, and financial time-series endpoints returned data for TATACAP.NS in an account-free smoke check. These endpoints are unofficial and have no availability guarantee. Yahoo data is intended for personal use; public access does not grant unrestricted redistribution. The yfinance project's own documentation explains that boundary. https://ranaroussi.github.io/yfinance/

Upstox publishes downloadable NSE and BSE instrument files that work without credentials. Stock Desk indexes ordinary equity listings from these files for discovery. The instrument directory identifies a listing, and Yahoo Finance supplies its prices and financials when available. https://upstox.com/developer/api-documentation/instruments/

Alpha Vantage's standard free limit is 25 daily calls. Its documentation lists additional endpoint entitlements, so a free key does not imply every data category is free. https://www.alphavantage.co/support/

Tata Capital publishes financial reports, investor presentations, and earnings-call material on its own investor website. This is the appropriate primary reference for explaining quarterly business performance and NBFC-specific measures such as asset quality and loan-book growth. https://www.tatacapital.com/about-us/investor-information-and-financials.html

## Implemented stock workflow

Open `/stocks` to see Tata Capital or search for another NSE or BSE listing. The quote and daily chart load first, with 1M, 3M, 6M, and 1Y windows based on roughly 21 trading sessions per month. The chart includes volume when available, closing extremes, and the largest decline from a closing peak in that window. The purchase form is optional and uses one date input for typing or calendar selection.

`GET /api/stocks/{symbol}/overview` loads the quote and completed daily bars. `GET /api/stocks/{symbol}/research` reuses the same cached bars and fetches peers, quarterly results, analyst data, and headlines concurrently through a six-worker pool. Failed optional feeds yield empty sections. The peer pipeline checks the candidate industry, removes duplicate listings, intersects trading dates, and rebases each series to 100 on its first shared session. `POST /api/stocks/analyze?include_research=false` computes position results without fetching research the page already requested.

Analyst consensus and named rating changes come from separate Yahoo Finance fields. The backend opens an anonymous Yahoo session and caches research responses for one hour. It backs off after a session refresh failure. Ratings are linked to the source and shown with retrieval time. Named changes are sparse for Indian equities. A separate headline search finds public reporting about broker calls and two source-checked Tata Capital examples show dated broker targets. These examples do not feed the rolling consensus. https://ranaroussi.github.io/yfinance/reference/api/yfinance.Ticker.get_recommendations.html and https://ranaroussi.github.io/yfinance/reference/api/yfinance.Ticker.get_upgrades_downgrades.html

The app uses Kalshi's published Dark Green (`#014737`) and Darkmode Green (`#00DD94`) with FundLabs branding. The chart-first stock page, horizontal navigation, and price and volume panels follow the public Kalshi layout. https://kalshi.com/brandkit and https://alpha.kalshi.com/pro/help/charts

Search by company name, trading symbol, BSE scrip code, or ISIN. Select the NSE or BSE listing, then enter a buy price and quantity. Type an optional purchase date in YYYY-MM-DD format or pick it on the calendar. A dated purchase enables historical position metrics and split adjustment. A blank date values the entered current shares at the latest available price using the entered cost per share. The latest reported quote and its timestamp are shown separately from daily closes.

Position analysis uses the entered cost basis, not a hypothetical first-open fill. It reports latest quote P/L, best and worst daily closing P/L, the best observed closing exit, maximum position drawdown, and daily-return volatility. The best observed exit is hindsight over the available history. It does not identify a future optimal selling date.

Yahoo historical closes are split-normalized. The position calculation uses equivalent current shares to avoid applying splits twice. Same-day purchase quantities are treated as already reflecting that day's corporate action. Fractional shares from reverse splits require cash-in-lieu accounting and are rejected. The view excludes dividends, fees, taxes, and intraday extremes.

Automatic peers come from Yahoo related-stock suggestions filtered by matching industry. Duplicate listings are removed. Each comparison uses the same overlapping closing sessions, starting from the purchase date or within the past year when the date is blank. A comparison can be unavailable if industry metadata, suggestions, or overlapping prices are missing.

Available quarterly revenue, net income, and diluted EPS are displayed with quarter-end dates. The short financial summary is assembled directly from those figures. Provider-normalized line items can differ from an issuer's presentation, especially for financial companies. Official company-report links are included for Tata Capital. Recent headlines link to publishers through a Google News RSS search for the company name. Missing fields and missing headlines are shown explicitly.

Yahoo search and prices use a bounded 64-entry cache with a 15-minute TTL. Quarterly figures, peer suggestions, and the NSE/BSE directory each refresh after one day. A network failure can return a cached response. Cached prices and financials retain their original timestamp. A fresh process has no cached fallback. Purchase prices and quantities stay within FundLabs.

Market cap and valuation ratios appear when the source supplies them. Sector-specific KPIs and official-report RAG summaries are future extensions. Free feeds cannot be assumed to provide complete comparable fields for every Indian company. Public deployment needs data-use rights distinct from local personal use.

## Portfolio Lab worked demo

Upload examples/portfolio-demo.csv to the backtest form. Use starting cash 100, start date 2024-01-06, target DEMO 100, buy-and-hold, and zero fee and slippage.

The first recorded session is Monday 2024-01-08. At an opening price of INR30, the engine buys three shares and keeps INR10 cash. At closing prices of 40, 20, and 35, the portfolio is worth INR130, INR70, and INR115. The highest closing P/L is INR30 and the lowest is minus INR30 relative to the original INR100. Maximum drawdown is 46.15%, measured from the INR130 peak to INR70. The ending return is 15%. These are synthetic teaching prices.

For the rebalancer, use 700 shares of DEMO-EQUITY at 100 and 300 DEMO-BOND at 100, target 60/40, with zero costs. The plan sells 100 equity shares and buys 100 bond shares. Repeat with Buy only and a new contribution to inspect the cash-limited alternative.
