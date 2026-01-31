import React, { useEffect, useState } from 'react';
import { Database, Shield, Cpu, Lock, FileText, Zap, Globe, HardDrive, Info, Activity, TrendingUp, AlertCircle } from 'lucide-react';

const About: React.FC = () => {
  const [apiUsage, setApiUsage] = useState({ count: 0, cost: 0, month: '' });

  useEffect(() => {
    try {
        const saved = localStorage.getItem('financer_api_usage');
        if (saved) {
            setApiUsage(JSON.parse(saved));
        }
    } catch(e) {
        console.error("Failed to load API usage stats", e);
    }
  }, []);

  // --- COST FORECAST LOGIC ---
  const BUDGET_LIMIT = 7.00;
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const currentDay = now.getDate();
  
  // Linear projection: (CurrentCost / CurrentDay) * DaysInMonth
  const projectedCost = currentDay > 0 ? (apiUsage.cost / currentDay) * daysInMonth : 0;
  const progressPercent = Math.min((apiUsage.cost / BUDGET_LIMIT) * 100, 100);

  return (
    <div className="p-8 h-full overflow-y-auto animate-fade-in">
      <header className="mb-10">
        <h2 className="text-3xl font-bold text-white mb-3">About & Privacy</h2>
        <p className="text-muted max-w-2xl text-lg">
          Financer is designed with a "Local-First" architecture. This page explains how your data is handled, where it is stored, and tracks your AI usage.
        </p>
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
              {projectedCost > BUDGET_LIMIT && (
                  <p className="text-danger text-xs mt-2 flex items-center gap-1">
                      <AlertCircle size={12} /> Warning: At this rate, you might exceed your $7.00 budget.
                  </p>
              )}
          </div>
      </div>
      {/* -------------------------------------- */}

      {/* Hero Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
        <div className="bg-surface border border-white/5 p-6 rounded-2xl flex flex-col gap-4 hover:border-primary/30 transition-colors group">
          <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center group-hover:scale-110 transition-transform">
            <Database size={24} />
          </div>
          <div>
            <h3 className="font-bold text-white mb-1">Local Storage</h3>
            <p className="text-xs text-muted leading-relaxed">
              Your data never leaves this browser. It is stored in the <code>Local Storage</code> of your device.
            </p>
          </div>
        </div>

        <div className="bg-surface border border-white/5 p-6 rounded-2xl flex flex-col gap-4 hover:border-secondary/30 transition-colors group">
           <div className="w-12 h-12 rounded-xl bg-secondary/10 text-secondary flex items-center justify-center group-hover:scale-110 transition-transform">
            <Shield size={24} />
          </div>
          <div>
            <h3 className="font-bold text-white mb-1">No Cloud DB</h3>
            <p className="text-xs text-muted leading-relaxed">
              There is no central server "Financer". Hacking the app remotely is impossible because there is no target.
            </p>
          </div>
        </div>

        <div className="bg-surface border border-white/5 p-6 rounded-2xl flex flex-col gap-4 hover:border-accent/30 transition-colors group">
           <div className="w-12 h-12 rounded-xl bg-accent/10 text-accent flex items-center justify-center group-hover:scale-110 transition-transform">
            <Cpu size={24} />
          </div>
          <div>
            <h3 className="font-bold text-white mb-1">On-Device RAM</h3>
            <p className="text-xs text-muted leading-relaxed">
              Uploaded files are processed in RAM and discarded immediately after data extraction.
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
              Communications with Google AI are encrypted via standard HTTPS. No data is shared with third parties.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Left Column: FAQ */}
        <div className="space-y-8">
           <section>
              <h3 className="text-xl font-bold text-white flex items-center gap-2 mb-4">
                 <HardDrive size={20} className="text-primary"/>
                 Where are my files saved?
              </h3>
              <div className="bg-surface border border-white/5 rounded-2xl p-6 text-sm text-muted space-y-4">
                 <p>
                    When you upload a CSV or JSON file, the application reads it into your browser's temporary memory (RAM).
                 </p>
                 <ul className="list-disc pl-5 space-y-2 text-white/80">
                    <li>The data is parsed and converted into the app's format.</li>
                    <li>The result is saved to <strong>Browser Local Storage</strong>.</li>
                    <li>The original file is <strong>discarded</strong> from memory immediately.</li>
                 </ul>
                 <p className="pt-2 border-t border-white/5">
                    <strong>Can I delete the files?</strong><br/>
                    Yes. Once the data appears in the app, you can safely delete the CSV/JSON files from your computer. The app has its own internal copy.
                 </p>
              </div>
           </section>

           <section>
              <h3 className="text-xl font-bold text-white flex items-center gap-2 mb-4">
                 <Globe size={20} className="text-secondary"/>
                 AI & Privacy (Gemini)
              </h3>
              <div className="bg-surface border border-white/5 rounded-2xl p-6 text-sm text-muted space-y-4">
                 <p>
                    This app uses Google's Gemini API for categorization and chat. Here is exactly what is sent:
                 </p>
                 <div className="grid grid-cols-2 gap-4">
                    <div className="bg-black/30 p-3 rounded-lg border border-white/5">
                       <strong className="text-primary block mb-1">Sent to AI</strong>
                       <ul className="list-disc pl-4 space-y-1 text-xs">
                          <li>Transaction Description (e.g. "Starbucks")</li>
                          <li>Amount (e.g. "5.50")</li>
                          <li>Receipt Images (if scanned)</li>
                          <li>Chat queries you type</li>
                       </ul>
                    </div>
                     <div className="bg-black/30 p-3 rounded-lg border border-white/5">
                       <strong className="text-danger block mb-1">NOT Sent</strong>
                       <ul className="list-disc pl-4 space-y-1 text-xs">
                          <li>Bank Credentials</li>
                          <li>Credit Card Numbers</li>
                          <li>Your Name/Address (unless in the CSV text)</li>
                          <li>Entire history (unless specifically asked)</li>
                       </ul>
                    </div>
                 </div>
              </div>
           </section>
        </div>

        {/* Right Column: Limits & Performance */}
        <div className="space-y-8">
            <section>
              <h3 className="text-xl font-bold text-white flex items-center gap-2 mb-4">
                 <Zap size={20} className="text-accent"/>
                 Usage Limits (API)
              </h3>
              <div className="bg-surface border border-white/5 rounded-2xl p-6 text-sm text-muted space-y-4">
                 <p>
                    The app connects to your Google AI Studio account.
                 </p>
                 <div className="space-y-3">
                    <div className="flex justify-between items-center pb-2 border-b border-white/5">
                       <span>Free Tier (Flash Model)</span>
                       <span className="text-white font-mono">15 Requests / min</span>
                    </div>
                    <div className="flex justify-between items-center pb-2 border-b border-white/5">
                       <span>Free Tier (Pro Model)</span>
                       <span className="text-white font-mono">2 Requests / min</span>
                    </div>
                 </div>
                 <div className="bg-accent/10 border border-accent/20 p-3 rounded-lg text-accent text-xs mt-2 flex gap-2">
                    <Info size={32} className="shrink-0" />
                    <p>
                       <strong>Smart Throttling:</strong> To prevent errors on the Free Tier, the CSV importer automatically pauses for <strong>2 seconds</strong> between analyzing each transaction.
                    </p>
                 </div>
              </div>
           </section>

           <section>
              <h3 className="text-xl font-bold text-white flex items-center gap-2 mb-4">
                 <FileText size={20} className="text-muted"/>
                 Performance & Storage
              </h3>
               <div className="bg-surface border border-white/5 rounded-2xl p-6 text-sm text-muted space-y-4">
                 <p>
                    <strong>Does this slow down my PC?</strong><br/>
                    No. The data is text-based (JSON) and extremely lightweight. 10,000 transactions occupy less space (~1.5MB) than a single smartphone photo.
                 </p>
                 <p>
                    <strong>Storage Limit:</strong><br/>
                    Browsers typically allow ~5MB of Local Storage per site. This is enough for years of data. If you reach the limit, simply <strong>Export Backup</strong>, clear the data, and start fresh.
                 </p>
              </div>
           </section>
        </div>

      </div>
    </div>
  );
};

export default About;