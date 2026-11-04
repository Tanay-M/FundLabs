import { Link, useLocation } from 'react-router-dom';
import { UserCircle, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const location = useLocation();
  const isActive = (path) => location.pathname === path;
  const { user, logout } = useAuth();

  return (
    <nav className="sticky top-0 z-50 w-full border-b border-[rgba(212,175,55,0.2)] bg-[rgba(0,0,0,0.85)] backdrop-blur-md">
      <div className="container flex h-16 max-w-full lg:max-w-screen-2xl items-center justify-between mx-auto px-4 md:px-8">
        
        {/* LOGO */}
        <Link to="/" className="flex items-center space-x-2 group">
          <span className="text-[var(--gold)] text-xl font-serif">◆</span>
          <span className="font-bold text-2xl tracking-tight font-serif text-white group-hover:text-[var(--gold)] transition-colors duration-300">
            FundLabs
          </span>
        </Link>
        
        {/* CENTER LINKS */}
        <div className="flex items-center gap-3 md:gap-8 text-sm font-medium">
          <Link
            to="/dashboard"
            className="hidden md:block relative font-sans text-white hover:text-[var(--gold)] transition-colors duration-300 py-2 group"
          >
            Dashboard
            <span className={`absolute left-0 bottom-0 w-full h-[2px] bg-[var(--gold)] transform origin-left transition-transform duration-300 ${isActive('/dashboard') ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'}`}></span>
          </Link>
          <Link to="/portfolio-lab" className={isActive('/portfolio-lab') ? 'text-[var(--gold)]' : 'text-white hover:text-[var(--gold)]'}>
            Portfolio Lab
          </Link>
          <Link
            to="/quiz"
            className="hidden md:block relative font-sans text-white hover:text-[var(--gold)] transition-colors duration-300 py-2 group"
          >
            Quiz
            <span className={`absolute left-0 bottom-0 w-full h-[2px] bg-[var(--gold)] transform origin-left transition-transform duration-300 ${isActive('/quiz') ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'}`}></span>
          </Link>
        </div>
        
        {/* RIGHT ACTION */}
        <div className="flex items-center space-x-4">
          {user ? (
              <div className="flex items-center gap-4">
                  <div className="hidden sm:flex items-center gap-2">
                      <img src={user.picture} alt={user.name} className="w-8 h-8 rounded-full border border-[var(--gold)]/50" />
                      <span className="text-sm font-sans font-medium text-white">{user.name}</span>
                  </div>
                  <button onClick={logout} className="flex items-center gap-2 text-sm font-sans font-medium text-[#888] hover:text-[var(--negative)] transition-colors duration-300">
                      <LogOut className="w-4 h-4" />
                      <span className="hidden sm:inline">Logout</span>
                  </button>
              </div>
          ) : (
              <Link to="/" className="flex items-center gap-2 text-sm font-sans font-medium text-white hover:text-[var(--gold)] transition-colors duration-300">
                <UserCircle className="w-5 h-5" />
                <span className="hidden sm:inline">Sign In</span>
              </Link>
          )}
        </div>
      </div>
    </nav>
  );
}
