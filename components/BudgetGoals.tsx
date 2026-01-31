import React, { useState } from 'react';
import { Category, Transaction } from '../types';
import { PieChart, Pencil, Trash2, Plus, X, ChevronLeft, ChevronRight, Calendar, Percent } from 'lucide-react';

interface BudgetGoalsProps {
  categories: Category[];
  transactions: Transaction[];
  onAddCategory: (cat: Category) => void;
  onUpdateCategory: (id: string, updates: Partial<Category>) => void;
  onDeleteCategory: (id: string) => void;
}

const COLORS = ['#fbbf24', '#f472b6', '#60a5fa', '#a78bfa', '#34d399', '#94a3b8', '#fb7185', '#4ade80', '#f87171', '#fb923c', '#ffffff'];

const BudgetGoals: React.FC<BudgetGoalsProps> = ({ 
  categories, 
  transactions,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [viewDate, setViewDate] = useState(new Date());

  // Form State
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState(COLORS[0]);

  // --- TIME NAVIGATION ---
  const handlePrevMonth = () => {
    const d = new Date(viewDate);
    d.setMonth(d.getMonth() - 1);
    setViewDate(d);
  };

  const handleNextMonth = () => {
    const d = new Date(viewDate);
    d.setMonth(d.getMonth() + 1);
    setViewDate(d);
  };

  const handleCurrentMonth = () => {
    setViewDate(new Date());
  };

  const currentMonthKey = viewDate.toISOString().slice(0, 7); // YYYY-MM
  const isCurrentMonth = currentMonthKey === new Date().toISOString().slice(0, 7);

  // Total expenses for the selected month (excluding Income AND Cash Transactions)
  const totalMonthlyExpenses = transactions
    .filter(t => t.date.startsWith(currentMonthKey) && t.categoryId !== '8' && t.paymentMethod !== 'cash')
    .reduce((sum, t) => sum + t.amount, 0);

  const spendingByCategory = categories
    .filter(cat => cat.id !== '8') // Skip 'Income'
    .map(cat => {
      const spent = transactions
        .filter(t => t.categoryId === cat.id && t.date.startsWith(currentMonthKey) && t.paymentMethod !== 'cash')
        .reduce((sum, t) => sum + t.amount, 0);
      
      // Percentage of TOTAL spending (Weight)
      const percentOfTotal = totalMonthlyExpenses > 0 ? (spent / totalMonthlyExpenses) * 100 : 0;
      
      return {
        ...cat,
        spent,
        percentOfTotal
      };
    })
    .sort((a, b) => b.spent - a.spent); // Sort by highest spend

  const openAddModal = () => {
    setEditingCategory(null);
    setCatName('');
    setCatColor(COLORS[0]);
    setIsModalOpen(true);
  };

  const openEditModal = (cat: Category) => {
    setEditingCategory(cat);
    setCatName(cat.name);
    setCatColor(cat.color);
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName) return;

    // We keep budget as 0 strictly for type compatibility, but it's unused in UI
    const defaultBudget = 0;

    if (editingCategory) {
      // Edit mode
      onUpdateCategory(editingCategory.id, {
        name: catName,
        color: catColor,
      });
    } else {
      // Add mode
      const newCat: Category = {
        id: Date.now().toString(),
        name: catName,
        color: catColor,
        icon: 'Tag', 
        budget: defaultBudget
      };
      onAddCategory(newCat);
    }
    setIsModalOpen(false);
  };

  return (
    <div className="p-8 h-full overflow-y-auto relative animate-fade-in">
      {/* Header with Navigation */}
      <header className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-white mb-2">Spending Breakdown</h2>
          <div className="flex items-center gap-3">
             <div className="flex items-center bg-surface border border-white/10 rounded-lg p-1">
                <button onClick={handlePrevMonth} className="p-1.5 hover:bg-white/5 rounded-md text-muted hover:text-white transition-colors">
                   <ChevronLeft size={18} />
                </button>
                <div className="px-4 font-mono font-medium text-white min-w-[140px] text-center">
                   {viewDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
                </div>
                <button onClick={handleNextMonth} className="p-1.5 hover:bg-white/5 rounded-md text-muted hover:text-white transition-colors">
                   <ChevronRight size={18} />
                </button>
             </div>
             {!isCurrentMonth && (
                 <button onClick={handleCurrentMonth} className="text-xs text-primary hover:underline flex items-center gap-1">
                    <Calendar size={12}/> Jump to Today
                 </button>
             )}
          </div>
        </div>

        <div className="flex items-center gap-4">
            <div className="text-right hidden md:block">
                <p className="text-xs text-muted uppercase">Total Spent (Bank Only)</p>
                <p className="text-xl font-mono text-white">
                    ${totalMonthlyExpenses.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
            </div>
            <button 
            onClick={openAddModal}
            className="bg-primary hover:bg-primary/90 text-background font-semibold px-4 py-2 rounded-lg flex items-center gap-2 transition-colors shadow-lg shadow-primary/20"
            >
            <Plus size={18} /> New Category
            </button>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {spendingByCategory.map(cat => {
            return (
              <div key={cat.id} className="bg-surface border border-white/5 p-6 rounded-2xl relative overflow-hidden group hover:border-white/10 transition-colors">
                
                {/* Header */}
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg flex items-center justify-center shadow-lg transition-transform group-hover:scale-110" style={{ backgroundColor: cat.color }}>
                      <PieChart size={20} className="text-background" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-white">{cat.name}</h3>
                      <div className="flex items-center mt-1">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white/5 border border-white/5 text-xs transition-colors group-hover:bg-white/10">
                           <span className="font-bold text-white">{cat.percentOfTotal.toFixed(1)}%</span>
                           <span className="text-muted text-[10px] uppercase tracking-wide opacity-70">of spend</span>
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={() => openEditModal(cat)}
                      className="p-1.5 hover:bg-white/10 rounded-lg text-muted hover:text-white transition-colors"
                    >
                      <Pencil size={14} />
                    </button>
                    <button 
                      onClick={() => onDeleteCategory(cat.id)}
                      className="p-1.5 hover:bg-danger/20 rounded-lg text-muted hover:text-danger transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Amount */}
                <div className="flex items-baseline justify-between mb-4">
                    <div className="text-3xl font-mono font-bold text-white">
                        ${cat.spent.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                </div>

                {/* Distribution Bar */}
                <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden relative">
                    <div 
                        className="h-full rounded-full transition-all duration-700"
                        style={{ 
                        width: `${Math.max(cat.percentOfTotal, 2)}%`, // Min width for visibility
                        backgroundColor: cat.color 
                        }}
                    />
                </div>
              </div>
        )})}
      </div>

      {spendingByCategory.length === 0 && (
          <div className="flex flex-col items-center justify-center h-64 border border-dashed border-white/10 rounded-2xl text-muted">
             <Calendar size={48} className="mb-4 opacity-20"/>
             <p>No expense categories found or no spending in {viewDate.toLocaleString('default', { month: 'long' })}.</p>
          </div>
      )}

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-sm p-6 shadow-2xl animate-fade-in-up">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-white">
                {editingCategory ? 'Edit Category' : 'New Category'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-muted hover:text-white"><X size={20}/></button>
            </div>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-muted mb-2">Name</label>
                <input 
                  type="text" 
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  className="w-full bg-background border border-white/10 rounded-xl px-4 py-3 text-white focus:border-primary/50 outline-none"
                  placeholder="Category Name"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-muted mb-2">Color</label>
                <div className="flex flex-wrap gap-3">
                  {COLORS.map(color => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setCatColor(color)}
                      className={`w-8 h-8 rounded-full border-2 transition-all ${
                        catColor === color ? 'border-white scale-110' : 'border-transparent hover:scale-105'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>

              <button 
                type="submit" 
                className="w-full py-3 mt-4 rounded-xl bg-primary text-background font-bold hover:bg-primary/90 transition-colors flex items-center justify-center gap-2"
              >
                {editingCategory ? 'Save Changes' : 'Create Category'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default BudgetGoals;