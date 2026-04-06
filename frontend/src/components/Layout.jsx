import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';

function Footer() {
    return (
        <footer className="w-full bg-[#0a0a0a] border-t border-[rgba(212,175,55,0.2)] py-6 text-center mt-auto">
            <p className="text-[#B0B0B0] text-sm">FundLabs &copy; 2026</p>
            <p className="text-[var(--gold)]/80 text-xs mt-1 italic font-serif">Built for Indian investors</p>
        </footer>
    );
}

export default function Layout() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-foreground flex flex-col font-sans relative">
      {/* Background radial glow */}
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_top,rgba(212,175,55,0.05),transparent_50%)]" />
      {/* Subtle dot overlay */}
      <div className="absolute inset-0 pointer-events-none bg-dot-grid" />
      
      <div className="relative z-10 flex flex-col flex-1 h-screen">
          <Navbar />
          <main className="flex-1 flex flex-col overflow-hidden relative">
            <Outlet />
          </main>
          {/* We'll only show the footer inside LandingPage or conditionally, because dashboard is full-height. 
              But let's mount it, and if dashboard is h-screen overflow-hidden, footer will just be pushed down. */}
      </div>
    </div>
  );
}
