import { Category, Transaction, Subscription, MonthlyStats } from './types';

export const INITIAL_CATEGORIES: Category[] = [
  { id: '1', name: 'Food & Dining', color: '#fbbf24', icon: 'Utensils', budget: 400 },
  { id: '2', name: 'Shopping', color: '#f472b6', icon: 'ShoppingBag', budget: 250 },
  { id: '3', name: 'Transportation', color: '#60a5fa', icon: 'Car', budget: 150 },
  { id: '4', name: 'Technology', color: '#a78bfa', icon: 'Cpu', budget: 300 },
  { id: '5', name: 'Entertainment', color: '#34d399', icon: 'Film', budget: 100 },
  { id: '6', name: 'Utilities', color: '#94a3b8', icon: 'Zap', budget: 200 },
  { id: '7', name: 'Health', color: '#fb7185', icon: 'Heart', budget: 100 },
  { id: '8', name: 'Income', color: '#4ade80', icon: 'DollarSign', budget: 0 },
];

export const INITIAL_SUBSCRIPTIONS: Subscription[] = [
  { id: '1', name: 'Netflix', amount: 15.99, frequency: 'monthly', nextBillingDate: '2024-06-15', categoryId: '5', isActive: true },
  { id: '2', name: 'Spotify', amount: 9.99, frequency: 'monthly', nextBillingDate: '2024-06-21', categoryId: '5', isActive: true },
  { id: '3', name: 'Adobe Creative Cloud', amount: 54.99, frequency: 'monthly', nextBillingDate: '2024-06-01', categoryId: '4', isActive: true },
  { id: '4', name: 'AWS', amount: 24.50, frequency: 'monthly', nextBillingDate: '2024-06-30', categoryId: '4', isActive: true },
];

// Empty initial transactions as requested
export const INITIAL_TRANSACTIONS: Transaction[] = [];