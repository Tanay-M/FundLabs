import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { BarChart3, Sparkles, TrendingUp } from "lucide-react";
import { GoogleLogin } from '@react-oauth/google';
import { useAuth } from '../context/AuthContext';
import { verifyGoogleToken } from '../api';

const features = [
  {
    title: "Compare & Analyze",
    description: "Compare mutual funds and analyze rolling returns against benchmarks",
    icon: BarChart3,
    action: "Start Analysis",
    href: "/dashboard",
    available: true,
  },
  {
    title: "Portfolio Lab",
    description: "Backtest investments, inspect historical risk, and preview a portfolio rebalance",
    icon: TrendingUp,
    action: "Open Portfolio Lab",
    href: "/portfolio-lab",
    available: true,
  },
  {
    title: "AI Insights",
    description: "Get simplified automated insights from complex fund data",
    icon: Sparkles,
    action: "Try AI Insights",
    href: "/dashboard",
    available: true,
  },
  {
    title: "Stock Desk",
    description: "Track a recorded purchase, compare peer returns, and inspect quarterly figures",
    icon: TrendingUp,
    action: "Analyze a stock",
    href: "/stocks",
    available: true,
  },
];

export default function LandingPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const handleGoogleSuccess = async (credentialResponse) => {
      try {
          const userData = await verifyGoogleToken(credentialResponse.credential);
          login(userData);
          navigate('/dashboard');
      } catch (err) {
          console.error("Login failed", err);
      }
  };

  return (
    <div className="flex-1 flex flex-col items-center pt-24 px-4 pb-12 overflow-y-auto animate-in fade-in duration-500">
      
      <div className="w-full max-w-5xl mx-auto space-y-20 relative z-10">
        
        {/* Hero Section */}
        <div className="text-center space-y-8 relative">
          {/* subtle radial soft glow behind hero */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-[radial-gradient(ellipse_at_center,rgba(212,175,55,0.08),transparent_60%)] pointer-events-none -z-10" />
          
          <h1 className="text-5xl md:text-[64px] leading-tight font-bold text-white font-serif tracking-tight fade-up">
            Analyse Smarter. Invest Better.
          </h1>

          <p className="text-xl md:text-2xl font-medium text-[var(--gold)]/80 font-sans max-w-2xl mx-auto fade-up delay-100">
            Rolling returns comparison for Indian Mutual Funds
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-6 pt-4 fade-up delay-200">
            {user ? (
               <Link to="/dashboard">
                 <Button
                   size="lg"
                   className="w-full sm:w-auto min-w-[200px] h-14 bg-[var(--gold)] text-black hover:bg-[var(--gold-bright)] transition-colors duration-300 font-bold text-lg font-sans shadow-[0_0_20px_rgba(212,175,55,0.2)] hover:shadow-[0_0_30px_rgba(212,175,55,0.4)] rounded-md"
                 >
                   Go to Dashboard, {user.name.split(' ')[0]}
                 </Button>
               </Link>
            ) : (
               <>
                 <div className="w-full sm:w-auto flex items-center justify-center h-14 bg-white/5 rounded-md p-1 border border-[var(--gold)]/30 backdrop-blur-md">
                     <GoogleLogin
                         onSuccess={handleGoogleSuccess}
                         onError={() => console.error('Login Failed')}
                         theme="filled_black"
                         shape="pill"
                     />
                 </div>
                 <Link to="/dashboard">
                   <Button
                     size="lg"
                     variant="outline"
                     className="w-full sm:w-auto min-w-[200px] h-14 border border-[var(--gold)] bg-transparent text-[var(--gold)] hover:bg-[var(--gold)]/10 hover:text-[var(--gold-bright)] transition-colors duration-300 font-bold text-lg font-sans rounded-md"
                   >
                     Try as Guest
                   </Button>
                 </Link>
               </>
            )}
          </div>
        </div>

        {/* Animated Gold Rule */}
        <div className="w-full h-px relative overflow-hidden fade-up delay-300 opacity-50">
           <div className="absolute w-[200%] h-full bg-gradient-to-r from-transparent via-[var(--gold)] to-transparent animate-[sweep_3s_linear_infinite]" />
        </div>

        {/* Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-12 fade-up delay-400">
          {features.map((feature) => (
            <Card
              key={feature.title}
              className="bg-[#111111] border border-[rgba(212,175,55,0.2)] hover:border-[rgba(212,175,55,0.5)] transition-all duration-300 group overflow-hidden relative rounded-[12px] hover:-translate-y-1 hover:shadow-[0_8px_32px_rgba(212,175,55,0.1)]"
            >
              <CardHeader className="space-y-1 pb-4">
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-lg bg-[#141414] border border-border/50 group-hover:bg-[rgba(212,175,55,0.1)] transition-colors duration-300">
                    <feature.icon className="w-6 h-6 text-[#B0B0B0] group-hover:text-[var(--gold)] transition-colors duration-300" />
                  </div>
                  <CardTitle className="text-xl font-bold text-white font-serif tracking-wide group-hover:text-[var(--gold-champagne)] transition-colors duration-300">
                    {feature.title}
                  </CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <CardDescription className="text-[#888888] font-sans text-base h-12 leading-relaxed">
                  {feature.description}
                </CardDescription>
                <div className="pt-2">
                  {feature.available ? (
                    <Link to={feature.href} className="w-full block">
                      <Button
                        variant="link"
                        className="p-0 h-auto text-[var(--gold)] font-bold font-sans hover:text-[var(--gold-bright)] transition-colors no-underline group/btn flex items-center gap-2"
                      >
                        {feature.action} <span className="group-hover/btn:translate-x-1 transition-transform">→</span>
                      </Button>
                    </Link>
                  ) : (
                    <span className="text-[#666666] font-sans font-medium italic text-sm">
                      {feature.action}
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

      </div>
      
      {/* Footer injected natively outside outlet for landing page or global context? Layout will handle it. Wait, Layout mounts Footer. 
          But the prompt asked for minimal black footer. I put it in Layout, so it's always there. So I'll remove it from here. */}
    </div>
  );
}
