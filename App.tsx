import React, { useState, useEffect, useRef } from 'react';
import { Download, AlertTriangle, X, Loader2, StopCircle, Sun, Cloud, CloudRain, Snowflake, Zap, MapPin, Clock, Calculator as CalculatorIcon } from 'lucide-react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import Transactions from './components/Transactions';
import CopilotAI from './components/CopilotAI';
import BudgetGoals from './components/BudgetGoals';
import Subscriptions from './components/Subscriptions';
import About from './components/About';
import SpendingInsights from './components/SpendingInsights';
import CashWallet from './components/CashWallet';
import Calculator from './components/Calculator';
import Notes from './components/Notes';
import Goals from './components/Goals';
import { View, Transaction, Category, Subscription, Message, Goal, Note } from './types';
import { INITIAL_TRANSACTIONS, INITIAL_CATEGORIES, INITIAL_SUBSCRIPTIONS } from './constants';
import { analyzeTransaction } from './services/geminiService';

// --- CSV HELPERS ---
const splitCsvLine = (line: string): string[] => {
  const semicolonCount = (line.match(/;/g) || []).length;
  const commaCount = (line.match(/,/g) || []).length;
  // Prefer semicolon for European CSVs
  const separator = semicolonCount >= commaCount ? ';' : ',';
  
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
          inQuotes = !inQuotes;
      } else if (char === separator && !inQuotes) {
          result.push(current.trim().replace(/^"|"$/g, '').trim());
          current = '';
      } else {
          current += char;
      }
  }
  result.push(current.trim().replace(/^"|"$/g, '').trim());
  return result;
};

const parseDate = (val: string): string | null => {
  if (!val) return null;
  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = val.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  
  // YYYY-MM-DD
  const iso = Date.parse(val);
  if (!isNaN(iso)) return new Date(iso).toISOString().split('T')[0];
  
  return null;
};

const parseNumber = (val: string): number => {
  if (!val) return 0;
  // Remove currency symbols and spaces, keep numbers, dots, commas, signs
  let clean = val.replace(/[€$£\s]/g, '');
  
  // Strict European/Italian Check: 
  // If it has a comma, and that comma is AFTER the last dot (if any), 
  // OR if it has a comma and NO dots -> Treat comma as Decimal Separator.
  const lastDot = clean.lastIndexOf('.');
  const lastComma = clean.lastIndexOf(',');
  
  if (lastComma > -1 && lastComma > lastDot) {
      // It's Italian/European (e.g. 1.200,50 or 12,50)
      // Remove all dots (thousands)
      clean = clean.replace(/\./g, '');
      // Replace comma with dot (decimal)
      clean = clean.replace(',', '.');
  } else {
      // It's US/International (e.g. 1,200.50) OR Plain Integer
      // Remove commas (thousands)
      clean = clean.replace(/,/g, '');
  }

  const num = parseFloat(clean);
  return isNaN(num) ? 0 : num;
};

// Simple Local Fallback for when AI Quota is exceeded
const localCategorizationFallback = (description: string, categories: Category[]): string | null => {
    const lowerDesc = description.toLowerCase();
    
    // Simple keywords mapping
    const keywords: Record<string, string> = {
        'uber': 'Transportation',
        'lyft': 'Transportation',
        'train': 'Transportation',
        'trenitalia': 'Transportation',
        'italo': 'Transportation',
        'bus': 'Transportation',
        'shell': 'Transportation',
        'eni': 'Transportation',
        'netflix': 'Entertainment',
        'spotify': 'Entertainment',
        'cinema': 'Entertainment',
        'apple': 'Technology',
        'amazon': 'Shopping',
        'supermarket': 'Food & Dining',
        'grocery': 'Food & Dining',
        'carrefour': 'Food & Dining',
        'esselunga': 'Food & Dining',
        'coop': 'Food & Dining',
        'conad': 'Food & Dining',
        'lidl': 'Food & Dining',
        'restaurant': 'Food & Dining',
        'ristorante': 'Food & Dining',
        'cafe': 'Food & Dining',
        'bar': 'Food & Dining',
        'coffee': 'Food & Dining',
        'mcdonald': 'Food & Dining',
        'burger': 'Food & Dining',
        'hospital': 'Health',
        'pharmacy': 'Health',
        'farmacia': 'Health',
        'doctor': 'Health',
        'electric': 'Utilities',
        'enel': 'Utilities',
        'a2a': 'Utilities',
        'water': 'Utilities',
        'gas': 'Utilities',
        'salary': 'Income',
        'stipendio': 'Income',
        'bonifico': 'Income',
        'deposit': 'Income',
        'refund': 'Income',
        'rimborso': 'Income'
    };

    for (const [key, catName] of Object.entries(keywords)) {
        if (lowerDesc.includes(key)) {
            const cat = categories.find(c => c.name.toLowerCase().includes(catName.toLowerCase()));
            if (cat) return cat.id;
        }
    }
    return null; // Keep generic default if no keyword matches
};

// --- WEATHER & TIME WIDGET COMPONENT ---
interface WeatherData {
  temp: number;
  code: number;
}

const WeatherWidget: React.FC = () => {
  const [time, setTime] = useState('');
  const [date, setDate] = useState('');
  const [weatherPD, setWeatherPD] = useState<WeatherData | null>(null);
  const [weatherMI, setWeatherMI] = useState<WeatherData | null>(null);

  // Time Updater
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTime(now.toLocaleTimeString('it-IT', { 
        timeZone: 'Europe/Rome', 
        hour: '2-digit', 
        minute: '2-digit' 
      }));
      // Set concise date
      setDate(now.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Weather Fetcher (Open-Meteo API - No Key Required)
  useEffect(() => {
    const fetchWeather = async (lat: number, lon: number) => {
      try {
        const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code`);
        const data = await res.json();
        return {
          temp: data.current.temperature_2m,
          code: data.current.weather_code
        };
      } catch (e) {
        return null;
      }
    };

    const loadData = async () => {
      // Padova
      const pd = await fetchWeather(45.4064, 11.8768);
      setWeatherPD(pd);
      
      // Milano
      const mi = await fetchWeather(45.4642, 9.1900);
      setWeatherMI(mi);
    };

    loadData();
    // Refresh weather every 30 mins
    const interval = setInterval(loadData, 30 * 60 * 1000); 
    return () => clearInterval(interval);
  }, []);

  const getWeatherIcon = (code: number) => {
    // WMO Weather interpretation codes
    if (code === 0) return <Sun size={14} className="text-yellow-400" />;
    if (code >= 1 && code <= 3) return <Cloud size={14} className="text-gray-400" />;
    if (code >= 51 && code <= 67) return <CloudRain size={14} className="text-blue-400" />;
    if (code >= 71 && code <= 77) return <Snowflake size={14} className="text-white" />;
    if (code >= 95) return <Zap size={14} className="text-yellow-600" />;
    return <Cloud size={14} className="text-gray-400" />;
  };

  return (
    <div className="absolute top-6 right-8 z-50 flex items-center gap-4 bg-black/40 backdrop-blur-md border border-white/10 px-4 py-2 rounded-full shadow-xl animate-fade-in">
      
      {/* Date & Time */}
      <div className="flex items-center gap-3 pr-4 border-r border-white/10">
        <span className="text-xs font-semibold text-muted uppercase tracking-wider hidden sm:block">{date}</span>
        <div className="w-px h-3 bg-white/10 hidden sm:block"></div>
        <div className="flex items-center gap-2">
            <Clock size={14} className="text-primary" />
            <span className="font-mono text-sm font-bold text-white">{time}</span>
        </div>
      </div>

      {/* Weather Padova */}
      <div className="flex items-center gap-2">
        <span className="text-[10px] uppercase font-bold text-muted tracking-wider hidden sm:inline">PD</span>
        {weatherPD ? (
          <div className="flex items-center gap-1.5">
            {getWeatherIcon(weatherPD.code)}
            <span className="font-mono text-xs text-white">{Math.round(weatherPD.temp)}°</span>
          </div>
        ) : <Loader2 size={12} className="animate-spin text-muted"/>}
      </div>

      {/* Weather Milano */}
      <div className="flex items-center gap-2 pl-2 sm:pl-0">
        <span className="text-[10px] uppercase font-bold text-muted tracking-wider hidden sm:inline">MI</span>
        {weatherMI ? (
          <div className="flex items-center gap-1.5">
            {getWeatherIcon(weatherMI.code)}
            <span className="font-mono text-xs text-white">{Math.round(weatherMI.temp)}°</span>
          </div>
        ) : <Loader2 size={12} className="animate-spin text-muted"/>}
      </div>

    </div>
  );
};

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<View>('dashboard');

  // --- DATA STATES (Safe Init) ---
  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    try {
      const saved = localStorage.getItem('financer_transactions');
      return saved ? JSON.parse(saved) : INITIAL_TRANSACTIONS;
    } catch (e) {
      console.error("Failed to parse transactions", e);
      return INITIAL_TRANSACTIONS;
    }
  });

  const [categories, setCategories] = useState<Category[]>(() => {
    try {
      const saved = localStorage.getItem('financer_categories');
      return saved ? JSON.parse(saved) : INITIAL_CATEGORIES;
    } catch (e) {
      console.error("Failed to parse categories", e);
      return INITIAL_CATEGORIES;
    }
  });

  const [subscriptions, setSubscriptions] = useState<Subscription[]>(() => {
    try {
      const saved = localStorage.getItem('financer_subscriptions');
      return saved ? JSON.parse(saved) : INITIAL_SUBSCRIPTIONS;
    } catch (e) {
      console.error("Failed to parse subscriptions", e);
      return INITIAL_SUBSCRIPTIONS;
    }
  });

  const [goals, setGoals] = useState<Goal[]>(() => {
    try {
      const saved = localStorage.getItem('financer_goals');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error("Failed to parse goals", e);
      return [];
    }
  });

  const [notes, setNotes] = useState<Note[]>(() => {
    try {
      const saved = localStorage.getItem('financer_notes');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error("Failed to parse notes", e);
      return [];
    }
  });

  const [chatMessages, setChatMessages] = useState<Message[]>(() => {
    try {
      const saved = localStorage.getItem('financer_chat_messages');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error("Failed to parse chat messages", e);
    }
    return [{
      id: 'welcome',
      role: 'model',
      content: "Hello! I'm Financer. I can help you analyze your spending, categorize transactions, or scan receipts. How can I assist you today?",
      timestamp: Date.now(),
    }];
  });

  const [lastBackupDate, setLastBackupDate] = useState<number | null>(() => {
    try {
      const saved = localStorage.getItem('financer_last_backup');
      return saved ? parseInt(saved) : null;
    } catch (e) { return null; }
  });

  // --- INSIGHTS PERSISTENCE ---
  const [spendingAnalysis, setSpendingAnalysis] = useState<string | null>(() => {
    return localStorage.getItem('financer_spending_analysis');
  });

  const [analysisRange, setAnalysisRange] = useState<{start: string, end: string}>(() => {
    try {
      const savedStart = localStorage.getItem('financer_analysis_start');
      const savedEnd = localStorage.getItem('financer_analysis_end');
      
      const today = new Date().toISOString().split('T')[0];
      const lastMonth = new Date();
      lastMonth.setDate(lastMonth.getDate() - 30);
      
      return {
          start: savedStart || lastMonth.toISOString().split('T')[0],
          end: savedEnd || today
      };
    } catch (e) {
      const today = new Date().toISOString().split('T')[0];
      return { start: today, end: today };
    }
  });
  
  const [showBackupReminder, setShowBackupReminder] = useState(false);
  const [lastReminderDismissed, setLastReminderDismissed] = useState<number | null>(() => {
    const saved = localStorage.getItem('financer_last_reminder_dismissed');
    return saved ? parseInt(saved) : null;
  });
  const [isChatProcessing, setIsChatProcessing] = useState(false);
  const [isCalculatorOpen, setIsCalculatorOpen] = useState(false);

  // --- EXPORT STATE ---
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportRange, setExportRange] = useState<'7d' | '14d' | 'month' | 'year' | 'custom' | 'all'>('all');
  const [exportStartDate, setExportStartDate] = useState('');
  const [exportEndDate, setExportEndDate] = useState('');

  // --- IMPORT STATE (Global) ---
  const [importState, setImportState] = useState({
    isImporting: false,
    progress: 0,
    total: 0,
    status: '',
  });
  const abortImportRef = useRef(false);

  // --- EFFECTS (Persistence) ---
  useEffect(() => { localStorage.setItem('financer_transactions', JSON.stringify(transactions)); }, [transactions]);
  useEffect(() => { localStorage.setItem('financer_categories', JSON.stringify(categories)); }, [categories]);
  useEffect(() => { localStorage.setItem('financer_subscriptions', JSON.stringify(subscriptions)); }, [subscriptions]);
  useEffect(() => { localStorage.setItem('financer_goals', JSON.stringify(goals)); }, [goals]);
  useEffect(() => { localStorage.setItem('financer_notes', JSON.stringify(notes)); }, [notes]);
  useEffect(() => { localStorage.setItem('financer_chat_messages', JSON.stringify(chatMessages)); }, [chatMessages]);
  useEffect(() => {
    if (lastBackupDate) localStorage.setItem('financer_last_backup', lastBackupDate.toString());
    else localStorage.removeItem('financer_last_backup');
  }, [lastBackupDate]);

  // Persist Insights
  useEffect(() => {
    if (spendingAnalysis) localStorage.setItem('financer_spending_analysis', spendingAnalysis);
    else localStorage.removeItem('financer_spending_analysis');
  }, [spendingAnalysis]);

  useEffect(() => {
    if (lastReminderDismissed) localStorage.setItem('financer_last_reminder_dismissed', lastReminderDismissed.toString());
    else localStorage.removeItem('financer_last_reminder_dismissed');
  }, [lastReminderDismissed]);

  useEffect(() => {
    localStorage.setItem('financer_analysis_start', analysisRange.start);
    localStorage.setItem('financer_analysis_end', analysisRange.end);
  }, [analysisRange]);

  useEffect(() => {
    const hasMeaningfulData = transactions.length > 5;
    const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
    const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000; // Wait 12 hours between reminders if dismissed
    
    const isOverdue = !lastBackupDate || (Date.now() - lastBackupDate > THREE_DAYS_MS);
    const wasRecentlyDismissed = lastReminderDismissed && (Date.now() - lastReminderDismissed < TWELVE_HOURS_MS);

    if (hasMeaningfulData && isOverdue && !wasRecentlyDismissed) {
        const timer = setTimeout(() => setShowBackupReminder(true), 2000);
        return () => clearTimeout(timer);
    }
  }, [transactions.length, lastBackupDate, lastReminderDismissed]);

  const dismissBackupReminder = () => {
    setShowBackupReminder(false);
    setLastReminderDismissed(Date.now());
  };

  // Close calculator when changing views
  useEffect(() => {
    setIsCalculatorOpen(false);
  }, [currentView]);

  // Handle Export Presets Calculation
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
        case 'year':
            start = new Date(today.getFullYear(), 0, 1);
            break;
    }

    setExportEndDate(formatDate(today));
    setExportStartDate(formatDate(start));

  }, [exportRange, isExportModalOpen]);


  // --- GLOBAL IMPORT LOGIC ---
  const handleStopImport = () => {
    if (importState.isImporting) {
        abortImportRef.current = true;
        setImportState(prev => ({ ...prev, status: 'Stopping...' }));
    }
  };

  const processImportFile = async (file: File) => {
    setImportState({ isImporting: true, progress: 0, total: 0, status: 'Reading file...' });
    abortImportRef.current = false;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target?.result as string;
      const lines = text.split('\n').filter(l => l.trim().length > 0);
      
      const total = lines.length;
      let processed = 0;
      let successCount = 0;
      
      // 1. Detect Headers
      const headers = splitCsvLine(lines[0]);
      const hasHeaders = headers.length > 1 && headers.some(h => h.length > 2);
      
      // Map columns based on keywords (Italian & English)
      const colMap = { date: -1, amount: -1, in: -1, out: -1, desc: -1 };
      
      if (hasHeaders) {
          headers.forEach((h, i) => {
              const lower = h.toLowerCase();
              if (['data', 'date'].some(k => lower.includes(k))) colMap.date = i;
              else if (['entrate', 'income', 'credit', 'avere', 'accrediti'].some(k => lower.includes(k))) colMap.in = i;
              else if (['uscite', 'expense', 'debit', 'dare', 'spese', 'addebiti'].some(k => lower.includes(k))) colMap.out = i;
              else if (['importo', 'amount', 'valore', 'saldo'].some(k => lower.includes(k)) && !lower.includes('saldo')) colMap.amount = i;
              else if (['desc', 'causale', 'merchant', 'negozio', 'controparte', 'operazione'].some(k => lower.includes(k))) colMap.desc = i;
          });
      }

      setImportState(prev => ({ ...prev, total: total - (hasHeaders ? 1 : 0) }));
      const incomeCategory = categories.find(c => c.name.toLowerCase() === 'income' || c.id === '8') || categories[0];

      // Loop through lines
      for (let i = (hasHeaders ? 1 : 0); i < total; i++) {
        // CHECK STOP SIGNAL
        if (abortImportRef.current) {
            setImportState(prev => ({ ...prev, isImporting: false, status: 'Import Stopped by User' }));
            setTimeout(() => setImportState(prev => ({ ...prev, status: '' })), 3000);
            return;
        }

        const line = lines[i];
        const parts = splitCsvLine(line);
        if (parts.length < 2) {
             processed++;
             continue;
        }

        let parsedDate = '';
        let parsedAmount = 0;
        let parsedDesc = '';
        let isIncome = false;
        let explicitDirection = false; // Flag to lock direction if found in explicit columns

        // --- Smart Extraction Strategy ---
        
        // 1. DATE
        if (colMap.date > -1 && parts[colMap.date]) {
            const d = parseDate(parts[colMap.date]);
            if (d) parsedDate = d;
        } else {
            // Fallback scan for date
            for (const p of parts) {
                const d = parseDate(p);
                if (d) { parsedDate = d; break; }
            }
        }

        // 2. AMOUNT
        // Strategy: Check In/Out columns first, then Amount column, then fallback scan
        if (colMap.in > -1 && colMap.out > -1) {
            // Safe parsing: if column index exists but empty string, parseNumber returns 0
            const valIn = parseNumber(parts[colMap.in]);
            const valOut = parseNumber(parts[colMap.out]);
            
            if (valIn > 0) {
                parsedAmount = valIn;
                isIncome = true;
                explicitDirection = true;
            } else if (valOut > 0) {
                parsedAmount = valOut;
                isIncome = false;
                explicitDirection = true;
            } else if (valOut < 0) { // Sometimes Uscite is negative
                parsedAmount = Math.abs(valOut);
                isIncome = false;
                explicitDirection = true;
            } else if (valIn < 0) { // Rare, but possible correction
                 parsedAmount = Math.abs(valIn);
                 isIncome = false; 
                 explicitDirection = true;
            }
        } 
        
        // If not found in explicit columns, try generic amount column
        if (!explicitDirection && colMap.amount > -1) {
             const raw = parseNumber(parts[colMap.amount]);
             if (raw !== 0) {
                parsedAmount = Math.abs(raw);
                isIncome = raw > 0;
                // We don't set explicitDirection = true here because a single column implies logic by sign,
                // but sometimes banks do weird things. We'll trust the sign for now but let AI override if it thinks it's a refund.
             }
        } else if (!explicitDirection && parsedAmount === 0) {
             // FALLBACK: Scan for best number candidate
             const candidates: number[] = [];
             for (const p of parts) {
                 if (!parseDate(p)) { // Don't parse dates as amounts
                    const n = parseNumber(p);
                    // Filter out likely years (e.g. 2024 as integer) if we have other options
                    if (n !== 0) candidates.push(n);
                 }
             }
             
             if (candidates.length > 0) {
                 // Prefer the number with decimals if available (likely amount vs ID)
                 const withDecimals = candidates.find(n => n % 1 !== 0);
                 const chosen = withDecimals !== undefined ? withDecimals : candidates[candidates.length - 1]; // Last number is often amount
                 parsedAmount = Math.abs(chosen);
                 isIncome = chosen > 0;
             }
        }

        // 3. DESCRIPTION
        if (colMap.desc > -1 && parts[colMap.desc]) {
            parsedDesc = parts[colMap.desc];
        } else {
            // Fallback: Longest string that isn't the date
            let longest = '';
            for (const p of parts) {
                if (parseDate(p) === parsedDate) continue;
                if (parseNumber(p) !== 0) continue; // Skip likely numbers
                if (p.length > longest.length) longest = p;
            }
            parsedDesc = longest || "Imported Transaction";
        }

        if (parsedDate && parsedAmount !== 0) {
            setImportState(prev => ({ 
                ...prev, 
                progress: i, 
                status: `AI Analyzing: ${parsedDesc.substring(0, 15)}...` 
            }));

            // DELAY for API Quota Management
            await new Promise(resolve => setTimeout(resolve, 4500));

            // AI Call
            const signedAmount = isIncome ? parsedAmount : -parsedAmount;
            const aiResult = await analyzeTransaction(parsedDesc, signedAmount, categories);

            let finalCategory = categories[0].id; 
            let finalMerchant = parsedDesc;
            let finalIsIncome = isIncome;

            if (aiResult) {
                finalMerchant = aiResult.merchantName;
                finalCategory = aiResult.categoryId;
                
                // CRITICAL FIX: Only let AI override income status if we didn't explicitly find it in the columns
                if (!explicitDirection && aiResult.isIncome !== undefined) {
                    finalIsIncome = aiResult.isIncome;
                }
            } else {
                // FALLBACK: Local Keyword Match
                const localMatchId = localCategorizationFallback(parsedDesc, categories);
                if (localMatchId) {
                    finalCategory = localMatchId;
                    finalMerchant = parsedDesc.replace(/VISA|POS|DATE|\d+/g, '').trim() || parsedDesc;
                }
            }

            if (finalIsIncome) finalCategory = incomeCategory.id;

            const newTxn: Transaction = {
                id: Date.now() + Math.random().toString(),
                date: parsedDate,
                merchant: finalMerchant,
                amount: parsedAmount,
                categoryId: finalCategory,
                isRecurring: false,
                notes: parsedDesc
            };

            setTransactions(prev => [newTxn, ...prev]);
            successCount++;
        }
        processed++;
        setImportState(prev => ({ ...prev, progress: processed }));
      }

      setImportState({ isImporting: false, progress: total, total, status: `Done! Imported ${successCount} items.` });
      setTimeout(() => setImportState(prev => ({ ...prev, status: '' })), 5000);
    };
    reader.readAsText(file);
  };


  // --- VIEW HANDLERS ---
  const handleAddTransaction = (newTxn: Transaction) => setTransactions(prev => [newTxn, ...prev]);
  const handleUpdateTransaction = (id: string, updates: Partial<Transaction>) => setTransactions(prev => prev.map(t => t.id === id ? { ...t, ...updates } : t));
  const handleDeleteTransaction = (id: string) => setTransactions(prev => prev.filter(t => t.id !== id));
  
  const handleAddCategory = (newCat: Category) => setCategories(prev => [...prev, newCat]);
  const handleUpdateCategory = (categoryId: string, updates: Partial<Category>) => setCategories(prev => prev.map(c => c.id === categoryId ? { ...c, ...updates } : c));
  const handleDeleteCategory = (categoryId: string) => setCategories(prev => prev.filter(c => c.id !== categoryId));

  const handleAddSubscription = (sub: Subscription) => setSubscriptions(prev => [...prev, sub]);
  const handleUpdateSubscription = (id: string, updates: Partial<Subscription>) => setSubscriptions(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s));
  const handleRemoveSubscription = (id: string) => setSubscriptions(prev => prev.filter(s => s.id !== id));

  const handleAddGoal = (goal: Goal) => setGoals(prev => [...prev, goal]);
  const handleUpdateGoal = (id: string, updates: Partial<Goal>) => setGoals(prev => prev.map(g => g.id === id ? { ...g, ...updates } : g));
  const handleDeleteGoal = (id: string) => setGoals(prev => prev.filter(g => g.id !== id));

  const handleForceReset = (initialBalance: number) => {
    const incomeCatId = categories.find(c => c.name === 'Income' || c.id === '8')?.id || '8';
    const initialTxn: Transaction = {
      id: 'reset-' + Date.now(),
      date: new Date().toISOString().split('T')[0],
      merchant: 'Initial Balance',
      amount: initialBalance,
      categoryId: incomeCatId,
      isRecurring: false,
      notes: 'Manual System Reset'
    };
    setTransactions([initialTxn]);
    setChatMessages([{ id: 'welcome-' + Date.now(), role: 'model', content: "System reset complete.", timestamp: Date.now() }]);
    setLastBackupDate(null);
    setSpendingAnalysis(null); // Reset insights
    setGoals([]); // Reset goals
    setNotes([]); // Reset notes
    localStorage.removeItem('financer_api_usage'); // Also reset usage stats
    setCurrentView('dashboard');
  };

  const handleImportData = (data: any) => {
    if (data.transactions) setTransactions(data.transactions);
    if (data.categories) setCategories(data.categories);
    if (data.subscriptions) setSubscriptions(data.subscriptions);
    if (data.goals) setGoals(data.goals);
    if (data.notes) setNotes(data.notes);
    if (data.chatMessages) setChatMessages(data.chatMessages);
    
    // Restore Insights
    if (data.spendingAnalysis) setSpendingAnalysis(data.spendingAnalysis);
    if (data.analysisRange) setAnalysisRange(data.analysisRange);
    
    // Restore API Usage
    if (data.apiUsage) {
      localStorage.setItem('financer_api_usage', JSON.stringify(data.apiUsage));
    }

    setLastBackupDate(Date.now());
    alert('Data restored successfully!');
    setCurrentView('dashboard');
  };

  // Trigger modal instead of immediate download
  const handleExportClick = () => {
    setIsExportModalOpen(true);
  };

  const executeJsonExport = () => {
    // 1. Filter Transactions
    const filteredTransactions = transactions.filter(txn => {
        // Always include Cash Wallet transactions to preserve ledger balance
        if (txn.paymentMethod === 'cash') return true;

        if (exportRange === 'all') return true;
        if (!exportStartDate || !exportEndDate) return true;
        return txn.date >= exportStartDate && txn.date <= exportEndDate;
    });

    if (filteredTransactions.length === 0) {
        alert("No transactions found in selected range.");
        return;
    }

    // 2. Build Backup Object
    // Get API Usage safely
    let apiUsage = null;
    try {
        const apiUsageRaw = localStorage.getItem('financer_api_usage');
        if (apiUsageRaw) apiUsage = JSON.parse(apiUsageRaw);
    } catch(e) { console.error(e); }

    // IMPORTANT: We export ALL categories and subscriptions to maintain referential integrity
    const backupData = {
      transactions: filteredTransactions,
      categories,
      subscriptions,
      goals,
      notes,
      chatMessages,
      spendingAnalysis,
      analysisRange,
      apiUsage,
      timestamp: Date.now(),
      exportRange,
      startDate: exportStartDate,
      endDate: exportEndDate
    };
    
    // 3. Download
    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    
    const rangeLabel = exportRange === 'all' ? 'FULL' : `${exportStartDate}_to_${exportEndDate}`;
    a.download = `financer_backup_${rangeLabel}.json`;
    
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    setLastBackupDate(Date.now());
    setIsExportModalOpen(false);
  };
  
  const handleClearChat = () => {
    if (window.confirm("Are you sure you want to clear the chat history?")) {
      setChatMessages([{
        id: 'welcome-' + Date.now(),
        role: 'model',
        content: "Hello! I'm Financer. I can help you analyze your spending, categorize transactions, or scan receipts. How can I assist you today?",
        timestamp: Date.now(),
      }]);
    }
  };

  const renderView = () => {
    switch (currentView) {
      case 'dashboard':
        return <Dashboard subscriptions={subscriptions} transactions={transactions} categories={categories} onAddSubscription={handleAddSubscription} onRemoveSubscription={handleRemoveSubscription} />;
      case 'transactions':
        return <Transactions 
                  transactions={transactions} 
                  categories={categories} 
                  onAddTransaction={handleAddTransaction} 
                  onUpdateTransaction={handleUpdateTransaction} 
                  onDeleteTransaction={handleDeleteTransaction} 
                  onUpdateCategory={(id, name) => handleUpdateCategory(id, { name })}
                  onImportCSV={processImportFile}
                  importState={importState}
               />;
      case 'cash':
        return <CashWallet 
                  transactions={transactions} 
                  categories={categories} 
                  onAddTransaction={handleAddTransaction} 
                  onUpdateTransaction={handleUpdateTransaction}
                  onDeleteTransaction={handleDeleteTransaction}
               />;
      case 'subscriptions':
        return <Subscriptions subscriptions={subscriptions} categories={categories} onAddSubscription={handleAddSubscription} onUpdateSubscription={handleUpdateSubscription} onRemoveSubscription={handleRemoveSubscription} />;
      case 'goals':
        return <Goals goals={goals} onAddGoal={handleAddGoal} onUpdateGoal={handleUpdateGoal} onDeleteGoal={handleDeleteGoal} />;
      case 'ai-copilot':
        return <CopilotAI 
                transactions={transactions} 
                categories={categories} 
                onAddTransaction={handleAddTransaction} 
                messages={chatMessages} 
                setMessages={setChatMessages} 
                isProcessing={isChatProcessing} 
                setIsProcessing={setIsChatProcessing} 
                onClearChat={handleClearChat}
               />;
      case 'budget':
        return <BudgetGoals categories={categories} transactions={transactions} onAddCategory={handleAddCategory} onUpdateCategory={handleUpdateCategory} onDeleteCategory={handleDeleteCategory} />;
      case 'insights':
        return <SpendingInsights 
                    transactions={transactions} 
                    categories={categories} 
                    analysis={spendingAnalysis}
                    onAnalysisChange={setSpendingAnalysis}
                    dateRange={analysisRange}
                    onDateRangeChange={setAnalysisRange}
                />;
      case 'notes':
        return <Notes 
                  notes={notes} 
                  onAddNote={(n) => setNotes(prev => [n, ...prev])}
                  onDeleteNote={(id) => setNotes(prev => prev.filter(n => n.id !== id))}
                  onUpdateNote={(id, content) => setNotes(prev => prev.map(n => n.id === id ? { ...n, content, updatedAt: Date.now() } : n))}
                  onImportNotes={(newNotes) => {
                    const existingIds = new Set(notes.map(n => n.id));
                    const uniqueNewNotes = newNotes.filter(n => !existingIds.has(n.id));
                    setNotes(prev => [...uniqueNewNotes, ...prev]);
                    return uniqueNewNotes.length;
                  }}
               />;
      case 'about':
        return <About />;
      default:
        return <div>View not found</div>;
    }
  };

  return (
    <div className="flex min-h-screen bg-background text-text font-sans selection:bg-primary/20">
      <Sidebar 
        currentView={currentView} 
        onNavigate={setCurrentView} 
        onReset={handleForceReset}
        transactions={transactions}
        categories={categories}
        subscriptions={subscriptions}
        onImportData={handleImportData}
        lastBackupDate={lastBackupDate}
        onExport={handleExportClick}
        importState={importState}
        onStopImport={handleStopImport}
      />
      
      <main className="flex-1 ml-64 relative">
        {/* GLOBAL STATUS WIDGET (Time & Weather) - Only on Dashboard */}
        {currentView === 'dashboard' && <WeatherWidget />}

        <div className="absolute inset-0 bg-gradient-to-tr from-primary/5 via-transparent to-secondary/5 pointer-events-none" />
        {renderView()}

        {/* CALCULATOR FLOATING BUTTON & WIDGET - Only for Transactions & Cash Wallet */}
        {(currentView === 'transactions' || currentView === 'cash') && (
          <>
            <button 
               onClick={() => setIsCalculatorOpen(!isCalculatorOpen)}
               className={`fixed bottom-6 right-6 p-4 rounded-full shadow-2xl z-50 transition-all duration-300 hover:scale-105 ${isCalculatorOpen ? 'bg-white text-black rotate-45' : 'bg-primary text-background'}`}
               title="Calculator"
            >
               {isCalculatorOpen ? <X size={24} /> : <CalculatorIcon size={24} />}
            </button>

            {isCalculatorOpen && <Calculator onClose={() => setIsCalculatorOpen(false)} />}
          </>
        )}
      </main>

      {/* Backup Reminder Modal */}
      {showBackupReminder && !isExportModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-fade-in">
           <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-sm p-6 shadow-2xl relative">
              <button onClick={dismissBackupReminder} className="absolute top-4 right-4 text-muted hover:text-white"><X size={20} /></button>
              <div className="flex flex-col items-center text-center mb-6">
                 <div className="w-16 h-16 bg-accent/20 rounded-full flex items-center justify-center text-accent mb-4"><AlertTriangle size={32} /></div>
                 <h3 className="text-xl font-bold text-white mb-2">Backup Your Data</h3>
                 <p className="text-muted text-sm">Your financial data is stored only on this device.</p>
              </div>
              <div className="space-y-3">
                 <button onClick={handleExportClick} className="w-full flex items-center justify-center gap-2 py-3 bg-primary text-background font-bold rounded-xl hover:bg-primary/90 transition-colors"><Download size={18} /> Download Backup</button>
                 <button onClick={dismissBackupReminder} className="w-full py-3 text-muted hover:text-white text-sm">Remind me later</button>
              </div>
           </div>
        </div>
      )}

      {/* JSON EXPORT MODAL */}
      {isExportModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-surface border border-white/10 rounded-2xl w-full max-w-md p-6 shadow-2xl animate-fade-in-up">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                 <Download size={20} className="text-primary"/>
                 Backup / Export
              </h3>
              <button onClick={() => setIsExportModalOpen(false)} className="text-muted hover:text-white"><X size={20}/></button>
            </div>

            <div className="space-y-4">
               <p className="text-sm text-muted">Select a date range for your backup. Categories, subscriptions, and <strong>Cash Wallet history</strong> will always be included.</p>
               
               <div>
                  <div className="grid grid-cols-2 gap-2">
                     <button 
                        onClick={() => setExportRange('7d')}
                        className={`px-3 py-2 rounded-lg text-sm transition-colors border ${exportRange === '7d' ? 'bg-primary/20 border-primary text-primary font-medium' : 'bg-white/5 border-transparent text-muted hover:text-white'}`}
                     >
                        Last 7 Days
                     </button>
                     <button 
                        onClick={() => setExportRange('month')}
                        className={`px-3 py-2 rounded-lg text-sm transition-colors border ${exportRange === 'month' ? 'bg-primary/20 border-primary text-primary font-medium' : 'bg-white/5 border-transparent text-muted hover:text-white'}`}
                     >
                        This Month
                     </button>
                     <button 
                        onClick={() => setExportRange('year')}
                        className={`px-3 py-2 rounded-lg text-sm transition-colors border ${exportRange === 'year' ? 'bg-primary/20 border-primary text-primary font-medium' : 'bg-white/5 border-transparent text-muted hover:text-white'}`}
                     >
                        This Year
                     </button>
                     <button 
                        onClick={() => setExportRange('all')}
                        className={`px-3 py-2 rounded-lg text-sm transition-colors border ${exportRange === 'all' ? 'bg-primary/20 border-primary text-primary font-medium' : 'bg-white/5 border-transparent text-muted hover:text-white'}`}
                     >
                        Full Backup (All)
                     </button>
                     <button 
                        onClick={() => setExportRange('custom')}
                        className={`col-span-2 px-3 py-2 rounded-lg text-sm transition-colors border ${exportRange === 'custom' ? 'bg-primary/20 border-primary text-primary font-medium' : 'bg-white/5 border-transparent text-muted hover:text-white'}`}
                     >
                        Custom Range
                     </button>
                  </div>
               </div>

               {/* Date Inputs */}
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

               <button 
                  onClick={executeJsonExport}
                  className="w-full py-3 mt-4 rounded-xl bg-primary text-background font-bold hover:bg-primary/90 transition-colors flex items-center justify-center gap-2"
               >
                  <Download size={18} /> Download JSON
               </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;