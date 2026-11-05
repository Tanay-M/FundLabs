import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { chartTooltip, signedPercent } from '../lib/chartFormat';

export default function ChartSection({ funds, benchmarkRate }) {
  const sessions = new Map();
  for (const [code, fund] of funds) {
    for (const point of fund.series_data ?? []) {
      if (!sessions.has(point.date)) sessions.set(point.date, { date: point.date, benchmark: benchmarkRate * 100 });
      sessions.get(point.date)[code] = point.rolling_return * 100;
    }
  }
  const chartData = [...sessions.values()].sort((a, b) => a.date.localeCompare(b.date));
  if (!chartData.length) return null;

  return <section className="panel">
    <h3 className="section-heading">Rolling returns</h3>
    <p className="muted text-sm">Annualized returns for each rolling window.</p>
    <div className="mt-3 h-80 min-w-0" aria-label="Mutual fund rolling returns chart">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 12, right: 15 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="date" minTickGap={36} tick={{ fontSize: 11 }} />
          <YAxis width={48} tickFormatter={value => `${value}%`} tick={{ fontSize: 11 }} />
          <Tooltip formatter={signedPercent} contentStyle={chartTooltip} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          {funds.map(([code, fund], index) => <Line key={code} name={fund.name} dataKey={code} stroke={`var(--chart-${index % 5 + 1})`} strokeWidth={2} dot={chartData.length === 1} isAnimationActive={false} />)}
          <Line name={`Benchmark ${(benchmarkRate * 100).toFixed(1)}%`} dataKey="benchmark" stroke="var(--muted-foreground)" strokeDasharray="5 4" dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  </section>;
}
