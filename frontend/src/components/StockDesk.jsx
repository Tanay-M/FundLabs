import { useEffect, useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowDownRight, ArrowUpRight, ChevronDown, Search } from 'lucide-react';
import { analyzeStock, getStockOverview, getStockResearch, searchStocks } from '../api';
import { chartTooltip, compactMoney, formatMoney as format, returnTone, signedMoney, signedPercent, stamp } from '../lib/chartFormat';
import MetricTile from './MetricTile';
import StockPriceChart from './StockPriceChart';
import { AnalystResearch, Earnings, PeerComparison, StockNews } from './StockResearch';

function message(error) {
  const detail = error.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) return detail.map(item => item.msg).join(' ');
  return 'The stock service could not be reached.';
}

function PositionChart({ curve, invested }) {
  const fillId = useId();
  const low = Math.min(0, ...curve.map(point => Number(point.pnl)));
  const high = Math.max(0, ...curve.map(point => Number(point.pnl)));
  const zero = high === low ? 0 : high / (high - low);
  return <section className="grid gap-2">
    <h3 className="section-heading">Position P/L over time</h3>
    <p className="muted text-sm">Daily closing value relative to your {format(invested)} cost.</p>
    <div className="h-64 min-w-0" aria-label="Historical position profit and loss chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={curve} margin={{ top: 12, right: 18, bottom: 0, left: 4 }}>
          <defs><linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--positive)" stopOpacity=".23" />
            <stop offset={zero} stopColor="var(--positive)" stopOpacity=".12" />
            <stop offset={zero} stopColor="var(--negative)" stopOpacity=".12" />
            <stop offset="1" stopColor="var(--negative)" stopOpacity=".23" />
          </linearGradient></defs>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="date" minTickGap={32} tick={{ fontSize: 11 }} />
          <YAxis width={65} tickFormatter={compactMoney} tick={{ fontSize: 11 }} />
          <ReferenceLine y={0} stroke="var(--muted-foreground)" strokeDasharray="4 4" />
          <Tooltip formatter={signedMoney} contentStyle={chartTooltip} />
          <Area name="Closing P/L" dataKey="pnl" stroke="var(--chart-1)" strokeWidth={2} fill={`url(#${fillId})`} baseValue={0} dot={curve.length === 1} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  </section>;
}

function Purchase({ symbol }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date());

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true); setError(''); setResult(null);
    try {
      setResult(await analyzeStock({ symbol, buy_date: form.get('date') || null,
        buy_price: form.get('price'), quantity: Number(form.get('quantity')) }, false));
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  }

  const position = result?.position;
  const pnl = result?.current_pnl ?? position?.pnl;
  return <details className="purchase-panel" id="purchase">
    <summary><span><strong>Analyze my purchase</strong><small>See what your shares are worth.</small></span><ChevronDown size={18} /></summary>
    <form onSubmit={submit} className="grid gap-3">
      <label className="field-label">Cost per share (₹)<input className="workspace-input" name="price" type="number" min="0.01" max="10000000" step="0.01" required /></label>
      <label className="field-label">Number of shares<input className="workspace-input" name="quantity" type="number" min="1" max="1000000" defaultValue="1" required /></label>
      <label className="field-label">Purchase date <span className="muted text-xs">Optional</span>
        <input className="workspace-input w-full" type="date" name="date" max={today} aria-describedby="purchase-date-help" />
      </label>
      <p id="purchase-date-help" className="muted text-xs">Type a date or use the calendar. A date adds your position history and split adjustments.</p>
      <button className="workspace-button" disabled={busy}>{busy ? 'Calculating…' : 'Analyze purchase'}</button>
    </form>
    {error && <p role="alert" className="notice error mt-3">{error}</p>}
    {position && <div className="mt-4 grid min-w-0 gap-3">
      <MetricTile label={result.current_value != null ? 'Value at latest reported quote' : 'Value at latest close'} value={format(result.current_value ?? position.ending_value)} />
      <MetricTile label="Unrealized P/L" value={signedMoney(pnl)} tone={returnTone(pnl)} />
      {result.warnings.map(warning => <p key={warning} className="notice">{warning}</p>)}
      {position.first_session && position.first_session !== position.buy_date && <p className="notice">The first available closing session is {position.first_session}.</p>}
      {position.curve.length > 0 && <>
        <dl className="stock-facts">
          <div><dt>Best closing P/L</dt><dd>{signedMoney(position.peak.pnl)} · {position.peak.date}</dd></div>
          <div><dt>Worst closing P/L</dt><dd>{signedMoney(position.trough.pnl)} · {position.trough.date}</dd></div>
          <div><dt>Maximum drawdown</dt><dd>{position.max_drawdown_pct}%</dd></div>
          <div><dt>Annualized volatility</dt><dd>{position.annualized_volatility_pct == null ? 'Unavailable' : position.annualized_volatility_pct + '%'}</dd></div>
        </dl>
        <PositionChart curve={position.curve} invested={position.invested} />
        <p className="muted text-xs">Best observed closing value {format(position.best_historical_exit.value)} on {position.best_historical_exit.date}.</p>
      </>}
      <p className="muted text-xs">Cost basis {format(position.invested)} · {position.current_shares} current shares. {position.scope}</p>
    </div>}
  </details>;
}

function Facts({ stock, research }) {
  const p = stock.price_metrics;
  const valuation = research?.analysts?.valuation;
  const ratio = value => value == null ? 'Unavailable' : Number(value).toFixed(2) + '×';
  const pct = value => value == null ? 'Unavailable' : (value * 100).toFixed(2) + '%';
  return <section className="quote-facts"><h2 className="section-heading">Key statistics</h2>
    <dl className="stock-facts">
      <div><dt>Previous close</dt><dd>{format(stock.previous_close)}</dd></div>
      <div><dt>52-week range</dt><dd>{format(p.fifty_two_week_low)} – {format(p.fifty_two_week_high)}</dd></div>
      <div><dt>Session volume</dt><dd>{p.volume?.toLocaleString('en-IN') ?? 'Unavailable'}</dd></div>
      <div><dt>50 / 200-session SMA</dt><dd>{format(p.sma50)} / {format(p.sma200)}</dd></div>
      {valuation && <>
        <div><dt>Market cap</dt><dd>{compactMoney(valuation.marketCap)}</dd></div>
        <div><dt>Trailing / forward P/E</dt><dd>{ratio(valuation.trailingPE)} / {ratio(valuation.forwardPE)}</dd></div>
        <div><dt>Price-to-book</dt><dd>{ratio(valuation.priceToBook)}</dd></div>
        <div><dt>Return on equity</dt><dd>{pct(valuation.returnOnEquity)}</dd></div>
        <div><dt>Profit margin</dt><dd>{pct(valuation.profitMargins)}</dd></div>
      </>}
    </dl>
  </section>;
}

function StockWorkspace({ symbol }) {
  const [stock, setStock] = useState(null);
  const [research, setResearch] = useState(null);
  const [quoteError, setQuoteError] = useState('');
  const [researchError, setResearchError] = useState('');

  useEffect(() => {
    const request = new AbortController();
    getStockOverview(symbol, request.signal).then(data => {
      if (request.signal.aborted) return;
      setStock(data);
      return getStockResearch(symbol, request.signal)
        .then(details => { if (!request.signal.aborted) setResearch(details); })
        .catch(error => { if (!request.signal.aborted) setResearchError(message(error)); });
    }).catch(error => { if (!request.signal.aborted) setQuoteError(message(error)); });
    return () => request.abort();
  }, [symbol]);

  if (quoteError) return <p role="alert" className="notice error">{quoteError}</p>;
  if (!stock) return <p role="status" className="market-loading">Loading {symbol} price history…</p>;

  const change = stock.quote_change_pct;
  const price = stock.latest_quote ?? stock.daily.at(-1)?.close;
  return <div className="stock-workspace">
    <div className="stock-heading">
      <div className="ticker-mark" aria-hidden="true">{symbol.slice(0, 2)}</div>
      <div><p className="eyebrow">{symbol.slice(0, -3)} / {symbol.endsWith('.NS') ? 'NSE' : 'BSE'}</p>
        <h1>{stock.company_name}</h1>
        {research?.analysts?.industry && <p className="muted text-sm">{research.analysts.industry}</p>}
      </div>
    </div>
    <div className="stock-columns">
      <div className="stock-main">
        <section className="market-chart" id="price">
          <div className="quote-number"><strong>{format(price)}</strong>
            {change != null && <span className={change < 0 ? 'loss' : change > 0 ? 'gain' : 'muted'}>
              {change < 0 ? <ArrowDownRight size={17} /> : change > 0 ? <ArrowUpRight size={17} /> : null}
              {signedPercent(change)} <small>vs prior close</small>
            </span>}
          </div>
          <p className="muted mb-4 text-xs">{stock.latest_quote != null ? `Reported ${stamp(stock.quote_time)}` : `Last daily close ${stock.daily.at(-1)?.date ?? ''}`} · <a className="data-link" href={stock.source.url} target="_blank" rel="noreferrer">Yahoo Finance</a>{stock.source.stale ? ' · Cached after refresh failure' : ''}</p>
          <StockPriceChart daily={stock.daily} />
        </section>
        <nav className="section-nav research-nav" aria-label="Stock research sections">
          <a href="#price">Price</a><a href="#peers">Peers</a><a href="#financials">Financials</a><a href="#analysts">Analysts</a><a href="#headlines">News</a><a href="#purchase">My purchase</a>
        </nav>
        {researchError && <p role="alert" className="notice error">{researchError}</p>}
        {!research && !researchError && <p role="status" className="market-loading">Loading peers, earnings, analyst ratings, and news…</p>}
        {research && <>
          {research.warnings.map(warning => <p key={warning} className="notice">{warning}</p>)}
          <PeerComparison peers={research.peer_comparison} />
          <Earnings quarters={research.quarters} symbol={symbol} issuerUrl={stock.issuer_reports_url} />
          <AnalystResearch analysts={research.analysts} brokerNews={research.broker_news} publishedCalls={research.published_calls ?? []} />
          <StockNews news={research.news} />
        </>}
      </div>
      <aside className="stock-rail" aria-label="Stock statistics and purchase">
        <Facts stock={stock} research={research} />
        <Purchase symbol={symbol} />
      </aside>
    </div>
  </div>;
}

function SearchResults({ query }) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    const request = new AbortController();
    searchStocks(query, request.signal)
      .then(items => { if (!request.signal.aborted) setResult({ items }); })
      .catch(error => { if (!request.signal.aborted) setResult({ error: message(error) }); });
    return () => request.abort();
  }, [query]);

  return <section className="research-section">
    <header><h1 className="text-2xl font-bold">Results for “{query}”</h1></header>
    {!result && <p role="status" className="market-loading">Searching NSE and BSE…</p>}
    {result?.error && <p role="alert" className="notice error">{result.error}</p>}
    {result?.items && (result.items.length ? <div className="market-list">
      {result.items.map(stock => <Link key={stock.symbol} to={`?symbol=${encodeURIComponent(stock.symbol)}`}>
        <span><strong>{stock.name || stock.symbol}</strong><small>{stock.symbol} · {stock.exchange}{stock.scrip_code ? ' ' + stock.scrip_code : ''}</small></span><ArrowUpRight size={16} />
      </Link>)}
    </div> : <p className="muted">No matching shares. Try a company name, symbol, BSE code, or ISIN.</p>)}
  </section>;
}

export default function StockDesk() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q')?.trim();
  const symbol = params.get('symbol')?.toUpperCase() || 'TATACAP.NS';
  return <div className="page stock-page">
    <div className="stock-toolbar">
      <p className="eyebrow">STOCK DESK</p>
      <form className="market-search" onSubmit={event => {
        event.preventDefault();
        const term = new FormData(event.currentTarget).get('query').trim();
        if (term.length >= 2) setParams({ q: term });
      }}>
        <Search size={16} aria-hidden="true" /><input key={query ?? symbol} type="search" name="query" aria-label="Find a company, ticker, BSE code, or ISIN" placeholder="Company, ticker, BSE code or ISIN" defaultValue={query ?? ''} minLength="2" maxLength="80" required />
        <button type="submit">Find</button>
      </form>
    </div>
    {query ? <SearchResults key={query} query={query} /> : <StockWorkspace key={symbol} symbol={symbol} />}
  </div>;
}
