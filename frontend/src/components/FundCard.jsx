import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export default function FundCard({ fundData, isBest, index = 0 }) {
    if (!fundData) return null;

    const fmt = (num) => `${(num * 100).toFixed(2)}%`;

    const getProbColor = (val, type) => {
        if (type === 'loss') {
            return val > 0.3 ? "text-[var(--negative)] shadow-[var(--negative)]" : "text-[var(--positive)] drop-shadow-[0_0_8px_rgba(34,197,94,0.4)]";
        }
        if (type === 'beat') {
            return val > 0.6 ? "text-[var(--positive)] drop-shadow-[0_0_8px_rgba(34,197,94,0.4)]" : "text-[var(--gold-champagne)]";
        }
        return "text-[#FFFFFF]";
    };

    return (
        <Card 
          className={cn(
            "overflow-hidden transition-all duration-300 bg-[#1a1a1a] rounded-[12px] group fade-up hover:-translate-y-1 hover:shadow-[0_8px_32px_rgba(212,175,55,0.15)]",
             isBest 
               ? "border border-[var(--gold)] shadow-[0_0_15px_rgba(212,175,55,0.2)]" 
               : "border border-[rgba(212,175,55,0.2)]"
          )}
          style={{ animationDelay: `${index * 100}ms` }}
        >
            <CardHeader className="bg-[#141414]/50 pb-4 border-b border-[rgba(212,175,55,0.1)] relative overflow-hidden">
                {isBest && (
                   <div className="absolute top-0 right-0 gold-sweep-bg text-black font-sans text-[10px] font-bold px-3 py-1 rounded-bl-xl tracking-widest uppercase shadow-md">
                      Top Performer
                   </div>
                )}
                <CardTitle className="text-sm font-semibold text-[var(--gold-dark)] uppercase tracking-wider h-10 truncate whitespace-normal leading-tight group-hover:text-[var(--gold)] transition-colors duration-300 font-sans">
                    {fundData.name}
                </CardTitle>
                <div className="text-3xl font-bold mt-2 text-white font-mono drop-shadow-md">
                    {fmt(fundData.metrics?.mean)} 
                    <span className="text-xs font-normal text-[#888] font-sans ml-2 tracking-wide uppercase">Mean Return</span>
                </div>
            </CardHeader>
            <CardContent className="p-0">
                <div className="grid grid-cols-2 divide-x divide-y divide-[rgba(212,175,55,0.1)] bg-[#1a1a1a]">
                    <div className="p-4 flex flex-col gap-1.5 hover:bg-[rgba(212,175,55,0.05)] transition-colors duration-300">
                        <span className="text-[11px] uppercase tracking-wider text-[#888] font-sans font-medium">Prob. of Loss</span>
                        <span className={cn("text-lg font-bold font-mono", getProbColor(fundData.probabilities?.negative, 'loss'))}>
                            {fmt(fundData.probabilities?.negative)}
                        </span>
                    </div>
                    <div className="p-4 flex flex-col gap-1.5 hover:bg-[rgba(212,175,55,0.05)] transition-colors duration-300">
                        <span className="text-[11px] uppercase tracking-wider text-[#888] font-sans font-medium">Beat Benchmark</span>
                        <span className={cn("text-lg font-bold font-mono", getProbColor(fundData.probabilities?.beat_benchmark, 'beat'))}>
                            {fmt(fundData.probabilities?.beat_benchmark)}
                        </span>
                    </div>
                    <div className="p-4 flex flex-col gap-1.5 hover:bg-[rgba(212,175,55,0.05)] transition-colors duration-300">
                        <span className="text-[11px] uppercase tracking-wider text-[#888] font-sans font-medium">Min Return</span>
                        <span className="text-lg font-bold text-[var(--negative)] drop-shadow-[0_0_8px_rgba(239,68,68,0.4)] font-mono">
                            {fmt(fundData.metrics?.min)}
                        </span>
                    </div>
                    <div className="p-4 flex flex-col gap-1.5 hover:bg-[rgba(212,175,55,0.05)] transition-colors duration-300">
                        <span className="text-[11px] uppercase tracking-wider text-[#888] font-sans font-medium">Volatility (Std Dev)</span>
                        <span className="text-lg font-bold text-white font-mono">
                            {fmt(fundData.metrics?.std_dev)}
                        </span>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
