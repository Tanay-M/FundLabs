export default function MetricTile({ label, value, detail, tone }) {
  return <div className="metric-tile" data-tone={tone}>
    <p className="muted text-sm">{label}</p>
    <p className="metric-value mt-1">{value}</p>
    {detail && <p className="muted mt-1 text-xs">{detail}</p>}
  </div>;
}
