import { useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { analyzeStock, searchStocks } from '../api';

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const inputStyle = 'rounded border border-white/20 bg-black/50 px-3 py-2 text-white';
const buttonStyle = 'rounded bg-[var(--gold)] px-4 py-2 font-semibold text-black disabled:opacity-50';
const format = value => value == null ? 'Unavailable' : money.format(value);
const stamp = value => value ? new Date(value * 1000).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST' : 'Unavailable';

function message(error) {
  const detail = error.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) return detail.map(item => item.msg).join(' ');
  return 'The stock service could not be reached.';
}

function Metric({ label, children }) {
  return <div className="rounded border border-white/10 p-3"><p className="text-sm text-white/60">{label}</p><p className="mt-1 font-semibold">{children}</p></div>;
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
      <input type="date" aria-label="Choose purchase date from calendar" className={inputStyle + ' [color-scheme:dark]'}
        value={/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : ''} max={today}
        onChange={event => setValue(event.target.value)} />
    </div>
    <p id="purchase-date-help" className="text-xs text-white/60">Type YYYY-MM-DD or use the calendar. Leave blank for current P/L using your current share count and cost per share.</p>
  </div>;
}

function QuarterlyResults({ data, issuerUrl, sourceUrl }) {
  const latest = data.items[0];
  return <section className="grid gap-3">
    <h2 className="text-xl font-semibold">Quarterly financial snapshot</h2>
    {latest ? <>
      <p>For the quarter ended {latest.period_end}, the feed reports revenue of {format(latest.quarterlyTotalRevenue)}, net income of {format(latest.quarterlyNetIncome)}, and diluted EPS of {format(latest.quarterlyDilutedEPS)}.</p>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm">
        <thead><tr>{['Quarter ended', 'Revenue (₹ crore)', 'Net income (₹ crore)', 'Diluted EPS (₹)'].map(label => <th key={label} className="p-2">{label}</th>)}</tr></thead>
        <tbody>{data.items.map(row => <tr key={row.period_end} className="border-t border-white/10">
          <td className="p-2">{row.period_end}</td>
          <td>{row.quarterlyTotalRevenue == null ? '—' : (row.quarterlyTotalRevenue / 1e7).toLocaleString('en-IN', {maximumFractionDigits:2})}</td>
          <td>{row.quarterlyNetIncome == null ? '—' : (row.quarterlyNetIncome / 1e7).toLocaleString('en-IN', {maximumFractionDigits:2})}</td>
          <td>{format(row.quarterlyDilutedEPS)}</td>
        </tr>)}</tbody>
      </table></div>
      <p className="text-sm text-white/60">{data.basis} Retrieved {stamp(data.fetched_at)}{data.stale ? ' · Cached after a refresh failure' : ''}.</p>
    </> : <p>The free feed has no quarterly figures for this stock.</p>}
    <div className="flex flex-wrap gap-4 text-sm text-[var(--gold)]">
      <a href={sourceUrl + 'financials/'} target="_blank" rel="noreferrer">Provider financials</a>
      {issuerUrl && <a href={issuerUrl} target="_blank" rel="noreferrer">Official company reports and presentations</a>}
    </div>
  </section>;
}

function StockResult({ data }) {
  const { position: p, price_metrics: metrics, peer_comparison: peers } = data;
  const hasQuote = data.current_value != null;
  return <div className="grid gap-6 rounded-xl border border-white/15 p-5">
    <header><h2 className="text-2xl font-semibold">{data.company_name} · {p.symbol}</h2>
      <p className="mt-2 text-sm text-white/60">Latest reported quote {format(data.latest_quote)} · {stamp(data.quote_time)}. {p.as_of ? 'Daily closing history through ' + p.as_of + '.' : 'No completed daily session since this purchase.'}</p>
    </header>
    {data.warnings.map(warning => <p role="status" className="text-amber-300" key={warning}>{warning}</p>)}
    {p.first_session && p.first_session !== p.buy_date && <p className="text-amber-300">First available closing session after the entered date is {p.first_session}.</p>}
    <div className="grid gap-3 sm:grid-cols-3">
      <Metric label="Recorded purchase cost">{format(p.invested)}</Metric>
      <Metric label={hasQuote ? 'Value at latest reported quote' : 'Value at latest daily close'}>{format(data.current_value ?? p.ending_value)}</Metric>
      <Metric label={hasQuote ? 'P/L at latest reported quote' : 'P/L at latest daily close'}>{format(data.current_pnl ?? p.pnl)}</Metric>
      {p.buy_date && <>
        <Metric label="Best daily closing P/L">{p.peak ? format(p.peak.pnl) + ' on ' + p.peak.date : 'No completed session'}</Metric>
        <Metric label="Worst daily closing P/L">{p.trough ? format(p.trough.pnl) + ' on ' + p.trough.date : 'No completed session'}</Metric>
        <Metric label="Maximum position drawdown">{p.max_drawdown_pct == null ? 'No completed session' : p.max_drawdown_pct + '%'}</Metric>
        <Metric label="Annualized daily-return volatility">{p.annualized_volatility_pct == null ? 'Insufficient history' : p.annualized_volatility_pct + '%'}</Metric>
      </>}
      <Metric label="52-week high / low">{format(metrics.fifty_two_week_high)} / {format(metrics.fifty_two_week_low)}</Metric>
      <Metric label="50-session / 200-session average">{format(metrics.sma50)} / {format(metrics.sma200)}</Metric>
      <Metric label="Reported regular-session volume">{metrics.volume == null ? 'Unavailable' : metrics.volume.toLocaleString('en-IN')}</Metric>
    </div>
    <p className="text-sm text-white/70">{p.buy_date
      ? `${p.original_shares} shares recorded at ${format(p.buy_price)} on ${p.buy_date}. Split-equivalent current shares ${p.current_shares}.`
      : `${p.current_shares} shares at a cost of ${format(p.buy_price)} each on today's share basis. Add a purchase date to see position highs, lows, and split history.`} {p.scope}</p>
    {p.curve.length > 0 && <div className="h-64 min-w-0" aria-label="Historical position value">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={p.curve}><CartesianGrid stroke="#333" vertical={false} /><XAxis dataKey="date" minTickGap={35} /><YAxis domain={['auto','auto']} /><Tooltip formatter={value => format(value)} contentStyle={{background:'#171717'}} /><Line name="Closing position value" dataKey="value" stroke="#d4af37" dot={false} /></LineChart>
      </ResponsiveContainer>
    </div>}
    {p.best_historical_exit && <p>Best observed closing exit was {p.best_historical_exit.date}, worth {format(p.best_historical_exit.value)}. This is a hindsight calculation over the available period. A future optimal selling date cannot be determined from it.</p>}
    <section className="grid gap-2"><h2 className="text-xl font-semibold">Automatic peer comparison</h2>
      {peers ? <><p className="text-sm text-white/60">Yahoo Finance suggestions filtered to the same industry. {peers.method} Window {peers.from} through {peers.through}. This comparison uses market closing prices.</p>
      {Object.entries(peers.returns).map(([symbol, value]) => <p key={symbol}>{symbol} · {value}%</p>)}
      </> : <p>No same-industry peers with overlapping price history were available from the feed.</p>}
    </section>
    <QuarterlyResults data={data.quarters} issuerUrl={data.issuer_reports_url} sourceUrl={data.source.url} />
    <section className="grid gap-3"><h2 className="text-xl font-semibold">Recent headlines</h2>
      {data.news.items.length ? data.news.items.map(item => <a key={item.url} href={item.url} target="_blank" rel="noreferrer" className="text-[var(--gold)]">{item.title}<span className="block text-sm text-white/60">{item.publisher} · {stamp(item.published_at)}</span></a>) : <p>No headlines are available from the feed for this company.</p>}
      {data.news.source && <p className="text-sm text-white/60">Source {data.news.source} · Retrieved {stamp(data.news.fetched_at)}</p>}
      {data.news.stale && <p className="text-amber-300">Cached headlines after a refresh failure. Retrieved {stamp(data.news.fetched_at)}.</p>}
      <a className="text-[var(--gold)]" href={'https://news.google.com/search?q=' + encodeURIComponent(data.company_name + ' stock')} target="_blank" rel="noreferrer">Open a current news search</a>
    </section>
    <p className="break-all text-xs text-white/50"><a href={data.source.url} target="_blank" rel="noreferrer">{data.source.name}</a> · Retrieved {stamp(data.source.fetched_at)} · {data.source.stale ? 'Stale cached response' : '15-minute price cache'} · Source fingerprint {data.source.snapshot_id.slice(0,12)}</p>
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
  return <div className="overflow-y-auto text-white"><div className="mx-auto grid max-w-5xl gap-6 px-4 py-8">
    <header><h1 className="text-3xl font-bold">Stock Desk</h1><p className="mt-2 text-white/70">Enter your recorded buy price and quantity, then inspect its price performance using public data. No broker login.</p></header>
    <form onSubmit={search} className="flex flex-wrap gap-3"><input aria-label="Company name, stock symbol, BSE code, or ISIN" placeholder="Company name, symbol, BSE code, or ISIN" value={query} onChange={event => setQuery(event.target.value)} className={inputStyle + ' flex-1'} minLength="2" maxLength="80" required /><button className={buttonStyle} disabled={busy}>Find stock</button></form>
    {matches.map(stock => <button type="button" disabled={busy} className="rounded border border-white/20 p-3 text-left hover:border-[var(--gold)]" key={stock.symbol} onClick={() => {setSelected(stock);setResult(null);setError('');}}>{stock.name || stock.symbol} · {stock.symbol} · {stock.exchange}{stock.scrip_code && ` ${stock.scrip_code}`}</button>)}
    {selected && <form onSubmit={submit} className="grid gap-3 rounded-xl border border-white/15 p-5 sm:grid-cols-2">
      <h2 className="sm:col-span-2 font-semibold">Recorded purchase of {selected.name} ({selected.symbol})</h2>
      <label className="grid gap-1 text-sm">Cost per share (₹)<input className={inputStyle} name="price" type="number" min="0.01" max="10000000" step="0.01" required /></label>
      <PurchaseDate />
      <label className="grid gap-1 text-sm">Number of shares<input className={inputStyle} name="quantity" type="number" min="1" max="1000000" defaultValue="1" required /></label>
      <button className={buttonStyle + ' justify-self-start'} disabled={busy}>{busy ? 'Loading public data…' : 'Analyze my purchase'}</button>
    </form>}
    {error && <p role="alert" className="text-red-300">{error}</p>}
    {result && <StockResult data={result} />}
  </div></div>;
}
