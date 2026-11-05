import { returnTone, signedPercent } from '../lib/chartFormat';

const percent = value => value == null ? 'Unavailable' : `${(value * 100).toFixed(2)}%`;

export default function FundCard({ fundData, isBest }) {
  const { metrics, probabilities } = fundData;
  const tone = returnTone(metrics.mean);
  return <article className="panel grid gap-3">
    {isBest && <p className="eyebrow">HIGHEST MEAN RETURN</p>}
    <h3 className="text-sm font-semibold">{fundData.name}</h3>
    <div data-tone={tone}><p className="metric-value">{signedPercent(metrics.mean * 100)}</p><p className="muted text-xs">Mean rolling return</p></div>
    <dl className="grid grid-cols-2 gap-3 border-t border-border pt-3 text-sm">
      <div><dt className="muted text-xs">Probability of loss</dt><dd>{percent(probabilities?.negative)}</dd></div>
      <div><dt className="muted text-xs">Beat benchmark</dt><dd>{percent(probabilities?.beat_benchmark)}</dd></div>
      <div><dt className="muted text-xs">Minimum return</dt><dd className={metrics.min < 0 ? 'loss' : metrics.min > 0 ? 'gain' : ''}>{signedPercent(metrics.min * 100)}</dd></div>
      <div><dt className="muted text-xs">Volatility</dt><dd>{percent(metrics.std_dev)}</dd></div>
    </dl>
  </article>;
}
