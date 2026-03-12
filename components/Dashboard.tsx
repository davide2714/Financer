import React, { useMemo, useState, useRef } from 'react';
import { ComposedChart, Line, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { TrendingUp, TrendingDown, Activity, Wallet, Calendar, Plus, X, Trash2, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { Subscription, Transaction, Category } from '../types';

interface DashboardProps {
  subscriptions: Subscription[];
  transactions: Transaction[];
  categories: Category[];
  onAddSubscription: (sub: Subscription) => void;
  onRemoveSubscription: (id: string) => void;
}

const Dashboard: React.FC<DashboardProps> = ({ 
  subscriptions, 
  transactions, 
  categories,
  onAddSubscription,
  onRemoveSubscription
}) => {
  const [isSubModalOpen, setIsSubModalOpen] = useState(false);
  const datePickerRef = useRef<HTMLInputElement>(null);
  
  // --- CHART STATE ---
  const [viewDate, setViewDate] = useState(new Date()); // The reference date (end date) for the chart
  const [timeRange, setTimeRange] = useState<3 | 6 | 12>(6); // Months to show

  // New Subscription Form State
  const [subName, setSubName] = useState('');
  const [subAmount, setSubAmount] = useState('');
  const [subDate, setSubDate] = useState(new Date().toISOString().split('T')[0]);
  const [subCategory, setSubCategory] = useState('');
  const [subFrequency, setSubFrequency] = useState<'monthly' | 'yearly'>('monthly');

  // --- REAL DATA CALCULATION (EXCLUDING CASH WALLET) ---
  const bankTransactions = useMemo(() => {
    return transactions.filter(t => t.paymentMethod !== 'cash');
  }, [transactions]);

  // 1. Calculate Total Balance (Income - Expenses) - All time
  const totalBalance = useMemo(() => {
    return bankTransactions.reduce((acc, txn) => {
      // Category '8' is Income
      return txn.categoryId === '8' ? acc + txn.amount : acc - txn.amount;
    }, 0);
  }, [bankTransactions]);

  // 2. Calculate Monthly Spend (Current Actual Month - Independent of Chart View)
  const currentMonthStats = useMemo(() => {
    const now = new Date();
    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const prevMonthKey = `${now.getFullYear()}-${String(now.getMonth()).padStart(2, '0')}`;

    let currentExpenses = 0;
    let prevExpenses = 0;

    bankTransactions.forEach(txn => {
      const txnMonth = txn.date.substring(0, 7);
      if (txn.categoryId !== '8') {
        if (txnMonth === currentMonthKey) currentExpenses += txn.amount;
        if (txnMonth === prevMonthKey) prevExpenses += txn.amount;
      }
    });

    const percentChange = prevExpenses > 0 
      ? ((currentExpenses - prevExpenses) / prevExpenses) * 100 
      : 0;

    return { currentExpenses, percentChange };
  }, [bankTransactions]);

  // 3. Generate Chart Data with CONTINUOUS BALANCE
  const chartData = useMemo(() => {
    // 1. Determine the start date of the visible chart window
    const endDate = new Date(viewDate);
    // Calculate the first day of the N months ago
    const startOfWindow = new Date(endDate.getFullYear(), endDate.getMonth() - timeRange + 1, 1);
    startOfWindow.setHours(0,0,0,0);

    // 2. Calculate Opening Balance: Sum of ALL transactions occurring BEFORE startOfWindow
    let runningBalance = bankTransactions.reduce((acc, txn) => {
        const txnDate = new Date(txn.date);
        // Reset time for accurate comparison
        txnDate.setHours(0,0,0,0);
        
        if (txnDate < startOfWindow) {
             const isIncome = txn.categoryId === '8';
             return isIncome ? acc + txn.amount : acc - txn.amount;
        }
        return acc;
    }, 0);

    const data = [];
    
    // 3. Build the chart buckets chronologically
    for (let i = timeRange - 1; i >= 0; i--) {
      const d = new Date(endDate.getFullYear(), endDate.getMonth() - i, 1);
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const monthLabel = d.toLocaleString('default', { month: 'short', year: timeRange === 12 ? '2-digit' : undefined });
      
      // Calculate Income/Expenses specifically for this month
      let monthIncome = 0;
      let monthExpenses = 0;

      bankTransactions.forEach(txn => {
          if (txn.date.startsWith(monthKey)) {
              if (txn.categoryId === '8') monthIncome += txn.amount;
              else monthExpenses += txn.amount;
          }
      });

      // Update the running balance (Continuity)
      runningBalance += (monthIncome - monthExpenses);

      data.push({
        monthKey,
        month: monthLabel,
        income: monthIncome,
        expenses: monthExpenses,
        balance: runningBalance,
        fullDate: d
      });
    }

    return data;
  }, [bankTransactions, viewDate, timeRange]);

  // --- HANDLERS ---
  const handleSubSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName || !subAmount || !subCategory) return;

    const newSub: Subscription = {
      id: Date.now().toString(),
      name: subName,
      amount: parseFloat(subAmount),
      frequency: subFrequency,
      nextBillingDate: subDate,
      categoryId: subCategory,
      isActive: true
    };

    onAddSubscription(newSub);
    setIsSubModalOpen(false);
    
    // Reset
    setSubName('');
    setSubAmount('');
    setSubCategory('');
  };

  const shiftMonth = (direction: number) => {
    const newDate = new Date(viewDate);
    newDate.setMonth(newDate.getMonth() + direction);
    setViewDate(newDate);
  };

  const handleJumpToToday = () => {
    setViewDate(new Date());
  };

  const handleOpenPicker = () => {
      // Use showPicker API to ensure calendar opens regardless of where clicked
      if (datePickerRef.current && 'showPicker' in datePickerRef.current) {
          try {
              (datePickerRef.current as any).showPicker();
          } catch (e) {
              // Fallback for browsers that support input date but not showPicker (rare now)
              datePickerRef.current.focus();
              datePickerRef.current.click();
          }
      } else if (datePickerRef.current) {
           datePickerRef.current.click();
      }
  };

  const isCurrentMonth = useMemo(() => {
    const now = new Date();
    return viewDate.getFullYear() === now.getFullYear() && viewDate.getMonth() === now.getMonth();
  }, [viewDate]);

  const getChartTitle = () => {
    const end = chartData[chartData.length - 1]?.fullDate;
    const start = chartData[0]?.fullDate;
    if (!end || !start) return 'Balance History';
    
    const endStr = end.toLocaleString('default', { month: 'short', year: 'numeric' });
    const startStr = start.toLocaleString('default', { month: 'short', year: 'numeric' });
    
    // If same year and simple range
    if (start.getFullYear() === end.getFullYear()) {
        return `${start.toLocaleString('default', { month: 'short' })} - ${endStr}`;
    }
    return `${startStr} - ${endStr}`;
  };

  return (
    <div className="p-8 h-full overflow-y-auto animate-fade-in relative">
      <header className="mb-8">
        <h2 className="text-3xl font-bold text-white mb-2">Overview</h2>
        <p className="text-muted">Financial snapshot based on your imported data (Bank & Cards).</p>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        
        {/* LEFT COLUMN */}
        <div className="xl:col-span-2 space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-surface border border-white/5 p-6 rounded-2xl relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                <Wallet size={80} />
              </div>
              <p className="text-muted mb-1 text-sm font-medium uppercase tracking-wider">Bank Balance</p>
              <h3 className={`text-4xl font-mono font-semibold ${totalBalance >= 0 ? 'text-white' : 'text-danger'}`}>
                ${totalBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </h3>
            </div>

            <div className="bg-surface border border-white/5 p-6 rounded-2xl relative overflow-hidden">
               <div className="absolute top-0 right-0 p-4 opacity-10">
                <Activity size={80} />
              </div>
              <p className="text-muted mb-1 text-sm font-medium uppercase tracking-wider">This Month's Spend</p>
              <h3 className="text-4xl font-mono font-semibold text-white">
                ${currentMonthStats.currentExpenses.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </h3>
              <div className={`mt-4 flex items-center gap-2 text-sm ${currentMonthStats.percentChange > 0 ? 'text-danger' : 'text-primary'}`}>
                {currentMonthStats.percentChange !== 0 && (
                  <>
                    {currentMonthStats.percentChange > 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                    <span>{Math.abs(currentMonthStats.percentChange).toFixed(1)}% {currentMonthStats.percentChange > 0 ? 'more' : 'less'} vs last month</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Main Chart */}
          <div className="bg-surface border border-white/5 p-6 rounded-2xl h-[450px] flex flex-col">
            {/* Chart Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
               <div className="flex items-center gap-4">
                  <h3 className="text-xl font-semibold text-white whitespace-nowrap">Balance & Flow</h3>
                  
                  <div className="flex items-center gap-2">
                    {/* Navigation Arrows & Date Picker */}
                    <div className="flex items-center bg-white/5 rounded-lg p-1">
                        <button onClick={() => shiftMonth(-1)} className="p-1.5 hover:text-white text-muted transition-colors"><ChevronLeft size={16}/></button>
                        
                        {/* CLICKABLE DATE PERIOD */}
                        <div 
                            className="relative group px-2 border-l border-r border-white/5 cursor-pointer hover:bg-white/5 transition-colors"
                            onClick={handleOpenPicker}
                        >
                            <div className="flex items-center gap-2 pointer-events-none">
                                <Calendar size={14} className="text-muted group-hover:text-primary transition-colors"/>
                                <span className="text-xs font-mono text-center min-w-[140px] block group-hover:text-white transition-colors" title="Click to change date">
                                    {getChartTitle()}
                                </span>
                            </div>
                            {/* Hidden Date Input for Calendar Functionality */}
                            <input 
                                ref={datePickerRef}
                                type="date" 
                                className="absolute inset-0 w-full h-full opacity-0 pointer-events-none"
                                value={viewDate.toISOString().split('T')[0]}
                                onChange={(e) => {
                                    if(e.target.value) setViewDate(new Date(e.target.value));
                                }}
                            />
                        </div>

                        <button onClick={() => shiftMonth(1)} className="p-1.5 hover:text-white text-muted transition-colors"><ChevronRight size={16}/></button>
                    </div>

                    {/* Today Button - Only shows if not current month */}
                    {!isCurrentMonth && (
                        <button 
                            onClick={handleJumpToToday}
                            className="flex items-center gap-1 text-xs text-primary bg-primary/10 hover:bg-primary/20 px-3 py-1.5 rounded-lg transition-colors font-medium ml-2 animate-fade-in"
                            title="Jump to Today"
                        >
                            <RotateCcw size={12} />
                            Today
                        </button>
                    )}
                  </div>
               </div>
               
               <div className="flex bg-white/5 rounded-lg p-1 self-start sm:self-auto">
                  <button 
                    onClick={() => setTimeRange(3)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${timeRange === 3 ? 'bg-primary text-background' : 'text-muted hover:text-white'}`}
                  >
                    3M
                  </button>
                  <button 
                    onClick={() => setTimeRange(6)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${timeRange === 6 ? 'bg-primary text-background' : 'text-muted hover:text-white'}`}
                  >
                    6M
                  </button>
                  <button 
                    onClick={() => setTimeRange(12)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${timeRange === 12 ? 'bg-primary text-background' : 'text-muted hover:text-white'}`}
                  >
                    1Y
                  </button>
               </div>
            </div>

            <div className="flex-1 w-full min-h-0">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData}>
                  <defs>
                    <linearGradient id="colorIncome" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorExpenses" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                  <XAxis 
                    dataKey="month" 
                    stroke="#71717a" 
                    fontSize={12} 
                    tickLine={false} 
                    axisLine={false} 
                  />
                  <YAxis 
                    stroke="#71717a" 
                    fontSize={12} 
                    tickLine={false} 
                    axisLine={false} 
                    tickFormatter={(value) => `$${value}`} 
                  />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a', borderRadius: '8px' }} 
                    itemStyle={{ color: '#fafafa' }} 
                    formatter={(value: number, name: string) => {
                        if (name === 'balance') return [`$${value.toFixed(2)}`, 'Total Balance'];
                        return [`$${value.toFixed(2)}`, name === 'income' ? 'Income' : 'Expenses'];
                    }} 
                  />
                  {/* Flow Areas */}
                  <Area type="monotone" dataKey="income" name="income" stroke="#10b981" strokeWidth={0} fillOpacity={1} fill="url(#colorIncome)" />
                  <Area type="monotone" dataKey="expenses" name="expenses" stroke="#3b82f6" strokeWidth={0} fillOpacity={1} fill="url(#colorExpenses)" />
                  
                  {/* Continuity Balance Line */}
                  <Line type="monotone" dataKey="balance" name="balance" stroke="#fafafa" strokeWidth={3} dot={{r: 4, strokeWidth: 2, fill: '#18181b'}} activeDot={{ r: 6 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Subscriptions Sidebar */}
        <div className="xl:col-span-1">
          <div className="bg-surface border border-white/5 p-6 rounded-2xl h-full sticky top-6 flex flex-col">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold text-white">Recurring</h3>
              <div className="text-xs text-muted bg-white/5 px-2 py-1 rounded">
                Total: ${subscriptions.reduce((acc, sub) => acc + sub.amount, 0).toFixed(2)}
              </div>
            </div>

            <div className="space-y-4 flex-1 overflow-y-auto pr-2 max-h-[calc(100vh-250px)]">
              {subscriptions.map((sub) => (
                <div key={sub.id} className="flex items-center justify-between group p-2 rounded-xl hover:bg-white/5 transition-colors relative">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-white/10 to-white/5 flex items-center justify-center text-white border border-white/10 group-hover:border-primary/50 transition-colors">
                      <Calendar size={18} />
                    </div>
                    <div>
                      <h4 className="font-medium text-white group-hover:text-primary transition-colors">{sub.name}</h4>
                      <p className="text-xs text-muted">{sub.frequency} • {sub.nextBillingDate}</p>
                    </div>
                  </div>
                  <div className="text-right flex items-center gap-3">
                    <p className="font-mono font-medium text-white">${sub.amount}</p>
                    <button 
                      onClick={() => onRemoveSubscription(sub.id)}
                      className="text-muted hover:text-danger opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
              
              {subscriptions.length === 0 && (
                <p className="text-center text-muted text-sm py-4">No subscriptions active.</p>
              )}
            </div>
             <button 
                onClick={() => setIsSubModalOpen(true)}
                className="w-full py-3 mt-4 border border-dashed border-white/10 rounded-xl text-sm text-muted hover:text-white hover:border-white/20 hover:bg-white/5 transition-all flex items-center justify-center gap-2"
              >
                <Plus size={16} /> Add Subscription
              </button>
          </div>
        </div>
      </div>

      {/* Subscription Modal */}
      {isSubModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-md p-6 shadow-2xl animate-fade-in-up">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-white">Add Subscription</h3>
              <button onClick={() => setIsSubModalOpen(false)} className="text-muted hover:text-white"><X size={20}/></button>
            </div>
            <form onSubmit={handleSubSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-muted mb-1">Service Name</label>
                <input 
                  type="text" 
                  required
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  className="w-full bg-background border border-white/10 rounded-lg px-3 py-2 text-white focus:border-primary/50 outline-none"
                  placeholder="e.g. Netflix"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                   <label className="block text-sm font-medium text-muted mb-1">Amount</label>
                   <input 
                    type="number" 
                    required
                    step="0.01"
                    value={subAmount}
                    onChange={(e) => setSubAmount(e.target.value)}
                    className="w-full bg-background border border-white/10 rounded-lg px-3 py-2 text-white focus:border-primary/50 outline-none"
                    placeholder="0.00"
                  />
                </div>
                 <div>
                   <label className="block text-sm font-medium text-muted mb-1">Billing Date</label>
                   <input 
                    type="date" 
                    required
                    value={subDate}
                    onChange={(e) => setSubDate(e.target.value)}
                    className="w-full bg-background border border-white/10 rounded-lg px-3 py-2 text-white focus:border-primary/50 outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-muted mb-1">Frequency</label>
                  <select 
                    value={subFrequency}
                    onChange={(e) => setSubFrequency(e.target.value as 'monthly' | 'yearly')}
                    className="w-full bg-background border border-white/10 rounded-lg px-3 py-2 text-white focus:border-primary/50 outline-none"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted mb-1">Category</label>
                  <select 
                    value={subCategory}
                    onChange={(e) => setSubCategory(e.target.value)}
                    className="w-full bg-background border border-white/10 rounded-lg px-3 py-2 text-white focus:border-primary/50 outline-none"
                    required
                  >
                    <option value="">Select Category</option>
                    {categories.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <button 
                type="submit" 
                className="w-full py-3 mt-2 rounded-lg bg-primary text-background font-medium hover:bg-primary/90 transition-colors"
              >
                Save Subscription
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;