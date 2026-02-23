
export interface Category {
  id: string;
  name: string;
  color: string;
  icon: string;
  budget: number;
}

export interface Transaction {
  id: string;
  date: string; // ISO date string YYYY-MM-DD
  merchant: string;
  amount: number;
  categoryId: string;
  isRecurring: boolean;
  notes?: string;
  paymentMethod?: 'card' | 'cash';
}

export interface Subscription {
  id: string;
  name: string;
  amount: number;
  frequency: 'monthly' | 'yearly';
  nextBillingDate: string;
  categoryId: string;
  logoUrl?: string;
  isActive: boolean;
}

export interface Message {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: number;
  isTyping?: boolean;
}

export interface Note {
  id: string;
  content: string;
  createdAt: number;
  updatedAt: number;
}

export type View = 'dashboard' | 'transactions' | 'ai-copilot' | 'budget' | 'subscriptions' | 'about' | 'insights' | 'cash' | 'notes';

export interface MonthlyStats {
  month: string;
  income: number;
  expenses: number;
}