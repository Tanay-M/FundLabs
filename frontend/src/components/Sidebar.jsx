import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { searchFunds } from '../api';

export default function Sidebar({
  selectedFunds, onAddFund, onRemoveFund, benchmark, setBenchmark, period, setPeriod, onRunComparison,
}) {
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState(null);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 3) return;
    let active = true;
    const timer = setTimeout(async () => {
      const results = await searchFunds(term);
      if (active) setSearch({ term, results });
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [query]);

  const results = search?.term === query.trim() ? search.results : null;

  return <section className="panel grid gap-4" aria-labelledby="comparison-settings">
    <h2 id="comparison-settings" className="section-heading">Comparison settings</h2>
    <div className="grid gap-1">
      <label htmlFor="fund-search" className="text-sm font-semibold">Add funds</label>
      <div className="relative">
        <Search size={16} className="muted absolute left-3 top-3" />
        <input id="fund-search" type="search" placeholder="Search fund name" value={query}
          className="workspace-input with-leading-icon w-full" onChange={event => setQuery(event.target.value)} />
      </div>
      {query.trim().length >= 3 && <div className="max-h-48 overflow-y-auto rounded-lg border border-border" aria-live="polite">
        {results === null ? <p className="muted p-2 text-sm">Searching…</p> : results.length ? results.map(fund => (
          <button type="button" key={fund.code} className="block w-full border-b border-border px-3 py-2 text-left text-sm last:border-0 hover:bg-muted"
            onClick={() => { onAddFund(fund); setQuery(''); }}>{fund.name}</button>
        )) : <p className="muted p-2 text-sm">No funds found.</p>}
      </div>}
    </div>
    <div className="grid gap-2">
      <h3 className="text-sm font-semibold">Selected funds ({selectedFunds.length})</h3>
      {selectedFunds.length === 0 && <p className="muted text-sm">Choose a fund to compare.</p>}
      {selectedFunds.map(fund => <div className="flex items-start justify-between gap-2 rounded-lg bg-muted p-2 text-sm" key={fund.code}>
        <span>{fund.name}</span><button type="button" className="rounded p-1 hover:bg-accent" aria-label={`Remove ${fund.name}`} onClick={() => onRemoveFund(fund.code)}><X size={15} /></button>
      </div>)}
    </div>
    <label className="grid gap-2 text-sm"><span className="flex justify-between gap-2">Rolling period <strong>{period} {period === 1 ? 'year' : 'years'}</strong></span>
      <input className="w-full accent-primary" type="range" value={period} onChange={event => setPeriod(Number(event.target.value))} min="1" max="10" step="1" />
    </label>
    <label className="grid gap-2 text-sm"><span className="flex justify-between gap-2">Annual benchmark <strong>{(benchmark * 100).toFixed(1)}%</strong></span>
      <input className="w-full accent-primary" type="range" value={benchmark * 100} onChange={event => setBenchmark(Number(event.target.value) / 100)} min="1" max="15" step="0.5" />
    </label>
    <button type="button" className="workspace-button" disabled={!selectedFunds.length} onClick={onRunComparison}>Run comparison</button>
  </section>;
}
