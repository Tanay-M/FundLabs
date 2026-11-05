import { useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChartNoAxesCombined, LogOut, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const pages = [
  { to: '/', label: 'Discover' },
  { to: '/stocks', label: 'Stocks' },
  { to: '/portfolio-lab', label: 'Portfolio Lab' },
  { to: '/dashboard', label: 'Mutual Funds' },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const target = hash && document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView();
    else if (!hash) window.scrollTo(0, 0);
  }, [pathname, search, hash]);

  function submit(event) {
    event.preventDefault();
    const term = new FormData(event.currentTarget).get('market').trim();
    if (term.length >= 2) {
      navigate({ pathname: '/stocks', search: new URLSearchParams({ q: term }).toString() });
      event.currentTarget.reset();
    }
  }

  return <div className="app-shell">
    <a className="skip-link" href="#workspace">Skip to workspace</a>
    <header className="market-header">
      <div className="market-header-inner">
        <NavLink to="/" className="app-brand"><span className="brand-mark"><ChartNoAxesCombined size={20} /></span>FundLabs</NavLink>
        <nav aria-label="Workspace" className="market-navigation">
          {pages.map(page => <NavLink key={page.to} end to={page.to}>{page.label}</NavLink>)}
        </nav>
        {pathname !== '/stocks' && <form className="market-search global-search" onSubmit={submit}>
          <Search size={16} aria-hidden="true" />
          <input name="market" type="search" placeholder="Search Indian equities" aria-label="Search Indian equities" minLength="2" maxLength="80" required />
          <button type="submit">Go</button>
        </form>}
        {user ? <button type="button" className="topbar-account" onClick={logout}><LogOut size={15} /> Sign out</button>
          : <NavLink className="topbar-account" to="/#account">Account</NavLink>}
      </div>
    </header>
    <main id="workspace" tabIndex={-1}><Outlet /></main>
  </div>;
}
