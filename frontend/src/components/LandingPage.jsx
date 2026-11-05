import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, ChartNoAxesCombined, FlaskConical, Layers3 } from 'lucide-react';
import { GoogleLogin } from '@react-oauth/google';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { verifyGoogleToken } from '../api';

const features = [
  { title: 'Stock Desk', description: 'Track a purchase, compare peers, and review earnings and headlines.', icon: ChartNoAxesCombined, href: '/stocks', color: 'teal' },
  { title: 'Portfolio Lab', description: 'Test strategies on historical prices and preview trades to reach your target weights.', icon: FlaskConical, href: '/portfolio-lab', color: 'violet' },
  { title: 'Fund Compare', description: 'Compare mutual funds across rolling periods and against a benchmark.', icon: Layers3, href: '/dashboard', color: 'blue' },
];

export default function LandingPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');

  async function handleGoogleSuccess({ credential }) {
    setError('');
    try {
      login(await verifyGoogleToken(credential));
      navigate('/dashboard');
    } catch {
      setError('Google sign-in failed. You can still use the workspace as a guest.');
    }
  }

  return <div className="page">
    <section className="overview-hero">
      <div>
        <p className="eyebrow">INDIAN MARKETS · RESEARCH WORKSPACE</p>
        <h1>Research your next investment.</h1>
        <p>Review an NSE or BSE position, test a strategy, and compare mutual funds in one workspace.</p>
        <Link className="workspace-button hero-button" to="/stocks">Open Stock Desk <ArrowUpRight size={16} /></Link>
      </div>
      <div className="hero-art" aria-hidden="true">
        <svg viewBox="0 0 420 200" fill="none">
          <defs><linearGradient id="hero-fill" x2="0" y2="1"><stop stopColor="#5eead4" stopOpacity=".35"/><stop offset="1" stopColor="#5eead4" stopOpacity="0"/></linearGradient></defs>
          <path d="M0 42H420M0 92H420M0 142H420M60 0V200M140 0V200M220 0V200M300 0V200M380 0V200" stroke="white" strokeOpacity=".15" />
          <path d="M0 162L56 130L103 151L165 101L211 119L274 54L317 78L382 24L420 36V200H0Z" fill="url(#hero-fill)" />
          <path d="M0 162L56 130L103 151L165 101L211 119L274 54L317 78L382 24L420 36" stroke="#5eead4" strokeWidth="4" strokeLinejoin="round" />
        </svg>
      </div>
    </section>
    <section aria-labelledby="tools-title" className="grid gap-4">
      <h2 id="tools-title" className="section-heading">Research tools</h2>
      <div className="grid gap-4 md:grid-cols-3">
        {features.map(feature => <Link className="tool-card panel" key={feature.href} to={feature.href}>
          <span className={'tool-icon ' + feature.color}><feature.icon size={21} /></span>
          <ArrowUpRight size={17} className="tool-arrow" />
          <h3>{feature.title}</h3><p>{feature.description}</p>
        </Link>)}
      </div>
    </section>
    <section id="account" className="panel flex flex-wrap items-center justify-between gap-4">
      <div><h2 className="section-heading">{user ? `Welcome, ${user.name}` : 'Workspace access'}</h2>
        <p className="muted mt-1 text-sm">{user ? 'Your research tools are ready.' : 'Stock research and portfolio tools are available to guests.'}</p></div>
      {!user && import.meta.env.VITE_GOOGLE_CLIENT_ID && <GoogleLogin theme="filled_black" onSuccess={handleGoogleSuccess} onError={() => setError('Google sign-in failed.')} />}
      {error && <p role="alert" className="notice error">{error}</p>}
    </section>
  </div>;
}
