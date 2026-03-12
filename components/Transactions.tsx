import React, { useState, useRef, useEffect } from 'react';
import { Plus, Search, Filter, Trash2, Edit2, Tag, Loader2, Upload, FileText, CheckCircle, X, Save, FileDigit, AlertTriangle, Download, Calendar, Check, ChevronDown, Mail, Banknote } from 'lucide-react';
import { Transaction, Category } from '../types';
import { analyzeTransaction } from '../services/geminiService';

interface TransactionsProps {
  transactions: Transaction[];
  categories: Category[];
  onAddTransaction: (t: Transaction) => void;
  onUpdateTransaction: (id: string, updates: Partial<Transaction>) => void;
  onDeleteTransaction: (id: string) => void;
  onUpdateCategory: (categoryId: string, name: string) => void;
  // New Props for Global Import
  onImportCSV: (file: File) => void;
  importState: {
    isImporting: boolean;
    status: string;
  };
}

const Transactions: React.FC<TransactionsProps> = ({ 
  transactions, 
  categories, 
  onAddTransaction,
  onUpdateTransaction,
  onDeleteTransaction,
  onUpdateCategory,
  onImportCSV,
  importState
}) => {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedTxn, setSelectedTxn] = useState<Transaction | null>(null); // For Edit Mode
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  
  // --- VIEW FILTER STATE ---
  const [isFilterMenuOpen, setIsFilterMenuOpen] = useState(false);
  const [viewFilter, setViewFilter] = useState<'30d' | '60d' | 'all' | 'custom'>('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const filterRef = useRef<HTMLDivElement>(null);

  // Add Transaction Form State
  const [newMerchant, setNewMerchant] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newDate, setNewDate] = useState(new Date().toISOString().split('T')[0]);
  const [newCategory, setNewCategory] = useState('');
  const [isAutoCategorizing, setIsAutoCategorizing] = useState(false);

  // EXPORT MODAL STATE
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportRange, setExportRange] = useState<'7d' | '14d' | 'month' | 'custom' | 'all'>('month');
  const [exportStartDate, setExportStartDate] = useState('');
  const [exportEndDate, setExportEndDate] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Edit Form State (synced with selectedTxn)
  const [editMerchant, setEditMerchant] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editCategory, setEditCategory] = useState('');

  useEffect(() => {
    if (selectedTxn) {
      setEditMerchant(selectedTxn.merchant);
      setEditAmount(selectedTxn.amount.toString());
      setEditDate(selectedTxn.date);
      setEditCategory(selectedTxn.categoryId);
    }
  }, [selectedTxn]);

  // Click outside to close filter menu
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (filterRef.current && !filterRef.current.contains(event.target as Node)) {
        setIsFilterMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [filterRef]);

  // Handle Export Presets
  useEffect(() => {
    if (!isExportModalOpen) return;
    
    const today = new Date();
    const formatDate = (d: Date) => d.toISOString().split('T')[0];

    if (exportRange === 'all') {
        setExportStartDate('');
        setExportEndDate('');
        return;
    }

    if (exportRange === 'custom') {
        // Keep existing values or default to today if empty
        if (!exportEndDate) setExportEndDate(formatDate(today));
        if (!exportStartDate) setExportStartDate(formatDate(today));
        return;
    }

    let start = new Date();
    
    switch (exportRange) {
        case '7d':
            start.setDate(today.getDate() - 7);
            break;
        case '14d':
            start.setDate(today.getDate() - 14);
            break;
        case 'month':
            start = new Date(today.getFullYear(), today.getMonth(), 1);
            break;
    }

    setExportEndDate(formatDate(today));
    setExportStartDate(formatDate(start));

  }, [exportRange, isExportModalOpen]);

  const handleSuggestCategory = async () => {
    if (!newMerchant) return;
    setIsAutoCategorizing(true);
    // Use dummy amount for manual entry hint
    const result = await analyzeTransaction(newMerchant, parseFloat(newAmount) || 0, categories);
    setIsAutoCategorizing(false);
    
    if (result) {
      setNewCategory(result.categoryId);
      if (result.merchantName && result.merchantName !== newMerchant) {
        setNewMerchant(result.merchantName);
      }
    }
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMerchant || !newAmount || !newCategory) return;

    const newTxn: Transaction = {
      id: Date.now().toString(),
      merchant: newMerchant,
      amount: parseFloat(newAmount),
      date: newDate,
      categoryId: newCategory,
      isRecurring: false
    };

    onAddTransaction(newTxn);
    setIsAddModalOpen(false);
    setNewMerchant('');
    setNewAmount('');
    setNewCategory('');
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTxn || !editMerchant || !editAmount || !editCategory) return;

    onUpdateTransaction(selectedTxn.id, {
      merchant: editMerchant,
      amount: parseFloat(editAmount),
      date: editDate,
      categoryId: editCategory
    });

    setSelectedTxn(null);
  };

  // --- CSV GENERATION LOGIC ---
  const generateCSVContent = (): string | null => {
    if (transactions.length === 0) return null;

    // Filter based on range
    const filteredForExport = transactions.filter(txn => {
        if (exportRange === 'all') return true;
        if (!exportStartDate || !exportEndDate) return true;
        return txn.date >= exportStartDate && txn.date <= exportEndDate;
    });

    if (filteredForExport.length === 0) {
        alert("No transactions found in the selected range.");
        return null;
    }

    // Define Headers
    const headers = ['Date', 'Merchant', 'Amount', 'Category', 'Type', 'Notes'];

    // Map Data
    const rows = filteredForExport.map(txn => {
      const category = categories.find(c => c.id === txn.categoryId);
      const isIncome = category?.id === '8' || category?.name === 'Income';
      const categoryName = category?.name || 'Uncategorized';
      
      // Escape helper for CSV cells to handle commas and quotes
      const escape = (str: string) => `"${(str || '').replace(/"/g, '""')}"`;

      return [
        txn.date,
        escape(txn.merchant),
        txn.amount.toFixed(2),
        escape(categoryName),
        isIncome ? 'Income' : 'Expense',
        escape(txn.notes || '')
      ].join(',');
    });

    return [headers.join(','), ...rows].join('\n');
  };

  const executeExportCSV = () => {
    const csvContent = generateCSVContent();
    if (!csvContent) return;

    // Create Download Link
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    
    const filename = exportRange === 'all' 
        ? `financer_export_all.csv` 
        : `financer_export_${exportStartDate}_to_${exportEndDate}.csv`;

    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    setIsExportModalOpen(false);
  };

  const handleEmailExport = async () => {
    const csvContent = generateCSVContent();
    if (!csvContent) return;

    const filename = `financer_export_${exportStartDate || 'all'}.csv`;
    const file = new File([csvContent], filename, { type: 'text/csv' });
    const subject = encodeURIComponent("Financer Transaction Export");
    const bodyText = "Attached you will find the exported transaction list.";

    // 1. Try Web Share API (Mobile & supported Desktop)
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
            await navigator.share({
                title: 'Financer Export',
                text: bodyText,
                files: [file]
            });
            setIsExportModalOpen(false);
            return;
        } catch (err) {
            console.log("Share API cancelled or failed, falling back...", err);
        }
    }

    // 2. Fallback: Download file AND Open Mailto
    // Since we cannot attach files via mailto, we download it and ask user to attach.
    // If CSV is small (< 1500 chars), we could put it in body, but CSVs get big fast.
    
    // Trigger Download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    // Open Mail Client
    const mailtoBody = encodeURIComponent(`I have downloaded the '${filename}' file to my device.\n\nHere are the transactions:\n\n(Please attach the downloaded file manually if needed)\n\n--\nFinancer App`);
    window.location.href = `mailto:?subject=${subject}&body=${mailtoBody}`;
    
    setIsExportModalOpen(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
          onImportCSV(file);
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // --- FILTER LOGIC ---
  const filteredTransactions = transactions
    .filter(t => {
      // 1. Search Filter
      const matchesSearch = t.merchant.toLowerCase().includes(searchTerm.toLowerCase());
      if (!matchesSearch) return false;

      // 2. Category Filter
      if (categoryFilter !== 'all' && t.categoryId !== categoryFilter) return false;

      // 3. Date Filter
      if (viewFilter === 'all') return true;

      const txnDate = new Date(t.date);
      const today = new Date();
      
      // Reset time parts for accurate date comparison
      txnDate.setHours(0,0,0,0);
      today.setHours(0,0,0,0);

      if (viewFilter === '30d') { // 1 Month
        const limit = new Date(today);
        limit.setDate(today.getDate() - 30);
        return txnDate >= limit;
      }

      if (viewFilter === '60d') { // 2 Months
        const limit = new Date(today);
        limit.setDate(today.getDate() - 60);
        return txnDate >= limit;
      }

      if (viewFilter === 'custom') {
         if (customStart && t.date < customStart) return false;
         if (customEnd && t.date > customEnd) return false;
         return true;
      }

      return true;
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <div className="p-8 h-full flex flex-col">
      <header className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-3xl font-bold text-white mb-2">Transactions</h2>
          <p className="text-muted">Manage your spending. Imports are automatically categorized by AI.</p>
        </div>
        <div className="flex gap-3">
            <input 
              type="file" 
              accept=".csv,.txt" 
              ref={fileInputRef} 
              className="hidden" 
              onChange={handleFileUpload} 
            />
             <button 
              onClick={() => setIsExportModalOpen(true)}
              disabled={transactions.length === 0}
              className="bg-surface border border-white/10 hover:bg-white/5 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download size={18} /> Export
            </button>
            <button 
              onClick={() => fileInputRef.current?.click()}
              disabled={importState.isImporting}
              className="bg-surface border border-white/10 hover:bg-white/5 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors disabled:opacity-50"
            >
              {importState.isImporting ? <Loader2 size={18} className="animate-spin text-primary" /> : <Upload size={18} />}
              {importState.isImporting ? 'Importing...' : 'Import CSV'}
            </button>
            <button 
              onClick={() => setIsAddModalOpen(true)}
              className="bg-primary hover:bg-primary/90 text-background font-semibold px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
            >
              <Plus size={18} /> Add Manually
            </button>
        </div>
      </header>

      {/* Local view Import Status (Optional backup display) */}
      {importState.status && (
        <div className={`mb-4 border p-3 rounded-lg flex items-center gap-3 animate-fade-in ${importState.status.includes('Error') ? 'bg-danger/10 border-danger/20 text-danger' : 'bg-primary/10 border-primary/20 text-primary'}`}>
          {importState.status.includes('Done') ? <CheckCircle size={20} /> : (importState.status.includes('Error') ? <AlertTriangle size={20}/> : <Loader2 size={20} className="animate-spin" />)}
          <span>{importState.status}</span>
        </div>
      )}

      {/* Filters Bar */}
      <div className="flex gap-4 mb-6">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={18} />
          <input 
            type="text" 
            placeholder="Search merchants..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-surface border border-white/5 rounded-lg pl-10 pr-4 py-2 text-white focus:outline-none focus:border-primary/50 transition-colors"
          />
        </div>

        <div className="relative">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className={`px-4 py-2 border rounded-lg focus:outline-none focus:border-primary/50 transition-colors appearance-none pr-10 ${
              categoryFilter === 'all' 
                ? 'bg-surface border-white/5 text-muted hover:text-white' 
                : 'bg-primary/10 border-primary/50 text-primary'
            }`}
          >
            <option value="all">All Categories</option>
            {categories.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <ChevronDown className={`absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none transition-colors ${categoryFilter === 'all' ? 'text-muted' : 'text-primary'}`} size={14} />
        </div>
        
        {/* Filter Dropdown */}
        <div className="relative" ref={filterRef}>
          <button 
            onClick={() => setIsFilterMenuOpen(!isFilterMenuOpen)}
            className={`px-4 py-2 border rounded-lg flex items-center gap-2 transition-colors ${isFilterMenuOpen || viewFilter !== 'all' ? 'bg-primary/10 border-primary/50 text-primary' : 'bg-surface border-white/5 text-muted hover:text-white'}`}
          >
            <Filter size={18} /> 
            <span>
                {viewFilter === 'all' && 'Filter'}
                {viewFilter === '30d' && 'Last 30 Days'}
                {viewFilter === '60d' && 'Last 60 Days'}
                {viewFilter === 'custom' && 'Custom Range'}
            </span>
            <ChevronDown size={14} className={`transition-transform ${isFilterMenuOpen ? 'rotate-180' : ''}`}/>
          </button>
          
          {isFilterMenuOpen && (
              <div className="absolute right-0 top-full mt-2 w-64 bg-surface border border-white/10 rounded-xl shadow-2xl z-50 animate-fade-in-up p-2">
                 <div className="space-y-1">
                     <button 
                        onClick={() => { setViewFilter('30d'); setIsFilterMenuOpen(false); }}
                        className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between ${viewFilter === '30d' ? 'bg-primary/20 text-primary' : 'text-muted hover:bg-white/5 hover:text-white'}`}
                     >
                        Last 30 Days (1 Month)
                        {viewFilter === '30d' && <Check size={14}/>}
                     </button>
                     <button 
                        onClick={() => { setViewFilter('60d'); setIsFilterMenuOpen(false); }}
                        className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between ${viewFilter === '60d' ? 'bg-primary/20 text-primary' : 'text-muted hover:bg-white/5 hover:text-white'}`}
                     >
                        Last 60 Days (2 Months)
                        {viewFilter === '60d' && <Check size={14}/>}
                     </button>
                     <button 
                        onClick={() => { setViewFilter('all'); setIsFilterMenuOpen(false); }}
                        className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between ${viewFilter === 'all' ? 'bg-primary/20 text-primary' : 'text-muted hover:bg-white/5 hover:text-white'}`}
                     >
                        All Time (Sempre)
                        {viewFilter === 'all' && <Check size={14}/>}
                     </button>
                     
                     <div className="border-t border-white/10 my-1 pt-1">
                        <button 
                            onClick={() => setViewFilter('custom')}
                            className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between ${viewFilter === 'custom' ? 'bg-primary/20 text-primary' : 'text-muted hover:bg-white/5 hover:text-white'}`}
                        >
                            Custom Range
                            {viewFilter === 'custom' && <Check size={14}/>}
                        </button>
                        
                        {viewFilter === 'custom' && (
                            <div className="p-2 space-y-2 bg-black/20 rounded-lg mt-1">
                                <div>
                                    <label className="text-[10px] uppercase text-muted font-bold">From</label>
                                    <input 
                                        type="date" 
                                        value={customStart}
                                        onChange={(e) => setCustomStart(e.target.value)}
                                        className="w-full bg-transparent border-b border-white/10 text-xs py-1 text-white focus:border-primary outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] uppercase text-muted font-bold">To</label>
                                    <input 
                                        type="date" 
                                        value={customEnd}
                                        onChange={(e) => setCustomEnd(e.target.value)}
                                        className="w-full bg-transparent border-b border-white/10 text-xs py-1 text-white focus:border-primary outline-none"
                                    />
                                </div>
                            </div>
                        )}
                     </div>
                 </div>
              </div>
          )}
        </div>
      </div>

      {/* Transactions Table */}
      {transactions.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center border border-white/5 rounded-2xl bg-surface/50 border-dashed text-muted">
           <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4">
             <FileText size={32} />
           </div>
           <h3 className="text-xl font-medium text-white mb-2">No Transactions Yet</h3>
           <p className="max-w-md text-center mb-6">Upload a bank statement CSV to automatically categorize your spending using AI.</p>
           <div className="text-xs font-mono bg-black/30 p-3 rounded text-left space-y-1">
              <p className="text-muted">Supported Columns:</p>
              <p className="text-primary">Data contabile | Data valuta | Tipologia | Entrate | Uscite</p>
              <p className="text-muted mt-2">Also supports generic CSV formats.</p>
           </div>
        </div>
      ) : (
        <div className="flex-1 bg-surface border border-white/5 rounded-2xl overflow-hidden flex flex-col">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-white/5 text-muted text-xs uppercase tracking-wider">
                <tr>
                  <th className="p-4">Date</th>
                  <th className="p-4">Merchant</th>
                  <th className="p-4">Category</th>
                  <th className="p-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredTransactions.length > 0 ? (
                    filteredTransactions.map((txn) => {
                    const category = categories.find(c => c.id === txn.categoryId);
                    const isIncome = category?.id === '8' || category?.name === 'Income';
                    
                    return (
                        <tr 
                        key={txn.id} 
                        onClick={() => setSelectedTxn(txn)}
                        className="hover:bg-white/5 transition-colors cursor-pointer group"
                        >
                        <td className="p-4 text-muted font-mono text-sm">{txn.date}</td>
                        <td className="p-4 font-medium text-white group-hover:text-primary transition-colors">
                            <div className="flex items-center gap-2">
                                <span>{txn.merchant}</span>
                                {txn.paymentMethod === 'cash' && (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/10 text-muted border border-white/10 text-[10px] font-mono" title="Cash Transaction">
                                        <Banknote size={10} />
                                        <span>CASH</span>
                                    </span>
                                )}
                            </div>
                        </td>
                        <td className="p-4">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium" style={{ backgroundColor: `${category?.color}20`, color: category?.color }}>
                            {category?.name || 'Uncategorized'}
                            </span>
                        </td>
                        <td className={`p-4 text-right font-mono ${isIncome ? 'text-primary' : 'text-white'}`}>
                            {isIncome ? '+' : ''}€{txn.amount.toFixed(2)}
                        </td>
                        </tr>
                    );
                    })
                ) : (
                    <tr>
                        <td colSpan={4} className="p-8 text-center text-muted">
                            No transactions found for the selected filter or search term.
                        </td>
                    </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Export CSV Modal */}
      {isExportModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-md p-6 shadow-2xl animate-fade-in-up">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                 <Download size={20} className="text-primary"/>
                 Export Transactions
              </h3>
              <button onClick={() => setIsExportModalOpen(false)} className="text-muted hover:text-white"><X size={20}/></button>
            </div>

            <div className="space-y-4">
               <div>
                  <label className="block text-sm font-medium text-muted mb-3">Time Range</label>
                  <div className="grid grid-cols-2 gap-2">
                     <button 
                        onClick={() => setExportRange('7d')}
                        className={`px-3 py-2 rounded-lg text-sm transition-colors border ${exportRange === '7d' ? 'bg-primary/20 border-primary text-primary font-medium' : 'bg-white/5 border-transparent text-muted hover:text-white'}`}
                     >
                        Last 7 Days
                     </button>
                     <button 
                        onClick={() => setExportRange('14d')}
                        className={`px-3 py-2 rounded-lg text-sm transition-colors border ${exportRange === '14d' ? 'bg-primary/20 border-primary text-primary font-medium' : 'bg-white/5 border-transparent text-muted hover:text-white'}`}
                     >
                        Last 2 Weeks
                     </button>
                     <button 
                        onClick={() => setExportRange('month')}
                        className={`px-3 py-2 rounded-lg text-sm transition-colors border ${exportRange === 'month' ? 'bg-primary/20 border-primary text-primary font-medium' : 'bg-white/5 border-transparent text-muted hover:text-white'}`}
                     >
                        This Month
                     </button>
                     <button 
                        onClick={() => setExportRange('all')}
                        className={`px-3 py-2 rounded-lg text-sm transition-colors border ${exportRange === 'all' ? 'bg-primary/20 border-primary text-primary font-medium' : 'bg-white/5 border-transparent text-muted hover:text-white'}`}
                     >
                        All History
                     </button>
                     <button 
                        onClick={() => setExportRange('custom')}
                        className={`col-span-2 px-3 py-2 rounded-lg text-sm transition-colors border ${exportRange === 'custom' ? 'bg-primary/20 border-primary text-primary font-medium' : 'bg-white/5 border-transparent text-muted hover:text-white'}`}
                     >
                        Custom Range
                     </button>
                  </div>
               </div>

               {/* Date Inputs - Show unless 'All History' is selected, but disable if not 'Custom' */}
               {exportRange !== 'all' && (
                  <div className="grid grid-cols-2 gap-4 pt-2 border-t border-white/5">
                     <div>
                        <label className="block text-xs font-semibold text-muted uppercase mb-1">From</label>
                        <input 
                            type="date" 
                            disabled={exportRange !== 'custom'}
                            value={exportStartDate}
                            onChange={(e) => setExportStartDate(e.target.value)}
                            className={`w-full bg-background border border-white/10 rounded-lg px-3 py-2 text-white focus:border-primary/50 outline-none ${exportRange !== 'custom' ? 'opacity-50 cursor-not-allowed' : ''}`}
                        />
                     </div>
                     <div>
                        <label className="block text-xs font-semibold text-muted uppercase mb-1">To</label>
                        <input 
                            type="date" 
                            disabled={exportRange !== 'custom'}
                            value={exportEndDate}
                            onChange={(e) => setExportEndDate(e.target.value)}
                            className={`w-full bg-background border border-white/10 rounded-lg px-3 py-2 text-white focus:border-primary/50 outline-none ${exportRange !== 'custom' ? 'opacity-50 cursor-not-allowed' : ''}`}
                        />
                     </div>
                  </div>
               )}

               <div className="flex gap-3 mt-4">
                  <button 
                      onClick={handleEmailExport}
                      className="flex-1 py-3 rounded-xl bg-white/5 border border-white/10 text-white font-medium hover:bg-white/10 transition-colors flex items-center justify-center gap-2"
                  >
                      <Mail size={18} /> Send Email
                  </button>
                  <button 
                      onClick={executeExportCSV}
                      className="flex-1 py-3 rounded-xl bg-primary text-background font-bold hover:bg-primary/90 transition-colors flex items-center justify-center gap-2"
                  >
                      <Download size={18} /> Download
                  </button>
               </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-md p-6 shadow-2xl animate-fade-in-up">
            <h3 className="text-xl font-bold text-white mb-4">New Transaction</h3>
            <form onSubmit={handleAddSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-muted mb-1">Merchant</label>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    required
                    value={newMerchant}
                    onChange={(e) => setNewMerchant(e.target.value)}
                    className="flex-1 bg-background border border-white/10 rounded-lg px-3 py-2 text-white focus:border-primary/50 outline-none"
                    placeholder="e.g. Starbucks"
                  />
                  <button 
                    type="button"
                    onClick={handleSuggestCategory}
                    disabled={!newMerchant || isAutoCategorizing}
                    className="px-3 py-2 bg-secondary/10 text-secondary rounded-lg hover:bg-secondary/20 transition-colors disabled:opacity-50"
                    title="Auto-categorize with AI"
                  >
                    {isAutoCategorizing ? <Loader2 size={18} className="animate-spin" /> : <Tag size={18} />}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                   <label className="block text-sm font-medium text-muted mb-1">Amount</label>
                   <input 
                    type="number" 
                    required
                    step="0.01"
                    value={newAmount}
                    onChange={(e) => setNewAmount(e.target.value)}
                    className="w-full bg-background border border-white/10 rounded-lg px-3 py-2 text-white focus:border-primary/50 outline-none"
                    placeholder="0.00"
                  />
                </div>
                <div>
                   <label className="block text-sm font-medium text-muted mb-1">Date</label>
                   <input 
                    type="date" 
                    required
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="w-full bg-background border border-white/10 rounded-lg px-3 py-2 text-white focus:border-primary/50 outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-muted mb-1">Category</label>
                <select 
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full bg-background border border-white/10 rounded-lg px-3 py-2 text-white focus:border-primary/50 outline-none"
                  required
                >
                  <option value="">Select a category</option>
                  {categories.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-3 mt-6 pt-4 border-t border-white/5">
                <button 
                  type="button" 
                  onClick={() => setIsAddModalOpen(false)}
                  className="flex-1 py-2 px-4 rounded-lg text-muted hover:text-white hover:bg-white/5 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="flex-1 py-2 px-4 rounded-lg bg-primary text-background font-medium hover:bg-primary/90 transition-colors"
                >
                  Add Transaction
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit/Details Modal */}
      {selectedTxn && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-lg p-6 shadow-2xl animate-fade-in-up">
            <div className="flex justify-between items-start mb-6">
               <div>
                  <h3 className="text-xl font-bold text-white">Transaction Details</h3>
                  <p className="text-xs text-muted">ID: {selectedTxn.id}</p>
               </div>
               <button onClick={() => setSelectedTxn(null)} className="text-muted hover:text-white"><X size={20}/></button>
            </div>

            {/* Original Statement Line Display */}
            <div className="bg-black/30 border border-white/5 rounded-lg p-3 mb-6">
              <div className="flex items-center gap-2 mb-1 text-muted text-xs uppercase tracking-wider font-medium">
                <FileDigit size={14} />
                Original Statement Line
              </div>
              <p className="text-sm font-mono text-white/80 break-all">
                {selectedTxn.notes || "No original statement data available."}
              </p>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-muted mb-1">Merchant Name</label>
                <input 
                  type="text" 
                  required
                  value={editMerchant}
                  onChange={(e) => setEditMerchant(e.target.value)}
                  className="w-full bg-background border border-white/10 rounded-lg px-3 py-2 text-white focus:border-primary/50 outline-none"
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                   <label className="block text-sm font-medium text-muted mb-1">Amount</label>
                   <input 
                    type="number" 
                    required
                    step="0.01"
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    className="w-full bg-background border border-white/10 rounded-lg px-3 py-2 text-white focus:border-primary/50 outline-none"
                  />
                </div>
                <div>
                   <label className="block text-sm font-medium text-muted mb-1">Date</label>
                   <input 
                    type="date" 
                    required
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full bg-background border border-white/10 rounded-lg px-3 py-2 text-white focus:border-primary/50 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-muted mb-1">Category</label>
                <select 
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  className="w-full bg-background border border-white/10 rounded-lg px-3 py-2 text-white focus:border-primary/50 outline-none"
                  required
                >
                  {categories.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div className="flex gap-3 mt-6 pt-4 border-t border-white/5">
                <button 
                  type="button" 
                  onClick={() => {
                    onDeleteTransaction(selectedTxn.id);
                    setSelectedTxn(null);
                  }}
                  className="px-4 py-2 rounded-lg border border-danger/30 text-danger hover:bg-danger/10 transition-colors flex items-center gap-2"
                >
                  <Trash2 size={18} /> Delete
                </button>
                <div className="flex-1 flex gap-3 justify-end">
                   <button 
                    type="button" 
                    onClick={() => setSelectedTxn(null)}
                    className="px-4 py-2 rounded-lg text-muted hover:text-white hover:bg-white/5 transition-colors"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    className="px-4 py-2 rounded-lg bg-primary text-background font-medium hover:bg-primary/90 transition-colors flex items-center gap-2"
                  >
                    <Save size={18} /> Save Changes
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Transactions;