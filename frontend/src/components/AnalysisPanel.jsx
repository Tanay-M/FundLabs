import { useMemo, useState } from 'react';
import FundCard from './FundCard';
import ChartSection from './ChartSection';
import ComparisonTable from './ComparisonTable';
import AiInsightsDrawer from './AiInsightsDrawer';
import { Sparkles } from 'lucide-react';

const CHART_COLORS = [
    "#D4AF37", // Gold
    "#F5E6A3", // Champagne
    "#22c55e", // Emerald
    "#2196F3", // Blue
    "#FF9800", // Orange
];

export default function AnalysisPanel({ comparisonData, benchmarkRate }) {
    if (!comparisonData) {
        return (
            <div className="h-full flex flex-col items-center justify-center space-y-4 text-[#888] animate-in fade-in duration-500">
                <div className="p-5 bg-[rgba(212,175,55,0.05)] rounded-full shadow-[0_0_40px_rgba(212,175,55,0.1)] border border-[rgba(212,175,55,0.2)]">
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={1.5}
                        stroke="var(--gold)"
                        className="w-16 h-16 opacity-80"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125Z"
                        />
                    </svg>
                </div>
                <div className="text-center">
                    <h3 className="text-2xl font-serif text-white tracking-wide">No Analysis Running</h3>
                    <p className="max-w-xs mx-auto text-sm text-[#888] mt-2 font-sans">Select funds from the sidebar and click "Analyse" to generate insights.</p>
                </div>
            </div>
        );
    }

    const { chartData, bestFundCode } = useMemo(() => {
        if (!comparisonData) return { chartData: [], bestFundCode: null };

        const funds = Object.keys(comparisonData).filter(k => k !== 'chartData');
        const dateMap = new Map();
        
        let maxMean = -Infinity;
        let bestFund = null;

        funds.forEach(fundCode => {
            const fund = comparisonData[fundCode];
            
            if (fund.metrics?.mean > maxMean) {
                maxMean = fund.metrics.mean;
                bestFund = fundCode;
            }

            if (fund.series_data) {
                fund.series_data.forEach(point => {
                    const date = point.date; 
                    if (!dateMap.has(date)) {
                        dateMap.set(date, { date, benchmark: benchmarkRate });
                    }
                    const entry = dateMap.get(date);
                    entry[fundCode] = point.rolling_return;
                });
            }
        });

        const sortedData = Array.from(dateMap.values()).sort((a, b) => new Date(a.date) - new Date(b.date));
        return { chartData: sortedData, bestFundCode: bestFund };
    }, [comparisonData, benchmarkRate]);

    const [isAiDrawerOpen, setIsAiDrawerOpen] = useState(false);
    const bestFundData = bestFundCode ? comparisonData[bestFundCode] : null;

    return (
        <div className="p-8 space-y-12 h-full overflow-y-auto animate-in fade-in duration-500 pb-20 scrollbar-thin scrollbar-thumb-[var(--gold)] scrollbar-track-[#0a0a0a]">
            
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 border-b border-[var(--gold)]/20 pb-4">
                <div className="space-y-1">
                    <h2 className="text-3xl font-serif text-white tracking-wide">Analysis Results</h2>
                    <p className="text-sm font-sans text-gray-400">Comparing selected funds over a rolling period constraints.</p>
                </div>
                {bestFundData && (
                    <button 
                        onClick={() => setIsAiDrawerOpen(true)}
                        className="flex items-center gap-2 px-5 py-2.5 bg-[var(--gold)]/10 hover:bg-[var(--gold)]/20 border border-[var(--gold)]/50 text-[var(--gold)] rounded-full transition-all duration-300 font-sans shadow-[0_0_15px_rgba(212,175,55,0.15)] hover:shadow-[0_0_25px_rgba(212,175,55,0.3)] hover:-translate-y-0.5 group"
                    >
                        <Sparkles className="w-4 h-4 group-hover:scale-110 transition-transform" />
                        <span className="font-semibold text-sm tracking-wide">Generate AI Insights</span>
                    </button>
                )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {Object.keys(comparisonData || {}).filter(k => k !== 'chartData').map((fundCode, idx) => (
                    <FundCard
                        key={fundCode}
                        fundData={comparisonData[fundCode]}
                        isBest={fundCode === bestFundCode}
                        index={idx}
                    />
                ))}
            </div>

            <ChartSection 
                chartData={chartData} 
                comparisonData={comparisonData} 
                benchmarkRate={benchmarkRate} 
                chartColors={CHART_COLORS} 
            />

            <ComparisonTable comparisonData={comparisonData} />

            <AiInsightsDrawer 
                isOpen={isAiDrawerOpen}
                onClose={() => setIsAiDrawerOpen(false)}
                comparisonData={comparisonData}
            />
            
        </div>
    );
}
