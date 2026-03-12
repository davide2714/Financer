import React, { useState } from 'react';
import { Target, Plus, Trash2, Edit2, X, Save, Calendar, ArrowRight, TrendingUp, Wallet, RefreshCw, CheckCircle2, Coins, History, Layers } from 'lucide-react';
import { Goal } from '../types';

interface GoalsProps {
  goals: Goal[];
  onAddGoal: (goal: Goal) => void;
  onUpdateGoal: (id: string, updates: Partial<Goal>) => void;
  onDeleteGoal: (id: string) => void;
}

const Goals: React.FC<GoalsProps> = ({ goals, onAddGoal, onUpdateGoal, onDeleteGoal }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAddFundsModalOpen, setIsAddFundsModalOpen] = useState(false);
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [secondaryTargetAmount, setSecondaryTargetAmount] = useState('');
  const [monthlyAmount, setMonthlyAmount] = useState('');
  const [initialAmount, setInitialAmount] = useState('');
  const [tradeInValue, setTradeInValue] = useState('');
  const [useTradeIn, setUseTradeIn] = useState(false);
  
  const [extraAmount, setExtraAmount] = useState('');

  const openAddModal = () => {
    setEditingGoal(null);
    setName('');
    setTargetAmount('');
    setSecondaryTargetAmount('');
    setMonthlyAmount('');
    setInitialAmount('0');
    setTradeInValue('0');
    setUseTradeIn(false);
    setIsModalOpen(true);
  };

  const openEditModal = (goal: Goal) => {
    setEditingGoal(goal);
    setName(goal.name);
    setTargetAmount(goal.targetAmount.toString());
    setSecondaryTargetAmount(goal.secondaryTargetAmount?.toString() || '');
    setMonthlyAmount(goal.monthlyAmount.toString());
    setInitialAmount(goal.initialAmount.toString());
    setTradeInValue(goal.tradeInValue.toString());
    setUseTradeIn(goal.useTradeIn);
    setIsModalOpen(true);
  };

  const openAddFundsModal = (goalId: string) => {
    setSelectedGoalId(goalId);
    setExtraAmount('');
    setIsAddFundsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseFloat(targetAmount);
    const secondaryTarget = secondaryTargetAmount ? parseFloat(secondaryTargetAmount) : undefined;
    const monthly = parseFloat(monthlyAmount);
    const initial = parseFloat(initialAmount) || 0;
    const tradeIn = parseFloat(tradeInValue) || 0;

    if (!name || isNaN(target) || isNaN(monthly) || monthly <= 0) return;

    if (editingGoal) {
      onUpdateGoal(editingGoal.id, {
        name,
        targetAmount: target,
        secondaryTargetAmount: secondaryTarget,
        monthlyAmount: monthly,
        initialAmount: initial,
        tradeInValue: tradeIn,
        useTradeIn
      });
    } else {
      const newGoal: Goal = {
        id: Date.now().toString(),
        name,
        targetAmount: target,
        secondaryTargetAmount: secondaryTarget,
        monthlyAmount: monthly,
        initialAmount: initial,
        tradeInValue: tradeIn,
        useTradeIn,
        extraSavings: 0,
        createdAt: Date.now()
      };
      onAddGoal(newGoal);
    }
    setIsModalOpen(false);
  };

  const handleAddFunds = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGoalId) return;
    const amount = parseFloat(extraAmount);
    if (isNaN(amount) || amount <= 0) return;

    const goal = goals.find(g => g.id === selectedGoalId);
    if (goal) {
      onUpdateGoal(selectedGoalId, {
        extraSavings: (goal.extraSavings || 0) + amount
      });
    }
    setIsAddFundsModalOpen(false);
  };

  const getMonthsPassed = (createdAt: number) => {
    const start = new Date(createdAt);
    const now = new Date();
    return Math.max(0, (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth()));
  };

  const calculateTotalSaved = (goal: Goal) => {
    const monthsPassed = getMonthsPassed(goal.createdAt);
    const autoSavings = monthsPassed * goal.monthlyAmount;
    const tradeIn = goal.useTradeIn ? goal.tradeInValue : 0;
    const total = goal.initialAmount + autoSavings + (goal.extraSavings || 0) + tradeIn;
    return Math.round(total * 100) / 100;
  };

  const calculateRemainingMonths = (target: number, monthly: number, currentSaved: number) => {
    const remaining = target - currentSaved;
    if (remaining <= 0) return 0;
    return Math.ceil(remaining / monthly);
  };

  return (
    <div className="p-8 max-w-6xl mx-auto animate-fade-in">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h2 className="text-3xl font-bold text-white tracking-tight flex items-center gap-3">
            <Target className="text-primary" size={32} />
            Goals
          </h2>
          <p className="text-muted mt-1">Plan your future purchases and track your progress.</p>
        </div>
        <button
          onClick={openAddModal}
          className="bg-primary text-white px-6 py-3 rounded-xl font-bold hover:bg-primary/90 transition-all flex items-center gap-2 shadow-lg shadow-primary/20"
        >
          <Plus size={20} />
          New Goal
        </button>
      </div>

      {goals.length === 0 ? (
        <div className="bg-surface border border-white/5 rounded-3xl p-12 text-center flex flex-col items-center justify-center">
          <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center text-muted mb-4">
            <Target size={32} />
          </div>
          <h3 className="text-xl font-bold text-white mb-2">No goals yet</h3>
          <p className="text-muted max-w-sm mb-8">
            Start by adding a goal for something you want to buy, like a new laptop or a vacation.
          </p>
          <button
            onClick={openAddModal}
            className="text-primary font-bold hover:underline flex items-center gap-2"
          >
            <Plus size={20} /> Create your first goal
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {goals.map((goal) => {
            const totalSaved = calculateTotalSaved(goal);
            const progress = Math.min((totalSaved / goal.targetAmount) * 100, 100);
            const isMainCompleted = totalSaved >= goal.targetAmount - 0.01;
            
            const secondaryProgress = goal.secondaryTargetAmount 
              ? Math.min((totalSaved / goal.secondaryTargetAmount) * 100, 100)
              : null;
            const isSecondaryCompleted = goal.secondaryTargetAmount 
              ? totalSaved >= goal.secondaryTargetAmount - 0.01 
              : false;

            const monthsRemaining = calculateRemainingMonths(goal.targetAmount, goal.monthlyAmount, totalSaved);
            const secondaryMonthsRemaining = goal.secondaryTargetAmount 
              ? calculateRemainingMonths(goal.secondaryTargetAmount, goal.monthlyAmount, totalSaved)
              : null;

            const monthsPassed = getMonthsPassed(goal.createdAt);

            return (
              <div key={goal.id} className={`bg-surface border p-6 rounded-3xl relative overflow-hidden flex flex-col transition-all duration-300 group ${isMainCompleted ? 'border-success/40 shadow-[0_0_20px_rgba(34,197,94,0.1)]' : 'border-white/5 hover:border-primary/30'}`}>
                <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity flex gap-2">
                  <button onClick={() => openEditModal(goal)} className="p-2 bg-white/5 hover:bg-white/10 rounded-lg text-muted hover:text-white transition-colors">
                    <Edit2 size={16} />
                  </button>
                  <button onClick={() => onDeleteGoal(goal.id)} className="p-2 bg-white/5 hover:bg-danger/10 rounded-lg text-muted hover:text-danger transition-colors">
                    <Trash2 size={16} />
                  </button>
                </div>

                <div className="flex items-center gap-4 mb-6">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-500 ${isMainCompleted ? 'bg-success text-white shadow-[0_0_15px_rgba(34,197,94,0.5)]' : 'bg-primary/10 text-primary'}`}>
                    {isMainCompleted ? <CheckCircle2 size={24} /> : <Target size={24} />}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white truncate max-w-[150px]">{goal.name}</h3>
                    <p className="text-xs text-muted">Created {new Date(goal.createdAt).toLocaleDateString()}</p>
                  </div>
                </div>

                <div className="space-y-6 flex-1">
                  <div className="flex justify-between items-end">
                    <div>
                      <p className="text-xs text-muted uppercase tracking-wider font-bold mb-1">Target</p>
                      <p className="text-2xl font-mono font-bold text-white">€{goal.targetAmount.toLocaleString()}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-muted uppercase tracking-wider font-bold mb-1">Monthly</p>
                      <p className="text-xl font-mono font-bold text-primary">€{goal.monthlyAmount.toLocaleString()}</p>
                    </div>
                  </div>

                  {/* Progress Bars Container */}
                  <div className="space-y-4">
                    {/* Primary Progress Bar */}
                    <div className="space-y-2">
                      <div className="flex justify-between text-[10px] uppercase font-bold tracking-widest">
                        <span className="text-muted">Main Goal</span>
                        <span className={isMainCompleted ? 'text-success' : 'text-primary'}>{progress.toFixed(1)}%</span>
                      </div>
                      <div className={`h-2 rounded-full overflow-hidden transition-colors duration-500 ${isMainCompleted ? 'bg-success/20' : 'bg-white/5'}`}>
                        <div 
                          className={`h-full transition-all duration-1000 ${isMainCompleted ? 'bg-success shadow-[0_0_10px_rgba(34,197,94,0.5)]' : 'bg-primary'}`}
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>

                    {/* Secondary Progress Bar */}
                    {goal.secondaryTargetAmount && secondaryProgress !== null && (
                      <div className={`space-y-2 p-3 rounded-2xl border transition-all duration-500 ${isSecondaryCompleted ? 'bg-success/10 border-success/30' : 'bg-white/5 border-white/5'}`}>
                        <div className="flex justify-between text-[10px] uppercase font-bold tracking-widest">
                          <span className={`${isSecondaryCompleted ? 'text-success' : 'text-accent'} flex items-center gap-1`}>
                            <Layers size={10} /> Secondary Goal (€{goal.secondaryTargetAmount.toLocaleString()})
                          </span>
                          <span className={isSecondaryCompleted ? 'text-success' : 'text-accent'}>{secondaryProgress.toFixed(1)}%</span>
                        </div>
                        <div className={`h-1.5 rounded-full overflow-hidden transition-colors duration-500 ${isSecondaryCompleted ? 'bg-success/20' : 'bg-white/10'}`}>
                          <div 
                            className={`h-full transition-all duration-1000 ${isSecondaryCompleted ? 'bg-success shadow-[0_0_8px_rgba(34,197,94,0.4)]' : 'bg-accent'}`}
                            style={{ width: `${secondaryProgress}%` }}
                          />
                        </div>
                        {!isSecondaryCompleted && (
                           <p className="text-[9px] text-muted text-right">
                             Reach in {secondaryMonthsRemaining} months
                           </p>
                        )}
                      </div>
                    )}

                    <div className="flex justify-between text-[10px] text-muted font-mono px-1">
                      <span>€{totalSaved.toLocaleString()} saved</span>
                      <span>€{Math.max(0, goal.targetAmount - totalSaved).toLocaleString()} left</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <div className="bg-white/5 rounded-xl p-2 border border-white/5">
                      <p className="text-[9px] text-muted uppercase font-bold mb-1 flex items-center gap-1">
                        <History size={10} /> Auto Saved
                      </p>
                      <p className="text-xs font-mono text-white">€{(monthsPassed * goal.monthlyAmount).toLocaleString()}</p>
                      <p className="text-[8px] text-muted mt-0.5">{monthsPassed} months passed</p>
                    </div>
                    <div className="bg-white/5 rounded-xl p-2 border border-white/5">
                      <p className="text-[9px] text-muted uppercase font-bold mb-1 flex items-center gap-1">
                        <Coins size={10} /> Extra
                      </p>
                      <p className="text-xs font-mono text-white">€{(goal.extraSavings || 0).toLocaleString()}</p>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-white/5">
                    <div className="flex items-center gap-3 text-white">
                      <Calendar size={18} className="text-accent" />
                      <div>
                        {isMainCompleted ? (
                          <p className="text-sm font-bold text-success">Main Goal Reached!</p>
                        ) : (
                          <p className="text-sm font-medium">
                            Finish in: <span className="text-accent font-bold">{monthsRemaining} months</span>
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-6 border-t border-white/5 flex items-center justify-between">
                  <button 
                    onClick={() => openAddFundsModal(goal.id)}
                    className="flex items-center gap-2 text-xs font-bold text-primary hover:text-primary/80 transition-colors"
                  >
                    <Plus size={14} />
                    Add Extra Funds
                  </button>
                  <ArrowRight size={16} className="text-muted group-hover:text-primary transition-colors group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Main Goal Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-surface border border-white/10 rounded-3xl w-full max-w-md p-8 shadow-2xl animate-fade-in-up max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-2xl font-bold text-white">{editingGoal ? 'Edit Goal' : 'New Goal'}</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-muted hover:text-white transition-colors">
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-muted mb-2">Goal Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-background border border-white/10 rounded-xl px-4 py-3 text-white focus:border-primary/50 outline-none transition-all"
                  placeholder="e.g. New MacBook Pro"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-muted mb-2">Main Target (€)</label>
                  <input
                    type="number"
                    required
                    step="any"
                    inputMode="decimal"
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(e.target.value)}
                    className="w-full bg-background border border-white/10 rounded-xl px-4 py-3 text-white focus:border-primary/50 outline-none transition-all font-mono"
                    placeholder="2000"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted mb-2 text-accent">Secondary Target (€)</label>
                  <input
                    type="number"
                    step="any"
                    inputMode="decimal"
                    value={secondaryTargetAmount}
                    onChange={(e) => setSecondaryTargetAmount(e.target.value)}
                    className="w-full bg-background border border-white/10 rounded-xl px-4 py-3 text-white focus:border-accent/50 outline-none transition-all font-mono"
                    placeholder="e.g. 1700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-muted mb-2">Monthly Saving (€)</label>
                <input
                  type="number"
                  required
                  step="any"
                  inputMode="decimal"
                  value={monthlyAmount}
                  onChange={(e) => setMonthlyAmount(e.target.value)}
                  className="w-full bg-background border border-white/10 rounded-xl px-4 py-3 text-white focus:border-primary/50 outline-none transition-all font-mono"
                  placeholder="100"
                />
              </div>

              <div className="space-y-4 pt-4 border-t border-white/5">
                <div className="flex items-center gap-2 text-primary mb-2">
                  <Wallet size={16} />
                  <span className="text-sm font-bold uppercase tracking-wider">Initial Funds</span>
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted mb-2">Money Already Saved (€)</label>
                  <input
                    type="number"
                    step="any"
                    inputMode="decimal"
                    value={initialAmount}
                    onChange={(e) => setInitialAmount(e.target.value)}
                    className="w-full bg-background border border-white/10 rounded-xl px-4 py-3 text-white focus:border-primary/50 outline-none transition-all font-mono"
                    placeholder="0"
                  />
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t border-white/5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-accent">
                    <RefreshCw size={16} />
                    <span className="text-sm font-bold uppercase tracking-wider">Trade-in (Permuta)</span>
                  </div>
                  <button 
                    type="button"
                    onClick={() => setUseTradeIn(!useTradeIn)}
                    className={`w-12 h-6 rounded-full transition-all relative ${useTradeIn ? 'bg-accent' : 'bg-white/10'}`}
                  >
                    <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${useTradeIn ? 'left-7' : 'left-1'}`} />
                  </button>
                </div>
                
                {useTradeIn && (
                  <div className="animate-fade-in">
                    <label className="block text-sm font-medium text-muted mb-2">Trade-in Value (€)</label>
                    <input
                      type="number"
                      step="any"
                      inputMode="decimal"
                      value={tradeInValue}
                      onChange={(e) => setTradeInValue(e.target.value)}
                      className="w-full bg-background border border-white/10 rounded-xl px-4 py-3 text-white focus:border-primary/50 outline-none transition-all font-mono"
                      placeholder="0"
                    />
                  </div>
                )}
              </div>

              <div className="flex gap-4 pt-4">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-4 rounded-xl text-muted hover:text-white hover:bg-white/5 transition-all font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-4 rounded-xl bg-primary text-white font-bold hover:bg-primary/90 transition-all shadow-lg shadow-primary/20 flex items-center justify-center gap-2"
                >
                  <Save size={20} />
                  {editingGoal ? 'Update Goal' : 'Create Goal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Funds Modal */}
      {isAddFundsModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[110] flex items-center justify-center p-4">
          <div className="bg-surface border border-white/10 rounded-3xl w-full max-w-xs p-6 shadow-2xl animate-fade-in-up">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <Plus size={20} className="text-primary" />
                Add Funds
              </h3>
              <button onClick={() => setIsAddFundsModalOpen(false)} className="text-muted hover:text-white transition-colors">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddFunds} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-muted mb-2">Amount to add (€)</label>
                <input
                  type="number"
                  required
                  step="any"
                  inputMode="decimal"
                  value={extraAmount}
                  onChange={(e) => setExtraAmount(e.target.value)}
                  className="w-full bg-background border border-white/10 rounded-xl px-4 py-3 text-white focus:border-primary/50 outline-none transition-all font-mono text-center text-xl"
                  placeholder="0.00"
                  autoFocus
                />
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsAddFundsModalOpen(false)}
                  className="flex-1 py-3 rounded-xl text-muted hover:text-white hover:bg-white/5 transition-all font-bold text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 rounded-xl bg-primary text-white font-bold hover:bg-primary/90 transition-all shadow-lg shadow-primary/20 text-sm"
                >
                  Add Funds
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Goals;
