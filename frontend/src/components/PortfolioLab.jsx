import { useId, useState } from 'react';
import { Area, Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { previewRebalance, runBacktest } from '../api';
import {
  explainSavedRun, getDataset, getSavedRun, listSavedRuns, publishDataset, replaySavedRun,
} from '../api';

import MetricTile from './MetricTile';
import { chartTooltip, compactMoney, formatMoney, returnTone, signedPercent } from '../lib/chartFormat';

const inputStyle = 'workspace-input';
const buttonStyle = 'workspace-button';
const strategies = {
  buy_and_hold: 'Buy and hold',
  quarterly: 'Quarterly rebalance',
  drift: 'Rebalance when weights drift',
  moving_average: 'Moving-average rule',
};

function Field({ label, children }) {
  return <label className="grid gap-1 text-sm muted">{label}{children}</label>;
}

function errorMessage(error) {
  const detail = error.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) return detail.map(item => `${item.loc.slice(1).join(' ')} ${item.msg}`.trim()).join(' ');
  return 'Could not reach the portfolio API. Check that the backend is running.';
}

function TradeLog({ trades }) {
  if (!trades.length) return <p>No trades in this result.</p>;
  return <details className="min-w-0">
    <summary className="cursor-pointer">Trade log ({trades.length})</summary>
    <div className="table-wrap mt-3"><table className="data-table">
      <thead><tr>{['Fill date', 'Signal date', 'Symbol', 'Side', 'Shares', 'Price', 'Fee'].map(name => <th key={name} className="p-2">{name}</th>)}</tr></thead>
      <tbody>{trades.map((trade, index) => <tr key={index} className="border-t border-border">
        <td className="p-2">{trade.date ?? 'Preview'}</td><td>{trade.signal_date ?? '—'}</td>
        <td>{trade.symbol}</td><td className="capitalize">{trade.side}</td><td>{trade.shares}</td>
        <td>{formatMoney(trade.price)}</td><td>{formatMoney(trade.fee)}</td>
      </tr>)}</tbody>
    </table></div>
  </details>;
}

function BacktestResult({ response }) {
  const { result, buy_and_hold: baseline } = response;
  const fillId = useId();
  const chart = [];
  let highestClose = 0;
  for (const [index, point] of result.curve.entries()) {
    highestClose = Math.max(highestClose, Number(point.value));
    chart.push({
      ...point, baseline: baseline?.curve[index]?.value,
      drawdown: highestClose > 0 ? (Number(point.value) / highestClose - 1) * 100 : 0,
    });
  }

  function downloadResult() {
    const file = new Blob([JSON.stringify(response, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = `backtest-${response.snapshot_id.slice(0, 12)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <div className="grid gap-4">
    <p className="text-sm muted">{response.data_source} · {result.start_session} through {result.as_of} · engine v{response.engine_version} · <code title={response.snapshot_id}>{response.snapshot_id.slice(0, 12)}</code></p>
    {response.symbols_with_late_coverage.length > 0 && <p className="notice">Available data for {response.symbols_with_late_coverage.join(', ')} starts after the requested date. The simulation starts at the first eligible session shown above.</p>}
    <div className="grid gap-3 sm:grid-cols-3">
      <MetricTile label="Ending value" value={formatMoney(result.ending_value)} tone="accent" />
      <MetricTile label="Total return" value={signedPercent(result.return_pct)} tone={returnTone(result.return_pct)} />
      <MetricTile label="Maximum drawdown" value={`${result.max_drawdown_pct}%`} tone={result.max_drawdown_pct > 0 ? 'negative' : undefined} />
      <MetricTile label="Highest close" value={formatMoney(result.high.value)} detail={result.high.date} />
      <MetricTile label="Lowest close" value={formatMoney(result.low.value)} detail={result.low.date} />
      <MetricTile label="Ending cash" value={formatMoney(result.cash)} />
      {baseline && <MetricTile label="Buy-and-hold ending value" value={formatMoney(baseline.ending_value)} />}
    </div>
    <div className="chart-panel">
      <h3 className="section-heading">Portfolio value</h3>
      <p className="muted text-sm">Daily closing value including uninvested cash.</p>
      <div className="mt-3 h-64 min-w-0" aria-label="Daily portfolio value chart">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chart} margin={{ top: 8, right: 14 }}>
            <defs><linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--chart-1)" stopOpacity=".22" /><stop offset="1" stopColor="var(--chart-1)" stopOpacity=".02" />
            </linearGradient></defs>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis dataKey="date" minTickGap={32} tick={{ fontSize: 11 }} />
            <YAxis width={65} domain={['auto', 'auto']} tickFormatter={compactMoney} tick={{ fontSize: 11 }} />
            <Tooltip formatter={formatMoney} contentStyle={chartTooltip} />
            <Legend />
            <Area name="Strategy" dataKey="value" stroke="var(--chart-1)" strokeWidth={2} fill={`url(#${fillId})`} dot={chart.length === 1} isAnimationActive={false} />
            {baseline && <Line name="Buy and hold" dataKey="baseline" stroke="var(--chart-2)" strokeWidth={2} dot={chart.length === 1} isAnimationActive={false} />}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
    {chart.length > 1 && <div className="chart-panel">
      <h3 className="section-heading">Drawdown from highest close</h3>
      <p className="muted text-sm">Tracks the decline from the highest closing value reached so far. The maximum drawdown metric also considers starting cash.</p>
      <div className="mt-3 h-48 min-w-0" aria-label="Daily drawdown chart">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chart} margin={{ top: 8, right: 14 }}>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis dataKey="date" minTickGap={32} tick={{ fontSize: 11 }} />
            <YAxis width={65} tickFormatter={value => `${value}%`} tick={{ fontSize: 11 }} />
            <Tooltip formatter={signedPercent} contentStyle={chartTooltip} />
            <Area name="Drawdown" dataKey="drawdown" stroke="var(--negative)" fill="var(--negative)" fillOpacity={0.18} baseValue={0} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>}
    <p>Ending holdings: {Object.entries(result.positions).map(([symbol, shares]) => `${symbol} ${shares}`).join(', ')}</p>
    <TradeLog trades={result.trades} />
    <button type="button" className="justify-self-start underline" onClick={downloadResult}>Download result JSON</button>
    {response.run_id && <RunExplanation runId={response.run_id} />}
  </div>;
}

function Backtester({ datasetName, onRunSaved }) {
  const [strategy, setStrategy] = useState('buy_and_hold');
  const [singleTarget, setSingleTarget] = useState('DEMO-EQUITY 100');
  const [basketTargets, setBasketTargets] = useState('DEMO-EQUITY 60, DEMO-BOND 40');
  const [response, setResponse] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    setResponse(null);
    try {
      const targets = {};
      for (const entry of form.get('targets').split(',')) {
        const [symbol, percentage, ...extra] = entry.trim().toUpperCase().split(/\s+/);
        if (!/^[A-Z0-9][A-Z0-9&_.-]{0,24}$/.test(symbol) || !/^\d+(\.\d{1,2})?$/.test(percentage ?? '') || extra.length || Object.hasOwn(targets, symbol)) {
          throw new Error('Use one SYMBOL WEIGHT pair per asset, separated by commas. Weights are percentages.');
        }
        targets[symbol] = Math.round(Number(percentage) * 100);
      }
      const file = form.get('prices');
      if (file.size > 1_000_000) throw new Error('Choose a CSV under 1 MB.');
      setResponse(await runBacktest({
        initial_cash: form.get('cash'), start_date: form.get('start'), end_date: form.get('end') || null,
        strategy, target_bps: targets, fee_bps: form.get('fee'), slippage_bps: form.get('slippage'),
        lookback: form.get('lookback') ?? 20, drift_bps: form.get('drift') ?? 500,
        csv_text: file.name ? await file.text() : null,
        dataset_name: form.has('published') ? datasetName : null,
        save_run: true,
      }));
      onRunSaved();
    } catch (failure) {
      setError(failure.name === 'AxiosError' ? errorMessage(failure) : failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <section id="backtest" className="grid gap-4 panel">
    <h2 className="section-heading">Backtest an investment</h2>
    <p className="text-sm muted">Use synthetic prices or upload a daily CSV with date, symbol, open, and close columns. Optional columns are split_ratio and dividend. Results use the latest eligible close in the data.</p>
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <Field label="Starting cash (₹)"><input className={inputStyle} type="number" name="cash" min="0.01" step="0.01" defaultValue="100000" required /></Field>
      <Field label="Strategy"><select className={inputStyle} value={strategy} onChange={event => setStrategy(event.target.value)}>{Object.entries(strategies).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
      <Field label="Start date"><input className={inputStyle} type="date" name="start" defaultValue="2024-01-01" required /></Field>
      <Field label="End date (optional)"><input className={inputStyle} type="date" name="end" /></Field>
      <Field label="Target weights (symbol and %)"><input className={inputStyle} name="targets" value={strategy === 'moving_average' ? singleTarget : basketTargets} onChange={event => (strategy === 'moving_average' ? setSingleTarget : setBasketTargets)(event.target.value)} required /></Field>
      <Field label="Price CSV (optional)"><input className={inputStyle} type="file" name="prices" accept=".csv,text/csv" /></Field>
      {datasetName && <label className="flex items-center gap-2 sm:col-span-2"><input name="published" type="checkbox" /> Use published dataset {datasetName} (leave the CSV upload empty)</label>}
      <Field label="Fee (basis points per trade)"><input className={inputStyle} name="fee" type="number" min="0" max="1000" defaultValue="10" required /></Field>
      <Field label="Slippage (basis points per trade)"><input className={inputStyle} name="slippage" type="number" min="0" max="1000" defaultValue="5" required /></Field>
      {strategy === 'drift' && <Field label="Drift threshold (basis points)"><input className={inputStyle} name="drift" type="number" min="1" max="10000" defaultValue="500" required /></Field>}
      {strategy === 'moving_average' && <Field label="Moving average lookback (sessions)"><input className={inputStyle} name="lookback" type="number" min="2" max="250" defaultValue="20" required /></Field>}
      <button className={`${buttonStyle} sm:col-span-2 justify-self-start`} disabled={busy}>{busy ? 'Running…' : 'Run backtest'}</button>
    </form>
    {error && <p role="alert" className="notice error">{error}</p>}
    {response && <BacktestResult response={response} />}
  </section>;
}

function Rebalancer() {
  const [response, setResponse] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    setResponse(null);
    try {
      const holdings = form.get('holdings').trim().split(/\r?\n/).map(line => {
        const [symbol, shares, price, weight, ...extra] = line.trim().toUpperCase().split(/\s+/);
        if (!weight || extra.length || !/^\d+(\.\d{1,2})?$/.test(weight)) throw new Error('Enter one SYMBOL SHARES PRICE TARGET% row per holding.');
        return { symbol, shares, price, target_bps: Math.round(Number(weight) * 100) };
      });
      setResponse(await previewRebalance({
        holdings, cash: form.get('cash'), new_cash: form.get('newCash'), fee_bps: form.get('fee'),
        slippage_bps: form.get('slippage'), buy_only: form.has('buyOnly'),
      }));
    } catch (failure) {
      setError(failure.name === 'AxiosError' ? errorMessage(failure) : failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <section id="rebalance" className="grid gap-4 panel">
    <h2 className="section-heading">Preview a rebalance</h2>
    <p className="text-sm muted">Enter current holdings, prices, and target weights. Include new assets with zero shares.</p>
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2"><Field label="Holdings (symbol, shares, price, target %) on separate lines"><textarea className={inputStyle} name="holdings" rows="3" defaultValue={'DEMO-EQUITY 700 100 60\nDEMO-BOND 300 100 40'} required /></Field></div>
      <Field label="Existing cash (₹)"><input className={inputStyle} name="cash" type="number" min="0" step="0.01" defaultValue="0" required /></Field>
      <Field label="New contribution (₹)"><input className={inputStyle} name="newCash" type="number" min="0" step="0.01" defaultValue="0" required /></Field>
      <Field label="Fee (basis points per trade)"><input className={inputStyle} name="fee" type="number" min="0" max="1000" defaultValue="0" required /></Field>
      <Field label="Slippage (basis points per trade)"><input className={inputStyle} name="slippage" type="number" min="0" max="1000" defaultValue="0" required /></Field>
      <label className="flex items-center gap-2"><input name="buyOnly" type="checkbox" /> Buy only, keep current holdings</label>
      <button className={`${buttonStyle} sm:col-span-2 justify-self-start`} disabled={busy}>{busy ? 'Calculating…' : 'Preview trades'}</button>
    </form>
    {error && <p role="alert" className="notice error">{error}</p>}
    {response && <AllocationResult response={response} />}
  </section>;
}

function AllocationResult({ response }) {
  const rows = Object.entries(response.before_weights_pct).map(([symbol, before]) => ({
    symbol, before, after: response.after_weights_pct[symbol],
  }));
  const percentage = value => `${Number(value).toFixed(2)}%`;
  return <div className="grid gap-4">
    <div className="grid gap-3 sm:grid-cols-2">
      <MetricTile label="Remaining cash" value={formatMoney(response.remaining_cash)} tone="accent" />
      <MetricTile label="Estimated fees" value={formatMoney(response.fees)} />
    </div>
    <div className="chart-panel">
      <h3 className="section-heading">Before and after allocation</h3>
      <div style={{ height: Math.max(168, rows.length * 38 + 40) }} aria-label="Portfolio allocation before and after proposed trades">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ top: 8, right: 18 }}>
            <CartesianGrid stroke="var(--border)" horizontal={false} />
            <XAxis type="number" domain={[0, 100]} tickFormatter={value => `${value}%`} tick={{ fontSize: 11 }} />
            <YAxis type="category" dataKey="symbol" width={105} tick={{ fontSize: 10 }} />
            <Tooltip formatter={percentage} contentStyle={chartTooltip} cursor={{ fill: 'var(--muted)' }} />
            <Legend />
            <Bar dataKey="before" name="Before" fill="var(--chart-1)" maxBarSize={12} radius={3} isAnimationActive={false} />
            <Bar dataKey="after" name="After" fill="var(--chart-2)" maxBarSize={12} radius={3} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
    <div className="table-wrap">
      <table className="data-table">
        <thead><tr><th>Asset</th><th>Ending shares</th><th>Before</th><th>After</th></tr></thead>
        <tbody>{rows.map(row => <tr key={row.symbol}><td>{row.symbol}</td><td>{response.positions[row.symbol] ?? '—'}</td><td>{percentage(row.before)}</td><td>{percentage(row.after)}</td></tr>)}</tbody>
      </table>
    </div>
    <TradeLog trades={response.trades} />
  </div>;
}

function DatasetPanel({ onPublished }) {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = form.get('name');
    setBusy(true);
    setError('');
    try {
      const file = form.get('csv');
      let latest;
      if (file.name) {
        if (file.size > 1_000_000) throw new Error('Choose a CSV under 1 MB.');
        latest = await publishDataset(name, { csv_text: await file.text(), revision: Number(form.get('revision')) });
      } else {
        latest = await getDataset(name);
      }
      setStatus({ ...latest, name });
      onPublished(name);
    } catch (failure) {
      setError(failure.name === 'AxiosError' ? errorMessage(failure) : failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <section id="datasets" className="grid gap-4 panel">
    <h2 className="section-heading">Market datasets</h2>
    <p className="text-sm muted">Publish a complete CSV or reopen a dataset by name. A failed import preserves the previous published version. Each saved backtest keeps its original input.</p>
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <Field label="Dataset name"><input className={inputStyle} name="name" pattern="[a-z][a-z0-9-]{0,47}" defaultValue="my-prices" required /></Field>
      <Field label="Revision for same-date corrections"><input className={inputStyle} type="number" name="revision" min="1" max="1000000" defaultValue="1" required /></Field>
      <Field label="Complete CSV (leave empty to reopen)"><input className={inputStyle} name="csv" type="file" accept=".csv,text/csv" /></Field>
      <button className={buttonStyle + ' self-end justify-self-start'} disabled={busy}>{busy ? 'Checking…' : 'Publish or reopen'}</button>
    </form>
    {error && <p role="alert" className="notice error">{error}</p>}
    {status && <p>{status.name} available through {status.as_of} · {status.sessions} sessions · {status.symbols.join(', ')}{status.duplicate ? ' · Already published' : ''}</p>}
  </section>;
}

function RunExplanation({ runId }) {
  const [response, setResponse] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const question = new FormData(event.currentTarget).get('question');
    setBusy(true);
    setError('');
    setResponse(null);
    try {
      setResponse(await explainSavedRun(runId, question));
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }
  return <div className="grid gap-3 border-t border-border pt-4">
    <h3 className="font-semibold">Explain this run</h3>
    <form onSubmit={submit} className="flex flex-wrap gap-2">
      <input aria-label="Question about this run" className={inputStyle + ' min-w-0 flex-1'} name="question" minLength="3" maxLength="1000" defaultValue="Why did this run leave cash uninvested?" required />
      <button className={buttonStyle} disabled={busy}>{busy ? 'Finding evidence…' : 'Ask'}</button>
    </form>
    {error && <p role="alert" className="notice error">{error}</p>}
    {response && <div className="grid gap-3">
      {response.answer ? <p className="whitespace-pre-wrap">{response.answer}</p> : <p className="notice">{response.reason}</p>}
      <p className="text-sm muted">{response.retrieval_method} retrieval · {response.mode === 'verified_quotes' ? 'Evidence quotes selected locally and verified against sources' : 'Retrieved evidence'}</p>
      {response.sources.map(source => <details key={source.id} className="rounded border border-border p-3">
        <summary className="cursor-pointer">[{source.id}] {source.title}</summary>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm muted">{source.text}</p>
      </details>)}
    </div>}
  </div>;
}

function SavedRuns({ refreshKey }) {
  const [page, setPage] = useState({ items: [], next_cursor: null });
  const [response, setResponse] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadedKey, setLoadedKey] = useState(null);

  async function load(cursor = null) {
    setBusy(true);
    setError('');
    try {
      setPage(await listSavedRuns(cursor));
      setLoadedKey(refreshKey);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }
  async function view(id, replay = false) {
    setBusy(true);
    setError('');
    try {
      const run = await (replay ? replaySavedRun(id) : getSavedRun(id));
      setResponse({ ...run, run_id: id });
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }
  return <section id="saved-runs" className="grid gap-4 panel">
    <h2 className="section-heading">Saved runs</h2>
    <p className="text-sm muted">Keep this browser's workspace cookie to reopen saved runs. Access expires after 30 days.</p>
    <button className={buttonStyle + ' justify-self-start'} onClick={() => load()} disabled={busy}>Refresh history{loadedKey !== refreshKey ? ' · New results available' : ''}</button>
    {error && <p role="alert" className="notice error">{error}</p>}
    {page.items.map(run => <div key={run.id} className="flex flex-wrap items-center gap-3 border-t border-border pt-3">
      <span>{strategies[run.strategy]} · {new Date(run.created_at / 1e6).toLocaleString()}</span>
      <button className="underline" onClick={() => view(run.id)} disabled={busy}>Open</button>
      <button className="underline" onClick={() => view(run.id, true)} disabled={busy}>Replay original inputs</button>
    </div>)}
    {page.next_cursor !== null && <button className="justify-self-start underline" onClick={() => load(page.next_cursor)} disabled={busy}>Next page</button>}
    {response && <BacktestResult key={response.run_id} response={response} />}
  </section>;
}

export default function PortfolioLab() {
  const [datasetName, setDatasetName] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  return <div className="page">
    <header className="page-heading"><p className="eyebrow">STRATEGY RESEARCH</p><h1>Portfolio Lab</h1><p>Run a historical simulation, revisit saved results, and preview a rebalance.</p></header>
    <nav aria-label="Portfolio Lab sections" className="section-nav">
      <a href="#backtest">Backtest</a><a href="#rebalance">Rebalance</a><a href="#datasets">Datasets</a><a href="#saved-runs">Saved runs</a>
    </nav>
    <Backtester datasetName={datasetName} onRunSaved={() => setRefreshKey(value => value + 1)} />
    <Rebalancer />
    <DatasetPanel onPublished={setDatasetName} />
    <SavedRuns refreshKey={refreshKey} />
  </div>;
}
