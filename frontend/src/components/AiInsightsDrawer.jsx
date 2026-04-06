import React, { useState, useEffect, useRef } from 'react';
import { X, Sparkles, Send, Loader2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { analyzeFund } from '../api';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorStr: "" };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, errorStr: error.toString() + "\n" + (error.stack || "") };
  }
  render() {
    if (this.state.hasError) {
      return <div className="text-red-500 font-mono text-[10px] p-2 whitespace-pre-wrap">{this.state.errorStr}</div>;
    }
    return this.props.children;
  }
}

export default function AiInsightsDrawer({ isOpen, onClose, comparisonData }) {
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const handleShareData = () => {
    if (!comparisonData) return;
    
    // Iterate over active keys excluding chartData schema blocks
    const fundKeys = Object.keys(comparisonData).filter(k => k !== 'chartData');
    if (fundKeys.length === 0) return;
    
    let textPayload = "Here is the data for the funds I am analyzing:\n\n";
    fundKeys.forEach((key, idx) => {
        const fund = comparisonData[key];
        const meanReturn = fund.metrics?.mean !== undefined ? (fund.metrics.mean * 100).toFixed(2) + '%' : 'N/A';
        const lossProb = fund.metrics?.loss_probability !== undefined ? (fund.metrics.loss_probability * 100).toFixed(2) + '%' : 'N/A';
        const beatProb = fund.metrics?.beat_benchmark_probability !== undefined ? (fund.metrics.beat_benchmark_probability * 100).toFixed(2) + '%' : 'N/A';
        
        textPayload += `${idx + 1}. **${fund.name}**\n`;
        textPayload += `- AMC: ${fund.amc_name || "Unknown AMC"}\n`;
        textPayload += `- Category: ${fund.category || "Equity"}\n`;
        textPayload += `- Mean Rolling Return: ${meanReturn}\n`;
        textPayload += `- Probability of Loss: ${lossProb}\n`;
        textPayload += `- Chance of Beating Benchmark: ${beatProb}\n\n`;
    });
    
    textPayload += "Act as an expert financial advisor explaining these mutual funds to a retail investor. Evaluate their historical returns against their risk profiles and provide a clear, actionable summary.";
    
    fetchInsights(textPayload);
  };

  const fetchInsights = async (userMessage = null) => {
    setIsLoading(true);
    let currentHistory = [...messages];

    if (userMessage) {
      currentHistory.push({ role: 'user', content: userMessage });
      setMessages([...currentHistory]);
    }

    try {
      const response = await analyzeFund(currentHistory);
      setMessages(prev => [...prev, { role: 'model', content: response.response }]);
    } catch (err) {
      setMessages(prev => [...prev, { role: 'model', content: "Sorry, I encountered an error analyzing this data." }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = () => {
    if (!inputValue.trim() || isLoading) return;
    const msg = inputValue;
    setInputValue("");
    fetchInsights(msg);
  };

  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 transition-opacity"
        onClick={onClose}
      />
      <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-[#111111] border-l border-[var(--gold)]/30 shadow-2xl flex flex-col transform transition-transform duration-300 ease-in-out font-sans">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--gold)]/20 bg-[#0a0a0a]">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[var(--gold)]" />
            <h2 className="text-xl font-serif font-bold text-white tracking-wide">AI Insights</h2>
          </div>
          <button onClick={onClose} className="p-2 text-gray-400 hover:text-white transition-colors rounded-full hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {messages.length === 0 && !isLoading && (
              <div className="flex flex-col items-center justify-center h-full text-center space-y-4 opacity-80 mt-10">
                  <Sparkles className="w-12 h-12 text-[var(--gold)]/50" />
                  <h3 className="text-lg text-white font-serif">AI Assistant Ready</h3>
                  <p className="text-sm text-gray-400 max-w-[250px]">I can help you analyze the rolling returns metrics loaded on your dashboard.</p>
                  <button 
                      onClick={handleShareData}
                      className="mt-4 px-6 py-3 bg-[var(--gold)]/10 hover:bg-[var(--gold)]/20 border border-[var(--gold)]/50 text-[var(--gold)] tracking-wide text-sm font-medium rounded-full shadow-[0_0_15px_rgba(212,175,55,0.1)] hover:shadow-[0_0_25px_rgba(212,175,55,0.3)] transition-all"
                  >
                      Share Dashboard Data with AI
                  </button>
              </div>
          )}

          {messages.length === 0 && isLoading && (
            <div className="space-y-4 animate-pulse">
              <div className="h-4 bg-white/5 rounded w-3/4"></div>
              <div className="h-4 bg-white/5 rounded w-full"></div>
              <div className="h-4 bg-white/5 rounded w-5/6"></div>
              <div className="mt-8 h-4 bg-white/5 rounded w-2/3"></div>
              <div className="h-4 bg-white/5 rounded w-full"></div>
            </div>
          )}

          {messages.map((msg, idx) => (
            <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div className={`px-4 py-3 rounded-2xl max-w-[85%] text-[15px] leading-relaxed shadow-md ${msg.role === 'user'
                  ? 'bg-[var(--gold)]/10 border border-[var(--gold)]/20 text-[#F5E6A3]'
                  : 'bg-[#1a1a1a] border border-[#333] text-[#E0E0E0]'
                }`}>
                <ErrorBoundary>
                  <div className="prose prose-invert prose-sm max-w-none prose-p:leading-relaxed prose-pre:bg-[#111] break-words">
                    <ReactMarkdown>
                      {String(msg.content || '')}
                    </ReactMarkdown>
                  </div>
                </ErrorBoundary>
              </div>
              <span className="text-[10px] text-gray-500 mt-1 px-1 uppercase tracking-wider">
                {msg.role === 'user' ? 'You' : 'FundLabs AI'}
              </span>
            </div>
          ))}

          {isLoading && messages.length > 0 && (
            <div className="flex items-start">
              <div className="px-4 py-3 rounded-2xl bg-[#1a1a1a] border border-[#333] text-[#E0E0E0] shadow-md flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[var(--gold)]" />
                <span className="text-sm">Assessing metrics...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Block */}
        <div className="p-4 border-t border-[var(--gold)]/20 bg-[#0a0a0a]">
          <div className="flex items-center gap-2 bg-[#1a1a1a] border border-[#333] rounded-full p-1 pl-4 focus-within:border-[var(--gold)]/50 transition-colors">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Ask a follow-up question..."
              className="flex-1 bg-transparent text-white text-sm outline-none placeholder:text-gray-500"
              disabled={isLoading}
            />
            <button
              onClick={handleSend}
              disabled={isLoading || !inputValue.trim()}
              className="p-2 rounded-full bg-[var(--gold)] text-black hover:bg-[var(--gold-bright)] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              <Send className="w-4 h-4 translate-x-[-1px] translate-y-[1px]" />
            </button>
          </div>
        </div>

      </div>
    </>
  );
}
