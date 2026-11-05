import { useEffect, useRef, useState } from 'react';
import { Send, Sparkles, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { analyzeFund } from '../api';

const percent = value => value == null ? 'Unavailable' : `${(value * 100).toFixed(2)}%`;

export default function AiInsightsDrawer({ isOpen, onClose, comparisonData }) {
  const dialog = useRef(null);
  const end = useRef(null);
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [input, setInput] = useState('');

  useEffect(() => {
    const element = dialog.current;
    if (isOpen && !element.open) element.showModal();
    if (!isOpen && element.open) element.close();
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) end.current?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, messages, isLoading]);

  async function send(text) {
    const history = [...messages, { role: 'user', content: text }];
    setMessages(history);
    setIsLoading(true);
    try {
      const response = await analyzeFund(history);
      setMessages([...history, { role: 'model', content: String(response.response ?? '') }]);
    } catch {
      setMessages([...history, { role: 'model', content: 'The AI insights service could not answer this request.' }]);
    } finally {
      setIsLoading(false);
    }
  }

  function shareData() {
    const rows = Object.entries(comparisonData ?? {}).filter(([code, fund]) => code !== 'chartData' && fund?.metrics);
    if (!rows.length) return;
    const metrics = rows.map(([, fund]) => [
      fund.name, `Mean rolling return: ${percent(fund.metrics.mean)}`,
      `Probability of loss: ${percent(fund.probabilities?.negative)}`,
      `Probability of beating the benchmark: ${percent(fund.probabilities?.beat_benchmark)}`,
    ].join('\n')).join('\n\n');
    send(`Explain the historical returns and risk of these mutual funds for a retail investor.\n\n${metrics}`);
  }

  return <dialog ref={dialog} className="insights-drawer" aria-labelledby="insights-heading"
    onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-center justify-between gap-3 border-b border-border p-4">
        <h2 id="insights-heading" className="section-heading flex items-center gap-2"><Sparkles size={18} className="text-primary" /> AI insights</h2>
        <button type="button" className="rounded p-2 hover:bg-muted" aria-label="Close insights" onClick={onClose}><X size={19} /></button>
      </header>
      <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {!messages.length && <div className="chart-panel">
          <p className="muted mb-3 text-sm">Ask about the selected funds or share their comparison metrics for a summary.</p>
          <button type="button" className="workspace-button secondary" disabled={isLoading} onClick={shareData}>Share comparison metrics</button>
        </div>}
        {messages.map((message, index) => <div key={index} className={message.role === 'user' ? 'insight-message user' : 'insight-message'}>
          <p className="eyebrow mb-2">{message.role === 'user' ? 'YOU' : 'FUNDLABS AI'}</p>
          <div className="prose prose-invert prose-sm max-w-none break-words"><ReactMarkdown>{message.content}</ReactMarkdown></div>
        </div>)}
        {isLoading && <p role="status" className="muted text-sm">Reviewing the metrics…</p>}
        <div ref={end} />
      </div>
      <form className="flex gap-2 border-t border-border p-4" onSubmit={event => {
        event.preventDefault();
        if (!input.trim() || isLoading) return;
        send(input.trim());
        setInput('');
      }}>
        <input aria-label="Question for AI insights" value={input} onChange={event => setInput(event.target.value)}
          placeholder="Ask a follow-up question" className="workspace-input flex-1" disabled={isLoading} required />
        <button className="workspace-button" aria-label="Send question" disabled={isLoading || !input.trim()}><Send size={16} /></button>
      </form>
    </div>
  </dialog>;
}
