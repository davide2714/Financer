import React, { useEffect, useState } from 'react';
import { Database, Shield, Cpu, Lock, FileText, Zap, Globe, HardDrive, Info, Activity, TrendingUp, AlertCircle, CheckCircle, Server, Laptop, Hourglass, Timer } from 'lucide-react';

const About: React.FC = () => {
  const [apiUsage, setApiUsage] = useState({ count: 0, cost: 0, month: '', dailyCount: 0 });
  const [isSecureMode, setIsSecureMode] = useState(false);
  const [timeToReset, setTimeToReset] = useState('');
  const [clientIp, setClientIp] = useState<string>('');

  useEffect(() => {
    try {
        const saved = localStorage.getItem('financer_api_usage');
        
        // Calculate current time context
        const now = new Date();
        const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const todayStr = now.toISOString().split('T')[0];

        if (saved) {
            const data = JSON.parse(saved);
            
            // VISUAL RESET LOGIC:
            // Even if we haven't made an API call yet (which writes to DB),
            // the UI must reflect that a new period has started.
            
            // 1. Month Reset (Cost Estimator)
            if (data.month !== currentMonth) {
                data.month = currentMonth;
                data.cost = 0;
                data.count = 0;
                // We also reset daily if month changed, implicitly
                data.dailyCount = 0;
                data.lastDate = todayStr;
            }

            // 2. Daily Reset (Free Tier Counter)
            if (data.lastDate !== todayStr) {
                data.dailyCount = 0;
                data.lastDate = todayStr;
            }

            setApiUsage(data);
        } else {
            // Initialize empty if nothing saved
            setApiUsage({ 
                month: currentMonth, 
                cost: 0, 
                count: 0, 
                dailyCount: 0 
            });
        }
        
        // Check mode
        // @ts-ignore
        const hasLocalKey = typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_KEY;
        setIsSecureMode(!hasLocalKey);

        // Fetch Client IP
        fetch('https://api.ipify.org?format=json')
            .then(res => res.json())
            .then(data => setClientIp(data.ip))
            .catch(() => setClientIp('Unknown'));

    } catch(e) {
        console.error("Failed to load stats", e);
    }
  }, []);

  // --- GOOGLE QUOTA RESET LOGIC (Midnight Pacific Time) ---
  useEffect(() => {
    const updateCountdown = () => {
        const now = new Date();
        
        // Convert current time to Pacific Time (PT)
        // Note: Using 'America/Los_Angeles' automatically handles PST/PDT
        const pacificTimeStr = now.toLocaleString("en-US", {timeZone: "America/Los_Angeles"});
        const pacificDate = new Date(pacificTimeStr);
        
        // Calculate Midnight PT for the next day
        const midnightPT = new Date(pacificDate);
        midnightPT.setHours(24, 0, 0, 0); // Next midnight
        
        // Calculate difference in milliseconds
        const diff = midnightPT.getTime() - pacificDate.getTime();
        
        const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000); // Optional seconds

        setTimeToReset(`${hours}h ${minutes}m`);
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 60000); // Update every minute
    return () => clearInterval(interval);
  }, []);

  // --- COST FORECAST LOGIC ---
  const BUDGET_LIMIT = 7.00;
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const currentDay = now.getDate();
  
  // Linear projection
  const projectedCost = currentDay > 0 ? (apiUsage.cost / currentDay) * daysInMonth : 0;
  const progressPercent = Math.min((apiUsage.cost / BUDGET_LIMIT) * 100, 100);

  // --- FREE TIER LOGIC ---
  const DAILY_LIMIT = 1500; // Approx daily limit for Gemini Flash
  const dailyUsed = apiUsage.dailyCount || 0;
  const dailyRemaining = Math.max(0, DAILY_LIMIT - dailyUsed);
  const dailyProgress = Math.min((dailyUsed / DAILY_LIMIT) * 100, 100);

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
                {clientIp && <p className="text-[10px] text-muted font-mono mt-0.5 opacity-75">Client IP: {clientIp}</p>}
            </div>
            {isSecureMode ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
        </div>
      </header>

      {/* Grid for Tracking Widgets */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 mb-10">
          
          {/* 1. EXISTING: Paid Cost Estimator */}
          <div className="bg-gradient-to-br from-surface to-white/5 border border-white/10 p-6 rounded-2xl relative overflow-hidden h-full">
              <div className="absolute top-0 right-0 p-8 opacity-5">
                  <Activity size={120} />
              </div>
              
              <div className="flex items-center gap-3 mb-6 relative z-10">
                  <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary">
                      <Zap size={20} />
                  </div>
                  <div>
                      <h3 className="text-xl font-bold text-white">API Cost Estimator</h3>
                      <p className="text-xs text-muted">Estimated billing (Paid Tier) • Resets monthly</p>
                  </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-6 relative z-10">
                  <div>
                      <p className="text-xs text-muted uppercase font-bold tracking-wider mb-1">Current Usage</p>
                      <p className="text-2xl font-mono text-white font-bold">${apiUsage.cost.toFixed(4)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted uppercase font-bold tracking-wider mb-1">Projected</p>
                    <p className={`text-2xl font-mono font-bold ${projectedCost > BUDGET_LIMIT ? 'text-danger' : 'text-accent'}`}>
                          ${projectedCost.toFixed(2)}
                    </p>
                  </div>
              </div>

              <div className="relative z-10">
                  <div className="flex justify-between text-xs mb-2">
                      <span className={progressPercent > 90 ? 'text-danger' : 'text-primary'}>
                          {progressPercent.toFixed(1)}% of Budget
                      </span>
                      <span className="text-muted">${BUDGET_LIMIT} Cap</span>
                  </div>
                  <div className="w-full bg-black/40 h-3 rounded-full overflow-hidden">
                      <div 
                          className={`h-full transition-all duration-1000 ease-out ${progressPercent > 90 ? 'bg-danger' : 'bg-gradient-to-r from-primary to-secondary'}`} 
                          style={{ width: `${progressPercent}%` }}
                      />
                  </div>
              </div>
          </div>

          {/* 2. NEW: Free Tier Daily Counter */}
          <div className="bg-gradient-to-br from-surface to-white/5 border border-white/10 p-6 rounded-2xl relative overflow-hidden h-full">
              <div className="absolute top-0 right-0 p-8 opacity-5">
                  <Hourglass size={120} />
              </div>
              
              <div className="flex items-center gap-3 mb-6 relative z-10">
                  <div className="w-10 h-10 rounded-full bg-secondary/20 flex items-center justify-center text-secondary">
                      <Timer size={20} />
                  </div>
                  <div>
                      <h3 className="text-xl font-bold text-white">Free Tier Daily Limit</h3>
                      <p className="text-xs text-muted">Daily requests remaining (1,500 RPD)</p>
                  </div>
              </div>

              <div className="flex items-end justify-between mb-2 relative z-10">
                  <div>
                      <p className="text-xs text-muted uppercase font-bold tracking-wider mb-1">Requests Today</p>
                      <div className="flex items-baseline gap-2">
                        <p className="text-4xl font-mono text-white font-bold">{dailyUsed}</p>
                        <span className="text-muted text-sm">/ {DAILY_LIMIT}</span>
                      </div>
                  </div>
                  <div className="text-right">
                       <p className="text-xs text-muted uppercase font-bold tracking-wider mb-1 flex items-center justify-end gap-1">
                          <CheckCircle size={12} className="text-primary"/> Remaining
                       </p>
                       <p className="text-2xl font-mono text-primary font-bold">{dailyRemaining}</p>
                  </div>
              </div>

              <div className="relative z-10 mb-4">
                  <div className="w-full bg-black/40 h-3 rounded-full overflow-hidden">
                      <div 
                          className={`h-full transition-all duration-1000 ease-out ${dailyProgress > 90 ? 'bg-danger' : 'bg-secondary'}`} 
                          style={{ width: `${dailyProgress}%` }}
                      />
                  </div>
              </div>

              <div className="relative z-10 flex items-center justify-between p-3 bg-black/20 rounded-xl border border-white/5">
                 <span className="text-xs text-muted font-medium">Quota Reset In</span>
                 <div className="flex items-center gap-2 text-white font-mono text-sm">
                    <Hourglass size={14} className="text-accent animate-pulse"/>
                    {timeToReset || "Calculating..."}
                 </div>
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