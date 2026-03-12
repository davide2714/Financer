import React, { useState, useMemo } from 'react';
import { Transaction, Category } from '../types';
import { Wallet, ArrowDownCircle, ArrowUpCircle, Plus, Minus, Banknote, Tag, X, Pencil, Trash2, Save, TrendingUp } from 'lucide-react';
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

interface CashWalletProps {
  transactions: Transaction[];
  categories: Category[];
  onAddTransaction: (t: Transaction) => void;
  onUpdateTransaction: (id: string, updates: Partial<Transaction>) => void;
  onDeleteTransaction: (id: string) => void;
}

const CashWallet: React.FC<CashWalletProps> = ({ 
    transactions, 
    categories, 
    onAddTransaction,
    onUpdateTransaction,
    onDeleteTransaction
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState<'withdraw' | 'expense'>('expense');
  const [editingTxn, setEditingTxn] = useState<Transaction | null>(null);

  // Form State
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

  // --- LOGIC: Calculate Cash Balance ---
  const cashTransactions = useMemo(() => {
    return transactions.filter(t => t.paymentMethod === 'cash')
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [transactions]);

  const { balance, totalIn, totalOut } = useMemo(() => {
    let b = 0;
    let inFlow = 0;
    let outFlow = 0;

    cashTransactions.forEach(t => {
      const isTopUp = t.merchant === 'ATM Withdrawal' || t.merchant === 'Cash Deposit';
      
      if (isTopUp) {
        b += t.amount;
        inFlow += t.amount;
      } else {
        b -= t.amount;
        outFlow += t.amount;
      }
    });

    return { balance: b, totalIn: inFlow, totalOut: outFlow };
  }, [cashTransactions]);

  // --- CHART DATA: Daily Expenses ---
  const chartData = useMemo(() => {
    const dailyMap = new Map<string, number>();

    // Process only expenses (not top-ups)
    cashTransactions.forEach(t => {
        const isTopUp = t.merchant === 'ATM Withdrawal' || t.merchant === 'Cash Deposit';
        if (isTopUp) return;

        const val = dailyMap.get(t.date) || 0;
        dailyMap.set(t.date, val + t.amount);
    });

    // Convert to array and sort by date ascending
    const data = Array.from(dailyMap.entries())
        .map(([date, amount]) => ({
            date,
            displayDate: new Date(date).toLocaleDateString('default', { day: '2-digit', month: 'short' }),
            amount
        }))
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    // Return last 7 active days to keep chart clean
    return data.slice(-7);
  }, [cashTransactions]);

  const handleOpenModal = (type: 'withdraw' | 'expense', txnToEdit?: Transaction) => {
    setModalType(type);
    setEditingTxn(txnToEdit || null);

    if (txnToEdit) {
        setAmount(txnToEdit.amount.toString());
        setDescription(txnToEdit.merchant);
        setCategoryId(txnToEdit.categoryId);
        setDate(txnToEdit.date);
    } else {
        setAmount('');
        setDate(new Date().toISOString().split('T')[0]);
        if (type === 'withdraw') {
            setDescription('ATM Withdrawal');
            const transferCat = categories.find(c => c.name.includes('Transfer')) || categories[0];
            setCategoryId(transferCat.id);
        } else {
            setDescription('');
            setCategoryId('');
        }
    }
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !description || !categoryId) return;

    if (editingTxn) {
        onUpdateTransaction(editingTxn.id, {
            merchant: description,
            amount: parseFloat(amount),
            categoryId,
            date,
            notes: modalType === 'withdraw' ? 'Added to Cash Wallet' : 'Paid with Cash'
        });
    } else {
        const newTxn: Transaction = {
            id: `cash-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            date: date,
            merchant: description,
            amount: parseFloat(amount),
            categoryId: categoryId,
            isRecurring: false,
            paymentMethod: 'cash',
            notes: modalType === 'withdraw' ? 'Added to Cash Wallet' : 'Paid with Cash'
        };
        onAddTransaction(newTxn);
    }
    setIsModalOpen(false);
  };

  const handleDeleteInsideModal = () => {
      if (editingTxn && window.confirm("Are you sure you want to delete this cash transaction?")) {
          onDeleteTransaction(editingTxn.id);
          setIsModalOpen(false);
      }
  };

  return (
    <div className="p-8 h-full overflow-y-auto animate-fade-in">
      <header className="mb-8">
        <h2 className="text-3xl font-bold text-white mb-2 flex items-center gap-3">
            <Wallet className="text-primary" size={32} />
            Cash Wallet
        </h2>
        <p className="text-muted">Track your physical cash. Independent from main CSV Dashboard.</p>
      </header>

      {/* Hero Card - Balance */}
      <div className="bg-gradient-to-br from-surface to-white/5 border border-white/10 rounded-2xl p-8 mb-8 relative overflow-hidden shadow-2xl">
         <div className="absolute top-0 right-0 p-8 opacity-5">
            <Banknote size={180} />
         </div>
         
         <div className="relative z-10">
            <p className="text-sm font-bold text-muted uppercase tracking-wider mb-2">Cash on Hand</p>
            <h3 className="text-6xl font-mono font-bold text-white mb-6">
                €{balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </h3>
            
            <div className="flex gap-4">
                <button 
                    onClick={() => handleOpenModal('withdraw')}
                    className="flex items-center gap-2 bg-primary text-background px-6 py-3 rounded-xl font-bold hover:bg-primary/90 transition-colors shadow-lg shadow-primary/20"
                >
                    <Plus size={20} /> ATM Withdrawal
                </button>
                <button 
                    onClick={() => handleOpenModal('expense')}
                    className="flex items-center gap-2 bg-white/10 text-white px-6 py-3 rounded-xl font-bold hover:bg-white/20 transition-colors"
                >
                    <Minus size={20} /> Record Expense
                </button>
            </div>
         </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Left Column: Stats */}
          <div className="space-y-4">
              <div className="bg-surface border border-white/5 p-5 rounded-xl flex items-center justify-between">
                  <div className="flex items-center gap-3">
                      <div className="p-3 bg-primary/10 rounded-lg text-primary">
                          <ArrowDownCircle size={24} />
                      </div>
                      <div>
                          <p className="text-xs text-muted uppercase">Total Withdrawn</p>
                          <p className="font-mono text-lg font-bold text-white">€{totalIn.toFixed(2)}</p>
                      </div>
                  </div>
              </div>

              <div className="bg-surface border border-white/5 p-5 rounded-xl flex items-center justify-between">
                  <div className="flex items-center gap-3">
                      <div className="p-3 bg-danger/10 rounded-lg text-danger">
                          <ArrowUpCircle size={24} />
                      </div>
                      <div>
                          <p className="text-xs text-muted uppercase">Cash Spent</p>
                          <p className="font-mono text-lg font-bold text-white">€{totalOut.toFixed(2)}</p>
                      </div>
                  </div>
              </div>
          </div>

          {/* Right Column: Chart + Transactions */}
          <div className="lg:col-span-2 space-y-6">
              
              {/* Spending Chart */}
              {chartData.length > 0 && (
                  <div className="bg-surface border border-white/5 rounded-2xl p-6 h-[250px] flex flex-col">
                     <div className="flex items-center gap-2 mb-4">
                        <TrendingUp size={16} className="text-accent"/>
                        <h3 className="text-sm font-bold text-white uppercase tracking-wider">Spending Trend (Last Active Days)</h3>
                     </div>
                     <div className="flex-1 w-full min-h-0">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData}>
                                <Tooltip 
                                    cursor={{fill: '#ffffff05'}}
                                    contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a', borderRadius: '8px' }}
                                    itemStyle={{ color: '#f59e0b' }}
                                    formatter={(value: number) => [`€${value.toFixed(2)}`, 'Spent']}
                                    labelStyle={{ color: '#a1a1aa' }}
                                />
                                <XAxis 
                                    dataKey="displayDate" 
                                    stroke="#52525b" 
                                    fontSize={10} 
                                    tickLine={false} 
                                    axisLine={false}
                                />
                                <Bar dataKey="amount" radius={[4, 4, 0, 0]} maxBarSize={50}>
                                    {chartData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill="#f59e0b" fillOpacity={0.8} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                     </div>
                  </div>
              )}

              {/* Transactions List */}
              <div className="bg-surface border border-white/5 rounded-2xl overflow-hidden flex flex-col h-[400px]">
                  <div className="p-4 border-b border-white/5 bg-white/5">
                      <h3 className="font-bold text-white">Recent Cash Movements</h3>
                  </div>
                  <div className="flex-1 overflow-y-auto">
                      {cashTransactions.length === 0 ? (
                          <div className="flex flex-col items-center justify-center h-full text-muted">
                              <Banknote size={48} className="mb-4 opacity-20"/>
                              <p>No cash transactions recorded.</p>
                          </div>
                      ) : (
                        <table className="w-full text-left">
                            <thead className="bg-black/20 text-muted text-xs uppercase sticky top-0 backdrop-blur-sm">
                                <tr>
                                    <th className="p-4">Date</th>
                                    <th className="p-4">Description</th>
                                    <th className="p-4 text-right">Amount</th>
                                    <th className="p-4 w-20"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {cashTransactions.map(t => {
                                    const isTopUp = t.merchant === 'ATM Withdrawal' || t.merchant === 'Cash Deposit';
                                    return (
                                        <tr 
                                            key={t.id} 
                                            onClick={() => handleOpenModal(isTopUp ? 'withdraw' : 'expense', t)}
                                            className="hover:bg-white/5 transition-colors group cursor-pointer"
                                        >
                                            <td className="p-4 text-muted font-mono text-sm">{t.date}</td>
                                            <td className="p-4 text-white">
                                                <div className="font-medium">{t.merchant}</div>
                                                <div className="text-xs text-muted mt-0.5 flex items-center gap-1">
                                                    <Tag size={10} />
                                                    {categories.find(c => c.id === t.categoryId)?.name || 'Uncategorized'}
                                                </div>
                                            </td>
                                            <td className={`p-4 text-right font-mono font-bold ${isTopUp ? 'text-primary' : 'text-white'}`}>
                                                {isTopUp ? '+' : '-'}€{t.amount.toFixed(2)}
                                            </td>
                                            {/* ISOLATED ACTION CELL - Show Edit Button Only */}
                                            <td className="p-4 text-right cursor-default" onClick={(e) => e.stopPropagation()}>
                                                <div className="flex items-center justify-end gap-1">
                                                    <button 
                                                        type="button"
                                                        onClick={() => handleOpenModal(isTopUp ? 'withdraw' : 'expense', t)}
                                                        className="p-2 text-muted hover:text-white hover:bg-white/10 rounded-lg transition-colors flex items-center gap-2"
                                                        title="Edit Transaction"
                                                    >
                                                        <Pencil size={16} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                      )}
                  </div>
              </div>
          </div>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-sm p-6 shadow-2xl animate-fade-in-up">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-white">
                 {editingTxn ? 'Edit Transaction' : (modalType === 'withdraw' ? 'ATM Withdrawal' : 'Cash Expense')}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-muted hover:text-white"><X size={20}/></button>
            </div>
            
            <form onSubmit={handleSubmit} className="space-y-4">
               <div>
                <label className="block text-sm font-medium text-muted mb-1">Amount</label>
                <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted">€</span>
                    <input 
                        type="number" 
                        required
                        step="0.01"
                        autoFocus
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        className="w-full bg-background border border-white/10 rounded-xl pl-8 pr-4 py-3 text-white focus:border-primary/50 outline-none font-mono text-lg"
                        placeholder="0.00"
                    />
                </div>
              </div>

              {(modalType === 'expense' || editingTxn) && (
                  <div>
                    <label className="block text-sm font-medium text-muted mb-1">Description</label>
                    <input 
                        type="text" 
                        required
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        className="w-full bg-background border border-white/10 rounded-lg px-3 py-2 text-white focus:border-primary/50 outline-none"
                        placeholder="e.g. Pizza"
                    />
                  </div>
              )}

              <div className="grid grid-cols-1 gap-4">
                 <div>
                   <label className="block text-sm font-medium text-muted mb-1">Date</label>
                   <input 
                    type="date" 
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-background border border-white/10 rounded-lg px-3 py-2 text-white focus:border-primary/50 outline-none"
                  />
                </div>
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

              <div className="flex gap-3 mt-6 pt-4 border-t border-white/5">
                  {editingTxn && (
                      <button 
                        type="button" 
                        onClick={handleDeleteInsideModal}
                        className="p-3 rounded-xl border border-danger/30 text-danger hover:bg-danger/10 transition-colors"
                        title="Delete Transaction"
                      >
                        <Trash2 size={20} />
                      </button>
                  )}
                  <button 
                    type="submit" 
                    className={`flex-1 py-3 rounded-xl font-bold transition-colors flex items-center justify-center gap-2 ${modalType === 'withdraw' && !editingTxn ? 'bg-primary text-background hover:bg-primary/90' : 'bg-white/10 text-white hover:bg-white/20'}`}
                  >
                    {editingTxn ? <Save size={18} /> : (modalType === 'withdraw' ? <Plus size={18} /> : <Minus size={18} />)}
                    {editingTxn ? 'Save Changes' : (modalType === 'withdraw' ? 'Add to Wallet' : 'Record Expense')}
                  </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default CashWallet;