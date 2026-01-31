import React, { useEffect, useState } from 'react';
import { Database, Shield, Cpu, Lock, FileText, Zap, Globe, HardDrive, Info, Activity, TrendingUp, AlertCircle, CheckCircle, Server, Laptop } from 'lucide-react';

const About: React.FC = () => {
  const [apiUsage, setApiUsage] = useState({ count: 0, cost: 0, month: '' });
  const [isSecureMode, setIsSecureMode] = useState(false);

  useEffect(() => {
    try {
        const saved = localStorage.getItem('financer_api_usage');
        if (saved) {
            setApiUsage(JSON.parse(saved));
        }
        
        // Check mode
        // @ts-ignore
        const hasLocalKey = typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_KEY;
        setIsSecureMode(!hasLocalKey);
    } catch(e) {
        console.error("Failed to load stats", e);
    }
  }, []);

  // --- COST FORECAST LOGIC ---
  const BUDGET_LIMIT = 7.00;
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const currentDay = now.getDate();
  
  // Linear projection
  const projectedCost = currentDay > 0 ? (apiUsage.cost / currentDay) * daysInMonth : 0;
  const progressPercent = Math.min((apiUsage.cost / BUDGET_LIMIT) * 100, 100);

  return (
    <div className="p-8 h-full overflow-y-auto animate-fade-in">
      <header className="mb-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
            <h2 className="text-3xl font-bold text-white mb-3">About & Security</h2>
            <p className="text-muted max-w-2xl text-lg">
            System status, privacy details, and API usage tracking.
            </p>
        </div>
        
        <div className={`px-4 py-2 rounded-xl border flex items-center gap-3 ${isSecureMode ? 'bg-primary/10 border-primary/30 text-primary' : 'bg-accent/10 border-accent/30 text-accent'}`}>
            {isSecureMode ? <Server size={20} /> : <Laptop size={20} />}
            <div className="text-left">
                <p className="text-[10px] uppercase font-bold tracking-wider opacity-80">Connection Type</p>
                <p className="font-bold text-sm">{isSecureMode ? 'Secure Server Proxy' : 'Local Dev Mode'}</p>
            </div>
            {isSecureMode ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
        </div>
      </header>

      {/* --- NEW SECTION: API COST ESTIMATOR --- */}
      <div className="bg-gradient-to-br from-surface to-white/5 border border-white/10 p-6 rounded-2xl mb-10 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-8 opacity-5">
              <Activity size={120} />
          </div>
          
          <div className="flex items-center gap-3 mb-6 relative z-10">
              <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary">
                  <Zap size={20} />
              </div>
              <div>
                  <h3 className="text-xl font-bold text-white">API Cost Estimator</h3>
                  <p className="text-xs text-muted">Estimated billing if using Paid Tier • Resets monthly</p>
              </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-6 relative z-10">
              <div>
                  <p className="text-xs text-muted uppercase font-bold tracking-wider mb-1">Current Usage</p>
                  <p className="text-3xl font-mono text-white font-bold">${apiUsage.cost.toFixed(4)}</p>
                  <p className="text-[10px] text-muted mt-1">{apiUsage.count} requests made this month</p>
              </div>
              
              <div>
                  <p className="text-xs text-muted uppercase font-bold tracking-wider mb-1">Projected (End of Month)</p>
                  <div className="flex items-center gap-2">
                      <p className={`text-3xl font-mono font-bold ${projectedCost > BUDGET_LIMIT ? 'text-danger' : 'text-accent'}`}>
                          ${projectedCost.toFixed(2)}
                      </p>
                      {projectedCost > apiUsage.cost && (
                          <TrendingUp size={16} className={projectedCost > BUDGET_LIMIT ? 'text-danger' : 'text-accent'} />
                      )}
                  </div>
                  <p className="text-[10px] text-muted mt-1">Based on current daily average</p>
              </div>

              <div>
                   <p className="text-xs text-muted uppercase font-bold tracking-wider mb-1">Budget Limit</p>
                   <p className="text-3xl font-mono text-white font-bold">${BUDGET_LIMIT.toFixed(2)}</p>
                   <p className="text-[10px] text-muted mt-1">Target monthly cap</p>
              </div>
          </div>

          <div className="relative z-10">
              <div className="flex justify-between text-xs mb-2">
                  <span className={progressPercent > 90 ? 'text-danger' : 'text-primary'}>
                      {progressPercent.toFixed(1)}% Used
                  </span>
                  <span className="text-muted">Target: ${BUDGET_LIMIT}</span>
              </div>
              <div className="w-full bg-black/40 h-3 rounded-full overflow-hidden">
                  <div 
                      className={`h-full transition-all duration-1000 ease-out ${progressPercent > 90 ? 'bg-danger' : 'bg-gradient-to-r from-primary to-secondary'}`} 
                      style={{ width: `${progressPercent}%` }}
                  />
              </div>
          </div>
      </div>

      {/* Hero Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
        <div className="bg-surface border border-white/5 p-6 rounded-2xl flex flex-col gap-4 hover:border-primary/30 transition-colors group">
          <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center group-hover:scale-110 transition-transform">
            <Database size={24} />
          </div>
          <div>
            <h3 className="font-bold text-white mb-1">Local Storage</h3>
            <p className="text-xs text-muted leading-relaxed">
              Your financial data never leaves this browser. It is stored in the <code>Local Storage</code> of your device.
            </p>
          </div>
        </div>

        <div className="bg-surface border border-white/5 p-6 rounded-2xl flex flex-col gap-4 hover:border-secondary/30 transition-colors group">
           <div className="w-12 h-12 rounded-xl bg-secondary/10 text-secondary flex items-center justify-center group-hover:scale-110 transition-transform">
            <Shield size={24} />
          </div>
          <div>
            <h3 className="font-bold text-white mb-1">Serverless Security</h3>
            <p className="text-xs text-muted leading-relaxed">
              {isSecureMode 
                ? "API calls are proxied through a secure Vercel Function. Your API Key is hidden from the client."
                : "Currently using client-side key (Dev Mode). Deploy to Vercel and unset VITE_API_KEY to secure."
              }
            </p>
          </div>
        </div>

        <div className="bg-surface border border-white/5 p-6 rounded-2xl flex flex-col gap-4 hover:border-accent/30 transition-colors group">
           <div className="w-12 h-12 rounded-xl bg-accent/10 text-accent flex items-center justify-center group-hover:scale-110 transition-transform">
            <Cpu size={24} />
          </div>
          <div>
            <h3 className="font-bold text-white mb-1">On-Device Processing</h3>
            <p className="text-xs text-muted leading-relaxed">
              CSV parsing and data formatting happen instantly in your browser's RAM.
            </p>
          </div>
        </div>

         <div className="bg-surface border border-white/5 p-6 rounded-2xl flex flex-col gap-4 hover:border-danger/30 transition-colors group">
           <div className="w-12 h-12 rounded-xl bg-danger/10 text-danger flex items-center justify-center group-hover:scale-110 transition-transform">
            <Lock size={24} />
          </div>
          <div>
            <h3 className="font-bold text-white mb-1">Encrypted Traffic</h3>
            <p className="text-xs text-muted leading-relaxed">
              Communications with the AI Proxy are encrypted via standard HTTPS.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default About;