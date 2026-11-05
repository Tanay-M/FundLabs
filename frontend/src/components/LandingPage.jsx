import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, ChartNoAxesCombined, FlaskConical, Layers3 } from 'lucide-react';
import { GoogleLogin } from '@react-oauth/google';
import { useAuth } from '../context/AuthContext';
import { getStockOverview, verifyGoogleToken } from '../api';
import { formatMoney, signedPercent, stamp } from '../lib/chartFormat';
import StockPriceChart from './StockPriceChart';

const explore = [
  { symbol: 'TATACAP.NS', name: 'Tata Capital', group: 'Lending', color: 'mint' },
  { symbol: 'HDFCBANK.NS', name: 'HDFC Bank', group: 'Banking', color: 'blue' },
  { symbol: 'RELIANCE.NS', name: 'Reliance Industries', group: 'Diversified', color: 'amber' },
  { symbol: 'INFY.NS', name: 'Infosys', group: 'Technology', color: 'pink' },
];

const tools = [
  { title: 'Stock Desk', description: 'Prices, financials, peers, and analyst coverage.', icon: ChartNoAxesCombined, href: '/stocks', color: 'mint' },
  { title: 'Portfolio Lab', description: 'Backtests, drawdown, and allocation changes.', icon: FlaskConical, href: '/portfolio-lab', color: 'pink' },
  { title: 'Mutual Funds', description: 'Rolling returns, fund risk, and benchmarks.', icon: Layers3, href: '/dashboard', color: 'blue' },
];

export default function LandingPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [spotlight, setSpotlight] = useState(null);

  useEffect(() => {
    const request = new AbortController();
    getStockOverview('TATACAP.NS', request.signal)
      .then(data => { if (!request.signal.aborted) setSpotlight(data); })
      .catch(() => { if (!request.signal.aborted) setSpotlight(false); });
    return () => request.abort();
  }, []);

  async function handleGoogleSuccess({ credential }) {
    setError('');
    try {
      login(await verifyGoogleToken(credential));
      navigate('/dashboard');
    } catch {
      setError('Google sign-in failed. Guest access is available.');
    }
  }

  return <div className="page discover-page">
    <section className="discover-hero">
      <div className="discover-intro">
        <p className="eyebrow">NSE + BSE RESEARCH</p>
        <h1>Explore Indian<br />equities<span>.</span></h1>
        <p>See how a stock moved, how peers performed, and what analysts are saying. Track your own purchase when you need to.</p>
        <Link className="workspace-button" to="/stocks">Open Stock Desk <ArrowRight size={16} /></Link>
      </div>
      <div className="spotlight" aria-label="Tata Capital market spotlight">
        <div className="spotlight-header">
          <div className="ticker-mark mint" aria-hidden="true">TC</div>
          <div><p className="eyebrow">MARKET SPOTLIGHT</p><h2>Tata Capital</h2></div>
          <Link to="/stocks?symbol=TATACAP.NS" aria-label="Open Tata Capital"><ArrowUpRight size={19} /></Link>
        </div>
        {spotlight ? <>
          <div className="spotlight-quote"><strong>{formatMoney(spotlight.latest_quote ?? spotlight.daily.at(-1)?.close)}</strong>
            {spotlight.quote_change_pct != null && <span className={spotlight.quote_change_pct < 0 ? 'loss' : spotlight.quote_change_pct > 0 ? 'gain' : 'muted'}>{signedPercent(spotlight.quote_change_pct)}</span>}
          </div>
          <StockPriceChart daily={spotlight.daily} compact />
          <p className="muted text-xs">Yahoo Finance · {stamp(spotlight.quote_time)}{spotlight.source.stale ? ' · Cached' : ''}</p>
        </> : <p className="muted text-sm" role="status">{spotlight === false ? 'The quote is temporarily unavailable.' : 'Loading price history…'}</p>}
      </div>
    </section>

    <section className="discover-section" aria-labelledby="explore-title">
      <div><p className="eyebrow">BROWSE EQUITIES</p><h2 id="explore-title">Stocks to explore</h2></div>
      <div className="explore-list">
        {explore.map(item => <Link key={item.symbol} to={`/stocks?symbol=${item.symbol}`}>
          <span className={`ticker-mark ${item.color}`} aria-hidden="true">{item.name.slice(0, 2).toUpperCase()}</span>
          <span><strong>{item.name}</strong><small>{item.group} · {item.symbol.slice(0, -3)}</small></span>
          <ArrowUpRight size={16} />
        </Link>)}
      </div>
    </section>

    <section className="discover-section" aria-labelledby="tools-title">
      <h2 id="tools-title">Research tools</h2>
      <div className="tool-grid">
        {tools.map(tool => <Link key={tool.href} to={tool.href}>
          <span className={`ticker-mark ${tool.color}`}><tool.icon size={20} /></span>
          <span><strong>{tool.title}</strong><small>{tool.description}</small></span><ArrowRight size={16} />
        </Link>)}
      </div>
    </section>

    <section id="account" className="account-strip">
      <div><h2 className="section-heading">{user ? `Welcome, ${user.name}` : 'Workspace access'}</h2>
        <p className="muted text-sm">Stock research and portfolio tools are available to guests.</p></div>
      {!user && import.meta.env.VITE_GOOGLE_CLIENT_ID && <GoogleLogin theme="filled_black" onSuccess={handleGoogleSuccess} onError={() => setError('Google sign-in failed.')} />}
      {error && <p role="alert" className="notice error">{error}</p>}
    </section>
  </div>;
}
