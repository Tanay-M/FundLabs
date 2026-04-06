import { useState, useEffect } from "react";
import { Search, X, PlusCircle, LayoutList, Settings2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { searchFunds } from "../api";

const useDebounce = (value, delay) => {
    const [debouncedValue, setDebouncedValue] = useState(value);
    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedValue(value);
        }, delay);
        return () => clearTimeout(handler);
    }, [value, delay]);
    return debouncedValue;
};

export default function Sidebar({
    selectedFunds,
    onAddFund,
    onRemoveFund,
    benchmark,
    setBenchmark,
    period,
    setPeriod,
    onRunComparison
}) {
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState([]);
    const [isSearching, setIsSearching] = useState(false);
    const debouncedSearchTerm = useDebounce(searchQuery, 300);

    useEffect(() => {
        const fetchFunds = async () => {
            if (debouncedSearchTerm.length < 3) {
                setSearchResults([]);
                return;
            }
            setIsSearching(true);
            const results = await searchFunds(debouncedSearchTerm);
            setSearchResults(results);
            setIsSearching(false);
        };
        fetchFunds();
    }, [debouncedSearchTerm]);

    const handleAddFund = (fund) => {
        onAddFund(fund);
        setSearchQuery("");
        setSearchResults([]);
    };

    return (
        <aside className="w-80 border-r border-[rgba(212,175,55,0.2)] bg-[#111111] flex flex-col h-full relative z-30 shadow-2xl transition-colors duration-300">
            <div className="flex-1 overflow-y-auto py-6 px-5 space-y-8 scrollbar-thin">
                
                {/* Add Funds Section */}
                <section className="space-y-4">
                    <div className="flex items-center gap-2 mb-4 pb-2 border-b border-[rgba(212,175,55,0.15)]">
                        <PlusCircle className="h-4 w-4 text-[var(--gold)]" />
                        <h2 className="text-sm font-bold uppercase tracking-widest text-[#B0B0B0] font-sans">
                            Add Funds
                        </h2>
                    </div>
                    <div>
                        <div className="relative group">
                            <Search className="absolute left-3 top-3 h-4 w-4 text-[#888] group-focus-within:text-[var(--gold)] transition-colors" />
                            <Input
                                type="search"
                                placeholder="Search by name..."
                                className="pl-10 bg-[#0a0a0a] border-[rgba(212,175,55,0.2)] rounded-full focus-visible:ring-0 focus-visible:border-[var(--gold)] focus-visible:shadow-[0_0_12px_rgba(212,175,55,0.4)] transition-all duration-300 h-10 text-white font-sans"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                            {searchResults.length > 0 && searchQuery && (
                                <div className="absolute top-full left-0 right-0 mt-2 bg-[#141414] border border-[var(--gold)]/30 rounded-[12px] shadow-[0_8px_30px_rgba(0,0,0,0.8)] z-50 max-h-[300px] overflow-y-auto animate-in fade-in slide-in-from-top-2">
                                    {searchResults.map((fund) => (
                                        <button
                                            key={fund.code}
                                            onClick={() => handleAddFund(fund)}
                                            className="w-full text-left px-4 py-3 text-sm hover:bg-[#1a1a1a] hover:text-[var(--gold)] text-white transition-colors flex items-center justify-between group/btn border-b border-border/10 last:border-0 font-sans"
                                        >
                                            <span className="truncate pr-2">{fund.name}</span>
                                            <PlusCircle className="h-4 w-4 opacity-0 group-hover/btn:opacity-100 transition-opacity text-[var(--gold)]" />
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </section>

                {/* Selected Funds Section */}
                <section className="space-y-4">
                     <div className="flex items-center gap-2 mb-4 pb-2 border-b border-[rgba(212,175,55,0.15)]">
                        <LayoutList className="h-4 w-4 text-[var(--gold)]" />
                        <h2 className="text-sm font-bold uppercase tracking-widest text-[#B0B0B0] font-sans">
                            Selected Funds ({selectedFunds.length})
                        </h2>
                    </div>
                    <div className="flex flex-col gap-2">
                        {selectedFunds.length === 0 ? (
                            <div className="text-sm text-[#888] italic bg-[#0a0a0a]/50 p-4 rounded-xl border border-dashed border-[rgba(212,175,55,0.2)] text-center font-sans">
                                No funds selected for comparison.
                            </div>
                        ) : (
                            selectedFunds.map((fund) => (
                                <Badge
                                    key={fund.code}
                                    variant="outline"
                                    className="flex items-center justify-between py-2 px-3 text-xs bg-[#0a0a0a] border-[rgba(212,175,55,0.2)] hover:bg-[#141414] hover:border-[var(--gold)] hover:shadow-[0_0_12px_rgba(212,175,55,0.2)] transition-all duration-300 group font-sans text-white font-normal rounded-xl"
                                >
                                    <span className="truncate">{fund.name}</span>
                                    <button
                                        onClick={() => onRemoveFund(fund.code)}
                                        className="hover:bg-red-500/20 hover:text-red-400 text-[#888] rounded-full p-1 transition-colors ml-2"
                                    >
                                        <X className="h-3 w-3" />
                                    </button>
                                </Badge>
                            ))
                        )}
                    </div>
                </section>

                {/* Settings Section */}
                <section className="space-y-6">
                    <div className="flex items-center gap-2 mb-4 pb-2 border-b border-[rgba(212,175,55,0.15)]">
                        <Settings2 className="h-4 w-4 text-[var(--gold)]" />
                        <h2 className="text-sm font-bold uppercase tracking-widest text-[#B0B0B0] font-sans">
                            Analysis Settings
                        </h2>
                    </div>

                    <div className="space-y-4 p-4 rounded-xl bg-[#0a0a0a] border border-[rgba(212,175,55,0.15)] focus-within:border-[var(--gold)] focus-within:shadow-[0_0_12px_rgba(212,175,55,0.2)] transition-all duration-300">
                        <div className="flex items-center justify-between">
                            <Label className="text-sm font-medium text-white font-sans">Time Period</Label>
                            <span className="text-xs font-mono text-[var(--gold-bright)] bg-[#141414] px-2 py-1 rounded-md border border-[rgba(212,175,55,0.3)] shadow-[0_0_8px_rgba(212,175,55,0.1)]">
                                {period} Years
                            </span>
                        </div>
                        <Slider
                            value={[period]}
                            onValueChange={(vals) => setPeriod(vals[0])}
                            min={1}
                            max={10}
                            step={1}
                            className="py-2 cursor-pointer [&_[role=slider]]:border-[var(--gold)] [&_[role=slider]]:bg-black [&_[role=slider]]:hover:shadow-[0_0_12px_rgba(212,175,55,0.6)] transition-all"
                        />
                        <div className="flex justify-between text-[10px] text-[#888] font-mono px-1">
                            <span>1Y</span>
                            <span>5Y</span>
                            <span>10Y</span>
                        </div>
                    </div>

                    <div className="space-y-4 p-4 rounded-xl bg-[#0a0a0a] border border-[rgba(212,175,55,0.15)] focus-within:border-[var(--gold)] focus-within:shadow-[0_0_12px_rgba(212,175,55,0.2)] transition-all duration-300">
                        <div className="flex items-center justify-between">
                            <Label className="text-sm font-medium text-white font-sans flex items-center gap-2">
                                Benchmark Rate
                            </Label>
                            <span className="text-xs font-mono text-[var(--gold-bright)] bg-[#141414] px-2 py-1 rounded-md border border-[rgba(212,175,55,0.3)] shadow-[0_0_8px_rgba(212,175,55,0.1)]">
                                {(benchmark * 100).toFixed(1)}%
                            </span>
                        </div>
                        <Slider
                            value={[benchmark * 100]}
                            onValueChange={(vals) => setBenchmark(vals[0] / 100)}
                            min={1}
                            max={15}
                            step={0.5}
                            className="py-2 cursor-pointer [&_[role=slider]]:border-[var(--gold)] [&_[role=slider]]:bg-black [&_[role=slider]]:hover:shadow-[0_0_12px_rgba(212,175,55,0.6)] transition-all"
                        />
                        <div className="flex justify-between text-[10px] text-[#888] font-mono px-1">
                            <span>1%</span>
                            <span>8%</span>
                            <span>15%</span>
                        </div>
                    </div>
                </section>
            </div>

            <div className="p-5 border-t border-[rgba(212,175,55,0.2)] bg-[#111111] z-10">
                <button
                    className="w-full h-14 rounded-md gold-sweep-bg text-black font-sans font-bold uppercase tracking-widest text-sm shadow-[0_0_15px_rgba(212,175,55,0.3)] hover:shadow-[0_0_25px_rgba(212,175,55,0.6)] transition-all duration-300 disabled:opacity-50 disabled:pointer-events-none"
                    onClick={onRunComparison}
                    disabled={selectedFunds.length === 0}
                >
                    Analyse
                </button>
            </div>
        </aside>
    );
}
