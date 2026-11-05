import { useState, useEffect } from 'react';
import Sidebar from './Sidebar';
import AnalysisPanel from './AnalysisPanel';
import { getComparison } from '../api';

export default function Dashboard() {
  const [selectedFunds, setSelectedFunds] = useState([{ code: '122639', name: 'Parag Parikh Flexi Cap Fund - Direct Growth' }]);
  const [benchmark, setBenchmark] = useState(0.06);
  const [period, setPeriod] = useState(3);
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!selectedFunds.length) return;
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      const data = await getComparison(selectedFunds.map(fund => fund.code), period, benchmark);
      if (active) {
        setComparison({ data, benchmark });
        setLoading(false);
      }
    }, 350);
    return () => { active = false; clearTimeout(timer); };
  }, [selectedFunds, benchmark, period, refresh]);

  const addFund = fund => setSelectedFunds(current => current.some(item => item.code === fund.code) ? current : [...current, fund]);
  const removeFund = code => setSelectedFunds(current => current.filter(fund => fund.code !== code));

  return <div className="page">
    <header className="page-heading"><p className="eyebrow">MUTUAL FUND RESEARCH</p><h1>Fund Compare</h1><p>Compare rolling returns, volatility, and the frequency of beating a benchmark.</p></header>
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(14rem,17rem)_minmax(0,1fr)]">
      <Sidebar selectedFunds={selectedFunds} onAddFund={addFund} onRemoveFund={removeFund}
        benchmark={benchmark} setBenchmark={setBenchmark} period={period} setPeriod={setPeriod}
        onRunComparison={() => setRefresh(value => value + 1)} />
      <div className="grid min-w-0 gap-4" aria-busy={selectedFunds.length > 0 && loading}>
        {selectedFunds.length > 0 && loading && <p role="status" className="panel muted text-sm">Calculating rolling returns…</p>}
        {selectedFunds.length > 0 && comparison && !comparison.data && !loading && <p role="alert" className="notice error">Fund data could not be loaded. Run the comparison again to retry.</p>}
        <AnalysisPanel comparisonData={selectedFunds.length ? comparison?.data : null} benchmarkRate={comparison?.benchmark} />
      </div>
    </div>
  </div>;
}
