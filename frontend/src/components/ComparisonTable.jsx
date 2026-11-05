import { signedPercent } from '../lib/chartFormat';

export default function ComparisonTable({ funds }) {
  return <section className="panel grid gap-3">
    <h3 className="section-heading">Fund statistics</h3>
    <div className="table-wrap">
      <table className="data-table">
        <thead><tr><th>Fund name</th><th>Mean return</th><th>Minimum</th><th>Maximum</th><th>Volatility</th></tr></thead>
        <tbody>{funds.map(([code, { name, metrics }]) => <tr key={code}>
          <td>{name}</td>
          {[metrics.mean, metrics.min, metrics.max].map((value, index) => <td key={index} className={value < 0 ? 'loss' : value > 0 ? 'gain' : ''}>{signedPercent(value * 100)}</td>)}
          <td>{(metrics.std_dev * 100).toFixed(2)}%</td>
        </tr>)}</tbody>
      </table>
    </div>
  </section>;
}
