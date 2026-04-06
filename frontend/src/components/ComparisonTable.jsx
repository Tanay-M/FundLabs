import React from "react";
import { cn } from "@/lib/utils";

export default function ComparisonTable({ comparisonData }) {
    if (!comparisonData) return null;

    const funds = Object.keys(comparisonData).filter(k => k !== 'chartData');
    if (funds.length === 0) return null;

    const fmt = (num) => `${(num * 100).toFixed(2)}%`;

    const getReturnColor = (val) => {
        if (val < 0) return "text-[var(--negative)] drop-shadow-[0_0_8px_rgba(239,68,68,0.4)]";
        if (val > 0) return "text-[var(--positive)] drop-shadow-[0_0_8px_rgba(34,197,94,0.4)]";
        return "text-[#B0B0B0]";
    };

    return (
        <div className="w-full mt-8 fade-up delay-400 overflow-x-auto rounded-[12px] border border-[rgba(212,175,55,0.2)]">
            <table className="w-full text-left bg-[#111111] border-collapse">
                <thead className="bg-[rgba(212,175,55,0.15)] sticky top-0 z-10 backdrop-blur-md">
                    <tr>
                        <th className="p-4 text-[var(--gold)] font-serif font-bold tracking-wide border-b border-[var(--gold)]/30">Fund Name</th>
                        <th className="p-4 text-[var(--gold)] font-serif font-bold tracking-wide border-b border-[var(--gold)]/30">Mean Return</th>
                        <th className="p-4 text-[var(--gold)] font-serif font-bold tracking-wide border-b border-[var(--gold)]/30">Min Return</th>
                        <th className="p-4 text-[var(--gold)] font-serif font-bold tracking-wide border-b border-[var(--gold)]/30">Max Return</th>
                        <th className="p-4 text-[var(--gold)] font-serif font-bold tracking-wide border-b border-[var(--gold)]/30">Volatility</th>
                    </tr>
                </thead>
                <tbody className="font-mono text-[14px]">
                    {funds.map((fundCode, idx) => {
                        const fund = comparisonData[fundCode];
                        const rowBg = idx % 2 === 0 ? "bg-[#111111]" : "bg-[#141414]";
                        return (
                            <tr 
                              key={fundCode}
                              className={cn(
                                  rowBg,
                                  "hover:bg-[#1f1a0e] transition-colors duration-300 border-b border-[rgba(212,175,55,0.1)] last:border-0 group relative"
                              )}
                            >
                                {/* Hover border left effect handled using a pseudo element or border */}
                                <td className="p-4 font-sans text-white border-l-[3px] border-transparent group-hover:border-[var(--gold)] transition-colors">
                                    {fund.name}
                                </td>
                                <td className={cn("p-4 font-bold", getReturnColor(fund.metrics?.mean))}>
                                    {fmt(fund.metrics?.mean)}
                                </td>
                                <td className={cn("p-4 font-bold", getReturnColor(fund.metrics?.min))}>
                                    {fmt(fund.metrics?.min)}
                                </td>
                                <td className={cn("p-4 font-bold", getReturnColor(fund.metrics?.max))}>
                                    {fmt(fund.metrics?.max)}
                                </td>
                                <td className="p-4 text-white drop-shadow-md">
                                    {fmt(fund.metrics?.std_dev)}
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}
