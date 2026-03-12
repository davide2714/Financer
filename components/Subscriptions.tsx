import React, { useState, useMemo, useEffect } from 'react';
import { Plus, Trash2, Edit2, X, Calendar, DollarSign, Search, Check } from 'lucide-react';
import { Subscription, Category } from '../types';

interface SubscriptionsProps {
  subscriptions: Subscription[];
  categories: Category[];
  onAddSubscription: (sub: Subscription) => void;
  onUpdateSubscription: (id: string, updates: Partial<Subscription>) => void;
  onRemoveSubscription: (id: string) => void;
}

const Subscriptions: React.FC<SubscriptionsProps> = ({
  subscriptions,
  categories,
  onAddSubscription,
  onUpdateSubscription,
  onRemoveSubscription
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<Subscription | null>(null);

  // Form State
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [frequency, setFrequency] = useState<'monthly' | 'yearly'>('monthly');
  const [categoryId, setCategoryId] = useState('');
  const [isActive, setIsActive] = useState(true);

  // Stats
  const totalMonthly = useMemo(() => {
    return subscriptions.filter(s => s.isActive).reduce((acc, sub) => {
      if (sub.frequency === 'monthly') return acc + sub.amount;
      if (sub.frequency === 'yearly') return acc + (sub.amount / 12);
      return acc;
    }, 0);
  }, [subscriptions]);

  const totalYearly = totalMonthly * 12;

  const handleOpenModal = (sub?: Subscription) => {
    if (sub) {
      setEditingSub(sub);
      setName(sub.name);
      setAmount(sub.amount.toString());
      setDate(sub.nextBillingDate);
      setFrequency(sub.frequency);
      setCategoryId(sub.categoryId);
      // Default to true if undefined (for backward compatibility)
      setIsActive(sub.isActive ?? true);
    } else {
      setEditingSub(null);
      setName('');
      setAmount('');
      setDate(new Date().toISOString().split('T')[0]);
      setFrequency('monthly');
      setCategoryId('');
      setIsActive(true);
    }
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !amount || !categoryId) return;

    const subData = {
      name,
      amount: parseFloat(amount),
      nextBillingDate: date,
      frequency,
      categoryId,
      isActive
    };

    if (editingSub) {
      onUpdateSubscription(editingSub.id, subData);
    } else {
      onAddSubscription({
        id: Date.now().toString(),
        ...subData,
        logoUrl: undefined 
      });
    }
    setIsModalOpen(false);
  };

  const filteredSubs = subscriptions.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-8 h-full overflow-y-auto">
      <header className="flex justify-between items-center mb-8">
        <div>
          <h2 className="text-3xl font-bold text-white mb-2">Subscriptions</h2>
          <p className="text-muted">Manage your recurring payments and contracts.</p>
        </div>
        <button 
          onClick={() => handleOpenModal()}
          className="bg-primary hover:bg-primary/90 text-background font-semibold px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
        >
          <Plus size={18} /> Add Subscription
        </button>
      </header>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="bg-surface border border-white/5 p-6 rounded-2xl relative overflow-hidden">
           <div className="absolute top-0 right-0 p-4 opacity-5">
              <Calendar size={100} />
           </div>
           <p className="text-muted text-sm uppercase font-bold tracking-wider mb-1">Monthly Cost</p>
           <h3 className="text-4xl font-mono text-white font-bold">€{totalMonthly.toFixed(2)}</h3>
           <p className="text-xs text-muted mt-2">Estimated recurring spend per month</p>
        </div>
        <div className="bg-surface border border-white/5 p-6 rounded-2xl relative overflow-hidden">
           <div className="absolute top-0 right-0 p-4 opacity-5">
              <DollarSign size={100} />
           </div>
           <p className="text-muted text-sm uppercase font-bold tracking-wider mb-1">Yearly Projection</p>
           <h3 className="text-4xl font-mono text-white font-bold">€{totalYearly.toFixed(2)}</h3>
           <p className="text-xs text-muted mt-2">Total estimated spend for 12 months</p>
        </div>
      </div>

      {/* Search */}
      <div className="relative mb-6 max-w-md">
         <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={18} />
         <input 
            type="text" 
            placeholder="Search subscriptions..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-surface border border-white/5 rounded-lg pl-10 pr-4 py-2 text-white focus:outline-none focus:border-primary/50 transition-colors"
          />
      </div>

      {/* List */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredSubs.map(sub => {
          const cat = categories.find(c => c.id === sub.categoryId);
          
          // Check if paid this month (only for monthly subs)
          // Logic: If today's day >= billing day, assume paid/processed for this month
          const billingDay = parseInt(sub.nextBillingDate.split('-')[2]);
          const currentDay = new Date().getDate();
          const isPaidThisMonth = sub.isActive && sub.frequency === 'monthly' && currentDay >= billingDay;

          return (
            <div key={sub.id} className={`bg-surface border border-white/5 p-4 rounded-2xl group hover:border-white/10 transition-colors ${!sub.isActive ? 'opacity-60 grayscale' : ''}`}>
              <div className="flex justify-between items-start mb-4">
                <div className="flex items-center gap-3">
                  <div 
                    className="w-12 h-12 rounded-xl flex items-center justify-center text-xl font-bold text-white shadow-inner relative"
                    style={{ backgroundColor: `${cat?.color}20`, color: cat?.color }}
                  >
                    {sub.name.charAt(0)}
                    {!sub.isActive && (
                        <div className="absolute inset-0 bg-black/60 rounded-xl flex items-center justify-center">
                            <X size={24} className="text-white" />
                        </div>
                    )}
                    {isPaidThisMonth && (
                        <div className="absolute -bottom-1 -right-1 bg-primary text-black rounded-full p-0.5 border-2 border-surface" title="Paid this month">
                            <Check size={10} strokeWidth={4} />
                        </div>
                    )}
                  </div>
                  <div>
                    <h4 className="font-bold text-white text-lg flex items-center gap-2">
                        {sub.name}
                        {!sub.isActive && <span className="text-[10px] bg-white/10 text-muted px-1.5 py-0.5 rounded uppercase tracking-wider">Inactive</span>}
                    </h4>
                    <div className="flex items-center gap-2">
                        <span className="text-xs px-2 py-0.5 rounded-full bg-white/5 text-muted border border-white/5">
                        {sub.frequency}
                        </span>
                        {isPaidThisMonth && (
                            <span className="text-[10px] text-primary font-bold uppercase tracking-wider flex items-center gap-1">
                                <Check size={10} /> Paid
                            </span>
                        )}
                    </div>
                  </div>
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => handleOpenModal(sub)} className="p-2 text-muted hover:text-white hover:bg-white/5 rounded-lg">
                    <Edit2 size={16} />
                  </button>
                  <button onClick={() => onRemoveSubscription(sub.id)} className="p-2 text-muted hover:text-danger hover:bg-danger/10 rounded-lg">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Cost</span>
                  <span className="font-mono text-white font-medium">€{sub.amount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Next Bill</span>
                  <span className="text-white">{sub.nextBillingDate}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Category</span>
                  <span style={{ color: cat?.color }}>{cat?.name || 'Uncategorized'}</span>
                </div>
              </div>
            </div>
          );
        })}
        {filteredSubs.length === 0 && (
          <div className="col-span-full py-12 text-center border border-dashed border-white/10 rounded-2xl text-muted">
             No subscriptions found.
          </div>
        )}
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-md p-6 shadow-2xl animate-fade-in-up">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-white">
                {editingSub ? 'Edit Subscription' : 'Add Subscription'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-muted hover:text-white"><X size={20}/></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-muted mb-1">Service Name</label>
                <input 
                  type="text" 
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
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
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full bg-background border border-white/10 rounded-lg px-3 py-2 text-white focus:border-primary/50 outline-none"
                    placeholder="0.00"
                  />
                </div>
                 <div>
                   <label className="block text-sm font-medium text-muted mb-1">Next Bill</label>
                   <input 
                    type="date" 
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-background border border-white/10 rounded-lg px-3 py-2 text-white focus:border-primary/50 outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-muted mb-1">Frequency</label>
                  <select 
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value as 'monthly' | 'yearly')}
                    className="w-full bg-background border border-white/10 rounded-lg px-3 py-2 text-white focus:border-primary/50 outline-none"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted mb-1">Category</label>
                  <select 
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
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

              <div className="flex items-center gap-2 pt-2">
                 <input 
                    type="checkbox" 
                    id="isActive"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="w-4 h-4 rounded border-white/10 bg-background text-primary focus:ring-primary/50"
                 />
                 <label htmlFor="isActive" className="text-sm text-white font-medium cursor-pointer select-none">
                    Active Subscription
                 </label>
              </div>

              <button 
                type="submit" 
                className="w-full py-3 mt-2 rounded-lg bg-primary text-background font-medium hover:bg-primary/90 transition-colors"
              >
                {editingSub ? 'Save Changes' : 'Create Subscription'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Subscriptions;