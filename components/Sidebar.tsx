import React, { useState, useRef } from 'react';
import { LayoutDashboard, Receipt, MessageSquareText, PieChart, CreditCard, RotateCcw, AlertTriangle, X, CalendarRange, Download, Upload, Save, HardDrive, Check, Info, TrendingUp, Loader2, StopCircle, Wallet, CheckCircle, Sparkles, Target } from 'lucide-react';
import { View, Transaction, Category, Subscription } from '../types';

interface SidebarProps {
  currentView: View;
  onNavigate: (view: View) => void;
  onReset: (initialBalance: number) => void;
  // Data for backup
  transactions: Transaction[];
  categories: Category[];
  subscriptions: Subscription[];
  onImportData: (data: any) => void;
  lastBackupDate: number | null;
  onExport: () => void;
  // Import Status
  importState?: {
    isImporting: boolean;
    progress: number;
    total: number;
    status: string;
  };
  onStopImport?: () => void;
  onBackupComplete?: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ 
  currentView, 
  onNavigate, 
  onReset,
  onImportData,
  lastBackupDate,
  onExport,
  importState,
  onStopImport
}) => {
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [startBalance, setStartBalance] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const navItems: { id: View; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} /> },
    { id: 'transactions', label: 'Transactions', icon: <Receipt size={20} /> },
    { id: 'cash', label: 'Cash Wallet', icon: <Wallet size={20} /> },
    { id: 'subscriptions', label: 'Subscriptions', icon: <CalendarRange size={20} /> },
    { id: 'insights', label: 'Spending Insights', icon: <TrendingUp size={20} /> },
    { id: 'budget', label: 'Budget', icon: <PieChart size={20} /> },
    { id: 'goals', label: 'Goals', icon: <Target size={20} /> },
    { id: 'notes', label: 'Notes', icon: <MessageSquareText size={20} /> },
    { id: 'ai-copilot', label: 'Copilot AI', icon: <Sparkles size={20} /> },
    { id: 'about', label: 'About & Privacy', icon: <Info size={20} /> },
  ];

  const handleResetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(startBalance);
    if (isNaN(amount)) return;
    
    onReset(amount);
    setIsResetModalOpen(false);
    setStartBalance('');
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        onImportData(json);
      } catch (err) {
        alert('Invalid backup file');
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const getBackupStatus = () => {
    // 1. NO BACKUP (Red)
    if (!lastBackupDate) {
        return { 
            color: 'text-danger', 
            bg: 'bg-danger/10 border-danger/20',
            icon: <AlertTriangle size={12}/>, 
            text: 'No Backup' 
        };
    }

    const diffHours = (Date.now() - lastBackupDate) / (1000 * 60 * 60);

    // 2. TODAY - < 24 Hours (Green)
    if (diffHours < 24) {
        return { 
            color: 'text-primary', 
            bg: 'bg-primary/10 border-primary/20',
            icon: <CheckCircle size={12}/>, 
            text: 'Synced Today' 
        };
    }
    
    // 3. RECENT - < 7 Days (Orange/Yellow)
    if (diffHours < 168) { 
        return { 
            color: 'text-accent', 
            bg: 'bg-accent/10 border-accent/20',
            icon: <Save size={12}/>, 
            text: 'Recent Backup' 
        };
    }

    // 4. OVERDUE - > 7 Days (Red)
    return { 
        color: 'text-danger', 
        bg: 'bg-danger/10 border-danger/20',
        icon: <AlertTriangle size={12}/>, 
        text: 'Backup Overdue' 
    };
  };

  const status = getBackupStatus();
  
  // Calculate Progress Percentage for Import
  const progressPercent = importState && importState.total > 0 
    ? (importState.progress / importState.total) * 100 
    : 0;

  return (
    <>
      <div className="w-64 bg-surface border-r border-white/5 h-screen flex flex-col fixed left-0 top-0 z-50">
        <div className="p-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-primary/20 rounded-lg flex items-center justify-center text-primary">
              <CreditCard size={20} />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-white">Financer</h1>
          </div>
        </div>

        <nav className="flex-1 px-4 py-4 space-y-2 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                currentView === item.id
                  ? 'bg-primary/10 text-primary font-medium'
                  : 'text-muted hover:bg-white/5 hover:text-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-white/5 space-y-2 bg-black/20">
            
          {/* IMPORT STATUS BAR - Visible whenever importState has a status */}
          {importState && importState.status && (
            <div className="bg-surface border border-white/10 rounded-xl p-3 mb-3 animate-fade-in-up">
                <div className="flex justify-between items-center mb-2">
                    <span className="text-[10px] font-bold text-primary uppercase tracking-wider flex items-center gap-1">
                        {importState.isImporting && <Loader2 size={10} className="animate-spin"/>}
                        CSV Import
                    </span>
                    {importState.isImporting && onStopImport && (
                        <button 
                            onClick={onStopImport}
                            className="text-[10px] text-danger hover:underline flex items-center gap-1"
                        >
                            <StopCircle size={10} /> Stop
                        </button>
                    )}
                </div>
                <div className="w-full bg-white/10 h-1.5 rounded-full mb-2 overflow-hidden">
                    <div className="h-full bg-primary transition-all duration-300" style={{ width: `${progressPercent}%` }} />
                </div>
                <p className="text-[10px] text-muted truncate leading-tight">
                    {importState.status}
                </p>
                {importState.isImporting && (
                    <p className="text-[9px] text-muted/50 mt-1">
                        {importState.progress} / {importState.total} lines
                    </p>
                )}
            </div>
          )}

          <div className="flex items-center justify-between px-2 mb-2">
             <div className="text-xs font-semibold text-muted uppercase tracking-wider">Storage</div>
             <div className={`flex items-center gap-1.5 text-[10px] font-bold ${status.color} ${status.bg} border px-2 py-1 rounded-full shadow-sm`}>
                {status.icon}
                {status.text}
             </div>
          </div>
          
          <div className="grid grid-cols-2 gap-2">
            <button 
                onClick={onExport}
                className="flex flex-col items-center justify-center gap-1 p-2 text-xs text-muted hover:text-white hover:bg-white/5 border border-white/5 hover:border-white/10 rounded-xl transition-all"
                title="Download JSON file"
            >
                <Download size={16} />
                <span>Export</span>
            </button>
            <button 
                onClick={handleImportClick}
                className="flex flex-col items-center justify-center gap-1 p-2 text-xs text-muted hover:text-white hover:bg-white/5 border border-white/5 hover:border-white/10 rounded-xl transition-all"
                title="Upload JSON file"
            >
                <Upload size={16} />
                <span>Import</span>
            </button>
          </div>
          
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            accept=".json" 
            className="hidden" 
          />

          <button 
            onClick={() => setIsResetModalOpen(true)}
            className="w-full flex items-center justify-center gap-2 p-2 mt-2 text-xs text-muted/50 hover:text-danger hover:bg-danger/5 rounded-lg transition-colors"
          >
            <RotateCcw size={12} />
            <span>Factory Reset</span>
          </button>
        </div>
      </div>

      {/* Reset Modal */}
      {isResetModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-sm p-6 shadow-2xl animate-fade-in-up">
             <div className="flex justify-between items-start mb-4">
               <div className="flex items-center gap-3 text-danger">
                  <AlertTriangle size={24} />
                  <h3 className="text-xl font-bold text-white">Force Reset</h3>
               </div>
               <button onClick={() => setIsResetModalOpen(false)} className="text-muted hover:text-white"><X size={20}/></button>
            </div>
            
            <p className="text-muted text-sm mb-6">
              This will <strong className="text-danger">delete all transactions</strong> permanently. 
              Please enter your current account balance to restart the counter.
            </p>

            <form onSubmit={handleResetSubmit}>
              <div className="mb-6">
                <label className="block text-sm font-medium text-white mb-2">Current Balance</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted">$</span>
                  <input 
                    type="number" 
                    required
                    step="0.01"
                    value={startBalance}
                    onChange={(e) => setStartBalance(e.target.value)}
                    className="w-full bg-background border border-white/10 rounded-xl pl-8 pr-4 py-3 text-white focus:border-primary/50 outline-none font-mono text-lg"
                    placeholder="0.00"
                    autoFocus
                  />
                </div>
              </div>

              <div className="flex gap-3">
                <button 
                  type="button" 
                  onClick={() => setIsResetModalOpen(false)}
                  className="flex-1 py-3 rounded-xl text-muted hover:text-white hover:bg-white/5 transition-colors font-medium"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="flex-1 py-3 rounded-xl bg-danger text-white font-bold hover:bg-danger/90 transition-colors shadow-lg shadow-danger/20"
                >
                  Confirm Reset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default Sidebar;