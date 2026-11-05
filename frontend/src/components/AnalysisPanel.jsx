import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import FundCard from './FundCard';
import ChartSection from './ChartSection';
import ComparisonTable from './ComparisonTable';
import AiInsightsDrawer from './AiInsightsDrawer';

export default function AnalysisPanel({ comparisonData, benchmarkRate }) {
  const [insightsOpen, setInsightsOpen] = useState(false);
  const funds = Object.entries(comparisonData ?? {}).filter(([code, fund]) => code !== 'chartData' && fund?.metrics);

  if (!funds.length) return <section className="panel">
    <h2 className="section-heading">Rolling returns analysis</h2>
    <p className="muted mt-1 text-sm">Select funds and run a comparison to see performance and risk here.</p>
  </section>;

  const bestCode = funds.reduce((best, entry) => entry[1].metrics.mean > best[1].metrics.mean ? entry : best)[0];
  return <>
    <section className="grid gap-3" aria-labelledby="results-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="results-title" className="section-heading">Comparison results</h2>
        <button type="button" className="workspace-button secondary" onClick={() => setInsightsOpen(true)}><Sparkles size={16} /> AI insights</button>
      </div>
      <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
        {funds.map(([code, fund]) => <FundCard key={code} fundData={fund} isBest={funds.length > 1 && code === bestCode} />)}
      </div>
    </section>
    <ChartSection funds={funds} benchmarkRate={benchmarkRate} />
    <ComparisonTable funds={funds} />
    <AiInsightsDrawer isOpen={insightsOpen} onClose={() => setInsightsOpen(false)} comparisonData={comparisonData} />
  </>;
}
