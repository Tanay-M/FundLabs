import { useId, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Search } from 'lucide-react';
import { analyzeStock, searchStocks } from '../api';
import { chartTooltip, compactMoney, formatMoney as format, returnTone, signedMoney, signedPercent } from '../lib/chartFormat';
import MetricTile from './MetricTile';

const inputStyle = 'workspace-input';
const buttonStyle = 'workspace-button';
const stamp = value => value ? new Date(value * 1000).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST' : 'Unavailable';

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
  return <section className="panel grid gap-2">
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

function PeerComparison({ peers }) {
  const rows = peers ? Object.entries(peers.returns).map(([symbol, value]) => ({ symbol, value })) : [];
  return <section className="panel grid gap-3">
    <h3 className="section-heading">Automatic peer comparison</h3>
    {peers ? <>
      <p className="muted text-sm">Same-industry suggestions · {peers.from} to {peers.through}. {peers.method}</p>
      <div className="h-52 min-w-0" aria-label="Peer price return chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ right: 12 }}>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis dataKey="symbol" interval={0} tick={{ fontSize: 10 }} />
            <YAxis width={48} tickFormatter={value => `${value}%`} tick={{ fontSize: 11 }} />
            <ReferenceLine y={0} stroke="var(--muted-foreground)" />
            <Tooltip formatter={signedPercent} contentStyle={chartTooltip} cursor={{ fill: 'var(--muted)' }} />
            <Bar dataKey="value" name="Price return" maxBarSize={34} isAnimationActive={false}>
              {rows.map(row => <Cell key={row.symbol} fill={row.value < 0 ? 'var(--negative)' : row.value > 0 ? 'var(--positive)' : 'var(--muted-foreground)'} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">{rows.map(({ symbol, value }) => <li key={symbol}>{symbol} <strong className={value < 0 ? 'loss' : value > 0 ? 'gain' : ''}>{signedPercent(value)}</strong></li>)}</ul>
    </> : <p className="muted text-sm">No same-industry peers with overlapping price history were available from the feed.</p>}
  </section>;
}

function PurchaseDate() {
  const [value, setValue] = useState('');
  const today = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Kolkata'}).format(new Date());
  return <div className="grid gap-1 text-sm">
    <label htmlFor="purchase-date">Purchase date (optional)</label>
    <div className="flex flex-wrap gap-2">
      <input id="purchase-date" className={inputStyle + ' min-w-32 flex-1'} name="date" value={value}
        onChange={event => setValue(event.target.value)} placeholder="YYYY-MM-DD"
        pattern="[0-9]{4}-[0-9]{2}-[0-9]{2}" aria-describedby="purchase-date-help" />
      <input type="date" aria-label="Choose purchase date from calendar" className={inputStyle}
        value={/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : ''} max={today}
        onChange={event => setValue(event.target.value)} />
    </div>
    <p id="purchase-date-help" className="muted text-xs">Type YYYY-MM-DD or use the calendar. Leave blank for current P/L using your current share count and cost per share.</p>
  </div>;
}

function QuarterlyResults({ data, issuerUrl, sourceUrl }) {
  const latest = data.items[0];
  return <section className="panel grid gap-3">
    <h3 className="section-heading">Quarterly financial snapshot</h3>
    {latest ? <>
      <p>For the quarter ended {latest.period_end}, the feed reports revenue of {format(latest.quarterlyTotalRevenue)}, net income of {format(latest.quarterlyNetIncome)}, and diluted EPS of {format(latest.quarterlyDilutedEPS)}.</p>
      <div className="table-wrap"><table className="data-table">
        <thead><tr>{['Quarter ended', 'Revenue (₹ crore)', 'Net income (₹ crore)', 'Diluted EPS (₹)'].map(label => <th key={label} className="p-2">{label}</th>)}</tr></thead>
        <tbody>{data.items.map(row => <tr key={row.period_end}>
          <td className="p-2">{row.period_end}</td>
          <td>{row.quarterlyTotalRevenue == null ? '—' : (row.quarterlyTotalRevenue / 1e7).toLocaleString('en-IN', {maximumFractionDigits:2})}</td>
          <td>{row.quarterlyNetIncome == null ? '—' : (row.quarterlyNetIncome / 1e7).toLocaleString('en-IN', {maximumFractionDigits:2})}</td>
          <td>{format(row.quarterlyDilutedEPS)}</td>
        </tr>)}</tbody>
      </table></div>
      <p className="muted text-sm">{data.basis} Retrieved {stamp(data.fetched_at)}{data.stale ? ' · Cached after a refresh failure' : ''}.</p>
    </> : <p>The free feed has no quarterly figures for this stock.</p>}
    <div className="flex flex-wrap gap-4 text-sm data-link">
      <a href={sourceUrl + 'financials/'} target="_blank" rel="noreferrer">Provider financials</a>
      {issuerUrl && <a href={issuerUrl} target="_blank" rel="noreferrer">Official company reports and presentations</a>}
    </div>
  </section>;
}

function StockResult({ data }) {
  const { position: p, price_metrics: metrics, peer_comparison: peers } = data;
  const hasQuote = data.current_value != null;
  const pnl = data.current_pnl ?? p.pnl;
  return <div className="grid min-w-0 gap-4" aria-label="Stock analysis results">
    <section className="panel grid gap-4">
      <header>
        <p className="eyebrow">{p.symbol}</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight">{data.company_name}</h2>
        <p className="muted mt-1 text-sm">Latest reported quote {format(data.latest_quote)} · {stamp(data.quote_time)}{p.as_of && ` · Daily closes through ${p.as_of}`}</p>
      </header>
      {data.warnings.map(warning => <p role="status" className="notice" key={warning}>{warning}</p>)}
      {p.first_session && p.first_session !== p.buy_date && <p className="notice">First available closing session after your purchase date is {p.first_session}.</p>}
      <div className="grid gap-3 sm:grid-cols-3">
        <MetricTile label="Recorded cost" value={format(p.invested)} />
        <MetricTile label={hasQuote ? 'Value at latest quote' : 'Value at latest daily close'} value={format(data.current_value ?? p.ending_value)} tone="accent" />
        <MetricTile label={hasQuote ? 'P/L at latest quote' : 'P/L at latest daily close'} value={signedMoney(pnl)} tone={returnTone(pnl)} />
        {p.buy_date && <>
          <MetricTile label="Best daily closing P/L" value={signedMoney(p.peak?.pnl)} detail={p.peak?.date} tone={returnTone(p.peak?.pnl)} />
          <MetricTile label="Worst daily closing P/L" value={signedMoney(p.trough?.pnl)} detail={p.trough?.date} tone={returnTone(p.trough?.pnl)} />
          <MetricTile label="Maximum position drawdown" value={p.max_drawdown_pct == null ? 'Unavailable' : `${p.max_drawdown_pct}%`} tone={p.max_drawdown_pct > 0 ? 'negative' : undefined} />
          <MetricTile label="Annualized daily volatility" value={p.annualized_volatility_pct == null ? 'Insufficient history' : `${p.annualized_volatility_pct}%`} />
        </>}
        <MetricTile label="52-week high / low" value={format(metrics.fifty_two_week_high) + ' / ' + format(metrics.fifty_two_week_low)} />
        <MetricTile label="50-session / 200-session average" value={format(metrics.sma50) + ' / ' + format(metrics.sma200)} />
        <MetricTile label="Reported session volume" value={metrics.volume == null ? 'Unavailable' : metrics.volume.toLocaleString('en-IN')} />
      </div>
      <p className="muted text-sm">{p.buy_date
        ? `${p.original_shares} shares recorded at ${format(p.buy_price)} on ${p.buy_date}. Split-equivalent current shares ${p.current_shares}.`
        : `${p.current_shares} shares at ${format(p.buy_price)} each on today's share basis. Add a purchase date to see position highs, lows, and split history.`} {p.scope}</p>
      {p.best_historical_exit && <p className="notice">Best observed closing exit was {p.best_historical_exit.date} at a position value of {format(p.best_historical_exit.value)}. This calculation uses hindsight.</p>}
    </section>
    {p.curve.length > 0 && <PositionChart curve={p.curve} invested={p.invested} />}
    <PeerComparison peers={peers} />
    <QuarterlyResults data={data.quarters} issuerUrl={data.issuer_reports_url} sourceUrl={data.source.url} />
    <section className="panel grid gap-3"><h3 className="section-heading">Recent headlines</h3>
      {data.news.items.length ? data.news.items.map(item => <a key={item.url} href={item.url} target="_blank" rel="noreferrer" className="data-link">{item.title}<span className="muted block text-sm font-normal">{item.publisher} · {stamp(item.published_at)}</span></a>) : <p>No headlines are available from the feed for this company.</p>}
      {data.news.source && <p className="muted text-sm">Source {data.news.source} · Retrieved {stamp(data.news.fetched_at)}</p>}
      {data.news.stale && <p className="notice">Cached headlines after a refresh failure. Retrieved {stamp(data.news.fetched_at)}.</p>}
      <a className="data-link" href={'https://news.google.com/search?q=' + encodeURIComponent(data.company_name + ' stock')} target="_blank" rel="noreferrer">Open a current news search</a>
    </section>
    <p className="break-all text-xs muted"><a href={data.source.url} target="_blank" rel="noreferrer">{data.source.name}</a> · Retrieved {stamp(data.source.fetched_at)} · {data.source.stale ? 'Stale cached response' : '15-minute price cache'} · Source fingerprint {data.source.snapshot_id.slice(0,12)}</p>
  </div>;
}

export default function StockDesk() {
  const [query, setQuery] = useState('Tata Capital');
  const [matches, setMatches] = useState([]);
  const [selected, setSelected] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function search(event) {
    event.preventDefault();
    setBusy(true); setError('');
    setMatches([]);
    setSelected(null);
    setResult(null);
    try {
      const stocks = await searchStocks(query.trim());
      setMatches(stocks);
      if (!stocks.length) setError('No matching NSE or BSE shares. Try the full company name, symbol, BSE code, or ISIN.');
    }
    catch (failure) { setError(message(failure)); }
    finally { setBusy(false); }
  }
  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true); setError(''); setResult(null);
    try {
      setResult(await analyzeStock({symbol:selected.symbol, buy_date:form.get('date') || null,
        buy_price:form.get('price'), quantity:Number(form.get('quantity'))}));
    } catch (failure) { setError(message(failure)); }
    finally { setBusy(false); }
  }
  return <div className="page">
    <header className="page-heading"><p className="eyebrow">EQUITY RESEARCH</p><h1>Stock Desk</h1><p>Value an NSE or BSE purchase, compare peers, and review financials and recent headlines.</p></header>
    <section className="panel grid gap-4" aria-labelledby="stock-lookup">
      <h2 id="stock-lookup" className="section-heading">Find a listed company</h2>
      <form onSubmit={search} className="flex flex-wrap gap-3">
        <input aria-label="Company name, stock symbol, BSE code, or ISIN" placeholder="Company name, symbol, BSE code, or ISIN" value={query} onChange={event => setQuery(event.target.value)} className={inputStyle + ' flex-1'} minLength="2" maxLength="80" required />
        <button className={buttonStyle} disabled={busy}><Search size={16} /> Find stock</button>
      </form>
      {matches.length > 0 && <ul className="grid gap-2 sm:grid-cols-2">
        {matches.map(stock => <li key={stock.symbol}><button type="button" aria-pressed={selected?.symbol === stock.symbol} disabled={busy} className="stock-choice" onClick={() => { setSelected(stock); setResult(null); setError(''); }}>
          <strong>{stock.name || stock.symbol}</strong><span>{stock.symbol} · {stock.exchange}{stock.scrip_code && ` ${stock.scrip_code}`}</span>
        </button></li>)}
      </ul>}
    </section>
    {selected && <form onSubmit={submit} className="panel grid gap-4 sm:grid-cols-2">
      <h2 className="section-heading sm:col-span-2">Recorded purchase of {selected.name || selected.symbol}</h2>
      <label className="grid gap-1 text-sm">Cost per share (₹)<input className={inputStyle} name="price" type="number" min="0.01" max="10000000" step="0.01" required /></label>
      <PurchaseDate />
      <label className="grid gap-1 text-sm">Number of shares<input className={inputStyle} name="quantity" type="number" min="1" max="1000000" defaultValue="1" required /></label>
      <button className={buttonStyle + ' self-end justify-self-start'} disabled={busy}>{busy ? 'Loading public data…' : 'Analyze my purchase'}</button>
    </form>}
    {error && <p role="alert" className="notice error">{error}</p>}
    {result && <StockResult data={result} />}
  </div>;
}
