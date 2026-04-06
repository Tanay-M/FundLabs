import { useState, useEffect } from 'react';
import Sidebar from './Sidebar';
import AnalysisPanel from './AnalysisPanel';
import { getComparison } from '../api';

export default function Dashboard() {
  const [selectedFunds, setSelectedFunds] = useState([]);
  const [benchmark, setBenchmark] = useState(0.06);
  const [period, setPeriod] = useState(3.0);
  const [comparisonData, setComparisonData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setSelectedFunds([{ code: "122639", name: "Parag Parikh Flexi Cap Fund - Direct Growth" }]);
  }, []);

  const runComparison = async () => {
    if (selectedFunds.length === 0) {
      setComparisonData(null);
      return;
    }
    setLoading(true);
    const codes = selectedFunds.map(f => f.code);
    const data = await getComparison(codes, period, benchmark);
    setComparisonData(data);
    setLoading(false);
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (selectedFunds.length > 0) {
        runComparison();
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [selectedFunds, benchmark, period]);

  const addFund = (fund) => {
    if (!selectedFunds.find(f => f.code === fund.code)) {
      setSelectedFunds([...selectedFunds, fund]);
    }
  };

  const removeFund = (code) => {
    setSelectedFunds(selectedFunds.filter(f => f.code !== code));
  };

  return (
    <div className="flex flex-1 h-full w-full overflow-hidden absolute inset-0">
      {/* Left Sidebar */}
      <Sidebar
        selectedFunds={selectedFunds}
        onAddFund={addFund}
        onRemoveFund={removeFund}
        benchmark={benchmark}
        setBenchmark={setBenchmark}
        period={period}
        setPeriod={setPeriod}
        onRunComparison={runComparison}
      />

      {/* Main Content Area */}
      <div className="flex-1 ml-80 h-full overflow-hidden relative bg-background">
        {loading && (
          <div className="absolute top-4 right-4 z-50">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-t-transparent border-[var(--gold)]"></div>
          </div>
        )}

        <AnalysisPanel
          comparisonData={comparisonData}
          benchmarkRate={benchmark}
        />
      </div>
    </div>
  );
}
