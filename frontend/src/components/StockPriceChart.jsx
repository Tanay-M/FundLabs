import { useId, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { chartTooltip, compactMoney, formatMoney, signedPercent } from '../lib/chartFormat';

const windows = [['1M', 21], ['3M', 63], ['6M', 126], ['1Y', 252]];
const volumeLabel = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 });

export default function StockPriceChart({ daily, compact = false }) {
  const fill = useId();
  const [range, setRange] = useState('3M');
  const bars = daily.slice(-windows.find(([label]) => label === range)[1]);
  const change = bars.length > 1 ? (bars.at(-1).close / bars[0].close - 1) * 100 : null;
  const high = bars.length ? Math.max(...bars.map(row => row.close)) : null;
  const low = bars.length ? Math.min(...bars.map(row => row.close)) : null;
  let peak = 0;
  let drawdown = 0;
  for (const { close } of bars) {
    peak = Math.max(peak, close);
    drawdown = Math.min(drawdown, (close / peak - 1) * 100);
  }
  const color = change < 0 ? 'var(--negative)' : 'var(--positive)';
  const duration = compact ? 'h-36' : 'h-72';
  const showVolume = !compact && bars.some(row => row.volume != null);
  if (!bars.length) return <p className="muted text-sm">No completed daily sessions are available yet.</p>;

  return <div className="grid min-w-0 gap-3">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="section-heading">Price history</h2><p className="muted text-xs">Daily close · split-adjusted</p></div>
      <div className="range-switch" aria-label="Price chart window">
        {windows.map(([label]) => <button type="button" key={label} aria-pressed={range === label} onClick={() => setRange(label)}>{label}</button>)}
      </div>
    </div>
    <div className={duration + ' min-w-0'} aria-label="Closing price history">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={bars} margin={{ top: 9, right: 10, left: 0 }}>
          <defs><linearGradient id={fill} x2="0" y2="1"><stop stopColor={color} stopOpacity=".24" /><stop offset="1" stopColor={color} stopOpacity=".015" /></linearGradient></defs>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="2 5" />
          <XAxis dataKey="date" hide={showVolume} minTickGap={30} tick={{ fontSize: 11 }} />
          <YAxis orientation="right" width={58} domain={['auto', 'auto']} tickFormatter={compactMoney} tick={{ fontSize: 11 }} />
          <Tooltip formatter={formatMoney} contentStyle={chartTooltip} />
          <Area dataKey="close" name="Close" stroke={color} strokeWidth={2} fill={`url(#${fill})`} dot={bars.length === 1} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
    {showVolume && <div className="h-24 min-w-0" aria-label="Daily share volume">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={bars} margin={{ right: 10, top: 4 }}>
          <XAxis dataKey="date" minTickGap={30} tick={{ fontSize: 11 }} />
          <YAxis orientation="right" width={58} tickFormatter={value => volumeLabel.format(value)} tick={{ fontSize: 11 }} />
          <Tooltip formatter={value => Number(value).toLocaleString('en-IN')} contentStyle={chartTooltip} cursor={{ fill: 'var(--muted)' }} />
          <Bar dataKey="volume" name="Shares traded" fill="var(--chart-4)" fillOpacity={.6} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>}
    <dl className="price-strip">
      <div><dt>Window return</dt><dd className={change < 0 ? 'loss' : change > 0 ? 'gain' : ''}>{signedPercent(change)}</dd></div>
      <div><dt>Closing low</dt><dd>{formatMoney(low)}</dd></div>
      <div><dt>Closing high</dt><dd>{formatMoney(high)}</dd></div>
      {!compact && <div><dt>Max drawdown</dt><dd className={drawdown < 0 ? 'loss' : ''}>{signedPercent(drawdown)}</dd></div>}
    </dl>
  </div>;
}
