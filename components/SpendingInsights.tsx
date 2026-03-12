import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Transaction, Category } from '../types';
import { generateSpendingInsights } from '../services/geminiService';
import { Calendar, Sparkles, Loader2, ArrowRight, TrendingUp, XCircle, AlertTriangle } from 'lucide-react';

interface SpendingInsightsProps {
  transactions: Transaction[];
  categories: Category[];
  analysis: string | null;
  onAnalysisChange: (val: string | null) => void;
  dateRange: { start: string, end: string };
  onDateRangeChange: (range: { start: string, end: string }) => void;
}

const SpendingInsights: React.FC<SpendingInsightsProps> = ({ 
    transactions, 
    categories,
    analysis,
    onAnalysisChange,
    dateRange,
    onDateRangeChange
}) => {
  const [isLoading, setIsLoading] = useState(false);

  // Helper Wrappers for Props
  const setStartDate = (val: string) => onDateRangeChange({ ...dateRange, start: val });
  const setEndDate = (val: string) => onDateRangeChange({ ...dateRange, end: val });

  // Quick Select Helpers
  const setRange = (days: number) => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - days);
    onDateRangeChange({
        end: end.toISOString().split('T')[0],
        start: start.toISOString().split('T')[0]
    });
  };

  const setThisMonth = () => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    onDateRangeChange({
        end: now.toISOString().split('T')[0],
        start: start.toISOString().split('T')[0]
    });
  };

  const handleAnalyze = async () => {
    if (isLoading) return;
    setIsLoading(true);
    onAnalysisChange(null); // Clear previous

    // Filter out CASH transactions for AI Analysis
    const bankTransactions = transactions.filter(t => t.paymentMethod !== 'cash');

    const result = await generateSpendingInsights(bankTransactions, categories, dateRange.start, dateRange.end);
    onAnalysisChange(result);
    setIsLoading(false);
  };

  const handleClearAnalysis = () => {
      onAnalysisChange(null);
  }

  // Calculate local stats for the preview card (excluding cash)
  const periodStats = () => {
    const txns = transactions.filter(t => t.date >= dateRange.start && t.date <= dateRange.end && t.paymentMethod !== 'cash');
    const expenses = txns.filter(t => {
        const cat = categories.find(c => c.id === t.categoryId);
        return cat && cat.id !== '8' && cat.name !== 'Income';
    });
    
    const totalSpent = expenses.reduce((sum, t) => sum + t.amount, 0);
    const count = expenses.length;
    
    return { totalSpent, count };
  };

  const stats = periodStats();

  const isError = analysis?.startsWith("Error:");

  // Custom Markdown Styles for the Report
  const MarkdownComponents = {
    strong: ({children}: any) => <strong className="font-bold text-primary shadow-sm">{children}</strong>,
    h1: ({children}: any) => <h1 className="text-2xl font-bold text-white mt-6 mb-3 border-b border-white/10 pb-2">{children}</h1>,
    h2: ({children}: any) => <h2 className="text-xl font-bold text-white mt-5 mb-3">{children}</h2>,
    h3: ({children}: any) => <h3 className="text-lg font-bold text-white mt-4 mb-2">{children}</h3>,
    ul: ({children}: any) => <ul className="list-disc pl-5 space-y-2 mb-4 text-gray-300">{children}</ul>,
    ol: ({children}: any) => <ol className="list-decimal pl-5 space-y-2 mb-4 text-gray-300">{children}</ol>,
    li: ({children}: any) => <li className="pl-1 leading-relaxed">{children}</li>,
    p: ({children}: any) => <p className="mb-4 leading-relaxed text-gray-300">{children}</p>,
    code: ({children}: any) => <code className="bg-black/30 px-1.5 py-0.5 rounded text-sm font-mono text-accent">{children}</code>
  };

  return (
    <div className="p-8 h-full overflow-y-auto animate-fade-in">
      <header className="mb-8">
        <h2 className="text-3xl font-bold text-white mb-2">Spending Evaluation</h2>
        <p className="text-muted">Select a date range and let AI analyze your bank habits to find savings.</p>
      </header>

      {/* Controls Container */}
      <div className="bg-surface border border-white/5 p-6 rounded-2xl mb-8">
        <div className="flex flex-col md:flex-row gap-6 items-end">
            
            {/* Date Inputs */}
            <div className="flex-1 grid grid-cols-2 gap-4 w-full">
                <div>
                    <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">Start Date</label>
                    <div className="relative">
                        <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={16}/>
                        <input 
                            type="date" 
                            value={dateRange.start}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="w-full bg-black/20 border border-white/10 rounded-xl pl-10 pr-4 py-3 text-white focus:border-primary/50 outline-none"
                        />
                    </div>
                </div>
                <div>
                    <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">End Date</label>
                    <div className="relative">
                        <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={16}/>
                        <input 
                            type="date" 
                            value={dateRange.end}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="w-full bg-black/20 border border-white/10 rounded-xl pl-10 pr-4 py-3 text-white focus:border-primary/50 outline-none"
                        />
                    </div>
                </div>
            </div>

            {/* Quick Actions */}
            <div className="flex gap-2">
                <button onClick={() => setRange(7)} className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-muted hover:text-white transition-colors">Last 7d</button>
                <button onClick={() => setRange(30)} className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-muted hover:text-white transition-colors">Last 30d</button>
                <button onClick={setThisMonth} className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-muted hover:text-white transition-colors">This Month</button>
            </div>

            {/* Analyze Button */}
            <button 
                onClick={handleAnalyze}
                disabled={isLoading}
                className="w-full md:w-auto px-8 py-3 bg-gradient-to-r from-primary to-secondary text-white font-bold rounded-xl hover:opacity-90 transition-opacity flex items-center justify-center gap-2 shadow-lg shadow-primary/20"
            >
                {isLoading ? <Loader2 className="animate-spin" size={20}/> : <Sparkles size={20}/>}
                <span>Evaluate Spending</span>
            </button>
        </div>

        {/* Mini Stats for Period */}
        <div className="mt-6 pt-6 border-t border-white/5 flex gap-8">
            <div>
                <span className="text-xs text-muted">Bank Transactions</span>
                <p className="text-xl font-mono text-white">{stats.count}</p>
            </div>
            <div>
                <span className="text-xs text-muted">Total Bank Expense</span>
                <p className="text-xl font-mono text-white">€{stats.totalSpent.toFixed(2)}</p>
            </div>
        </div>
      </div>

      {/* Results Section */}
      {analysis ? (
        <div className={`bg-surface border ${isError ? 'border-danger/30' : 'border-white/5'} rounded-2xl p-8 animate-fade-in-up shadow-2xl relative overflow-hidden`}>
             {/* Decorative Background */}
             <div className="absolute top-0 right-0 p-12 opacity-5 pointer-events-none">
                {isError ? <AlertTriangle size={200} className="text-danger" /> : <TrendingUp size={200} />}
             </div>

             <div className="relative z-10">
                <div className="flex items-start justify-between mb-6">
                     <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isError ? 'bg-danger/20 text-danger' : 'bg-primary/20 text-primary'}`}>
                            {isError ? <AlertTriangle size={20} /> : <Sparkles size={20} />}
                        </div>
                        <h3 className={`text-2xl font-bold m-0 ${isError ? 'text-danger' : 'text-white'}`}>
                            {isError ? 'Analysis Failed' : 'AI Financial Report'}
                        </h3>
                    </div>
                    <button onClick={handleClearAnalysis} className="text-muted hover:text-white transition-colors flex items-center gap-1 text-sm">
                        <XCircle size={16}/> Clear Report
                    </button>
                </div>
                
                {isError ? (
                    <div className="bg-danger/10 border border-danger/20 rounded-xl p-4 text-danger-50">
                        <p className="font-bold mb-2">Something went wrong while connecting to the AI.</p>
                        <code className="block bg-black/30 p-3 rounded text-sm font-mono whitespace-pre-wrap text-danger">
                            {analysis}
                        </code>
                        <p className="text-sm mt-4 text-muted">
                            Tip: If you are on Vercel, check that your <code>API_KEY</code> is set in the Project Settings (Environment Variables).
                        </p>
                    </div>
                ) : (
                    <div className="font-sans">
                        <ReactMarkdown components={MarkdownComponents}>
                            {analysis}
                        </ReactMarkdown>
                    </div>
                )}
             </div>
        </div>
      ) : (
        !isLoading && (
            <div className="flex flex-col items-center justify-center h-64 border border-dashed border-white/10 rounded-2xl text-muted bg-surface/50">
                <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4">
                    <Sparkles size={32} />
                </div>
                <p>Select a range above and click "Evaluate Spending" to generate insights.</p>
            </div>
        )
      )}

      {isLoading && (
          <div className="flex flex-col items-center justify-center h-64 animate-pulse">
              <Loader2 size={48} className="text-primary animate-spin mb-4"/>
              <p className="text-muted">Analyzing your transaction history...</p>
              <p className="text-xs text-muted/50 mt-2">Identifying patterns & opportunities</p>
          </div>
      )}
    </div>
  );
};

export default SpendingInsights;