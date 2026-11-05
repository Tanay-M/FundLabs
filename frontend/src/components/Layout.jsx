import { useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { ChartNoAxesCombined, FlaskConical, House, Layers3, LogOut, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const pages = [
  { to: '/', label: 'Overview', icon: House },
  { to: '/stocks', label: 'Stock Desk', icon: ChartNoAxesCombined },
  { to: '/portfolio-lab', label: 'Portfolio Lab', icon: FlaskConical },
  { to: '/dashboard', label: 'Fund Compare', icon: Layers3 },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { pathname, hash } = useLocation();
  const page = pages.find(item => item.to === pathname);

  useEffect(() => {
    const target = hash && document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);

  return <div className="app-shell">
    <a className="skip-link" href="#workspace">Skip to workspace</a>
    <aside className="app-sidebar">
      <NavLink to="/" className="app-brand"><span className="brand-mark"><ChartNoAxesCombined size={21} /></span>
        <span>FundLabs<small>INVESTMENT WORKSPACE</small></span>
      </NavLink>
      <nav aria-label="Workspace" className="app-navigation">
        {pages.map(page => <NavLink key={page.to} end to={page.to}><page.icon size={18} /><span>{page.label}</span></NavLink>)}
      </nav>
      <div className="sidebar-note"><span /> Indian market research</div>
    </aside>
    <div className="app-body">
      <header className="topbar">
        <span className="topbar-path"><span>Workspace</span><span aria-hidden="true">/</span><strong>{page?.label}</strong></span>
        {user ? <div className="flex items-center gap-2">
          {user.picture && <img className="size-7 rounded-full" src={user.picture} alt="" />}
          <span className="hidden sm:inline">{user.name}</span>
          <button type="button" className="topbar-account" onClick={logout}><LogOut size={16} /> Sign out</button>
        </div> : <NavLink className="topbar-account" to="/#account"><UserRound size={16} /> Guest</NavLink>}
      </header>
      <main id="workspace" tabIndex={-1}><Outlet /></main>
    </div>
  </div>;
}
