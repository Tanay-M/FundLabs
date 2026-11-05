import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowUpRight } from 'lucide-react';
import { chartTooltip, compactMoney, formatMoney, signedPercent, stamp } from '../lib/chartFormat';

const ratings = [
  ['strongBuy', 'Strong buy', '#35e6a3'], ['buy', 'Buy', '#8ee98f'], ['hold', 'Hold', '#f6c96c'],
  ['sell', 'Sell', '#ff8996'], ['strongSell', 'Strong sell', '#ea5d96'],
];

export function PeerComparison({ peers }) {
  const symbols = Object.keys(peers?.returns ?? {});
  return <section id="peers" className="research-section">
    <header><h2>Peer performance</h2>
      <p>Peers are selected automatically by industry. All lines start at 100 on the first shared trading date.</p></header>
    {symbols.length ? <>
      <div className="h-64 min-w-0" aria-label="Normalized peer price chart">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={peers.series} margin={{ right: 12 }}>
            <CartesianGrid stroke="var(--border)" vertical={false} strokeDasharray="2 5" />
            <XAxis dataKey="date" minTickGap={40} tick={{ fontSize: 11 }} />
            <YAxis width={43} domain={['auto', 'auto']} tick={{ fontSize: 11 }} />
            <Tooltip contentStyle={chartTooltip} />
            <Legend />
            {symbols.map((symbol, i) => <Line key={symbol} name={symbol} dataKey={point => point.values[symbol]}
              stroke={`var(--chart-${i + 1})`} strokeWidth={i ? 1.5 : 2.5} dot={false} isAnimationActive={false} />)}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="muted text-xs">{peers.from} to {peers.through} · {peers.sessions} common sessions · Price returns exclude dividends.</p>
      <div className="table-wrap"><table className="data-table">
        <thead><tr><th>Company</th><th>Symbol</th><th>Price return</th></tr></thead>
        <tbody>{symbols.map(symbol => <tr key={symbol}><td>{peers.names[symbol]}</td><td>{symbol}</td>
          <td className={peers.returns[symbol] < 0 ? 'loss' : peers.returns[symbol] > 0 ? 'gain' : ''}>{signedPercent(peers.returns[symbol])}</td></tr>)}</tbody>
      </table></div>
    </> : <p className="muted text-sm">No same-industry candidates with sufficient shared price history were returned.</p>}
  </section>;
}

export function Earnings({ quarters, issuerUrl, symbol }) {
  const rows = quarters?.items ?? [];
  const latest = rows[0];
  const previousYear = latest && rows.find(row => {
    const months = (Number(latest.period_end.slice(0, 4)) - Number(row.period_end.slice(0, 4))) * 12
      + Number(latest.period_end.slice(5, 7)) - Number(row.period_end.slice(5, 7));
    return months === 12;
  });
  const growth = previousYear?.quarterlyTotalRevenue > 0 && latest?.quarterlyTotalRevenue != null
    ? (latest.quarterlyTotalRevenue / previousYear.quarterlyTotalRevenue - 1) * 100 : null;
  const chart = [...rows].reverse().map(row => ({ date: row.period_end, profit: row.quarterlyNetIncome }));
  const announcements = symbol.endsWith('.NS') ? 'https://www.nseindia.com/companies-listing/corporate-filings-announcements' : 'https://www.bseindia.com/corporates/ann.html';
  return <section id="financials" className="research-section">
    <header><h2>Quarterly results</h2><p>Reported figures and exchange filings.</p></header>
    {latest ? <>
      <p>Quarter ended <strong>{latest.period_end}</strong> · revenue <strong>{compactMoney(latest.quarterlyTotalRevenue)}</strong>{growth != null && ` (${signedPercent(growth)} YoY)`} · net income <strong>{compactMoney(latest.quarterlyNetIncome)}</strong>.</p>
      {chart.filter(row => row.profit != null).length >= 2 && <div className="h-44 min-w-0" aria-label="Quarterly net income chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chart} margin={{ right: 12 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="date" minTickGap={24} tick={{ fontSize: 10 }} />
            <YAxis tickFormatter={compactMoney} width={65} tick={{ fontSize: 11 }} />
            <Tooltip formatter={formatMoney} contentStyle={chartTooltip} cursor={{ fill: 'var(--muted)' }} />
            <Bar dataKey="profit" name="Net income" maxBarSize={32} isAnimationActive={false}>
              {chart.map(row => <Cell key={row.date} fill={row.profit < 0 ? 'var(--negative)' : 'var(--chart-4)'} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>}
      <div className="table-wrap"><table className="data-table">
        <thead><tr><th>Quarter ended</th><th>Revenue</th><th>Net income</th><th>Diluted EPS</th></tr></thead>
        <tbody>{rows.map(row => <tr key={row.period_end}><td>{row.period_end}</td><td>{compactMoney(row.quarterlyTotalRevenue)}</td><td>{compactMoney(row.quarterlyNetIncome)}</td><td>{formatMoney(row.quarterlyDilutedEPS)}</td></tr>)}</tbody>
      </table></div>
      <p className="muted text-xs">{quarters.basis} · Retrieved {stamp(quarters.fetched_at)}{quarters.stale ? ' · Cached' : ''}</p>
    </> : <p className="muted text-sm">The free feed has no quarterly figures for this listing.</p>}
    <div className="flex flex-wrap gap-4 text-sm"><External url={announcements}>Exchange filings</External>{issuerUrl && <External url={issuerUrl}>Company investor reports</External>}</div>
  </section>;
}

function External({ url, children }) {
  return <a className="data-link inline-flex items-center gap-1" href={url} target="_blank" rel="noreferrer">{children}<ArrowUpRight size={13} /></a>;
}

function NewsRows({ items }) {
  return <ul className="news-list">{items.map(item => <li key={item.url}>
    <External url={item.url}>{item.title}</External>
    <p>{item.publisher} · {stamp(item.published_at)}</p>
  </li>)}</ul>;
}

export function AnalystResearch({ analysts, brokerNews, publishedCalls }) {
  const consensus = analysts?.consensus;
  const latest = consensus?.trends.find(item => item.period === '0m');
  const trends = [...(consensus?.trends ?? [])].sort((a, b) => Number.parseInt(a.period) - Number.parseInt(b.period));
  const targets = consensus?.targets;
  return <section id="analysts" className="research-section">
    <header><h2>Analyst ratings & broker research</h2><p>Reported third-party opinions. Coverage and refresh dates vary by stock.</p></header>
    {latest || consensus?.label ? <>
      <div className="analyst-summary"><div><p className="muted text-xs">Consensus</p><strong className="capitalize">{consensus.label?.replaceAll('_', ' ') || 'See rating mix'}</strong>
        {consensus.count != null && <p className="muted text-sm">{consensus.count} analyst ratings</p>}</div>
        <div><p className="muted text-xs">Mean target</p><strong>{formatMoney(targets.targetMeanPrice)}</strong>
          <p className="muted text-sm">Low {formatMoney(targets.targetLowPrice)} · high {formatMoney(targets.targetHighPrice)}</p></div>
      </div>
      {latest && <div className="rating-mix" aria-label="Current analyst rating counts">{ratings.map(([key, label, color]) => <span key={key}><i style={{ background: color }} />{label} <strong>{latest[key]}</strong></span>)}</div>}
      {trends.length > 1 && <div className="h-44 min-w-0" aria-label="Analyst ratings by month">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={trends} margin={{ right: 12 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="period" tickFormatter={value => value === '0m' ? 'Current' : value} tick={{ fontSize: 11 }} />
            <YAxis allowDecimals={false} width={40} tick={{ fontSize: 11 }} />
            <Tooltip contentStyle={chartTooltip} cursor={{ fill: 'var(--muted)' }} />
            {ratings.map(([key, label, color]) => <Bar key={key} dataKey={key} name={label} stackId="ratings" fill={color} maxBarSize={36} isAnimationActive={false} />)}
          </BarChart>
        </ResponsiveContainer>
      </div>}
    </> : <p className="muted text-sm">No analyst consensus was returned for this listing.</p>}
    {analysts && <p className="muted text-xs"><External url={analysts.source_url}>Yahoo Finance analysis</External> · {stamp(analysts.fetched_at)}{analysts.stale ? ' · Cached' : ''}</p>}
    <h3 className="text-sm font-semibold">Named broker rating updates</h3>
    {consensus?.updates.length ? <div className="table-wrap"><table className="data-table">
      <thead><tr><th>Broker</th><th>Rating</th><th>Previous</th><th>Reported</th></tr></thead>
      <tbody>{consensus.updates.map((item, i) => <tr key={i}><td>{item.firm}</td><td>{item.rating}</td><td>{item.previous || '—'}</td><td>{stamp(item.timestamp)}</td></tr>)}</tbody>
    </table></div> : <p className="muted text-sm">The structured feed returned no named broker updates for this listing.</p>}
    {publishedCalls.length > 0 && <>
      <h3 className="text-sm font-semibold">Selected published calls</h3>
      <div className="table-wrap"><table className="data-table">
        <thead><tr><th>Broker</th><th>Rating</th><th>Target</th><th>Date</th><th>Source</th></tr></thead>
        <tbody>{publishedCalls.map(call => <tr key={call.firm + call.date}><td>{call.firm}</td><td>{call.rating}</td>
          <td>{formatMoney(call.target)}</td><td>{call.date}</td><td><External url={call.url}>{call.publisher}</External></td></tr>)}</tbody>
      </table></div>
      <p className="muted text-xs">These dated reports are shown separately from the rolling analyst consensus.</p>
    </>}
    <h3 className="text-sm font-semibold">Public coverage of broker calls</h3>
    {brokerNews?.items.length ? <><NewsRows items={brokerNews.items} /><p className="muted text-xs">Google News search · Retrieved {stamp(brokerNews.fetched_at)}{brokerNews.stale ? ' · Cached' : ''}</p></>
      : <p className="muted text-sm">No matching public coverage was returned.</p>}
  </section>;
}

export function StockNews({ news }) {
  return <section id="headlines" className="research-section">
    <header><h2>Latest headlines</h2><p>Recent public coverage matched to the company name.</p></header>
    {news?.items.length ? <><NewsRows items={news.items} /><p className="muted text-xs">Google News · Retrieved {stamp(news.fetched_at)}{news.stale ? ' · Cached' : ''}</p></>
      : <p className="muted text-sm">No matching headlines were returned.</p>}
  </section>;
}
