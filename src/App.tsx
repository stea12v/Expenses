/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import './i18n';
import { 
  User as UserIcon,
  Lock as LockIcon,
  Plus, 
  Settings as SettingsIcon, 
  Home, 
  ReceiptText, 
  Sparkles, 
  Moon, 
  Sun, 
  Languages,
  TrendingUp,
  Wallet,
  ArrowUp,
  ArrowDown,
  ArrowUpRight,
  ArrowDownRight,
  Heart,
  MessageCircle,
  Share2,
  Image as ImageIcon,
  UserCircle,
  Users,
  Camera,
  X,
  Loader2,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  MoreVertical,
  Edit2,
  Mic,
  Square,
  Clock,
  Coins,
  Send,
  Sparkles as SparklesIcon,
  Save,
  Check,
  CheckCircle2,
  CreditCard,
  Briefcase,
  Utensils,
  Car,
  Receipt,
  Target,
  Gem,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  AlertTriangle,
  ShoppingBag,
  Film,
  Package,
  Search,
  Bell,
  Zap,
  Smile,
  ArrowRight,
  FileDown,
  FileText,
  Download,
  Trophy,
  BarChart2,
  Edit3,
  Trash2,
  Star,
} from 'lucide-react';
import EmojiPicker, { Theme } from 'emoji-picker-react';
import { motion, AnimatePresence } from 'motion/react';
import { FloatingNav, NavView } from './components/FloatingNav';
import { AuthPage } from './components/AuthPage';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell,
  PieChart,
  Pie,
  LineChart,
  Line
} from 'recharts';
import { format, startOfWeek, endOfWeek, isWithinInterval, parseISO, startOfMonth, endOfMonth, startOfYear, endOfYear, subMonths } from 'date-fns';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { cn, toTitleCase } from './lib/utils';
import { Expense, getAIInsights, scanReceipt, analyzeVoice, generateTTS, generateAIImage } from './lib/gemini';
import { auth, db, googleProvider } from './firebase';
import { onAuthStateChanged, User as FirebaseUser, signInWithPopup, signOut, updateProfile, updatePassword } from 'firebase/auth';
import { 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  getDocs, 
  onSnapshot, 
  query, 
  orderBy,
  limit,
  addDoc,
  deleteDoc, 
  writeBatch,
  updateDoc,
  increment,
  where,
} from 'firebase/firestore';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function stripUndefined(obj: any) {
  const newObj: any = {};
  Object.keys(obj).forEach(key => {
    if (obj[key] !== undefined) {
      newObj[key] = obj[key];
    }
  });
  return newObj;
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorInfo: string | null;
}

class ErrorBoundary extends React.Component<any, any> {
  state: ErrorBoundaryState = { hasError: false, errorInfo: null };

  static getDerivedStateFromError(error: any) {
    return { hasError: true, errorInfo: error.message };
  }

  render() {
    const self = this as any;
    if (self.state.hasError) {
      let message = "Something went wrong.";
      try {
        const info = JSON.parse(self.state.errorInfo || "");
        if (info.error) message = `Firestore Error: ${info.error} (${info.operationType} at ${info.path})`;
      } catch (e) {
        message = self.state.errorInfo || message;
      }
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--background)] text-white text-center">
          <Card className="max-w-md p-8 space-y-4">
            <AlertTriangle className="w-12 h-12 text-red-500 mx-auto" />
            <h2 className="text-xl font-bold">Application Error</h2>
            <p className="text-sm opacity-70">{message}</p>
            <Button onClick={() => window.location.reload()} className="w-full">Reload App</Button>
          </Card>
        </div>
      );
    }
    return self.props.children;
  }
}

declare global {
  interface Window {
    google: any;
  }
}

// --- Types ---
type View = 'dashboard' | 'expenses' | 'settings' | 'analytics';

interface Notification {
  id: string;
  title: string;
  message: string;
  time: string;
  type: 'info' | 'warning' | 'success';
  read: boolean;
}
type CurrencyCode = 'SAR' | 'SYP' | 'USD';
type BalanceMode = 'monthly' | 'weekly' | 'yearly' | 'open';
type AnalyticsRange = 'daily' | 'monthly' | 'yearly';
type AnalyticsSubView = 'charts' | 'timeline' | 'heatmap';

// --- Helpers ---
const useClickOutside = (ref: React.RefObject<HTMLElement | null>, handler: () => void) => {
  useEffect(() => {
    const listener = (event: MouseEvent | TouchEvent) => {
      if (!ref.current || ref.current.contains(event.target as Node)) {
        return;
      }
      handler();
    };
    document.addEventListener('mousedown', listener);
    document.addEventListener('touchstart', listener);
    return () => {
      document.removeEventListener('mousedown', listener);
      document.removeEventListener('touchstart', listener);
    };
  }, [ref, handler]);
};

interface Account {
  id: string;
  userId?: string;
  name: string;
  initialBalance: number;
  lastDigits: string;
}





// --- Components ---

const Card = ({ children, className, ...props }: { children: React.ReactNode; className?: string; [key: string]: any }) => (
  <div className={cn("glass-card text-[var(--card-foreground)] p-6", className)} {...props}>
    {children}
  </div>
);

const PremiumCard = ({ amount, currency, lastDigits, remaining, showRemaining, currentAccountName, accounts, activeAccountId, hasFetchedAccounts, onSwitchAccount, onUpdateBalance, onDeleteAccount, onEditAccount }: { 
  amount: number, 
  currency: string, 
  lastDigits: string, 
  remaining: number, 
  showRemaining: boolean,
  currentAccountName: string,
  accounts: Account[],
  activeAccountId: string,
  hasFetchedAccounts: boolean,
  onSwitchAccount: (id: string) => void,
  onUpdateBalance: (newBalance: number, newName: string) => void,
  onDeleteAccount: (id: string) => void,
  onEditAccount: (id: string, newBalance: number, newName: string) => void
}) => {
  const { t, i18n } = useTranslation();
  const [isNewBalanceOpen, setIsNewBalanceOpen] = useState(false);
  const [isAccountListOpen, setIsAccountListOpen] = useState(false);
  const [newBalanceValue, setNewBalanceValue] = useState('');
  const [newAccountName, setNewAccountName] = useState(currentAccountName);
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [menuOpenAccountId, setMenuOpenAccountId] = useState<string | null>(null);
  const [isMainMenuOpen, setIsMainMenuOpen] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isBalanceEnabled, setIsBalanceEnabled] = useState(true);

  const accountListRef = useRef<HTMLDivElement>(null);
  const mainMenuRef = useRef<HTMLDivElement>(null);

  useClickOutside(accountListRef, () => setIsAccountListOpen(false));
  useClickOutside(mainMenuRef, () => setIsMainMenuOpen(false));

  useEffect(() => {
    if (hasFetchedAccounts && accounts.length === 0) {
      setIsNewBalanceOpen(true);
    }
  }, [accounts.length, hasFetchedAccounts]);
  
  const total = amount + remaining;
  const percentage = total > 0 ? (amount / total) * 100 : 0;

  // Interpolate color from #00f0c5 (0, 240, 197) to #ef4444 (239, 68, 68)
  const r = Math.round(0 + (239 - 0) * (percentage / 100));
  const g = Math.round(240 + (68 - 240) * (percentage / 100));
  const b = Math.round(197 + (68 - 197) * (percentage / 100));
  const dynamicColor = `rgb(${r}, ${g}, ${b})`;

  const handleUpdate = () => {
    const val = isBalanceEnabled ? parseFloat(newBalanceValue) : 0;
    if (newAccountName.trim() && (!isBalanceEnabled || !isNaN(val))) {
      if (editingAccountId) {
        onEditAccount(editingAccountId, val, newAccountName);
      } else {
        onUpdateBalance(val, newAccountName);
      }
      setIsNewBalanceOpen(false);
      setEditingAccountId(null);
      setNewBalanceValue('');
    }
  };

  const openEditForm = (acc: Account) => {
    setEditingAccountId(acc.id);
    setNewAccountName(acc.name);
    setNewBalanceValue(acc.initialBalance.toString());
    setIsBalanceEnabled(acc.initialBalance > 0);
    setIsNewBalanceOpen(true);
    setIsAccountListOpen(false);
    setMenuOpenAccountId(null);
  };

  return (
    <div className="flex flex-col gap-3">
      <AnimatePresence mode="wait">
        {!isNewBalanceOpen ? (
          <motion.div
            key="main-card"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="premium-glass-card group cursor-pointer relative"
          >
            <div className="noise-layer" />
            <div className="card-content gap-5">
              <div className="flex justify-end items-start w-full">
                <div className="flex items-center gap-2">
                  <div className="relative" ref={accountListRef}>
                    <div 
                      onClick={(e) => { e.stopPropagation(); setIsAccountListOpen(!isAccountListOpen); }}
                      className="bg-white/10 backdrop-blur-md px-3 py-1 rounded-full flex items-center gap-2 border border-white/10 hover:bg-white/20 transition-all active:scale-95"
                    >
                      <span className="text-[#00f0c5] font-mono text-[10px] font-bold tracking-widest">{lastDigits}</span>
                      <ChevronRight className={cn("w-3 h-3 text-white/40 transition-transform", isAccountListOpen ? "rotate-[-90deg]" : "rotate-90")} />
                    </div>

                    <AnimatePresence>
                      {isAccountListOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: 10, scale: 0.95 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 10, scale: 0.95 }}
                          className="absolute top-full mt-2 w-40 bg-[#0a0a0a]/95 backdrop-blur-2xl border border-white/10 rounded-2xl p-1.5 shadow-2xl z-50 overflow-hidden right-0"
                        >
                          <div className="text-[8px] font-bold text-white/20 tracking-[0.2em] px-2 py-1.5">{toTitleCase(t('accounts'))}</div>
                          <div className="flex flex-col gap-0.5 max-h-40 overflow-y-auto custom-scrollbar">
                            {accounts.map((acc) => (
                              <div key={acc.id} className="relative group/account">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onSwitchAccount(acc.id);
                                    setIsAccountListOpen(false);
                                  }}
                                  className={cn(
                                    "w-full flex items-center justify-between px-2 py-1.5 rounded-xl transition-all text-left group/item",
                                    acc.id === activeAccountId ? "bg-white/10 text-white" : "text-white/40 hover:bg-white/5 hover:text-white/80"
                                  )}
                                >
                                  <div className="flex flex-col min-w-0">
                                    <span className="text-[10px] font-bold truncate pr-4">{acc.name}</span>
                                    <span className="text-[7px] opacity-40 font-mono tracking-tighter">{acc.lastDigits}</span>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    {acc.id === activeAccountId && (
                                      <div className="w-1 h-1 rounded-full bg-[#00f0c5] shadow-[0_0_8px_#00f0c5]" />
                                    )}
                                  </div>
                                </button>
                              </div>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <div className="relative" ref={mainMenuRef}>
                    <button 
                      onClick={(e) => { e.stopPropagation(); setIsMainMenuOpen(!isMainMenuOpen); }}
                      className="transition-colors text-white/40 hover:text-white"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>

                    <AnimatePresence>
                      {isMainMenuOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: 10, scale: 0.95 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 10, scale: 0.95 }}
                          className="absolute top-full mt-2 w-36 bg-[#1a1a1a]/95 backdrop-blur-2xl border border-white/10 rounded-2xl p-1.5 shadow-2xl z-50 overflow-hidden right-0"
                        >
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setIsNewBalanceOpen(true);
                              setIsMainMenuOpen(false);
                            }}
                            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-white/5 text-white/70 hover:text-white transition-all"
                          >
                            <Plus className="w-3 h-3" />
                            <span className="text-[10px] font-bold">{t('addAccount') || 'Add Account'}</span>
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              const currentAcc = accounts.find(a => a.id === activeAccountId);
                              if (currentAcc) openEditForm(currentAcc);
                              setIsMainMenuOpen(false);
                            }}
                            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-white/5 text-white/70 hover:text-white transition-all"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span className="text-[10px] font-bold">{t('editAccount')}</span>
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (showDeleteConfirm) {
                                onDeleteAccount(activeAccountId);
                                setIsMainMenuOpen(false);
                                setShowDeleteConfirm(false);
                              } else {
                                setShowDeleteConfirm(true);
                              }
                            }}
                            onMouseLeave={() => setShowDeleteConfirm(false)}
                            className={cn(
                              "w-full flex items-center gap-2 px-3 py-2 rounded-xl transition-all",
                              showDeleteConfirm ? "bg-red-500 text-white" : "hover:bg-red-500/10 text-red-400 hover:text-red-300"
                            )}
                          >
                            <Trash2 className="w-3 h-3" />
                            <span className="text-[10px] font-bold">
                              {showDeleteConfirm ? t('confirmDelete') : t('deleteAccount')}
                            </span>
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>
              
              <div className="flex flex-col gap-1">
                <span className="text-white/60 text-lg font-medium tracking-wide mb-1">{t('spent')}</span>
                <div className="flex items-baseline gap-1">
                  <span className="text-white text-6xl font-semibold tracking-tight">
                    {Math.floor(amount).toLocaleString()}
                  </span>
                  <span className="text-white/40 text-xl ml-2">{currency}</span>
                </div>
                
                {showRemaining && (
                  <>
                    <div className="flex items-center gap-2 mt-2">
                      <span className="text-white/40 text-sm font-medium tracking-widest">{toTitleCase(t('remaining'))}:</span>
                      <span className="text-white/80 text-lg font-semibold">
                        {Math.floor(remaining).toLocaleString()}
                      </span>
                      <span className="text-white/40 text-xs">{currency}</span>
                    </div>

                    <div className="mt-6 w-full h-1.5 bg-white/5 rounded-full overflow-hidden border border-white/5">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, percentage)}%` }}
                        transition={{ duration: 1, ease: "easeOut" }}
                        className="h-full"
                        style={{
                          backgroundColor: dynamicColor,
                          boxShadow: `0 0 12px ${dynamicColor}44`
                        }}
                      />
                    </div>
                    <div className="flex justify-between mt-2">
                      <span className="text-[10px] font-bold text-white/20 tracking-widest">0%</span>
                      <span className="text-[10px] font-bold tracking-widest" style={{ color: dynamicColor }}>
                        {Math.round(percentage)}% {toTitleCase(t('spent'))}
                      </span>
                      <span className="text-[10px] font-bold text-white/20 tracking-widest">100%</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="update-form"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="premium-glass-card !min-h-0 !p-6 flex flex-col gap-5 overflow-hidden"
          >
            <div className="flex justify-between items-center">
              <h3 className="text-white font-bold tracking-widest text-sm">
                {toTitleCase(editingAccountId ? t('editAccount') : t('addAccount'))}
              </h3>
              {accounts.length > 0 && (
                <button 
                  onClick={() => {
                    setIsNewBalanceOpen(false);
                    setEditingAccountId(null);
                  }} 
                  className="text-white/40 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>

            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <label className="text-white/60 text-[10px] font-bold tracking-widest">{toTitleCase(t('accountName'))}</label>
                <input
                  type="text"
                  value={newAccountName}
                  onChange={(e) => setNewAccountName(e.target.value)}
                  placeholder="Bills"
                  className="w-full bg-white/5 border border-white/10 rounded-[25px] px-4 py-3 text-white font-bold focus:outline-none focus:border-white/20 transition-all placeholder:text-sm placeholder:font-normal placeholder:text-white/20"
                />
              </div>

              <div className="flex items-center justify-between bg-white/5 border border-white/10 rounded-[29px] px-4 py-3">
                <div className="flex flex-col">
                  <span className="text-white font-bold text-xs">Add Balance</span>
                  <span className="text-white/40 text-[9px]">Enable remaining balance</span>
                </div>
                <Switch checked={isBalanceEnabled} onChange={setIsBalanceEnabled} />
              </div>

              {isBalanceEnabled && (
                <div className="flex flex-col gap-2">
                  <label className="text-white/60 text-[10px] font-bold tracking-widest">{toTitleCase(t('balance') || 'Balance')}</label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      value={newBalanceValue}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (Number(val) < 0) return;
                        setNewBalanceValue(val);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === '-' || e.key === 'e') {
                          e.preventDefault();
                        }
                      }}
                      placeholder={t('enterAmount')}
                      className="w-full bg-white/5 border border-white/10 rounded-[29px] px-4 py-3 text-white text-xl font-bold focus:outline-none focus:border-white/20 transition-all placeholder:text-sm placeholder:font-normal placeholder:text-white/20"
                    />
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 text-white/40 font-bold">{currency}</div>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={handleUpdate}
              className="w-full bg-[#191919] border border-white/20 text-white font-bold py-4 rounded-[31px] hover:bg-white/5 active:scale-[0.98] transition-all uppercase tracking-widest text-sm"
            >
              {t('confirm')}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const Button = ({ 
  children, 
  onClick, 
  variant = 'primary', 
  className,
  disabled,
  isLoading
}: { 
  children: React.ReactNode; 
  onClick?: () => void; 
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  className?: string;
  disabled?: boolean;
  isLoading?: boolean;
}) => {
  const variants = {
    primary: 'bg-white text-black hover:bg-white/90',
    secondary: 'bg-[var(--secondary)] text-[var(--secondary-foreground)]',
    ghost: 'bg-transparent text-[var(--foreground)] hover:bg-[var(--secondary)]',
    danger: 'bg-white/20 text-white'
  };

  return (
    <button 
      onClick={onClick}
      disabled={disabled || isLoading}
      className={cn(
        "px-6 py-3 rounded-[32px] font-medium transition-all active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed",
        variants[variant],
        className
      )}
    >
      {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
};

const Switch = ({ checked, onChange }: { checked: boolean, onChange: (val: boolean) => void }) => {
  return (
    <button 
      onClick={() => onChange(!checked)}
      className={cn(
        "w-12 h-6 rounded-full p-1 transition-colors relative",
        checked ? "bg-white/40" : "bg-[var(--secondary)]"
      )}
    >
      <motion.div 
        animate={{ x: checked ? 24 : 0 }}
        className="w-4 h-4 bg-white rounded-full"
      />
    </button>
  );
};

export default function App() {
  const { t, i18n } = useTranslation();
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [hasFetchedAccounts, setHasFetchedAccounts] = useState(false);
  const [view, setView] = useState<View>('dashboard');
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [initialBalance, setInitialBalance] = useState<number>(0);
  const [accountName, setAccountName] = useState<string>('');
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [activeAccountId, setActiveAccountId] = useState<string>('');
  const [isBalanceSystemEnabled, setIsBalanceSystemEnabled] = useState(true);
  const [balanceMode, setBalanceMode] = useState<BalanceMode>('monthly');
  const [savingsGoalEnabled, setSavingsGoalEnabled] = useState(false);
  const [savingsTarget, setSavingsTarget] = useState<number>(0);
  const [savingsMode, setSavingsMode] = useState<'monthly' | 'weekly' | 'yearly'>('monthly');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [currency, setCurrency] = useState<CurrencyCode>('SAR');
  const [showSavingsAlert, setShowSavingsAlert] = useState(false);
  const [hasDismissedSavingsAlert, setHasDismissedSavingsAlert] = useState(false);
  const [activeSpace, setActiveSpace] = useState<string | null>(null);
  const [heroTimeRange, setHeroTimeRange] = useState<'today' | 'week' | 'month'>('month');
  const [isHeroExpanded, setIsHeroExpanded] = useState(false);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [nextBillingDate, setNextBillingDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [dueDate, setDueDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [status, setStatus] = useState<'paid' | 'unpaid'>('unpaid');
  const [source, setSource] = useState<'salary' | 'freelance'>('salary');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentSaved, setCurrentSaved] = useState('');
  const [eventName, setEventName] = useState('');
  const [note, setNote] = useState('');
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPricingModalOpen, setIsPricingModalOpen] = useState(false);
  const [pricingPlan, setPricingPlan] = useState<'monthly' | 'yearly'>('yearly');
  const [userProfileData, setUserProfileData] = useState<{ displayName?: string, photoURL?: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Profile Update State
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newPhotoURL, setNewPhotoURL] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [profileUpdateError, setProfileUpdateError] = useState<string | null>(null);
  const [profileUpdateSuccess, setProfileUpdateSuccess] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [logoBase64, setLogoBase64] = useState<string | null>(null);
  const [isPro, setIsPro] = useState(false);

  // Fetch Logo for PDF and convert to PNG for jsPDF compatibility
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        setLogoBase64(canvas.toDataURL("image/png"));
      }
    };
    img.src = '/icons/192x192.png';
  }, []);

  // Sync Notifications from Firestore
  useEffect(() => {
    if (!user) {
      setNotifications([]);
      return;
    }

    const q = query(
      collection(db, `users/${user.uid}/notifications`),
      orderBy('time', 'desc'),
      limit(20)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const notifs = snapshot.docs.map(doc => ({
        ...doc.data(),
        id: doc.id
      })) as Notification[];
      setNotifications(notifs);

      // Smart Tip for new users
      if (notifs.length === 0 && hasFetchedAccounts) {
        addNotification(
          'Welcome to Spendly!',
          'Start by adding a new account or recording your first expense. Use voice commands to add expenses lightning fast.',
          'success'
        );
      }
    });

    return () => unsubscribe();
  }, [user?.uid, hasFetchedAccounts]);

  // Daily reminder logic (Revised for 12h and Persistence)
  useEffect(() => {
    if (!user || expenses.length === 0) return;

    const lastExpense = expenses.reduce((prev, current) => 
      (parseISO(prev.date) > parseISO(current.date)) ? prev : current
    );
    
    const now = Date.now();
    const lastExpenseTime = parseISO(lastExpense.date).getTime();
    const hoursSinceLast = (now - lastExpenseTime) / (1000 * 60 * 60);

    // Check if we already sent a reminder in the last 12 hours
    const lastReminder = notifications.find(n => n.title === 'Daily Reminder');
    const hoursSinceLastReminder = lastReminder ? (now - parseISO(lastReminder.time).getTime()) / (1000 * 60 * 60) : 24;

    if (hoursSinceLast >= 12 && hoursSinceLastReminder >= 12) {
      addNotification(
        'Daily Reminder',
        'You haven\'t recorded any expenses in over 12 hours. Keep your tracking consistent!',
        'warning'
      );
    }
  }, [expenses.length, notifications.length, user?.uid]);

  const addNotification = async (title: string, message: string, type: 'info' | 'warning' | 'success' = 'info') => {
    if (!user) return;
    
    // Prevent duplicate unread reminders
    if (notifications.some(n => n.title === title && !n.read)) return;

    const newNotif = {
      userId: user.uid,
      title,
      message,
      time: new Date().toISOString(),
      type,
      read: false
    };

    try {
      await addDoc(collection(db, `users/${user.uid}/notifications`), newNotif);
    } catch (error) {
      console.error("Error adding notification:", error);
    }
  };

  const markAllAsRead = async () => {
    if (!user) return;
    const batch = writeBatch(db);
    notifications.filter(n => !n.read).forEach(n => {
      const docRef = doc(db, `users/${user.uid}/notifications`, n.id);
      batch.update(docRef, { read: true });
    });
    try {
      await batch.commit();
    } catch (error) {
      console.error("Error marking all read:", error);
    }
  };

  const exportToPDF = () => {
    setIsExporting(true);
    const doc = new jsPDF();
    const isDarkMode = true;
    
    // Background
    if (isDarkMode) {
      doc.setFillColor(15, 15, 15);
      doc.rect(0, 0, 210, 297, 'F');
      doc.setTextColor(255, 255, 255);
    }

    const tableColumn = ["Date", "Name", "Category", "Amount"];
    const tableRows: any[] = [];

    expenses.forEach(exp => {
      const rowData = [
        format(parseISO(exp.date), 'yyyy-MM-dd'),
        exp.name || exp.category,
        t(`categories.${exp.category}`) === `categories.${exp.category}` ? exp.category : t(`categories.${exp.category}`),
        `${exp.amount} ${currency}`
      ];
      tableRows.push(rowData);
    });

    const totalExp = expenses.reduce((sum, e) => sum + e.amount, 0);

    // Branding with Logo
    if (logoBase64) {
      try {
        doc.addImage(logoBase64, 'PNG', 14, 15, 12, 12);
      } catch (e) {
        console.error("PDF Logo load failed:", e);
      }
    }

    doc.setFontSize(22);
    doc.setTextColor(0, 240, 197); // Spendly Cyan
    doc.text("SPENDLY", logoBase64 ? 30 : 14, 25);
    
    doc.setFontSize(10);
    doc.setTextColor(isDarkMode ? 150 : 100, isDarkMode ? 150 : 100, isDarkMode ? 150 : 100);
    doc.text("FINANCIAL REPORT", 14, 35);

    doc.setFontSize(11);
    doc.setTextColor(isDarkMode ? 255 : 0, isDarkMode ? 255 : 0, isDarkMode ? 255 : 0);
    doc.text(`Generated: ${format(new Date(), 'yyyy-MM-dd HH:mm')}`, 14, 48);
    doc.text(`Total Period Spending: ${formatCurrency(totalExp)}`, 14, 55);

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 65,
      theme: 'grid',
      styles: {
        fillColor: isDarkMode ? [30, 30, 30] : [255, 255, 255],
        textColor: isDarkMode ? [255, 255, 255] : [0, 0, 0],
        lineColor: isDarkMode ? [50, 50, 50] : [200, 200, 200],
        fontSize: 9,
        cellPadding: 4
      },
      headStyles: { 
        fillColor: [0, 240, 197], 
        textColor: [0, 0, 0], 
        fontStyle: 'bold' 
      },
      alternateRowStyles: {
        fillColor: isDarkMode ? [20, 20, 20] : [245, 245, 245]
      }
    });

    doc.save(`spendly-report-${format(new Date(), 'yyyy-MM-dd')}.pdf`);
    setIsExporting(false);
    addNotification('Export Success', 'Your PDF financial report has been generated successfully.', 'success');
  };

  const exportToCSV = () => {
    setIsExporting(true);
    const headers = ["Date,Name,Category,Amount,Currency,Note\n"];
    const rows = expenses.map(exp => {
      return `${exp.date},"${exp.name || exp.category}",${exp.category},${exp.amount},${currency},"${exp.note || ''}"\n`;
    });

    const csvContent = "data:text/csv;charset=utf-8," + headers + rows.join("");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `spendly-data-${format(new Date(), 'yyyy-MM-dd')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    setIsExporting(false);
    addNotification('Export Success', 'Your data has been exported to CSV/Excel format.', 'success');
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    // Limit file size to 1MB for Base64 storage in Firestore
    if (file.size > 1024 * 1024) {
      setProfileUpdateError('Image size too large (Max 1MB)');
      return;
    }

    setIsUploadingImage(true);
    setProfileUpdateError(null);
    setProfileUpdateSuccess(null);

    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64String = event.target?.result as string;
      setNewPhotoURL(base64String);
      setProfileUpdateSuccess('Image ready, click save to confirm');
      setIsUploadingImage(false);
      setTimeout(() => setProfileUpdateSuccess(null), 3000);
    };
    reader.onerror = () => {
      setProfileUpdateError('Failed to read image');
      setIsUploadingImage(false);
    };
    reader.readAsDataURL(file);
    
    // Reset file input
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleUpdateProfile = async () => {
    if (!user) return;
    setIsUpdatingProfile(true);
    setProfileUpdateError(null);
    setProfileUpdateSuccess(null);

    try {
      // Update Display Name in Auth (PhotoURL might be too long for Auth profile if it's Base64)
      await updateProfile(user, {
        displayName: newDisplayName,
        // Only update Auth photoURL if it's a real URL, not Base64 (to avoid Auth limits)
        photoURL: newPhotoURL.startsWith('http') ? newPhotoURL : user.photoURL
      });

      // Update Password if provided
      if (newPassword) {
        await updatePassword(user, newPassword);
        setNewPassword('');
      }

      // Update Firestore user document with everything including Base64 image
      const userRef = doc(db, 'users', user.uid);
      const updatedData = {
        displayName: newDisplayName,
        photoURL: newPhotoURL,
        updatedAt: new Date().toISOString()
      };
      await setDoc(userRef, updatedData, { merge: true });
      setUserProfileData(updatedData);

      setProfileUpdateSuccess('Profile updated successfully');
      setTimeout(() => setProfileUpdateSuccess(null), 3000);
    } catch (error: any) {
      console.error("Error updating profile:", error);
      setProfileUpdateError(error.message);
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  useClickOutside(searchRef, () => setIsSearchOpen(false));

  // Social - REMOVED
  
  // Helper to update settings in Firestore
  const updateSettings = async (updates: any) => {
    if (!user) return;
    const settingsRef = doc(db, 'users', user.uid, 'settings', 'global');
    try {
      await setDoc(settingsRef, stripUndefined(updates), { merge: true });
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, settingsRef.path);
    }
  };

  const handleSwitchAccount = async (id: string) => {
    if (!user) return;
    await updateSettings({ activeAccountId: id });
  };

  // Auth state listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setIsAuthReady(true);
      if (u) {
        setNewDisplayName(u.displayName || '');
        setNewPhotoURL(u.photoURL || '');
        
        const userRef = doc(db, 'users', u.uid);
        try {
          const snap = await getDoc(userRef);
          if (snap.exists()) {
            const data = snap.data();
            setUserProfileData(data);
            setNewDisplayName(data.displayName || u.displayName || '');
            setNewPhotoURL(data.photoURL || u.photoURL || '');
          } else {
            // Initialize user document if it doesn't exist
            await setDoc(userRef, {
              uid: u.uid,
              email: u.email,
              displayName: u.displayName || '',
              photoURL: u.photoURL || '',
              lastLogin: new Date().toISOString()
            }, { merge: true });
          }
        } catch (e) {
          console.error("Error fetching/creating user document:", e);
        }
      } else {
        setExpenses([]);
        setAccounts([]);
        setActiveAccountId('');
      }
    });
    return () => unsubscribe();
  }, []);

  // Sync settings and accounts from Firestore
  useEffect(() => {
    if (!user) return;

    const settingsRef = doc(db, 'users', user.uid, 'settings', 'global');
    const unsubscribeSettings = onSnapshot(settingsRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        if (data.activeAccountId !== undefined) setActiveAccountId(data.activeAccountId);
        if (data.isBalanceSystemEnabled !== undefined) setIsBalanceSystemEnabled(data.isBalanceSystemEnabled);
        if (data.balanceMode !== undefined) setBalanceMode(data.balanceMode);
        if (data.savingsGoalEnabled !== undefined) setSavingsGoalEnabled(data.savingsGoalEnabled);
        if (data.savingsTarget !== undefined) setSavingsTarget(data.savingsTarget);
        if (data.currency !== undefined) setCurrency(data.currency);
        if (data.theme !== undefined) setIsDarkMode(data.theme === 'dark');
        if (data.isPro !== undefined) setIsPro(data.isPro);
      }
    }, (error) => handleFirestoreError(error, OperationType.GET, settingsRef.path));

    const accountsRef = collection(db, 'users', user.uid, 'accounts');
    const unsubscribeAccounts = onSnapshot(accountsRef, (snapshot) => {
      const accs = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Account));
      setAccounts(accs);
      setHasFetchedAccounts(true);
    }, (error) => handleFirestoreError(error, OperationType.LIST, accountsRef.path));

    return () => {
      unsubscribeSettings();
      unsubscribeAccounts();
    };
  }, [user]);

  // Set active account if none selected
  useEffect(() => {
    if (accounts.length > 0 && !activeAccountId) {
      setActiveAccountId(accounts[0].id);
      updateSettings({ activeAccountId: accounts[0].id });
    }
  }, [accounts, activeAccountId]);

  // Sync active account details
  useEffect(() => {
    if (!user || !activeAccountId) {
      setInitialBalance(0);
      setAccountName('');
      return;
    }

    const accountRef = doc(db, 'users', user.uid, 'accounts', activeAccountId);
    const unsubscribe = onSnapshot(accountRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        setInitialBalance(data.initialBalance || 0);
        setAccountName(data.name || '');
      }
    }, (error) => handleFirestoreError(error, OperationType.GET, accountRef.path));

    return () => unsubscribe();
  }, [user, activeAccountId]);

  // Sync expenses from Firestore based on active account
  useEffect(() => {
    if (!user || !activeAccountId) {
      setExpenses([]);
      return;
    }

    const expensesRef = collection(db, 'users', user.uid, 'accounts', activeAccountId, 'expenses');
    const unsubscribe = onSnapshot(expensesRef, (snapshot) => {
      const exps = snapshot.docs.map(doc => doc.data() as Expense);
      exps.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      setExpenses(exps);
    }, (error) => handleFirestoreError(error, OperationType.LIST, expensesRef.path));

    return () => unsubscribe();
  }, [user, activeAccountId]);

  // --- Data Processing ---
  const currentAccountExpenses = useMemo(() => {
    if (!expenses || !Array.isArray(expenses)) return [];
    return expenses.filter(e => e.accountId === activeAccountId);
  }, [expenses, activeAccountId]);

  const spaces = useMemo(() => {
    const getSpaceTotal = (sid: string) => 
      expenses.filter(e => e.spaceId === sid).reduce((acc, curr) => acc + curr.amount, 0);
    
    const getSpaceCount = (sid: string) => 
      expenses.filter(e => e.spaceId === sid).length;

    const list = [
      {
        id: 'income',
        title: t('spaces.income'),
        amount: getSpaceTotal('income'),
        insight: t('spaces.earned'),
        icon: <Briefcase className="w-5 h-5" />,
        gradient: 'bg-white/5',
        accent: 'text-white',
        bg: 'bg-white/5'
      },
      {
        id: 'subscriptions',
        title: t('spaces.subscriptions'),
        amount: getSpaceTotal('subscriptions'),
        insight: t('spaces.insight', { count: getSpaceCount('subscriptions') }),
        icon: <CreditCard className="w-5 h-5" />,
        gradient: 'bg-white/5',
        accent: 'text-white',
        bg: 'bg-white/5'
      },
      {
        id: 'bills',
        title: t('spaces.bills'),
        amount: getSpaceTotal('bills'),
        insight: t('spaces.insight', { count: getSpaceCount('bills') }),
        icon: <Receipt className="w-5 h-5" />,
        gradient: 'bg-white/5',
        accent: 'text-white',
        bg: 'bg-white/5'
      },
      {
        id: 'daily',
        title: t('spaces.daily'),
        amount: getSpaceTotal('daily'),
        insight: t('spaces.spent'),
        icon: <Utensils className="w-5 h-5" />,
        gradient: 'bg-white/5',
        accent: 'text-white',
        bg: 'bg-white/5'
      },
      {
        id: 'travel',
        title: t('spaces.travel'),
        amount: getSpaceTotal('travel'),
        insight: t('spaces.insight', { count: getSpaceCount('travel') }),
        icon: <Car className="w-5 h-5" />,
        gradient: 'bg-white/5',
        accent: 'text-white',
        bg: 'bg-white/5'
      },
      {
        id: 'savings',
        title: t('spaces.savings'),
        amount: getSpaceTotal('savings'),
        insight: t('spaces.saved'),
        icon: <TrendingUp className="w-5 h-5" />,
        gradient: 'bg-white/5',
        accent: 'text-white',
        bg: 'bg-white/5'
      }
    ];

    const income = list.find(s => s.id === 'income');
    const others = list.filter(s => s.id !== 'income').sort((a, b) => b.amount - a.amount);
    
    return [income, ...others].filter(Boolean) as any[];
  }, [expenses, t]);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [showVoiceGate, setShowVoiceGate] = useState(false);
  const [showAdModal, setShowAdModal] = useState(false);
  const [hasVoicePass, setHasVoicePass] = useState(false);
  const [adProgress, setAdProgress] = useState(0);
  const [isScanning, setIsScanning] = useState(false);

  const [aiInsights, setAiInsights] = useState<{ insights: string[], recommendations: string[] }>({ insights: [], recommendations: [] });
  const [isLoadingInsights, setIsLoadingInsights] = useState(false);
  const [showAnalyticsReport, setShowAnalyticsReport] = useState(false);
  const [analyticsReport, setAnalyticsReport] = useState<{ insights: string[], recommendations: string[] } | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const currentSpeechIdRef = useRef<number>(0);

  const stopSpeech = () => {
    currentSpeechIdRef.current++;
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    if (audioSourceRef.current) {
      try { audioSourceRef.current.stop(); } catch(e) {}
      audioSourceRef.current = null;
    }
    setIsSpeaking(false);
  };

  const speakText = async (text: string) => {
    if (isSpeaking) {
      stopSpeech();
      return;
    }

    const speechId = ++currentSpeechIdRef.current;
    setIsSpeaking(true);

    const cleanText = text
      .replace(/\*\*/g, '')
      .replace(/\*/g, '')
      .replace(/#/g, '')
      .replace(/\$/g, ' dollars ')
      .replace(/USD/g, ' dollars ')
      .replace(/%/g, ' percent ')
      .replace(/\+/g, ' plus ')
      .replace(/\-/g, ' minus ')
      .replace(/\s+/g, ' ')
      .trim();

    try {
      const audioData = await generateTTS(cleanText);
      
      // If a new request was made while we were fetching, or if we were stopped, abort
      if (speechId !== currentSpeechIdRef.current) return;

      if (audioData) {
        if (!audioContextRef.current) {
          audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
        }
        
        const ctx = audioContextRef.current;
        if (ctx.state === 'suspended') await ctx.resume();

        const binary = atob(audioData);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }

        const numSamples = Math.floor(bytes.byteLength / 2);
        const int16 = new Int16Array(bytes.buffer, 0, numSamples);
        const float32 = new Float32Array(int16.length);
        for (let i = 0; i < int16.length; i++) {
          float32[i] = int16[i] / 32768.0;
        }

        const buffer = ctx.createBuffer(1, float32.length, 24000);
        buffer.getChannelData(0).set(float32);

        // Double check speechId before starting playback
        if (speechId !== currentSpeechIdRef.current) return;

        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        
        source.onended = () => {
          if (speechId === currentSpeechIdRef.current) {
            setIsSpeaking(false);
            audioSourceRef.current = null;
          }
        };

        audioSourceRef.current = source;
        source.start(0);
        return;
      }
    } catch (error) {
      console.error("Gemini TTS logic error:", error);
      if (speechId === currentSpeechIdRef.current) {
        fallbackBrowserTTS(cleanText);
      }
    }

    if (speechId === currentSpeechIdRef.current) {
      fallbackBrowserTTS(cleanText);
    }
  };

  const fallbackBrowserTTS = (cleanText: string) => {
    if (!window.speechSynthesis) {
      setIsSpeaking(false);
      return;
    }

    const doSpeak = () => {
      const voices = window.speechSynthesis.getVoices();
      
      // Strict filter for English to avoid Arabic/local accents reading English text
      const englishVoices = voices.filter(v => 
        (v.lang.startsWith('en-') || v.lang.startsWith('en_')) && 
        !v.name.toLowerCase().includes('arabic')
      );
      
      const utterance = new SpeechSynthesisUtterance(cleanText);
      
      if (englishVoices.length > 0) {
        const selectedVoice = 
          englishVoices.find(v => v.name.toLowerCase().includes('natural')) ||
          englishVoices.find(v => v.name.includes('Google US English')) ||
          englishVoices.find(v => v.lang.includes('US')) ||
          englishVoices[0];
          
        utterance.voice = selectedVoice;
        utterance.lang = selectedVoice.lang;
      } else {
        utterance.lang = 'en-US';
      }
      
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);

      window.speechSynthesis.speak(utterance);
    };

    if (window.speechSynthesis.getVoices().length > 0) {
      doSpeak();
    } else {
      const voiceHandler = () => {
        doSpeak();
        window.speechSynthesis.removeEventListener('voiceschanged', voiceHandler);
      };
      window.speechSynthesis.addEventListener('voiceschanged', voiceHandler);
      setTimeout(doSpeak, 500);
    }
  };
  const [showLowBalanceAlert, setShowLowBalanceAlert] = useState(false);
  const [analyticsRange, setAnalyticsRange] = useState<AnalyticsRange>('daily');
  const [analyticsSubView, setAnalyticsSubView] = useState<AnalyticsSubView>('charts');

  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [isAnalyzingVoice, setIsAnalyzingVoice] = useState(false);

  // Initialize AdSense when modal opens
  useEffect(() => {
    if (showAdModal) {
      try {
        ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({});
      } catch (e) {
        console.error("AdSense error", e);
      }
    }
  }, [showAdModal]);

  // Lock body scroll when modal is open
  useEffect(() => {
    if (isAddModalOpen || isRecordingVoice) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isAddModalOpen, isRecordingVoice]);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Form state
  const [amount, setAmount] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('other');
  const [customCategory, setCustomCategory] = useState('');
  const [isAiCategorizing, setIsAiCategorizing] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [selectedExpenseIds, setSelectedExpenseIds] = useState<string[]>([]);
  const [expenseDate, setExpenseDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [expenseTime, setExpenseTime] = useState(format(new Date(), 'HH:mm'));
  const [isManualDateEnabled, setIsManualDateEnabled] = useState(false);
  
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [isBulkDeleteConfirmOpen, setIsBulkDeleteConfirmOpen] = useState(false);
  const [balanceError, setBalanceError] = useState<string | null>(null);

  const currencyRates: Record<CurrencyCode, number> = {
    USD: 1,
    SAR: 3.75,
    SYP: 14800,
  };

  const handleCurrencyChange = async (newCurrency: CurrencyCode) => {
    if (!user || !activeAccountId || newCurrency === currency) return;
    const rate = currencyRates[newCurrency] / currencyRates[currency];
    
    const batch = writeBatch(db);
    expenses.forEach(exp => {
      const ref = doc(db, 'users', user.uid, 'accounts', activeAccountId, 'expenses', exp.id);
      batch.update(ref, { amount: exp.amount * rate });
    });
    
    const accRef = doc(db, 'users', user.uid, 'accounts', activeAccountId);
    batch.update(accRef, { initialBalance: initialBalance * rate });
    
    await batch.commit().catch(e => handleFirestoreError(e, OperationType.UPDATE, 'batch-currency-expenses'));
    await updateSettings({
      savingsTarget: savingsTarget * rate,
      currency: newCurrency
    });
  };

  const formatCurrency = (val: number) => {
    return Number(val.toFixed(1)).toLocaleString();
  };

  const handleBulkDelete = () => {
    if (selectedExpenseIds.length === 0) return;
    setIsBulkDeleteConfirmOpen(true);
  };

  const confirmBulkDelete = async () => {
    if (!user || !activeAccountId) return;
    const batch = writeBatch(db);
    selectedExpenseIds.forEach(id => {
      const ref = doc(db, 'users', user.uid, 'accounts', activeAccountId, 'expenses', id);
      batch.delete(ref);
    });
    await batch.commit().catch(e => handleFirestoreError(e, OperationType.DELETE, 'batch-bulk-delete'));
    setSelectedExpenseIds([]);
    setIsBulkDeleteConfirmOpen(false);
  };

  const toggleSelectExpense = (id: string) => {
    setSelectedExpenseIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const startRecording = async () => {
    if (hasVoicePass) {
      setHasVoicePass(false);
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      // Determine supported mime type
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') 
        ? 'audio/webm' 
        : MediaRecorder.isTypeSupported('audio/mp4') 
          ? 'audio/mp4' 
          : 'audio/ogg';

      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = async () => {
          const base64Audio = (reader.result as string).split(',')[1];
          await handleVoiceAnalysis(base64Audio, mimeType);
        };
      };

      mediaRecorder.start();
      setIsRecordingVoice(true);
    } catch (err: any) {
      console.error("Error accessing microphone:", err);
      let errorMessage = 'Error accessing microphone';
      
      if (err.name === 'NotFoundError') {
        errorMessage = 'Microphone not found';
      } else if (err.name === 'NotAllowedError') {
        errorMessage = 'Please allow microphone access';
      }
      
      setSuccessMessage(errorMessage);
      setTimeout(() => setSuccessMessage(null), 3000);
    }
  };

  const stopRecording = (cancel: boolean = false) => {
    if (mediaRecorderRef.current && isRecordingVoice) {
      if (cancel) {
        // Remove the onstop handler so it doesn't trigger analysis
        mediaRecorderRef.current.onstop = null;
      }
      mediaRecorderRef.current.stop();
      setIsRecordingVoice(false);
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
  };

  const handleVoiceAnalysis = async (base64Audio: string, mimeType: string) => {
    if (!user) return;
    setIsAnalyzingVoice(true);
    try {
      const results = await analyzeVoice(base64Audio, mimeType);
      if (results && Array.isArray(results)) {
        let totalExpenseAmount = 0;
        let expensesToAdd: Expense[] = [];
        let balanceToAdd = 0;

        for (const result of results) {
          if (result.type === 'expense') {
            totalExpenseAmount += result.amount;
            expensesToAdd.push({
              id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
              userId: user.uid,
              accountId: activeAccountId,
              amount: result.amount,
              category: result.category || 'other',
              name: result.name || 'Voice Expense',
              date: result.date || new Date().toISOString(),
              spaceId: 'daily'
            });
          } else if (result.type === 'balance_update') {
            balanceToAdd += result.amount;
          }
        }

        if (isBalanceSystemEnabled && initialBalance > 0 && totalExpenseAmount > currentBalance + balanceToAdd) {
          alert(t('insufficientBalance'));
        } else {
          if (expensesToAdd.length > 0 && activeAccountId) {
            console.log(`Attempting batch write for user: ${user.uid} in account: ${activeAccountId}`);
            const batch = writeBatch(db);
            expensesToAdd.forEach(exp => {
              const ref = doc(db, 'users', user.uid, 'accounts', activeAccountId, 'expenses', exp.id);
              batch.set(ref, stripUndefined(exp));
            });
            try {
              await batch.commit();
              console.log(`Batch write success for user: ${user.uid}`);
            } catch (e) {
              console.error(`Batch write failed for user: ${user.uid}, error:`, e);
              handleFirestoreError(e, OperationType.WRITE, 'batch-expenses');
            }
          }
          if (balanceToAdd > 0) {
            await updateSettings({ initialBalance: initialBalance + balanceToAdd });
          }
          setIsAddModalOpen(false);
          
          // Show success message
          let msg = '';
          if (expensesToAdd.length === 1) {
            msg = 'Successfully added 1 expense';
          } else if (expensesToAdd.length > 1) {
            msg = `Successfully added ${expensesToAdd.length} expenses`;
          } else if (balanceToAdd > 0) {
            msg = 'Balance updated successfully';
          } else {
            msg = 'No expenses found';
          }
          
          if (navigator.vibrate) {
            navigator.vibrate([100, 50, 100]); // Haptic feedback
          }

          setSuccessMessage(msg);
          setTimeout(() => setSuccessMessage(null), 3000);
        }
      }
    } catch (err: any) {
      console.error("Voice analysis failed:", err);
      const isRateLimit = err?.message?.includes('429') || err?.status === 429 || err?.message?.includes('RESOURCE_EXHAUSTED');
      setSuccessMessage(isRateLimit ? t('rateLimitExceeded') : 'Voice analysis failed');
      setTimeout(() => setSuccessMessage(null), 3000);
    } finally {
      setIsAnalyzingVoice(false);
    }
  };
  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return t('goodMorning');
    return t('goodEvening');
  }, [t]);

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
        mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode);
    if (user) updateSettings({ theme: isDarkMode ? 'dark' : 'light' });
  }, [isDarkMode, user]);

  useEffect(() => {
    // Always force English
    if (i18n.language !== 'en') i18n.changeLanguage('en');
  }, [user]);

  // --- Data Processing ---
  const filteredExpenses = useMemo(() => {
    if (!expenses || !Array.isArray(expenses)) return [];
    const now = new Date();
    if (balanceMode === 'open') return expenses;
    
    let start, end;
    if (balanceMode === 'monthly') {
      start = startOfMonth(now);
      end = endOfMonth(now);
    } else if (balanceMode === 'weekly') {
      start = startOfWeek(now);
      end = endOfWeek(now);
    } else if (balanceMode === 'yearly') {
      start = startOfYear(now);
      end = endOfYear(now);
    } else {
      return expenses;
    }

    return expenses.filter(e => {
      const d = parseISO(e.date);
      return isWithinInterval(d, { start, end });
    });
  }, [expenses, balanceMode]);

  const totalSpending = useMemo(() => filteredExpenses.reduce((acc, curr) => acc + curr.amount, 0), [filteredExpenses]);
  const currentBalance = useMemo(() => initialBalance - totalSpending, [initialBalance, totalSpending]);
  
  useEffect(() => {
    if (isBalanceSystemEnabled && initialBalance > 0) {
      const ratio = currentBalance / initialBalance;
      if (ratio <= 0.2 && !showLowBalanceAlert) {
        setShowLowBalanceAlert(true);
      } else if (ratio > 0.2) {
        setShowLowBalanceAlert(false);
      }
    }
  }, [currentBalance, initialBalance, isBalanceSystemEnabled]);

  // Savings Alert Logic
  useEffect(() => {
    const isExceeded = savingsGoalEnabled && totalSpending > (initialBalance - savingsTarget);
    if (isExceeded && !showSavingsAlert && !hasDismissedSavingsAlert) {
      setShowSavingsAlert(true);
    } else if (!isExceeded) {
      setShowSavingsAlert(false);
      setHasDismissedSavingsAlert(false);
    }
  }, [totalSpending, savingsGoalEnabled, savingsTarget, initialBalance, hasDismissedSavingsAlert, showSavingsAlert]);

  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    if (expenses.length > 0) {
      timeoutId = setTimeout(() => {
        fetchInsights();
      }, 2000);
    }
    return () => {
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [expenses.length, balanceMode]);

  const fetchInsights = async () => {
    setIsLoadingInsights(true);
    const data = await getAIInsights(
      expenses.slice(0, 10), 
      'en',
      isBalanceSystemEnabled ? {
        current: currentBalance,
        initial: initialBalance,
        mode: balanceMode,
        savingsTarget: savingsGoalEnabled ? savingsTarget : undefined
      } : undefined
    );
    setAiInsights(data);
    setIsLoadingInsights(false);
  };

  const getSmartDateTime = (dateStr: string) => {
    try {
      const date = parseISO(dateStr);
      const datePart = format(date, 'dd/MM/yyyy');
      const timePart = format(date, 'hh:mm a');
      return `${datePart} — ${timePart}`;
    } catch (e) {
      return dateStr;
    }
  };

  const handleAddExpense = async () => {
    if (!user || !amount) return;
    
    if (!activeAccountId) {
      setBalanceError('Please select or create an account first');
      return;
    }
    
    const expenseAmount = parseFloat(amount);
    if (isBalanceSystemEnabled && initialBalance > 0 && !editingExpenseId && expenseAmount > currentBalance) {
      setBalanceError(t('insufficientBalance'));
      return;
    }

    if (editingExpenseId) {
      const oldExpense = expenses.find(e => e.id === editingExpenseId);
      const diff = expenseAmount - (oldExpense?.amount || 0);
      if (isBalanceSystemEnabled && initialBalance > 0 && diff > currentBalance) {
        setBalanceError(t('insufficientBalance'));
        return;
      }
    }

    const fullDate = isManualDateEnabled 
      ? `${expenseDate}T${expenseTime}:00` 
      : new Date().toISOString();
    
    if (editingExpenseId) {
      console.log(`Attempting to update expense for user: ${user.uid} in account: ${activeAccountId}`);
      const expRef = doc(db, 'users', user.uid, 'accounts', activeAccountId, 'expenses', editingExpenseId);
      const updatedExpense = stripUndefined({ 
        id: editingExpenseId,
        userId: user.uid,
        accountId: activeAccountId,
        amount: parseFloat(amount), 
        category: category === 'other' && customCategory ? customCategory : category,
        name: name || (category === 'other' && customCategory ? customCategory : t(`categories.${category}`)),
        date: fullDate,
        spaceId: activeSpace || undefined,
        billingCycle: activeSpace === 'subscriptions' ? (billingCycle || null) : undefined,
        nextBillingDate: activeSpace === 'subscriptions' ? (nextBillingDate || null) : undefined,
        dueDate: activeSpace === 'bills' ? (dueDate || null) : undefined,
        status: activeSpace === 'bills' ? (status || null) : undefined,
        source: activeSpace === 'income' ? (source || null) : undefined,
        targetAmount: activeSpace === 'savings' ? (parseFloat(targetAmount) || null) : undefined,
        currentSaved: activeSpace === 'savings' ? (parseFloat(currentSaved) || null) : undefined,
        eventName: activeSpace === 'travel' ? (eventName || null) : undefined,
        note: note || undefined
      });
      try {
        await setDoc(expRef, updatedExpense, { merge: true });
        console.log(`Expense update success for user: ${user.uid}, path: ${expRef.path}`);
      } catch (e) {
        console.error(`Expense update failed for user: ${user.uid}, error:`, e);
        handleFirestoreError(e, OperationType.UPDATE, expRef.path);
      }
      setEditingExpenseId(null);
    } else {
      console.log(`Attempting to create expense for user: ${user.uid} in account: ${activeAccountId}`);
      const id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      const expRef = doc(db, 'users', user.uid, 'accounts', activeAccountId, 'expenses', id);
      const newExpense = stripUndefined({
        id,
        userId: user.uid,
        accountId: activeAccountId,
        amount: parseFloat(amount),
        category: category === 'other' && customCategory ? customCategory : category,
        name: name || (category === 'other' && customCategory ? customCategory : t(`categories.${category}`)),
        date: fullDate,
        spaceId: activeSpace || 'daily',
        billingCycle: activeSpace === 'subscriptions' ? (billingCycle || null) : undefined,
        nextBillingDate: activeSpace === 'subscriptions' ? (nextBillingDate || null) : undefined,
        dueDate: activeSpace === 'bills' ? (dueDate || null) : undefined,
        status: activeSpace === 'bills' ? (status || null) : undefined,
        source: activeSpace === 'income' ? (source || null) : undefined,
        targetAmount: activeSpace === 'savings' ? (parseFloat(targetAmount) || null) : undefined,
        currentSaved: activeSpace === 'savings' ? (parseFloat(currentSaved) || null) : undefined,
        eventName: activeSpace === 'travel' ? (eventName || null) : undefined,
        note: note || undefined
      });
      try {
        await setDoc(expRef, newExpense);
        console.log(`Expense creation success for user: ${user.uid}, path: ${expRef.path}`);
      } catch (e) {
        console.error(`Expense creation failed for user: ${user.uid}, error:`, e);
        handleFirestoreError(e, OperationType.CREATE, expRef.path);
      }
    }

    setAmount('');
    setName('');
    setCategory('other');
    setCustomCategory('');
    setExpenseDate(format(new Date(), 'yyyy-MM-dd'));
    setExpenseTime(format(new Date(), 'HH:mm'));
    setIsManualDateEnabled(false);
    setBalanceError(null);
    setIsAddModalOpen(false);
    // Reset space fields
    setBillingCycle('monthly');
    setNextBillingDate(format(new Date(), 'yyyy-MM-dd'));
    setDueDate(format(new Date(), 'yyyy-MM-dd'));
    setStatus('unpaid');
    setSource('salary');
    setTargetAmount('');
    setCurrentSaved('');
    setEventName('');
    setNote('');
  };

  const handleDeleteExpense = (id: string) => {
    setDeleteConfirmId(id);
  };

  const confirmDelete = async () => {
    if (user && deleteConfirmId && activeAccountId) {
      console.log(`Attempting to delete expense for user: ${user.uid} in account: ${activeAccountId}`);
      const ref = doc(db, 'users', user.uid, 'accounts', activeAccountId, 'expenses', deleteConfirmId);
      try {
        await deleteDoc(ref);
        console.log(`Expense deletion success for user: ${user.uid}, path: ${ref.path}`);
      } catch (e) {
        console.error(`Expense deletion failed for user: ${user.uid}, error:`, e);
        handleFirestoreError(e, OperationType.DELETE, ref.path);
      }
      setDeleteConfirmId(null);
    }
  };

  const startEditExpense = (expense: Expense) => {
    setEditingExpenseId(expense.id);
    setAmount(expense.amount.toString());
    setName(expense.name);
    setCategory(expense.category);
    const dateObj = parseISO(expense.date);
    setExpenseDate(format(dateObj, 'yyyy-MM-dd'));
    setExpenseTime(format(dateObj, 'HH:mm'));
    setIsManualDateEnabled(true);
    setIsAddModalOpen(true);
  };

  const handleVoiceShortcutClick = () => {
    if (hasVoicePass) {
      startRecording();
    } else {
      setShowVoiceGate(true);
    }
  };

  const handleScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsScanning(true);
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64 = (reader.result as string).split(',')[1];
      const result = await scanReceipt(base64);
      if (result) {
        setAmount(result.amount.toString());
        const standardCategories = ['food', 'transport', 'shopping', 'bills', 'entertainment', 'other'];
        if (standardCategories.includes(result.category)) {
          setCategory(result.category);
        } else {
          setCategory('other');
          setCustomCategory(result.category);
        }
        setName(result.name || '');
      }
      setIsScanning(false);
    };
    reader.readAsDataURL(file);
  };

  const chartData = useMemo(() => {
    const allCategories = Array.from(new Set(filteredExpenses.map(e => e.category)));
    return allCategories.map(cat => ({
      name: t(`categories.${cat}`) === `categories.${cat}` ? cat : t(`categories.${cat}`),
      value: filteredExpenses.filter(e => e.category === cat).reduce((acc, curr) => acc + curr.amount, 0),
      key: cat
    })).filter(d => d.value > 0);
  }, [filteredExpenses, t]);

  const weeklyData = useMemo(() => {
    const now = new Date();
    const start = startOfWeek(now);
    const end = endOfWeek(now);
    
    const days = Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      return format(d, 'EEE');
    });

    return days.map(day => ({
      name: day,
      amount: expenses
        .filter(e => {
          const d = parseISO(e.date);
          return format(d, 'EEE') === day && isWithinInterval(d, { start, end });
        })
        .reduce((acc, curr) => acc + curr.amount, 0)
    }));
  }, [expenses]);

  const COLORS = ['#ffffff', '#e5e5e5', '#d4d4d4', '#a3a3a3', '#737373', '#525252'];

  // --- Render Helpers ---
  const renderAnalytics = () => {
    const getChartData = () => {
      if (analyticsRange === 'daily') {
        const daysInMonth = new Date().getDate();
        return Array.from({ length: daysInMonth }, (_, i) => {
          const day = i + 1;
          const dayExpenses = expenses
            .filter(e => new Date(e.date).getDate() === day && new Date(e.date).getMonth() === new Date().getMonth())
            .reduce((sum, e) => sum + e.amount, 0);
          return { name: day.toString(), expenses: dayExpenses, remaining: Math.max(0, initialBalance - dayExpenses) };
        });
      } else if (analyticsRange === 'monthly') {
        return Array.from({ length: 12 }, (_, i) => {
          const monthExpenses = expenses
            .filter(e => new Date(e.date).getMonth() === i && new Date(e.date).getFullYear() === new Date().getFullYear())
            .reduce((sum, e) => sum + e.amount, 0);
          return { name: t(`months.${i}`), expenses: monthExpenses, remaining: Math.max(0, initialBalance - monthExpenses) };
        });
      } else {
        const years = [...new Set(expenses.map(e => new Date(e.date).getFullYear()))].sort();
        return years.map(year => {
          const yearExpenses = expenses
            .filter(e => new Date(e.date).getFullYear() === year)
            .reduce((sum, e) => sum + e.amount, 0);
          return { name: year.toString(), expenses: yearExpenses, remaining: Math.max(0, initialBalance - yearExpenses) };
        });
      }
    };

    const fetchAIInsights = async () => {
      if (expenses.length === 0) return;
      setIsLoadingInsights(true);
      try {
        const result = await getAIInsights(expenses, 'en', {
          current: currentBalance,
          initial: initialBalance,
          mode: balanceMode === 'monthly' ? 'budget' : 'savings',
          savingsTarget: savingsGoalEnabled ? savingsTarget : undefined
        });
        setAiInsights(result);
      } catch (error) {
        console.error("Failed to fetch AI insights:", error);
      } finally {
        setIsLoadingInsights(false);
      }
    };

    const handleGenerateAnalyticsReport = async () => {
      // If already speaking, stop it
      if (isSpeaking) {
        window.speechSynthesis.cancel();
        setIsSpeaking(false);
        return;
      }

      const activeRangeExpenses = expenses.filter(e => {
        const d = new Date(e.date);
        const now = new Date();
        if (analyticsRange === 'daily') return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        if (analyticsRange === 'monthly') return d.getFullYear() === now.getFullYear();
        return true;
      });

      if (activeRangeExpenses.length === 0) return;

      setIsLoadingInsights(true);
      setShowAnalyticsReport(true);
      try {
        const result = await getAIInsights(activeRangeExpenses, 'en', {
          current: currentBalance,
          initial: initialBalance,
          mode: balanceMode === 'monthly' ? 'budget' : 'savings',
          savingsTarget: savingsGoalEnabled ? savingsTarget : undefined
        });
        setAnalyticsReport(result);
        
        // Speak the report once generated
        const textToSpeak = [
          ...(result.insights || []),
          ...(result.recommendations || [])
        ].join('. ');
        
        if (textToSpeak) {
          speakText(textToSpeak);
        }
      } catch (error) {
        console.error("Failed to fetch AI report:", error);
      } finally {
        setIsLoadingInsights(false);
      }
    };

    const renderChartsView = () => {
      const data = getChartData();
      const totalSpentInRange = data.reduce((sum, d) => sum + d.expenses, 0);
      const avgSpent = totalSpentInRange / data.length;

      // Behavioral Insights
      const getPeakSpendingTime = () => {
        const hours = expenses.map(e => new Date(e.date).getHours());
        const counts = hours.reduce((acc, h) => {
          acc[h] = (acc[h] || 0) + 1;
          return acc;
        }, {} as Record<number, number>);
        const entries: [string, number][] = Object.entries(counts);
        if (entries.length === 0) return null;
        const peakHour = entries.sort((a, b) => b[1] - a[1])[0][0];
        const hour = parseInt(peakHour);
        if (hour >= 18) return t('insights.nightPeak');
        if (hour >= 12) return t('insights.afternoonPeak');
        return t('insights.morningPeak');
      };

      const peakTime = getPeakSpendingTime();

      return (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-8"
        >
          <Card className="p-6 h-[400px] relative overflow-hidden">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" opacity={0.3} />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }}
                  dy={10}
                />
                <YAxis 
                  hide 
                  domain={['auto', 'auto']}
                />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: 'var(--card)', 
                    border: '1px solid var(--border)',
                    borderRadius: '32px',
                    boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)'
                  }}
                  itemStyle={{ fontWeight: 'bold' }}
                />
                <Line 
                  type="monotone" 
                  dataKey="expenses" 
                  stroke="#f43f5e" 
                  strokeWidth={3} 
                  dot={false}
                  activeDot={{ r: 6, fill: '#f43f5e', strokeWidth: 0 }}
                  name={t('spent')}
                />
                <Line 
                  type="monotone" 
                  dataKey="remaining" 
                  stroke="#00f0c5" 
                  strokeWidth={3} 
                  dot={false}
                  activeDot={{ r: 6, fill: '#00f0c5', strokeWidth: 0 }}
                  name={t('remaining')}
                />
              </LineChart>
            </ResponsiveContainer>
          </Card>

          <div className="grid grid-cols-1 gap-4">
            <Card className="p-4 flex items-center gap-4 border-l-4 border-l-white/40 px-[18px] hover:border-white/20 transition-all cursor-pointer">
              <div className="w-12 h-12 icon-3d text-white shrink-0">
                <TrendingUp className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[12px] font-bold text-[var(--muted-foreground)] tracking-widest">{toTitleCase(t('avgSpending'))}</p>
                <p className="text-[11px] font-normal mt-0.5">{formatCurrency(avgSpent)} {t(`currencySymbols.${currency}`)}</p>
              </div>
            </Card>
          </div>
        </motion.div>
      );
    };

    const renderTimelineView = () => {
      const sortedExpenses = [...expenses].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      const groupedByDate = sortedExpenses.reduce((groups, expense) => {
        const date = format(parseISO(expense.date), 'yyyy-MM-dd');
        if (!groups[date]) groups[date] = [];
        groups[date].push(expense);
        return groups;
      }, {} as Record<string, Expense[]>);

      return (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-8 relative"
        >
          <div className="absolute top-0 bottom-0 w-0.5 bg-[var(--border)] opacity-30 left-6" />
          
          {Object.entries(groupedByDate).map(([date, dayExpenses]) => (
            <div key={date} className="space-y-4 relative">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 icon-3d text-white font-bold text-xs z-10 shrink-0">
                  {format(parseISO(date), 'dd')}
                </div>
                <h4 className="font-bold text-sm tracking-widest text-[var(--muted-foreground)]">
                  {toTitleCase(format(parseISO(date), 'MMMM yyyy'))}
                </h4>
              </div>

              <div className="space-y-3 ml-12">
                {(dayExpenses as Expense[]).map((expense) => (
                  <div key={expense.id} className="flex items-center gap-4 group">
                    <div className="w-3 h-3 rounded-full bg-white/40 ring-4 ring-white/10 z-10" />
                    <Card className="flex-1 p-4 flex items-center justify-between hover:border-white/40 transition-all cursor-pointer">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 icon-3d text-lg">
                          {expense.category === 'food' && <Utensils className="w-6 h-6 text-white" />}
                          {expense.category === 'transport' && <Car className="w-6 h-6 text-white" />}
                          {expense.category === 'shopping' && <ShoppingBag className="w-6 h-6 text-white" />}
                          {expense.category === 'bills' && <Receipt className="w-6 h-6 text-white" />}
                          {expense.category === 'entertainment' && <Film className="w-6 h-6 text-white" />}
                          {!['food', 'transport', 'shopping', 'bills', 'entertainment'].includes(expense.category) && <Package className="w-6 h-6 text-white" />}
                        </div>
                        <div>
                          <p className="font-bold text-sm">{expense.name || t(`categories.${expense.category}`)}</p>
                          <p className="text-[10px] text-[var(--muted-foreground)] tracking-widest font-bold">
                            {format(parseISO(expense.date), 'HH:mm')}
                          </p>
                        </div>
                      </div>
                      <p className="font-bold text-white">-{formatCurrency(expense.amount)} {t(`currencySymbols.${currency}`)}</p>
                    </Card>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </motion.div>
      );
    };

    const renderHeatmapView = () => {
      const daysInMonth = Array.from({ length: 30 }, (_, i) => {
        const date = new Date();
        date.setDate(date.getDate() - i);
        return format(date, 'yyyy-MM-dd');
      }).reverse();

      const maxDailySpend = Math.max(...daysInMonth.map(date => 
        expenses.filter(e => format(parseISO(e.date), 'yyyy-MM-dd') === date).reduce((sum, e) => sum + e.amount, 0)
      ), 1);

      return (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-8"
        >
          <Card className="p-6">
            <h4 className="font-bold text-sm tracking-widest text-[var(--muted-foreground)] mb-6">{toTitleCase(t('spendingHeatmap'))}</h4>
            <div className="grid grid-cols-7 gap-2">
              {daysInMonth.map((date) => {
                const daySpend = expenses.filter(e => format(parseISO(e.date), 'yyyy-MM-dd') === date).reduce((sum, e) => sum + e.amount, 0);
                const intensity = daySpend / maxDailySpend;
                
                return (
                  <div 
                    key={date}
                    title={`${date}: ${formatCurrency(daySpend)} ${t(`currencySymbols.${currency}`)}`}
                    className="aspect-square rounded-[32px] transition-all cursor-pointer hover:scale-110"
                    style={{ 
                      backgroundColor: daySpend === 0 ? 'var(--secondary)' : `rgba(0, 240, 197, ${Math.max(0.1, intensity)})`,
                      border: daySpend === 0 ? '1px solid var(--border)' : 'none'
                    }}
                  />
                );
              })}
            </div>
            <div className="flex items-center justify-between mt-6 text-[10px] font-bold tracking-widest text-[var(--muted-foreground)]">
              <span>{toTitleCase(t('less'))}</span>
              <div className="flex gap-1">
                {[0.1, 0.3, 0.6, 0.9].map(op => (
                  <div key={op} className="w-3 h-3 rounded-[32px]" style={{ backgroundColor: `rgba(0, 240, 197, ${op})` }} />
                ))}
              </div>
              <span>{t('more')}</span>
            </div>
          </Card>

          <div className="grid grid-cols-2 gap-4">
            <Card className="p-4 text-center">
              <p className="text-[10px] font-bold text-[var(--muted-foreground)] tracking-widest mb-1">{toTitleCase(t('noSpendDays'))}</p>
              <p className="text-2xl font-bold text-white">
                {daysInMonth.filter(date => expenses.filter(e => format(parseISO(e.date), 'yyyy-MM-dd') === date).length === 0).length}
              </p>
            </Card>
            <Card className="p-4 text-center">
              <p className="text-[10px] font-bold text-[var(--muted-foreground)] tracking-widest mb-1">{toTitleCase(t('spendingStreak'))}</p>
              <p className="text-2xl font-bold text-white">
                {(() => {
                  let streak = 0;
                  for (let i = daysInMonth.length - 1; i >= 0; i--) {
                    if (expenses.some(e => format(parseISO(e.date), 'yyyy-MM-dd') === daysInMonth[i])) streak++;
                    else break;
                  }
                  return streak;
                })()}
              </p>
            </Card>
          </div>
        </motion.div>
      );
    };

    return (
      <div className="space-y-16 pb-24">
        <div className="flex flex-col gap-6 mb-4">
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 icon-3d text-white">
                <TrendingUp className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-bold">{t('analytics')}</h2>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex bg-[var(--secondary)] p-1 rounded-[32px] self-start">
                {(['daily', 'monthly', 'yearly'] as const).map((range) => (
                  <button
                    key={range}
                    onClick={() => setAnalyticsRange(range)}
                    className={cn(
                      "px-4 py-1.5 rounded-[32px] text-xs font-bold transition-all",
                      analyticsRange === range ? "bg-white/10 text-white" : "text-[var(--muted-foreground)]"
                    )}
                  >
                    {t(`ranges.${range}`)}
                  </button>
                ))}
              </div>
              
              <button
                onClick={handleGenerateAnalyticsReport}
                disabled={isLoadingInsights}
                className={cn(
                  "w-10 h-10 rounded-full bg-[var(--secondary)] flex items-center justify-center transition-all border shrink-0",
                  (isLoadingInsights || isSpeaking) ? "border-[#00f0c5]/50" : "border-white/5"
                )}
                title="Smart Analysis"
              >
                {isLoadingInsights ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#00f0c5]" />
                ) : (
                  <div className="relative">
                    <Mic className={cn("w-4 h-4", isSpeaking ? "text-[#00f0c5]" : "text-[#71717a]")} />
                    {(isSpeaking || isLoadingInsights) && (
                      <div className="absolute -top-1 -right-1 w-2 h-2 bg-[#00f0c5] rounded-full shadow-[0_0_8px_rgba(0,240,197,0.5)]" />
                    )}
                  </div>
                )}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {showAnalyticsReport && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <Card className="p-6 relative border-l-4 border-l-[#00f0c5] bg-gradient-to-br from-white/5 to-transparent">
                  <button 
                    onClick={() => {
                      setShowAnalyticsReport(false);
                      stopSpeech();
                    }}
                    className="absolute top-4 right-4 text-[var(--muted-foreground)] hover:text-white transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[#1e1e1e] flex items-center justify-center relative shrink-0 border border-[#00f0c5]/20">
                        <Sparkles className="w-5 h-5 text-[#00f0c5]" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold tracking-widest text-[#00f0c5]">SUMMARY</h3>
                        <div className="flex items-center gap-2">
                          <p className="text-[10px] text-[var(--muted-foreground)] uppercase tracking-tighter">
                            {analyticsRange} REPORT
                          </p>
                        </div>
                      </div>
                    </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        window.speechSynthesis.cancel();
                        setIsSpeaking(false);
                        const textSource = analyticsReport;
                        if (textSource) {
                          const text = [...(textSource.insights || []), ...(textSource.recommendations || [])].join('. ');
                          speakText(text);
                        }
                      }}
                      className="w-10 h-10 rounded-full bg-white/5 border border-white/5 flex items-center justify-center"
                    >
                      <RotateCcw className="w-4 h-4 text-[#00f0c5]" />
                    </button>
                    <button
                      onClick={() => {
                        if (isSpeaking) {
                          window.speechSynthesis.cancel();
                          setIsSpeaking(false);
                        } else {
                          const textSource = analyticsReport;
                          if (textSource) {
                            const text = [...(textSource.insights || []), ...(textSource.recommendations || [])].join('. ');
                            speakText(text);
                          }
                        }
                      }}
                      className="w-10 h-10 rounded-full bg-white/5 border border-white/5 flex items-center justify-center"
                    >
                      {isSpeaking ? (
                        <VolumeX className="w-4 h-4 text-[#00f0c5]" />
                      ) : (
                        <Volume2 className="w-4 h-4 text-[#00f0c5]" />
                      )}
                    </button>
                  </div>
                  </div>

                  {isLoadingInsights ? (
                    <div className="flex flex-col items-center justify-center py-8 gap-4">
                      <Loader2 className="w-8 h-8 animate-spin text-[#00f0c5]" />
                      <p className="text-xs text-[var(--muted-foreground)] animate-pulse">
                        Analyzing your data and generating summary...
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {analyticsReport?.insights?.length ? (
                        <div className="space-y-3">
                          <h4 className="text-[10px] font-bold text-[#00f0c5] tracking-[0.2em] uppercase">
                            Key Insights
                          </h4>
                          <div className="grid gap-3">
                            {analyticsReport.insights.map((insight, idx) => (
                              <div key={idx} className="flex gap-3 text-xs leading-relaxed text-white/90 bg-white/5 p-3 rounded-2xl border border-white/5 hover:bg-white/10 transition-colors">
                                <CheckCircle2 className="w-4 h-4 text-[#00f0c5] shrink-0 mt-0.5" />
                                <span>{insight}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {analyticsReport?.recommendations?.length ? (
                        <div className="space-y-3">
                          <h4 className="text-[10px] font-bold text-[#00f0c5] tracking-[0.2em] uppercase">
                            Personalized Recommendations
                          </h4>
                          <div className="grid gap-3">
                            {analyticsReport.recommendations.map((rec, idx) => (
                              <div key={idx} className="flex gap-3 text-xs leading-relaxed text-white/90 bg-[#00f0c5]/5 p-3 rounded-2xl border border-[#00f0c5]/10 hover:bg-[#00f0c5]/10 transition-colors">
                                <Zap className="w-4 h-4 text-[#00f0c5] shrink-0 mt-0.5" />
                                <span>{rec}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  )}
                </Card>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex bg-[var(--secondary)] p-1 rounded-[32px]">
            {(['charts', 'timeline', 'heatmap'] as const).map((view) => (
              <button
                key={view}
                onClick={() => setAnalyticsSubView(view)}
                className={cn(
                  "flex-1 py-3 rounded-[32px] text-xs font-bold transition-all flex items-center justify-center gap-2",
                  analyticsSubView === view 
                    ? "bg-white/10 text-white" 
                    : "text-[var(--muted-foreground)]"
                )}
              >
                {view === 'charts' && <TrendingUp className="w-4 h-4" />}
                {view === 'timeline' && <ReceiptText className="w-4 h-4" />}
                {view === 'heatmap' && <Home className="w-4 h-4" />}
                {t(`analyticsViews.${view}`)}
              </button>
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={analyticsSubView}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
          >
            {analyticsSubView === 'charts' && renderChartsView()}
            {analyticsSubView === 'timeline' && renderTimelineView()}
            {analyticsSubView === 'heatmap' && renderHeatmapView()}
          </motion.div>
        </AnimatePresence>
      </div>
    );
  };

  const SmartTopExpenses = () => {
    const scrollRef = useRef<HTMLDivElement>(null);
    const [activeIndex, setActiveIndex] = useState(0);

    const { data: topExpenses, range } = useMemo(() => {
      if (expenses.length === 0) return { data: [], range: 'allTime' };

      const now = new Date();
      const weekStart = startOfWeek(now);
      const weekEnd = endOfWeek(now);
      const monthStart = startOfMonth(now);
      const monthEnd = endOfMonth(now);
      
      // 1. Get Weekly Expenses
      const weekly = expenses
        .filter(exp => {
          try {
            return isWithinInterval(parseISO(exp.date), { start: weekStart, end: weekEnd });
          } catch (e) { return false; }
        })
        .sort((a, b) => b.amount - a.amount);
      
      if (weekly.length > 0) {
        return { data: weekly.slice(0, 5), range: 'weekly' };
      }

      // 2. Get Monthly Expenses
      const monthly = expenses
        .filter(exp => {
          try {
            return isWithinInterval(parseISO(exp.date), { start: monthStart, end: monthEnd });
          } catch (e) { return false; }
        })
        .sort((a, b) => b.amount - a.amount);
      
      if (monthly.length > 0) {
        return { data: monthly.slice(0, 5), range: 'monthly' };
      }

      // 3. Fallback to Top 5 All Time
      const allTime = [...expenses]
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 5);
      
      return { data: allTime, range: 'allTime' };
    }, [expenses]);

    const handleScroll = () => {
      if (!scrollRef.current) return;
      const { scrollLeft, offsetWidth, scrollWidth } = scrollRef.current;
      const maxScroll = scrollWidth - offsetWidth;
      if (maxScroll <= 0) return;
      
      const currentScroll = Math.abs(scrollLeft);
      const index = Math.round((currentScroll / maxScroll) * (topExpenses.length - 1));
      setActiveIndex(index);
    };

    if (topExpenses.length === 0) return null;

    const getTitle = () => {
      switch (range) {
        case 'weekly': return t('topWeeklyExpenses');
        case 'monthly': return t('topMonthlyExpenses');
        default: return t('topAllTimeExpenses');
      }
    };

    return (
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-4" 
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-normal tracking-tight">
            {getTitle()}
          </h3>
        </div>
        <div 
          ref={scrollRef}
          onScroll={handleScroll}
          className="flex md:grid md:grid-cols-2 lg:grid-cols-3 gap-4 overflow-x-auto md:overflow-x-visible no-scrollbar pb-2 -mx-4 px-4 md:mx-0 md:px-0"
        >
          {topExpenses.map((expense, index) => (
            <motion.div
              key={expense.id}
              className="flex-shrink-0 w-[140px] md:w-full"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Card className="p-4 rounded-[32px] w-full aspect-square flex flex-col justify-between bg-gradient-to-br from-[#00f0c5]/20 to-[#00d4b0]/10 border-white/10 hover:border-white/20 transition-all">
                <div className="flex flex-row-reverse items-start justify-between gap-2">
                  <div className="w-8 h-8 icon-3d text-sm flex items-center justify-center bg-[var(--background)] rounded-full shrink-0">
                    {expense.category === 'food' && <Utensils className="w-3.5 h-3.5 text-white" />}
                    {expense.category === 'transport' && <Car className="w-3.5 h-3.5 text-white" />}
                    {expense.category === 'shopping' && <ShoppingBag className="w-3.5 h-3.5 text-white" />}
                    {expense.category === 'bills' && <Receipt className="w-3.5 h-3.5 text-white" />}
                    {expense.category === 'entertainment' && <Film className="w-3.5 h-3.5 text-white" />}
                    {expense.category === 'other' && <Package className="w-3.5 h-3.5 text-white" />}
                    {!['food', 'transport', 'shopping', 'bills', 'entertainment', 'other'].includes(expense.category) && <Coins className="w-3.5 h-3.5 text-white" />}
                  </div>
                  <div className="min-w-0 flex flex-col items-start mt-1">
                    <p className="font-semibold text-xs text-white truncate w-full text-left" dir="ltr">{expense.name || (t(`categories.${expense.category}`) === `categories.${expense.category}` ? expense.category : t(`categories.${expense.category}`))}</p>
                    <p className="text-[9px] text-white/40 text-left w-full" dir="ltr">{format(parseISO(expense.date), 'MMM dd')}</p>
                  </div>
                </div>
                <div className="flex items-baseline gap-1 mt-auto justify-start" dir="ltr">
                  <span className="text-lg font-normal text-white tracking-tighter leading-none">{formatCurrency(expense.amount)}</span>
                  <span className="text-[9px] font-bold text-white/40">{toTitleCase(t(`currencySymbols.${currency}`))}</span>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      </motion.div>
    );
  };



    const SpaceView = ({ spaceId, onClose }: { spaceId: string; onClose: () => void }) => {
      const space = useMemo(() => spaces.find(s => s.id === spaceId), [spaceId]);
      const spaceExpenses = useMemo(() => expenses.filter(e => e.spaceId === spaceId), [expenses, spaceId]);
      const total = useMemo(() => spaceExpenses.reduce((acc, curr) => acc + curr.amount, 0), [spaceExpenses]);

      if (!space) return null;

      return (
        <div className="h-full w-full flex flex-col max-w-4xl mx-auto shadow-2xl glass-card relative lg:mt-8 lg:h-[calc(100vh-64px)] lg:rounded-[48px] border-white/10 shrink-0">
          {/* Header */}
          <div className={cn("p-6 md:p-8 flex items-center justify-between border-b border-white/10", space.bg)}>
            <div className="flex items-center gap-4 md:gap-6">
              <Button variant="ghost" onClick={onClose} className="p-2 md:p-3 rounded-full hover:bg-white/10">
                <ChevronLeft className="w-6 h-6 md:w-7 md:h-7" />
              </Button>
              <div>
                <h2 className="text-xl md:text-3xl font-bold tracking-tight">{space.title}</h2>
                <p className="text-[10px] md:text-xs font-bold opacity-60 tracking-widest">{toTitleCase(t('spaces.thisMonth'))}</p>
              </div>
            </div>
            <div className={cn("p-3 md:p-4 rounded-[32px] bg-white/5", space.accent)}>
              {React.cloneElement(space.icon as React.ReactElement<any>, { size: 24 })}
            </div>
          </div>

          <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
            {/* Left side: Stats */}
            <div className="lg:w-1/3 lg:border-r border-white/5 p-6 md:p-8 space-y-6 bg-white/[0.02]">
              <div className="grid grid-cols-2 lg:grid-cols-1 gap-4">
                <Card className="p-6 space-y-2 bg-white/5 border-white/10">
                  <p className="text-[11px] font-bold opacity-50 tracking-widest">
                    {toTitleCase(spaceId === 'income' ? t('spaces.earned') : spaceId === 'savings' ? t('spaces.saved') : t('spaces.spent'))}
                  </p>
                  <p className="text-2xl font-bold">{formatCurrency(total)} <span className="text-xs opacity-50">{t(`currencySymbols.${currency}`)}</span></p>
                </Card>
                {spaceId === 'savings' ? (
                  <Card className="p-6 space-y-2 bg-white/5 border-white/10">
                    <p className="text-[11px] font-bold opacity-50 tracking-widest">{toTitleCase(t('spaces.fields.targetAmount'))}</p>
                    <p className="text-2xl font-bold">{formatCurrency(spaceExpenses.reduce((acc, curr) => acc + (curr.targetAmount || 0), 0))} <span className="text-xs opacity-50">{t(`currencySymbols.${currency}`)}</span></p>
                  </Card>
                ) : spaceId === 'bills' ? (
                  <Card className="p-6 space-y-2 bg-white/5 border-white/10">
                    <p className="text-[11px] font-bold opacity-50 tracking-widest">{toTitleCase(t('spaces.fields.unpaidStatus'))}</p>
                    <p className="text-2xl font-bold text-white">{spaceExpenses.filter(e => e.status === 'unpaid').length}</p>
                  </Card>
                ) : (
                  <Card className="p-6 space-y-2 bg-white/5 border-white/10">
                    <p className="text-[11px] font-bold opacity-50 tracking-widest">{toTitleCase(t('spaces.insight', { count: spaceExpenses.length }).split(' ')[1])}</p>
                    <p className="text-2xl font-bold">{spaceExpenses.length}</p>
                  </Card>
                )}
              </div>
              
              <div className="hidden lg:block pt-8">
                <p className="text-xs text-white/40 leading-relaxed font-medium">
                  {spaceId === 'income' ? 'Track all your incoming cash flows and sources of revenue.' : spaceId === 'savings' ? 'Manage your targets and see how close you are to your goals.' : 'Monitor specific category spending to stay within your limits.'}
                </p>
              </div>
            </div>

            {/* Right side: List */}
            <div className="flex-1 flex flex-col h-full overflow-hidden">
              <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-4 custom-scrollbar">
                {spaceExpenses.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center py-12 opacity-50">
                    <Sparkles className="w-16 h-16 opacity-10 mb-4" />
                    <p className="text-sm font-bold tracking-widest opacity-40">{toTitleCase(t('noExpenses'))}</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-4">
                    {spaceExpenses.map(expense => (
                      <Card key={expense.id} className="p-5 flex items-center justify-between group hover:border-white/20 transition-all bg-white/[0.03] rounded-[28px] border-white/5">
                        <div className="flex items-center gap-4">
                          <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center shrink-0", space.bg, space.accent)}>
                            {React.cloneElement(space.icon as React.ReactElement<any>, { size: 20 })}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-sm truncate">{expense.name}</p>
                            <p className="text-[10px] font-bold opacity-40 tracking-widest">{toTitleCase(format(parseISO(expense.date), 'MMM d, HH:mm'))}</p>
                            {expense.note && <p className="text-[10px] opacity-40 mt-1 italic line-clamp-1">"{expense.note}"</p>}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-bold text-base">-{formatCurrency(expense.amount)}</p>
                          {expense.status && (
                            <button 
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleBillStatus(expense.id);
                              }}
                              className={cn(
                              "text-[9px] font-bold tracking-widest px-3 py-1 rounded-full mt-1 transition-all hover:bg-white/10 active:scale-95 border border-white/10",
                              expense.status === 'paid' ? "bg-white/20 text-white" : "bg-white/5 text-white/60"
                            )}>
                              {t(`spaces.fields.${expense.status}Status`)}
                            </button>
                          )}
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>

              {/* Add Button Area */}
              <div className="p-6 md:p-8 bg-gradient-to-t from-[var(--background)] to-transparent border-t border-white/5">
                <Button 
                  onClick={() => setIsAddModalOpen(true)} 
                  className="w-full py-4 rounded-full font-bold uppercase tracking-widest flex items-center justify-center gap-2 shadow-[0_20px_50px_rgba(0,240,197,0.2)] hover:scale-[1.01] active:scale-95 transition-all"
                >
                  <Plus className="w-5 h-5" />
                  {t('spaces.addRecord')}
                </Button>
              </div>
            </div>
          </div>
        </div>
      );
    };

  const SmartHeroBar = () => {
    const { t, i18n } = useTranslation();
    const now = new Date();
    
    const heroData = useMemo(() => {
      let start, end;
      const todayStart = new Date(now);
      todayStart.setHours(0, 0, 0, 0);
      const todayEnd = new Date(now);
      todayEnd.setHours(23, 59, 59, 999);

      if (heroTimeRange === 'today') {
        start = todayStart;
        end = todayEnd;
      } else if (heroTimeRange === 'week') {
        start = startOfWeek(now);
        end = endOfWeek(now);
      } else {
        start = startOfMonth(now);
        end = endOfMonth(now);
      }

      const rangeExpenses = expenses.filter(e => {
        const d = parseISO(e.date);
        return isWithinInterval(d, { start, end });
      });

      const spent = rangeExpenses.reduce((acc, curr) => acc + curr.amount, 0);
      
      let budget = initialBalance;
      if (heroTimeRange === 'today') budget = initialBalance / 30;
      if (heroTimeRange === 'week') budget = initialBalance / 4;
      
      const remaining = Math.max(0, budget - spent);
      const percent = budget > 0 ? Math.min(100, (spent / budget) * 100) : 0;
      
      // Savings Logic
      const currentSavings = Math.max(0, initialBalance - spent);
      const savingsPercent = savingsTarget > 0 ? Math.min(100, (currentSavings / savingsTarget) * 100) : 0;
      const isSavingsExceeded = savingsGoalEnabled && spent > (initialBalance - savingsTarget);

      return { spent, remaining, percent, budget, currentSavings, savingsPercent, isSavingsExceeded };
    }, [expenses, heroTimeRange, initialBalance, savingsGoalEnabled, savingsTarget]);

    const isWarning = heroData.percent > 80 || heroData.isSavingsExceeded;

    return (
      <Card 
        className="relative overflow-hidden border-none shadow-2xl glass-card p-6 rounded-[32px] group cursor-pointer text-white bg-gradient-to-br from-[#00f0c5]/20 to-[#00d4b0]/10"
        onClick={() => setIsHeroExpanded(!isHeroExpanded)}
      >
        {/* Glass effect overlay */}
        <div className="absolute inset-0 bg-white/5 backdrop-blur-[2px] pointer-events-none" />
        
        <div className="relative z-10 space-y-6">
          {/* Top Row */}
          <div className="flex items-end justify-between">
            {/* Remaining (Start: Left in LTR, Right in RTL) */}
            <div className="text-start">
              <p className="text-3xl font-bold tracking-tighter">
                {formatCurrency(heroData.remaining)} <span className="text-sm opacity-50">{t(`currencySymbols.${currency}`)}</span>
              </p>
              <p className="text-[10px] font-bold opacity-40 tracking-widest">{toTitleCase(t('hero.remaining'))}</p>
            </div>

            {/* Spent (End: Right in LTR, Left in RTL) */}
            <div className="text-end">
              <p className="text-white font-bold text-lg">
                {formatCurrency(heroData.spent)} <span className="text-xs opacity-50">{t(`currencySymbols.${currency}`)}</span>
              </p>
              <p className="text-[10px] font-bold opacity-40 tracking-widest">{toTitleCase(t('hero.spent'))}</p>
            </div>
          </div>

          {/* Main Bar (Connected/Integrated Design) */}
          <div className="space-y-4">
            <div className="relative h-12 w-full bg-black/40 rounded-[32px] overflow-hidden p-1.5 border border-white/5 shadow-inner">
              {/* Background Layer (Spent - Rose) */}
              <div className="absolute inset-1.5 rounded-[32px] bg-white/10 overflow-hidden">
                
                {/* Spent Indicator (Always visible on the exposed background) */}
                <div className="absolute top-1/2 -translate-y-1/2 flex items-center gap-2 z-10 right-4">
                  <div className="w-1.5 h-1.5 rounded-full bg-white/40" />
                  <span className="text-[8px] font-bold text-white/60 tracking-tighter">{toTitleCase(t('hero.spent'))}</span>
                </div>

                {/* Remaining Layer (Mauve - Overlaps the Spent layer) */}
                <motion.div 
                  initial={{ width: '100%' }}
                  animate={{ width: `${100 - heroData.percent}%` }}
                  transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
                  className={cn(
                    "absolute inset-y-0 bg-white/10 backdrop-blur-md border border-white/20 rounded-[32px] z-20 overflow-hidden",
                    "right-0"
                  )}
                >
                  {/* Inner Shine/Motion */}
                  <motion.div 
                    animate={{ x: ['-100%', '100%'] }}
                    transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
                    className="absolute inset-0 bg-gradient-to-r from-transparent via-white/15 to-transparent w-full"
                  />
                  
                  {/* Remaining Indicator */}
                  <div className="absolute top-1/2 -translate-y-1/2 flex items-center gap-2 left-4">
                    <div className="w-1 h-1 rounded-full bg-white/40" />
                    <span className="text-[8px] font-bold text-white/60 tracking-tighter">{toTitleCase(t('hero.remaining'))}</span>
                  </div>
                </motion.div>
              </div>

              {/* Adaptive Glow */}
              <motion.div 
                animate={{ 
                  opacity: isWarning ? [0.2, 0.4, 0.2] : [0.05, 0.1, 0.05],
                  scale: isWarning ? [1, 1.02, 1] : [1, 1.01, 1]
                }}
                transition={{ duration: 3, repeat: Infinity }}
                className={cn(
                  "absolute inset-0 rounded-[32px] pointer-events-none blur-2xl",
                  isWarning ? "bg-white/10" : "bg-white/5"
                )}
              />
            </div>

            {/* Savings Progress Bar */}
            {savingsGoalEnabled && (
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-[32px] bg-white/10 flex items-center justify-center">
                      <Target className="w-3.5 h-3.5 text-white" />
                    </div>
                    <span className="text-[10px] font-bold tracking-widest opacity-60">{toTitleCase(t('savings'))}</span>
                  </div>
                  <span className="text-[10px] font-bold tracking-tighter">
                    {formatCurrency(heroData.currentSavings)} / {formatCurrency(savingsTarget)} <span className="opacity-40">{t(`currencySymbols.${currency}`)}</span>
                  </span>
                </div>
                <div className="h-2 w-full bg-black/20 rounded-full overflow-hidden p-0.5">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${heroData.savingsPercent}%` }}
                    className={cn(
                      "h-full rounded-full transition-all duration-1000",
                      heroData.isSavingsExceeded ? "bg-white/20" : "bg-white/20"
                    )}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Smart Info Layer */}
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold opacity-60">
              {t('hero.spentPercentage', { percent: Math.round(heroData.percent) })}
            </p>
            <p className={cn(
              "text-[11px] font-bold px-3 py-1 rounded-full",
              isWarning ? "bg-white/10 text-white" : "bg-white/5 text-white"
            )}>
              {isWarning ? t('hero.statusWarning') : t('hero.statusHealthy')}
            </p>
          </div>

          {/* Expanded View */}
          <AnimatePresence>
            {isHeroExpanded && (
              <motion.div 
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="pt-6 border-t border-white/5 space-y-4"
              >
                <div className="grid grid-cols-2 gap-4">
                  {Object.entries(
                    expenses
                      .filter(e => {
                        const d = parseISO(e.date);
                        let start, end;
                        if (heroTimeRange === 'today') {
                          start = new Date(now);
                          start.setHours(0, 0, 0, 0);
                          end = new Date(now);
                          end.setHours(23, 59, 59, 999);
                        } else if (heroTimeRange === 'week') {
                          start = startOfWeek(now);
                          end = endOfWeek(now);
                        } else {
                          start = startOfMonth(now);
                          end = endOfMonth(now);
                        }
                        return isWithinInterval(d, { start, end });
                      })
                      .reduce((acc, curr) => {
                        acc[curr.category] = (acc[curr.category] || 0) + curr.amount;
                        return acc;
                      }, {} as Record<string, number>)
                  ).map(([cat, amt]) => (
                    <div key={cat} className="flex items-center justify-between p-3 bg-white/5 rounded-[32px]">
                      <p className="text-[10px] font-bold opacity-60">{toTitleCase(t(`categories.${cat}`))}</p>
                      <p className="text-xs font-bold">{formatCurrency(amt as number)}</p>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </Card>
    );
  };

  const ShortcutsSection = () => (
    <div className="flex justify-center gap-2 text-center">
      <button 
        onClick={() => setIsAddModalOpen(true)}
        className="premium-glass-mini flex flex-col items-center justify-center p-4 w-[88px] h-[88px] border-none outline-none"
      >
        <div className="noise-layer" />
        <Plus className="w-6 h-6 text-white relative z-10" />
      </button>

      <label 
        className="premium-glass-mini flex flex-col items-center justify-center p-4 w-[88px] h-[88px] border-none cursor-pointer outline-none"
      >
        <input type="file" accept="image/*" onChange={handleScan} className="hidden" />
        <div className="noise-layer" />
        <Camera className="w-6 h-6 text-white relative z-10" />
      </label>

      <button 
        onClick={handleVoiceShortcutClick}
        className="premium-glass-mini flex flex-col items-center justify-center p-4 w-[88px] h-[88px] border-none outline-none"
      >
        <div className="noise-layer" />
        <Mic className="w-6 h-6 text-white relative z-10" />
      </button>
    </div>
  );

  const toggleBillStatus = async (id: string) => {
    if (!user || !activeAccountId) return;
    const exp = expenses.find(e => e.id === id);
    if (!exp) return;
    const ref = doc(db, 'users', user.uid, 'accounts', activeAccountId, 'expenses', id);
    await setDoc(ref, { status: exp.status === 'paid' ? 'unpaid' : 'paid' }, { merge: true }).catch(e => handleFirestoreError(e, OperationType.UPDATE, ref.path));
  };

  const AdSpace = () => {
    if (isPro) return null;
    return (
      <div className="w-full bg-white/5 border border-dashed border-white/10 rounded-[28px] h-24 flex items-center justify-center overflow-hidden relative group">
        <img 
          src={`https://images.unsplash.com/photo-1614850523296-d8c1af93d400?q=80&w=800&auto=format&fit=crop`} 
          alt="Ad Placeholder" 
          className="absolute inset-0 w-full h-full object-cover opacity-20 group-hover:opacity-40 transition-opacity"
          referrerPolicy="no-referrer"
        />
        <div className="flex flex-col items-center gap-1 opacity-40 relative z-10 pointer-events-none">
          <Sparkles className="w-4 h-4 text-[#00f0c5]" />
          <span className="text-[8px] font-bold tracking-[0.2em] text-white">SPONSORED ADVERTISEMENT</span>
          <div className="px-2 py-0.5 rounded-full bg-white/10 text-[6px] font-black uppercase">PRO members see no ads</div>
        </div>
      </div>
    );
  };

  const toggleExpenseStatus = async (id: string) => {
    const exp = expenses.find(e => e.id === id);
    if (!exp) return;
    const ref = doc(db, 'users', user.uid, 'accounts', activeAccountId, 'expenses', id);
    await setDoc(ref, { status: exp.status === 'paid' ? 'unpaid' : 'paid' }, { merge: true }).catch(e => handleFirestoreError(e, OperationType.UPDATE, ref.path));
  };

  const renderDashboard = () => (
    <div className="space-y-6 pb-32">
      <AnimatePresence mode="wait">
        {activeSpace ? (
          <motion.div
            key="space-view"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed inset-0 z-50 bg-[var(--background)]"
          >
            <SpaceView spaceId={activeSpace} onClose={() => setActiveSpace(null)} />
          </motion.div>
        ) : (
          <motion.div 
            key="dashboard-content"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-10 flex flex-col items-center"
          >
            {/* Top Alerts */}
            {showLowBalanceAlert && (
              <motion.div 
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full max-w-2xl bg-white/10 text-white p-4 rounded-[32px] flex items-center justify-between mx-auto"
              >
                <div className="flex items-center gap-3">
                  <Sparkles className="w-5 h-5 animate-pulse" />
                  <p className="font-bold text-sm">{t('lowBalanceAlert')}</p>
                </div>
                <button onClick={() => setShowLowBalanceAlert(false)}><X className="w-4 h-4" /></button>
              </motion.div>
            )}

            {/* Account Card Section */}
            <div className="w-full max-w-2xl mx-auto px-2">
              <PremiumCard 
                amount={totalSpending} 
                remaining={currentBalance}
                showRemaining={isBalanceSystemEnabled && initialBalance > 0}
                currency={currency} 
                lastDigits={accounts.find(a => a.id === activeAccountId)?.lastDigits || "8887"} 
                currentAccountName={accountName}
                accounts={accounts}
                activeAccountId={activeAccountId}
                hasFetchedAccounts={hasFetchedAccounts}
                onSwitchAccount={handleSwitchAccount}
                onUpdateBalance={async (newBalance, newName) => {
                  if (!user) return;
                  
                  const newId = Date.now().toString();
                  const last4 = Math.floor(1000 + Math.random() * 9000).toString();

                  const newAcc: Account = {
                    id: newId,
                    userId: user.uid,
                    name: newName,
                    initialBalance: newBalance,
                    lastDigits: last4
                  };

                  const accRef = doc(db, 'users', user.uid, 'accounts', newId);
                  try {
                    await setDoc(accRef, newAcc);
                    await updateSettings({ activeAccountId: newId });
                    setSuccessMessage(t('balanceUpdated') || 'Balance updated successfully');
                    setTimeout(() => setSuccessMessage(null), 3000);
                  } catch (e) {
                    handleFirestoreError(e, OperationType.WRITE, accRef.path);
                  }
                }}
                onDeleteAccount={async (id) => {
                  if (!user) return;
                  const accRef = doc(db, 'users', user.uid, 'accounts', id);
                  try {
                    await deleteDoc(accRef);
                    const remainingAccounts = accounts.filter(a => a.id !== id);
                    if (remainingAccounts.length > 0 && activeAccountId === id) {
                      await updateSettings({ activeAccountId: remainingAccounts[remainingAccounts.length - 1].id });
                    } else if (remainingAccounts.length === 0) {
                      await updateSettings({ activeAccountId: '' });
                    }
                  } catch (e) {
                    handleFirestoreError(e, OperationType.DELETE, accRef.path);
                  }
                }}
                onEditAccount={async (id, newBalance, newName) => {
                  if (!user) return;
                  const accRef = doc(db, 'users', user.uid, 'accounts', id);
                  try {
                    await setDoc(accRef, { initialBalance: newBalance, name: newName, userId: user.uid, id: id }, { merge: true });
                    setSuccessMessage(t('balanceUpdated') || 'Balance updated successfully');
                    setTimeout(() => setSuccessMessage(null), 3000);
                  } catch (e) {
                    handleFirestoreError(e, OperationType.UPDATE, accRef.path);
                  }
                }}
              />
            </div>

            {/* Shortcuts Section */}
            <div className="w-full flex justify-center">
              <ShortcutsSection />
            </div>

            {/* Spaces & Top Expenses */}
            <div className="w-full space-y-10">
              <div className="w-full max-w-2xl mx-auto px-2">
                <SmartTopExpenses />
              </div>
            </div>

            <AdSpace />

            {/* Recent Transactions */}
            <div className="w-full max-w-2xl mx-auto space-y-4 px-2">
              <div className="flex items-center justify-between mb-4 px-2">
                <h3 className="font-light text-sm tracking-widest opacity-40">{toTitleCase(t('recentTransactions'))}</h3>
                <button onClick={() => setView('expenses')} className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#00f0c5]">
                  View All
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3">
                {expenses.slice(0, 8).map((expense) => (
                  <Card key={expense.id} className="p-4 rounded-[28px] flex items-center justify-between bg-white/[0.03] border-white/5 hover:border-white/20 transition-all group overflow-hidden">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl icon-3d text-white shrink-0">
                        {expense.category === 'food' && <Utensils className="w-5 h-5 text-white" />}
                        {expense.category === 'transport' && <Car className="w-5 h-5 text-white" />}
                        {expense.category === 'shopping' && <ShoppingBag className="w-5 h-5 text-white" />}
                        {expense.category === 'bills' && <Receipt className="w-5 h-5 text-white" />}
                        {expense.category === 'entertainment' && <Film className="w-5 h-5 text-white" />}
                        {!['food', 'transport', 'shopping', 'bills', 'entertainment'].includes(expense.category) && <Package className="w-5 h-5 text-white" />}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-xs truncate leading-tight mb-1">{expense.name || (t(`categories.${expense.category}`) === `categories.${expense.category}` ? expense.category : t(`categories.${expense.category}`))}</p>
                        <p className="text-[9px] text-[var(--muted-foreground)] font-bold tracking-widest opacity-60 leading-none">{toTitleCase(format(parseISO(expense.date), 'MMM dd'))}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-sm leading-none mb-1">-{formatCurrency(expense.amount)}</p>
                      <p className="text-[8px] font-bold tracking-tighter opacity-40">{toTitleCase(t(`currencySymbols.${currency}`))}</p>
                    </div>
                  </Card>
                ))}
                {expenses.length === 0 && (
                  <div className="text-center py-12 bg-white/5 rounded-[32px] border border-dashed border-white/10">
                    <Clock className="w-8 h-8 mx-auto mb-2 opacity-20" />
                    <p className="text-[10px] font-bold tracking-widest opacity-40">{toTitleCase(t('noExpenses'))}</p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  const renderExpenses = () => (
    <div className="space-y-16 pb-24">
      <div className="bg-transparent">
        <div className="flex flex-col gap-4 mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="text-white">
                <ReceiptText className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold">{t('expenses')}</h2>
            </div>
            <div className="flex items-center gap-2">
              <button 
                onClick={exportToPDF}
                disabled={isExporting}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 text-white rounded-[32px] text-[10px] font-bold transition-all disabled:opacity-50"
              >
                <FileText className="w-3 h-3" />
                PDF
              </button>
              <button 
                onClick={exportToCSV}
                disabled={isExporting}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 text-white rounded-[32px] text-[10px] font-bold transition-all disabled:opacity-50"
              >
                <FileDown className="w-3 h-3" />
                Excel
              </button>
            </div>
          </div>

          {expenses.length > 0 && (
            <div className="flex items-center justify-between bg-[var(--secondary)] p-2 rounded-[32px]">
              <button 
                onClick={() => {
                  if (selectedExpenseIds.length === expenses.length) {
                    setSelectedExpenseIds([]);
                  } else {
                    setSelectedExpenseIds(expenses.map(e => e.id));
                  }
                }}
                className="text-xs font-bold text-white px-2"
              >
                {selectedExpenseIds.length === expenses.length ? t('deselectAll') : t('selectAll')}
              </button>
              
              {selectedExpenseIds.length > 0 && (
                <button 
                  onClick={handleBulkDelete}
                  className="flex items-center gap-2 px-4 py-2 bg-white/20 text-white rounded-[32px] text-xs font-bold active:scale-95 transition-all"
                >
                  <Trash2 className="w-3 h-3" />
                  {t('bulkDelete')} ({selectedExpenseIds.length})
                </button>
              )}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <AnimatePresence mode="popLayout">
            {expenses.flatMap((expense, index) => {
              const items = [
                <motion.div 
                  layout
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
                  key={expense.id} 
                  className={cn(
                    "flex items-center gap-2 p-2 glass-card group relative overflow-hidden transition-all border-2 h-[68px]",
                    selectedExpenseIds.includes(expense.id) 
                      ? "bg-white/10 border-white/40 shadow-lg shadow-white/5" 
                      : "border-transparent hover:border-white/20"
                  )}
                >
                  <div className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer" onClick={() => startEditExpense(expense)}>
                    <div 
                      className="flex items-center justify-center shrink-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSelectExpense(expense.id);
                      }}
                    >
                      <div className={cn(
                        "w-4 h-4 rounded-[32px] flex items-center justify-center transition-all",
                        selectedExpenseIds.includes(expense.id) 
                          ? "bg-white/20 text-white shadow-md shadow-white/10" 
                          : "bg-[#363636]"
                      )}>
                        {selectedExpenseIds.includes(expense.id) && <Plus className="w-2.5 h-2.5 rotate-45" />}
                      </div>
                    </div>

                    <div className={cn(
                      "w-8 h-8 icon-3d text-base shrink-0",
                      selectedExpenseIds.includes(expense.id) ? "bg-white dark:bg-slate-800" : ""
                    )}>
                      {expense.category === 'food' && <Utensils className="w-4 h-4 text-white" />}
                      {expense.category === 'transport' && <Car className="w-4 h-4 text-white" />}
                      {expense.category === 'shopping' && <ShoppingBag className="w-4 h-4 text-white" />}
                      {expense.category === 'bills' && <Receipt className="w-4 h-4 text-white" />}
                      {expense.category === 'entertainment' && <Film className="w-4 h-4 text-white" />}
                      {!['food', 'transport', 'shopping', 'bills', 'entertainment'].includes(expense.category) && <Package className="w-4 h-4 text-white" />}
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-sm sm:text-base truncate tracking-tight leading-tight">
                        {expense.name || (t(`categories.${expense.category}`) === `categories.${expense.category}` ? expense.category : t(`categories.${expense.category}`))}
                      </p>
                      <div className="flex items-center gap-1 text-[9px] tracking-widest text-[var(--muted-foreground)] font-bold opacity-70">
                        <Clock className="w-2.5 h-2.5" />
                        <span>{getSmartDateTime(expense.date)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-end">
                      <p className="font-bold text-base sm:text-lg text-white tracking-tighter leading-none mb-0.5">
                        -{formatCurrency(expense.amount)}
                        <span className="text-[9px] ml-1 opacity-60 font-bold">{t(`currencySymbols.${currency}`)}</span>
                      </p>
                      <div className="inline-flex px-1.5 py-0.5 rounded-full bg-white/10 text-[7px] tracking-[0.15em] text-white font-bold">
                        {t(`categories.${expense.category}`) === `categories.${expense.category}` ? expense.category : t(`categories.${expense.category}`)}
                      </div>
                    </div>
                    
                    <div className="flex flex-col gap-0.5 opacity-0 group-hover:opacity-100 transition-all translate-x-4 group-hover:translate-x-0">
                      <button 
                        onClick={(e) => { e.stopPropagation(); startEditExpense(expense); }}
                        className="p-1 hover:bg-white/20 rounded-[32px] text-white transition-all active:scale-90"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button 
                        onClick={(e) => { e.stopPropagation(); handleDeleteExpense(expense.id); }}
                        className="p-1 hover:bg-white/20 rounded-[32px] text-white transition-all active:scale-90"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              ];
              if ((index + 1) % 3 === 0 && index < expenses.length - 1) {
                items.push(<AdSpace key={`ad-list-${expense.id}`} />);
              }
              return items;
            })}
          </AnimatePresence>
          {expenses.length === 0 && (
            <p className="text-center text-[var(--muted-foreground)] py-20">{t('noExpenses')}</p>
          )}
        </div>
      </div>
    </div>
  );

  const renderSettings = () => (
    <div className="space-y-16 pb-24">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 icon-3d text-white">
            <SettingsIcon className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-bold">{t('settings')}</h2>
        </div>
      </div>

      {/* Premium Pricing Card */}
      <motion.div
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.98 }}
        className="relative group p-6 rounded-[28px] overflow-hidden border border-white/10 shadow-[0_10px_30px_rgba(0,0,0,0.3)] cursor-pointer"
        style={{ background: '#121212' }}
        onClick={() => setIsPricingModalOpen(true)}
      >
        {/* Subtle Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#00f0c5]/5 to-transparent opacity-50" />
        
        {/* Soft Glow */}
        <div className="absolute -top-12 -left-12 w-32 h-32 bg-[#00f0c5]/10 blur-[60px] rounded-full group-hover:bg-[#00f0c5]/20 transition-all duration-300" />
        
        <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-6 px-2">
          <div className="flex items-center gap-5 w-full sm:w-auto">
            <div className="w-14 h-14 rounded-2xl bg-white/5 flex items-center justify-center border border-white/10 shadow-inner shrink-0">
              <Gem className="w-7 h-7 text-[#00f0c5] fill-[#00f0c5] drop-shadow-[0_0_8px_rgba(0,240,197,0.5)]" />
            </div>
            <div className="flex flex-col min-w-0">
              <h3 className="text-xl font-bold text-white tracking-tight leading-tight">
                Upgrade to Pro
              </h3>
              <p className="text-xs text-white/50 font-medium leading-relaxed max-w-[200px] truncate">
                Unlock unlimited features and AI tools
              </p>
            </div>
          </div>

          <button 
            onClick={(e) => { e.stopPropagation(); setIsPricingModalOpen(true); }}
            className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-[#00f0c5] hover:bg-[#00f0c5]/90 text-black font-bold text-sm uppercase tracking-widest transition-all shadow-[0_8px_20px_rgba(0,240,197,0.3)] active:scale-95 shrink-0"
          >
            Upgrade Now
          </button>
        </div>
      </motion.div>

      <AdSpace />

      {/* Profile Settings Section */}
      {user && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-[var(--muted-foreground)] tracking-widest px-2">{toTitleCase('Profile Settings')}</h3>
          <Card className="p-6 space-y-6">
            <div className="flex flex-col items-center gap-4 mb-4">
              <input 
                type="file"
                ref={fileInputRef}
                onChange={handleImageUpload}
                accept="image/*"
                className="hidden"
              />
              <div 
                className="relative group cursor-pointer"
                onClick={() => fileInputRef.current?.click()}
              >
                <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-[#00f0c5]/30 shadow-2xl relative">
                  <img 
                    src={newPhotoURL || user.photoURL || "https://picsum.photos/seed/sarmini2/100/100"} 
                    alt="Profile Preview" 
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                  {isUploadingImage && (
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                      <Loader2 className="w-6 h-6 text-[#00f0c5] animate-spin" />
                    </div>
                  )}
                </div>
                <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-full">
                  <Camera className="w-6 h-6 text-white" />
                </div>
              </div>
              <div className="text-center">
                <p className="font-bold text-white">{user.displayName || 'User'}</p>
                <p className="text-xs text-white/40">{user.email}</p>
                <p className="text-[10px] text-[#00f0c5] mt-2 font-bold tracking-widest">
                  {toTitleCase('Click image to change')}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-white/40 tracking-widest px-1">{toTitleCase('Display Name')}</label>
                <div className="relative">
                  <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                  <input 
                    type="text"
                    value={newDisplayName}
                    onChange={(e) => setNewDisplayName(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-[29px] pl-12 pr-4 py-3 text-white font-normal text-base focus:outline-none focus:border-[#00f0c5]/40 transition-all"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold text-white/40 tracking-widest px-1">{toTitleCase('New Password')}</label>
                <div className="relative">
                  <LockIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                  <input 
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-[26px] pl-12 pr-4 py-3 text-white font-normal focus:outline-none focus:border-[#00f0c5]/40 transition-all"
                  />
                </div>
              </div>

              {(profileUpdateError || profileUpdateSuccess) && (
                <div className="px-1">
                  {profileUpdateError && (
                    <p className="text-red-400 text-[10px] font-bold tracking-wider">{toTitleCase(profileUpdateError)}</p>
                  )}
                  {profileUpdateSuccess && (
                    <p className="text-[#00f0c5] text-[10px] font-bold tracking-wider">{toTitleCase(profileUpdateSuccess)}</p>
                  )}
                </div>
              )}

              <Button 
                onClick={handleUpdateProfile}
                isLoading={isUpdatingProfile}
                className="w-full bg-[#191919] hover:bg-[#191919]/90 border-none text-white font-bold uppercase tracking-widest py-4 rounded-[33px] text-[14px] transition-all"
              >
                <Save className="w-4 h-4" />
                Save Changes
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Preferences Section */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-[var(--muted-foreground)] tracking-widest px-2">{toTitleCase(t('preferences') || 'Preferences')}</h3>
      </div>

      {/* Financial Settings Section */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-[var(--muted-foreground)] tracking-widest px-2">{toTitleCase(t('financialSettings') || 'Financial Settings')}</h3>
        <Card className="p-4 space-y-6">
          {/* Currency */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-[32px] bg-white/10 text-white flex items-center justify-center">
                <Coins className="w-5 h-5" />
              </div>
              <div>
                <p className="font-bold">{t('currencyLabel')}</p>
                <p className="text-xs text-[var(--muted-foreground)]">{t('currencyDesc') || 'Select your primary currency'}</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['SAR', 'SYP', 'USD'] as CurrencyCode[]).map((code) => (
                <button
                  key={code}
                  onClick={() => handleCurrencyChange(code)}
                  className={cn(
                    "py-2.5 px-2 rounded-[22px] font-bold text-xs transition-all flex flex-col items-center gap-1",
                    currency === code 
                      ? "bg-white/10 text-white" 
                      : "bg-[#191919] text-[var(--muted-foreground)] hover:bg-[#191919]/80"
                  )}
                >
                  <span className="text-base">{t(`currencySymbols.${code}`)}</span>
                  <span>{t(`currencies.${code}`)}</span>
                </button>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Data & Danger Zone */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-white tracking-widest px-2">{toTitleCase(t('dangerZone') || 'Danger Zone')}</h3>
        <Card className="p-4 border-white/20 bg-white/5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="font-bold text-white">{t('resetData') || 'Reset All Data'}</p>
              <p className="text-xs text-white/70 mt-1 max-w-xs">
                {t('resetDataDesc') || 'Permanently delete all expenses and reset balance to zero. This action cannot be undone.'}
              </p>
            </div>
            {!showResetConfirm ? (
              <Button 
                variant="secondary" 
                className="shrink-0 bg-[#191919] hover:bg-[#191919]/80 text-white border-none" 
                onClick={() => setShowResetConfirm(true)}
              >
                <Trash2 className="w-4 h-4 mr-2 rtl:ml-2 rtl:mr-0" />
                {t('reset')}
              </Button>
            ) : (
              <div className="flex flex-col gap-2 shrink-0 w-full sm:w-auto">
                <Button 
                  variant="secondary" 
                  className="bg-[#191919] hover:bg-[#191919]/80 text-white border-none animate-pulse" 
                  onClick={async () => { 
                    if (!user) return;
                    
                    try {
                      // 1. Delete all expenses from all accounts
                      for (const acc of accounts) {
                        const expensesRef = collection(db, 'users', user.uid, 'accounts', acc.id, 'expenses');
                        const expensesSnap = await getDocs(expensesRef);
                        const batch = writeBatch(db);
                        expensesSnap.docs.forEach(d => batch.delete(d.ref));
                        await batch.commit();
                      }

                      // 2. Delete all accounts
                      const accountsRef = collection(db, 'users', user.uid, 'accounts');
                      const accountsSnap = await getDocs(accountsRef);
                      const accBatch = writeBatch(db);
                      accountsSnap.docs.forEach(d => accBatch.delete(d.ref));
                      await accBatch.commit();

                      // 3. Reset global settings
                      await updateSettings({
                        initialBalance: 0,
                        accounts: [],
                        activeAccountId: '',
                        accountName: '',
                        savingsGoalEnabled: false,
                        savingsTarget: 0,
                        isBalanceSystemEnabled: true
                      });

                      // 4. Clear local state
                      setExpenses([]);
                      setInitialBalance(0);
                      setAccountName('');
                      setAccounts([]);
                      setActiveAccountId('');
                      setIsBalanceSystemEnabled(true);
                      setSavingsGoalEnabled(false);
                      setSavingsTarget(0);

                      setShowResetConfirm(false);
                      setSuccessMessage(t('dataResetSuccess') || 'Data reset successfully');
                      setTimeout(() => setSuccessMessage(null), 3000);
                    } catch (e) {
                      handleFirestoreError(e, OperationType.DELETE, 'full-data-reset');
                    }
                  }}
                >
                  <AlertTriangle className="w-4 h-4 mr-2 rtl:ml-2 rtl:mr-0" />
                  {t('confirmReset') || 'Yes, Delete All'}
                </Button>
                <Button 
                  variant="ghost" 
                  className="text-[var(--muted-foreground)] hover:bg-[var(--secondary)]" 
                  onClick={() => setShowResetConfirm(false)}
                >
                  {t('cancel')}
                </Button>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* App Info */}
      <div className="pt-4 pb-8 flex flex-col items-center justify-center text-center">
        <div className="w-16 h-16 mb-1">
          <img src="/icons/192x192.png" alt="SPENDLY Logo" className="w-full h-full object-contain" />
        </div>
        <p className="text-[10px] font-bold tracking-widest mt-1">{toTitleCase('Version 1.2.0')}</p>
        <p className="text-[10px] mt-4 max-w-[200px]">
          {t('appName')} is your AI financial assistant.
        </p>
      </div>

      {/* Logout Button at the bottom */}
      <div className="flex justify-center pb-12">
        <button 
          onClick={() => user ? signOut(auth) : signInWithPopup(auth, googleProvider)}
          className="text-red-500 font-bold uppercase tracking-widest text-xs hover:opacity-80 transition-all"
        >
                  {user ? 'Logout' : 'Login'}
        </button>
      </div>
    </div>
  );

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const query = searchQuery.toLowerCase();
    const results: any[] = [];

    // 1. Search Views
    const views = [
      { id: 'view-dashboard', type: 'view', title: t('dashboard') || 'Home Page', icon: <Home className="w-4 h-4" />, action: () => setView('dashboard') },
      { id: 'view-expenses', type: 'view', title: t('expenses') || 'Expenses', icon: <ReceiptText className="w-4 h-4" />, action: () => setView('expenses') },
      { id: 'view-analytics', type: 'view', title: t('analytics') || 'Analysis', icon: <TrendingUp className="w-4 h-4" />, action: () => setView('analytics') },
      { id: 'view-settings', type: 'view', title: t('settings') || 'Settings', icon: <SettingsIcon className="w-4 h-4" />, action: () => setView('settings') },
    ];
    views.forEach(v => {
      if (v.title.toLowerCase().includes(query)) results.push(v);
    });

    // Helper to search an account
    const searchAccount = (id: string, name: string, balance: number, lastDigits: string, accExpenses: Expense[]) => {
      if (
        name.toLowerCase().includes(query) ||
        balance.toString().includes(query) ||
        lastDigits.includes(query)
      ) {
        results.push({
          id: `acc-${id}`,
          type: 'account',
          title: name,
          subtitle: `${t('balance')}: ${balance} ${currency}`,
          icon: <Wallet className="w-4 h-4" />,
          action: () => {
            if (id !== activeAccountId) {
              handleSwitchAccount(id);
            }
            setView('dashboard');
          }
        });
      }

      accExpenses.forEach(exp => {
        const catName = t(`categories.${exp.category}`) || exp.category;
        if (
          exp.name.toLowerCase().includes(query) ||
          exp.amount.toString().includes(query) ||
          catName.toLowerCase().includes(query)
        ) {
          results.push({
            id: `exp-${id}-${exp.id}`,
            type: 'expense',
            title: exp.name,
            subtitle: `${exp.amount} ${currency} • ${catName} • ${name}`,
            icon: <Receipt className="w-4 h-4" />,
            action: () => {
              if (id !== activeAccountId) {
                handleSwitchAccount(id);
              }
              setView('expenses');
            }
          });
        }
      });
    };

    // Search active account
    if (activeAccountId) {
      searchAccount(
        activeAccountId,
        accountName,
        initialBalance,
        accounts.find(a => a.id === activeAccountId)?.lastDigits || "8887",
        expenses
      );
    }

    // Search other accounts
    accounts.forEach(acc => {
      if (acc.id !== activeAccountId) {
        searchAccount(acc.id, acc.name, acc.initialBalance, acc.lastDigits, []);
      }
    });

    return results;
  }, [searchQuery, accounts, expenses, activeAccountId, accountName, initialBalance, t, currency]);

  if (!isAuthReady || (user && !hasFetchedAccounts)) {
    return (
      <div className="min-h-screen flex items-center justify-center relative overflow-hidden bg-black">
        {/* Background image */}
        <div 
          className="absolute inset-0 bg-cover bg-center z-0 animate-in fade-in duration-1000"
          style={{ backgroundImage: 'url("/Background-login2.jpg")' }}
        />
        
        {/* Logo in center */}
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="relative z-10 flex flex-col items-center gap-6"
        >
          <img src="/icons/192x192.png" alt="App Logo" className="w-24 h-auto drop-shadow-[0_0_30px_rgba(0,240,197,0.3)]" />
          
          {/* Progress Bar Container */}
          <div className="w-24 h-1 bg-white/10 rounded-full overflow-hidden">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: isAuthReady && hasFetchedAccounts ? "100%" : "60%" }}
              transition={{ duration: 1.5, ease: "easeInOut" }}
              className="h-full bg-[#00f0c5] shadow-[0_0_10px_rgba(0,240,197,0.5)]"
            />
          </div>
        </motion.div>
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  if (!user.emailVerified) {
    return <AuthPage initialMode="verify-email" />;
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] selection:bg-white/20 relative overflow-x-hidden" dir="ltr">
      {/* Background Atmosphere Lights - Only on Dashboard */}
      {view === 'dashboard' && (
        <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
          {/* TOP GLOW (CORE EFFECT) */}
          <div 
            className="absolute left-1/2 -translate-x-1/2"
            style={{
              top: '-150px',
              width: '140%',
              height: '456px',
              background: 'radial-gradient(ellipse at center, rgba(0, 240, 197, 0.35) 0%, rgba(0, 240, 197, 0.2) 25%, rgba(0, 240, 197, 0.08) 45%, transparent 70%)',
              filter: 'blur(40px)',
              opacity: 0.9,
            }}
          />

          {/* EDGE LIGHT */}
          <div 
            className="absolute left-1/2 -translate-x-1/2"
            style={{
              top: '-40px',
              width: '60%',
              height: '127px',
              background: 'linear-gradient(to bottom, rgba(0, 240, 197, 0.6), rgba(0, 240, 197, 0.2), transparent)',
              filter: 'blur(20px)',
              opacity: 0.8,
            }}
          />

          {/* EXTRA SOFT SPREAD */}
          <div 
            className="absolute -top-[100px] left-0 right-0"
            style={{
              height: '305px',
              background: 'radial-gradient(ellipse at top, rgba(0, 240, 197, 0.15), transparent 70%)',
              filter: 'blur(30px)',
              opacity: 0.6,
            }}
          />
        </div>
      )}

      {/* Top Edge Light - Only on Dashboard */}
      {view === 'dashboard' && (
        <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-[#00f0c5]/40 to-transparent z-50 pointer-events-none" />
      )}

      {/* Global Noise Overlay */}
      <div className="fixed inset-0 noise-layer opacity-[0.03] pointer-events-none z-[1]" />

      {/* Header - Only on Dashboard */}
      {view === 'dashboard' && (
        <header className="px-6 py-6 sticky top-0 z-40 bg-transparent">
          <div className="max-w-2xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div 
                className="w-10 h-10 rounded-full overflow-hidden transition-all border border-white/10"
              >
                <img 
                  src={userProfileData?.photoURL || user?.photoURL || "https://picsum.photos/seed/sarmini2/100/100"} 
                  alt="User Profile" 
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="flex flex-col text-left">
                <p className="text-sm font-bold text-white">{userProfileData?.displayName || user?.displayName || 'Spendly User'}</p>
                <p className="text-[10px] font-bold text-white/40 tracking-widest">{toTitleCase(user ? greeting : 'Sign In')}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button 
                onClick={() => setIsSearchOpen(true)}
                className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition-all"
              >
                <Search className="w-5 h-5" />
              </button>
              <button 
                onClick={() => setIsNotificationsOpen(true)}
                className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition-all relative"
              >
                <Bell className="w-5 h-5" />
                {notifications.some(n => !n.read) && (
                  <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-[#00f0c5] rounded-full shadow-[0_0_8px_rgba(0,240,197,0.8)]" />
                )}
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 lg:pt-8 w-full">
        <AnimatePresence mode="wait">
          <motion.div
            key={view}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.2 }}
          >
            {view === 'dashboard' && renderDashboard()}
            {view === 'analytics' && renderAnalytics()}
            {view === 'expenses' && renderExpenses()}
            {view === 'settings' && renderSettings()}
          </motion.div>
        </AnimatePresence>
      </main>

      <AnimatePresence>
        {isNotificationsOpen && (
          <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, y: 50 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg bg-[#111] border border-white/10 rounded-[32px] shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
            >
              <div className="p-6 flex items-center justify-between border-b border-white/5">
                <div className="flex items-center gap-3">
                  <Bell className="w-5 h-5 text-[#00f0c5]" />
                  <h3 className="text-lg font-bold">Notifications</h3>
                </div>
                <div className="flex items-center gap-4">
                  <button 
                    onClick={markAllAsRead} 
                    className="text-[10px] font-bold uppercase tracking-widest text-[#00f0c5]/70 hover:text-[#00f0c5] transition-colors"
                  >
                    Mark all as read
                  </button>
                  <button 
                    onClick={() => setIsNotificationsOpen(false)} 
                    className="p-2 hover:bg-white/5 rounded-full text-white/40 hover:text-white transition-all"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <div className="overflow-y-auto custom-scrollbar flex-1 p-4 flex flex-col gap-3">
                {notifications.map(n => (
                  <div 
                    key={n.id} 
                    className={cn(
                      "p-4 rounded-3xl border transition-all relative overflow-hidden", 
                      n.read ? "bg-white/[0.02] border-white/5 opacity-60" : "bg-white/10 border-[#00f0c5]/20 shadow-lg shadow-[#00f0c5]/5"
                    )}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      {n.type === 'success' && <CheckCircle2 className="w-3 h-3 text-[#00f0c5]" />}
                      {n.type === 'warning' && <AlertTriangle className="w-3 h-3 text-orange-400" />}
                      {n.type === 'info' && <Sparkles className="w-3 h-3 text-blue-400" />}
                      <span className="font-bold text-sm tracking-tight">{n.title}</span>
                    </div>
                    <p className="text-xs text-white/70 font-medium leading-relaxed">{n.message}</p>
                    <div className="flex items-center justify-between mt-3">
                      <p className="text-[9px] text-white/30 font-bold tracking-widest">{format(parseISO(n.time), 'HH:mm - MMM dd')}</p>
                      {!n.read && <div className="w-1.5 h-1.5 bg-[#00f0c5] rounded-full" />}
                    </div>
                  </div>
                ))}
                {notifications.length === 0 && (
                  <div className="text-center py-20 opacity-20">
                    <Bell className="w-12 h-12 mx-auto mb-4" />
                    <p className="font-bold tracking-widest uppercase text-xs">No notifications yet</p>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}

        {isSearchOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-start justify-center pt-[10vh] px-4 bg-black/60 backdrop-blur-sm"
          >
            <motion.div
              ref={searchRef}
              initial={{ scale: 0.95, opacity: 0, y: -20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: -20 }}
              className="w-full max-w-lg bg-[#111] border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="flex items-center px-4 py-3 border-b border-white/10">
                <Search className="w-5 h-5 text-white/40 mr-3 shrink-0" />
                <input
                  autoFocus
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search accounts, expenses, categories..."
                  className="flex-1 bg-transparent border-none outline-none text-white placeholder-white/40 text-lg min-w-0"
                />
                <button onClick={() => setIsSearchOpen(false)} className="p-1 hover:bg-white/10 rounded-lg text-white/40 hover:text-white transition-colors shrink-0">
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="max-h-[60vh] overflow-y-auto custom-scrollbar">
                {searchQuery.trim() === '' ? (
                  <div className="p-8 text-center text-white/40">
                    <Search className="w-12 h-12 mx-auto mb-4 opacity-20" />
                    <p>Start typing to search...</p>
                  </div>
                ) : searchResults.length === 0 ? (
                  <div className="p-8 text-center text-white/40">
                    <p>No results found</p>
                  </div>
                ) : (
                  <div className="p-2 flex flex-col gap-1">
                    {searchResults.map(result => (
                      <button
                        key={result.id}
                        onClick={() => {
                          result.action();
                          setIsSearchOpen(false);
                          setSearchQuery('');
                        }}
                        className="flex items-center gap-4 p-3 hover:bg-white/5 rounded-xl transition-colors text-left w-full"
                        dir="ltr"
                      >
                        <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-white/60 shrink-0">
                          {result.icon}
                        </div>
                        <div className="flex flex-col flex-1 min-w-0 items-start">
                          <span className="text-white font-medium truncate w-full text-start">{result.title}</span>
                          {result.subtitle && (
                            <span className="text-white/40 text-xs truncate w-full text-start">{result.subtitle}</span>
                          )}
                        </div>
                        <ChevronRight className="w-4 h-4 text-white/20 shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isPricingModalOpen && (
          <div className="fixed inset-0 z-[200] flex items-end justify-center sm:items-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsPricingModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ y: "100%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "100%", opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="relative w-full max-w-lg bg-[#0b0b0b] rounded-t-[32px] sm:rounded-[32px] p-8 border-t sm:border border-white/10 shadow-2xl overflow-hidden"
            >
              {/* Subtle Glows */}
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-full bg-gradient-to-b from-[#00f0c5]/5 to-transparent pointer-events-none" />
              <div className="absolute -top-24 -left-24 w-48 h-48 bg-[#00f0c5]/10 blur-[80px] rounded-full" />
              <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-blue-500/10 blur-[80px] rounded-full" />

              <div className="relative z-10 space-y-8">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-3xl font-bold text-white tracking-tight">
                      {toTitleCase('Pricing')}
                    </h3>
                    <p className="text-white/40 text-sm font-bold mt-1">
                      Get unlimited access to all features
                    </p>
                  </div>
                  <button 
                    onClick={() => setIsPricingModalOpen(false)}
                    className="p-2 hover:bg-white/5 rounded-full transition-colors text-white/40 hover:text-white"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>

                <div className="space-y-4">
                  {/* Monthly Plan */}
                  <div 
                    onClick={() => setPricingPlan('monthly')}
                    className={cn(
                      "p-6 rounded-[24px] border transition-all duration-300 cursor-pointer flex justify-between items-center group relative overflow-hidden",
                      pricingPlan === 'monthly' ? "bg-white/10 border-transparent shadow-[0_0_30px_rgba(0,240,197,0.2)] scale-[1.02]" : "bg-transparent border-white/5 hover:border-white/20 hover:bg-white/5"
                    )}
                  >
                    {pricingPlan === 'monthly' && (
                      <div 
                        className="absolute inset-0 rounded-[24px] p-[1.5px] pointer-events-none"
                        style={{
                          background: 'linear-gradient(135deg, #00f0c5 0%, transparent 50%)',
                          mask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                          WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                          maskComposite: 'exclude',
                          WebkitMaskComposite: 'xor'
                        }}
                      />
                    )}
                    {pricingPlan === 'monthly' && <div className="absolute inset-0 bg-gradient-to-r from-[#00f0c5]/10 to-transparent pointer-events-none" />}
                    
                    <div className="flex flex-col gap-1 z-10">
                      <span className={cn("text-xs font-bold tracking-[0.2em] transition-colors", pricingPlan === 'monthly' ? "text-[#00f0c5]" : "text-white/40 group-hover:text-white/60")}>
                        {toTitleCase('Monthly')}
                      </span>
                      <span className="text-xl font-bold text-white transition-colors">
                        $3 <span className="text-sm font-normal text-white/40">/ month</span>
                      </span>
                    </div>
                    <div className={cn("w-5 h-5 rounded-full transition-all border-2 flex items-center justify-center mb-1 z-10", pricingPlan === 'monthly' ? "bg-[#00f0c5] border-[#00f0c5]" : "border-white/10 bg-transparent group-hover:border-white/30")}>
                      {pricingPlan === 'monthly' && <Check className="w-3 h-3 text-black stroke-[3.5]" />}
                    </div>
                  </div>

                  {/* Yearly Plan */}
                  <div 
                    onClick={() => setPricingPlan('yearly')}
                    className={cn(
                      "p-6 rounded-[24px] border transition-all duration-300 cursor-pointer flex justify-between items-center group relative overflow-hidden",
                      pricingPlan === 'yearly' ? "bg-white/10 border-transparent shadow-[0_0_30px_rgba(0,240,197,0.2)] scale-[1.02]" : "bg-transparent border-white/5 hover:border-white/20 hover:bg-white/5"
                    )}
                  >
                    {pricingPlan === 'yearly' && (
                      <div 
                        className="absolute inset-0 rounded-[24px] p-[1.5px] pointer-events-none"
                        style={{
                          background: 'linear-gradient(135deg, #00f0c5 0%, transparent 50%)',
                          mask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                          WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                          maskComposite: 'exclude',
                          WebkitMaskComposite: 'xor'
                        }}
                      />
                    )}
                    {pricingPlan === 'yearly' && <div className="absolute inset-0 bg-gradient-to-r from-[#00f0c5]/10 to-transparent pointer-events-none" />}
                    
                    <div className="flex flex-col gap-1 z-10">
                      <div className="flex items-center gap-2">
                        <span className={cn("text-xs font-bold tracking-[0.2em] transition-colors", pricingPlan === 'yearly' ? "text-[#00f0c5]" : "text-white/40 group-hover:text-white/60")}>
                          {toTitleCase('Yearly')}
                        </span>
                        <span className="bg-blue-500/20 text-blue-400 text-[8px] font-bold tracking-[0.1em] py-0.5 px-2 rounded-full">
                          {toTitleCase('Save 16%')}
                        </span>
                        <span className="bg-[#00f0c5]/20 text-[#00f0c5] text-[8px] font-bold tracking-[0.1em] py-0.5 px-2 rounded-full animate-pulse">
                          {toTitleCase('Most Popular')}
                        </span>
                      </div>
                      <span className="text-xl font-bold text-white transition-colors">
                        $30 <span className="text-sm font-normal text-white/40">/ year</span>
                      </span>
                    </div>
                    <div className={cn("w-5 h-5 rounded-full transition-all border-2 flex items-center justify-center mb-1 z-10", pricingPlan === 'yearly' ? "bg-[#00f0c5] border-[#00f0c5]" : "border-white/10 bg-transparent group-hover:border-white/30")}>
                      {pricingPlan === 'yearly' && <Check className="w-3 h-3 text-black stroke-[3.5]" />}
                    </div>
                  </div>
                </div>

                <div className="p-6 bg-white/5 rounded-[24px] border border-white/5 space-y-4">
                  <h4 className="text-[10px] font-bold tracking-[0.2em] text-white/40">
                    {toTitleCase("What’s included")}
                  </h4>
                  <ul className="space-y-4">
                    <li className="flex items-start gap-4 text-sm font-bold text-white/80 leading-relaxed">
                      <Check className="w-4 h-4 text-[#00f0c5] stroke-[3] shrink-0 mt-0.5" />
                      <span>AI-powered voice recording</span>
                    </li>
                    <li className="flex items-start gap-4 text-sm font-bold text-white/80 leading-relaxed">
                      <Check className="w-4 h-4 text-[#00f0c5] stroke-[3] shrink-0 mt-0.5" />
                      <span>AI-powered expense management insights</span>
                    </li>
                  </ul>
                </div>

                <button
                  onClick={async () => {
                    setIsPricingModalOpen(false);
                    await updateSettings({ isPro: true });
                    setSuccessMessage('Welcome to PRO! Enjoy an ad-free experience.');
                    setTimeout(() => setSuccessMessage(null), 3000);
                  }}
                  className="w-full bg-[#00f0c5] hover:bg-[#002f0c5]/90 text-black font-bold py-5 rounded-[24px] shadow-[0_10px_30px_rgba(0,240,197,0.3)] transition-all active:scale-[0.98] uppercase tracking-[0.2em] text-sm"
                >
                  {toTitleCase('Upgrade Now')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <FloatingNav 
        activeView={view as NavView} 
        onViewChange={(v) => setView(v as View)} 
      />

      {/* Add Expense Modal */}
      <AnimatePresence>
        {(deleteConfirmId || isBulkDeleteConfirmOpen) && (
          <div key="delete-modal" className="fixed inset-0 z-[110] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => { setDeleteConfirmId(null); setIsBulkDeleteConfirmOpen(false); }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-sm glass-card rounded-[32px] p-8 text-center"
            >
              <div className="w-16 h-16 icon-3d text-white mx-auto mb-6">
                <Trash2 className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold mb-2">{t('deleteConfirm')}</h3>
              <p className="text-sm text-[var(--muted-foreground)] mb-8">
                {isBulkDeleteConfirmOpen ? t('bulkDeleteConfirm', { count: selectedExpenseIds.length }) : t('deleteConfirm')}
              </p>
              <div className="flex gap-3">
                <Button 
                  variant="secondary" 
                  className="flex-1" 
                  onClick={() => { setDeleteConfirmId(null); setIsBulkDeleteConfirmOpen(false); }}
                >
                  {t('cancel')}
                </Button>
                <Button 
                  className="flex-1 bg-white/20 hover:bg-white/30 text-white border-none" 
                  onClick={isBulkDeleteConfirmOpen ? confirmBulkDelete : confirmDelete}
                >
                  {t('delete')}
                </Button>
              </div>
            </motion.div>
          </div>
        )}

        {isScanning && (
          <motion.div 
            key="loading-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-md flex flex-col items-center justify-center text-white"
          >
            <div className="relative">
              <div className="w-20 h-20 border-4 border-white/20 border-t-white rounded-full animate-spin" />
              <Sparkles className="w-8 h-8 text-white absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-pulse" />
            </div>
            <p className="mt-6 text-xl font-bold tracking-widest animate-pulse">{toTitleCase(t('aiThinking'))}</p>
          </motion.div>
        )}

      {/* Savings Alert Notification */}
      <AnimatePresence>
        {showSavingsAlert && (
          <motion.div 
            initial={{ opacity: 0, y: -50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -50, scale: 0.9 }}
            className="fixed top-6 left-6 right-6 z-[60] max-w-md mx-auto"
          >
            <div className="bg-white/20 text-white p-4 rounded-[32px] shadow-2xl flex items-center gap-4 border border-white/20 backdrop-blur-lg">
              <div className="w-12 h-12 rounded-[32px] bg-white/20 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1">
                <p className="font-bold text-sm">{t('savingsTargetExceeded')}</p>
                <p className="text-[10px] opacity-80 tracking-widest font-bold mt-0.5">{toTitleCase(t('hero.statusWarning'))}</p>
              </div>
              <button 
                onClick={() => {
                  setShowSavingsAlert(false);
                  setHasDismissedSavingsAlert(true);
                }}
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

        {isAddModalOpen && (
          <div key="add-modal" className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddModalOpen(false)}
              className="absolute inset-0 bg-transparent"
            />
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.5 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 100) {
                  setIsAddModalOpen(false);
                }
              }}
              className="relative w-full max-w-lg h-[470px] bg-white/20 backdrop-blur-[32px] border border-white/20 dark:border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.1)] rounded-t-[60px] rounded-b-none sm:rounded-[60px] p-8 overflow-hidden flex flex-col"
            >
              <div className="absolute top-3 left-1/2 -translate-x-1/2 w-12 h-1.5 bg-white/20 rounded-full z-20" />
              <div className="noise-layer" />
              <div className="relative z-10 flex flex-col h-full">
                <div className="flex items-center justify-between mb-8 shrink-0">
                  <h2 className="text-2xl font-bold">{editingExpenseId ? t('editExpense') : t('addExpense')}</h2>
                  <button onClick={() => { setIsAddModalOpen(false); setEditingExpenseId(null); setBalanceError(null); setIsManualDateEnabled(false); }} className="w-10 h-10 rounded-full bg-white/10 dark:bg-white/5 flex items-center justify-center">
                    <X className="w-5 h-5" />
                  </button>
                </div>

              <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-6">
                {balanceError && (
                  <motion.div 
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-6 p-4 bg-white/5 dark:bg-white/10 border border-white/10 dark:border-white/20 rounded-[32px] flex items-center gap-3 text-white dark:text-white"
                  >
                    <div className="w-8 h-8 rounded-full bg-white/10 dark:bg-white/10 flex items-center justify-center shrink-0">
                      <X className="w-4 h-4" />
                    </div>
                    <p className="text-sm font-bold">{balanceError}</p>
                  </motion.div>
                )}

                <div className="space-y-6 pb-4">
                <div>
                  <label className="text-[12px] font-bold tracking-widest text-[var(--muted-foreground)] mb-2 block">{toTitleCase(t('expenseName'))}</label>
                  <input 
                    type="text" 
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t('expenseNamePlaceholder')}
                    className="w-full bg-white/10 dark:bg-white/5 border border-white/10 rounded-[32px] px-6 py-4 text-[13px] text-white placeholder-[#a7a7a7] focus:ring-2 focus:ring-white/40 transition-all outline-none"
                  />
                </div>

                <div className="flex items-center justify-between bg-white/10 dark:bg-white/5 border border-white/10 p-4 rounded-[32px]">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-white/10 dark:bg-white/10 flex items-center justify-center">
                      <Clock className="w-4 h-4 text-[#a7a7a7]" />
                    </div>
                    <span className="text-sm font-bold">{t('manualDate')}</span>
                  </div>
                  <Switch checked={isManualDateEnabled} onChange={setIsManualDateEnabled} />
                </div>

                <AnimatePresence>
                  {isManualDateEnabled && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="grid grid-cols-2 gap-4 overflow-hidden"
                    >
                      <div>
                        <label className="text-[12px] font-bold tracking-widest text-[var(--muted-foreground)] mb-2 block">{toTitleCase(t('date'))}</label>
                        <input 
                          type="date" 
                          value={expenseDate}
                          onChange={(e) => setExpenseDate(e.target.value)}
                          className="w-full bg-white/10 dark:bg-white/5 border border-white/10 rounded-[32px] px-4 py-4 text-[12px] text-white placeholder-[#a7a7a7] focus:ring-2 focus:ring-white/40 transition-all outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[12px] font-bold tracking-widest text-[var(--muted-foreground)] mb-2 block">{toTitleCase(t('time'))}</label>
                        <input 
                          type="time" 
                          value={expenseTime}
                          onChange={(e) => setExpenseTime(e.target.value)}
                          className="w-full bg-white/10 dark:bg-white/5 border border-white/10 rounded-[32px] px-4 py-4 text-[12px] text-white placeholder-[#a7a7a7] focus:ring-2 focus:ring-white/40 transition-all outline-none"
                        />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div>
                  <label className="text-[12px] font-bold tracking-widest text-[var(--muted-foreground)] mb-2 block">{toTitleCase(t('amount'))}</label>
                  <div className="relative">
                    <input 
                      type="number" 
                      min="0"
                      value={amount}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (Number(val) < 0) return;
                        setAmount(val);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === '-' || e.key === 'e') {
                          e.preventDefault();
                        }
                      }}
                      placeholder="0.00"
                      className="w-full bg-white/10 dark:bg-white/5 border border-white/10 rounded-[32px] px-6 py-4 text-[20px] font-normal text-white placeholder-[#a7a7a7] focus:ring-2 focus:ring-white/40 transition-all outline-none"
                    />
                    <span className="absolute right-6 top-1/2 -translate-y-1/2 font-bold text-xl text-[var(--muted-foreground)]">{t(`currencySymbols.${currency}`)}</span>
                  </div>
                </div>

                {activeSpace === 'subscriptions' && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                    <div>
                      <label className="text-[12px] font-bold tracking-widest text-[var(--muted-foreground)] mb-2 block">{toTitleCase(t('spaces.fields.billingCycle'))}</label>
                      <div className="flex gap-2">
                        {['monthly', 'yearly'].map(cycle => (
                          <button 
                            key={cycle}
                            onClick={() => setBillingCycle(cycle as any)}
                            className={cn(
                              "flex-1 py-3 rounded-[32px] font-bold transition-all",
                              billingCycle === cycle ? "bg-white/20 text-white" : "bg-white/10 dark:bg-white/5 border border-white/10"
                            )}
                          >
                            {t(`spaces.fields.${cycle}`)}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="text-[12px] font-bold tracking-widest text-[var(--muted-foreground)] mb-2 block">{toTitleCase(t('spaces.fields.nextBillingDate'))}</label>
                      <input 
                        type="date" 
                        value={nextBillingDate}
                        onChange={(e) => setNextBillingDate(e.target.value)}
                        className="w-full bg-white/10 dark:bg-white/5 border border-white/10 rounded-[32px] px-6 py-4 text-white placeholder-[#a7a7a7] focus:ring-2 focus:ring-white/40 transition-all outline-none"
                      />
                    </div>
                  </motion.div>
                )}

                {activeSpace === 'bills' && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                    <div>
                      <label className="text-[12px] font-bold tracking-widest text-[var(--muted-foreground)] mb-2 block">{toTitleCase(t('spaces.fields.dueDate'))}</label>
                      <input 
                        type="date" 
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        className="w-full bg-white/10 dark:bg-white/5 border border-white/10 rounded-[32px] px-6 py-4 text-white placeholder-[#a7a7a7] focus:ring-2 focus:ring-white/40 transition-all outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[12px] font-bold tracking-widest text-[var(--muted-foreground)] mb-2 block">{toTitleCase(t('spaces.fields.status'))}</label>
                      <div className="flex gap-2">
                        {['paid', 'unpaid'].map(s => (
                          <button 
                            key={s}
                            onClick={() => setStatus(s as any)}
                            className={cn(
                              "flex-1 py-3 rounded-[32px] font-bold transition-all",
                              status === s ? "bg-white/20 text-white" : "bg-white/10 dark:bg-white/5 border border-white/10"
                            )}
                          >
                            {t(`spaces.fields.${s}Status`)}
                          </button>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}

                {activeSpace === 'income' && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                    <div>
                      <label className="text-[12px] font-bold tracking-widest text-[var(--muted-foreground)] mb-2 block">{toTitleCase(t('spaces.fields.source'))}</label>
                      <div className="flex gap-2">
                        {['salary', 'freelance'].map(s => (
                          <button 
                            key={s}
                            onClick={() => setSource(s as any)}
                            className={cn(
                              "flex-1 py-3 rounded-[32px] font-bold transition-all",
                              source === s ? "bg-white/20 text-white" : "bg-white/10 dark:bg-white/5 border border-white/10"
                            )}
                          >
                            {t(`spaces.fields.${s}`)}
                          </button>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}

                {activeSpace === 'savings' && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                    <div>
                      <label className="text-[12px] font-bold tracking-widest text-[var(--muted-foreground)] mb-2 block">{toTitleCase(t('spaces.fields.targetAmount'))}</label>
                      <input 
                        type="number" 
                        min="0"
                        value={targetAmount}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (Number(val) < 0) return;
                          setTargetAmount(val);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === '-' || e.key === 'e') {
                            e.preventDefault();
                          }
                        }}
                        placeholder="0.00"
                        className="w-full bg-white/10 dark:bg-white/5 border border-white/10 rounded-[32px] px-6 py-4 text-white placeholder-[#a7a7a7] focus:ring-2 focus:ring-white/40 transition-all outline-none"
                      />
                    </div>
                  </motion.div>
                )}

                {activeSpace === 'travel' && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                    <div>
                      <label className="text-[12px] font-bold tracking-widest text-[var(--muted-foreground)] mb-2 block">{toTitleCase(t('spaces.fields.eventName'))}</label>
                      <input 
                        type="text" 
                        value={eventName}
                        onChange={(e) => setEventName(e.target.value)}
                        placeholder={t('spaces.fields.eventName')}
                        className="w-full bg-white/10 dark:bg-white/5 border border-white/10 rounded-[32px] px-6 py-4 text-white placeholder-[#a7a7a7] focus:ring-2 focus:ring-white/40 transition-all outline-none"
                      />
                    </div>
                  </motion.div>
                )}

                <div>
                  <label className="text-[12px] font-bold tracking-widest text-[var(--muted-foreground)] mb-2 block">{toTitleCase(t('spaces.fields.note'))}</label>
                  <textarea 
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={t('spaces.fields.note')}
                    className="w-full bg-white/10 dark:bg-white/5 border border-white/10 rounded-[32px] px-6 py-4 text-[13px] text-white placeholder-[#a7a7a7] focus:ring-2 focus:ring-white/40 transition-all outline-none min-h-[100px] resize-none"
                  />
                </div>

                {category === 'other' && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="space-y-2"
                  >
                    <label className="text-[12px] font-bold tracking-widest text-[var(--muted-foreground)] mb-2 block">{toTitleCase(t('enterCategory'))}</label>
                    <input 
                      type="text" 
                      value={customCategory}
                      onChange={(e) => setCustomCategory(e.target.value)}
                      placeholder={t('enterCategory')}
                      className="w-full bg-white/10 dark:bg-white/5 border border-white/10 rounded-[32px] px-6 py-4 text-[13px] text-white placeholder-[#a7a7a7] focus:ring-2 focus:ring-white/40 transition-all outline-none"
                    />
                  </motion.div>
                )}

                <div className="grid grid-cols-3 gap-2">
                  {['food', 'transport', 'shopping', 'bills', 'entertainment', 'other'].map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setCategory(cat)}
                      className={cn(
                        "py-3 px-2 rounded-[32px] text-xs font-bold transition-all border-2 flex flex-col items-center gap-1.5",
                        category === cat 
                          ? "bg-white/20 text-white border-white/40" 
                          : "bg-white/10 dark:bg-white/5 border border-white/10 text-[var(--muted-foreground)] hover:text-white"
                      )}
                    >
                      {cat === 'food' && <Utensils className="w-5 h-5 text-white" />}
                      {cat === 'transport' && <Car className="w-5 h-5 text-white" />}
                      {cat === 'shopping' && <ShoppingBag className="w-5 h-5 text-white" />}
                      {cat === 'bills' && <Receipt className="w-5 h-5 text-white" />}
                      {cat === 'entertainment' && <Film className="w-5 h-5 text-white" />}
                      {cat === 'other' && <Package className="w-5 h-5 text-white" />}
                      <span>{t(`categories.${cat}`)}</span>
                    </button>
                  ))}
                </div>

                <div className="flex gap-4 pt-4">
                  <div className="flex gap-2 flex-1">
                    <label className="flex-1">
                      <input type="file" accept="image/*" className="hidden" onChange={handleScan} />
                      <div className="w-full h-full py-4 rounded-[32px] bg-white/20 text-white font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-95 transition-all">
                        {isScanning ? <Loader2 className="w-5 h-5 animate-spin" /> : <Camera className="w-5 h-5" />}
                      </div>
                    </label>
                    <button 
                      onClick={() => isRecordingVoice ? stopRecording(false) : handleVoiceShortcutClick()}
                      className={cn(
                        "flex-1 py-4 rounded-[32px] font-bold flex items-center justify-center transition-all active:scale-95",
                        isRecordingVoice ? "bg-white/20 text-white animate-pulse" : "bg-white/20 text-white"
                      )}
                    >
                      {isRecordingVoice ? <Square className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                    </button>
                  </div>
                  <Button 
                    onClick={handleAddExpense} 
                    className="flex-[2] py-4 rounded-[32px] text-lg"
                    disabled={!activeAccountId}
                  >
                    {t('save')}
                  </Button>
                </div>
              </div>
            </div>
          </div>
          </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Silent AI Voice Assistant FAB */}
      <AnimatePresence>
        {!isRecordingVoice && (
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            className={cn(
              "fixed bottom-[100px] z-40",
              "right-6"
            )}
          >
            <button
              onClick={isAnalyzingVoice ? undefined : startRecording}
              disabled={isAnalyzingVoice}
              className={cn(
                "relative w-12 h-12 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-white flex items-center justify-center transition-all",
                isAnalyzingVoice ? "opacity-80 cursor-not-allowed" : "hover:scale-105 active:scale-95"
              )}
            >
              {!isAnalyzingVoice && <div className="absolute inset-0 rounded-full bg-white/10 animate-ping" style={{ animationDuration: '3s' }} />}
              {isAnalyzingVoice ? (
                <Loader2 className="w-5 h-5 relative z-10 animate-spin" />
              ) : (
                <Sparkles className="w-6 h-6 relative z-10 text-white fill-white/20" />
              )}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Voice Gate Modal */}
      <AnimatePresence>
        {showVoiceGate && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowVoiceGate(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-sm bg-[#1a1a1a] rounded-[32px] p-6 overflow-hidden border border-white/10 shadow-2xl"
            >
              <div className="flex justify-between items-start mb-6">
                <div className="w-12 h-12 rounded-full bg-[#00f0c5]/20 flex items-center justify-center">
                  <Mic className="w-6 h-6 text-[#00f0c5]" />
                </div>
                <button onClick={() => setShowVoiceGate(false)} className="text-white/40 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <h3 className="text-xl font-bold text-white mb-2">
                Voice Recording
              </h3>
              <p className="text-white/60 text-sm mb-8 leading-relaxed">
                This is a premium feature. Watch an ad to use it once, or subscribe for unlimited access.
              </p>

              <div className="flex flex-col gap-3">
                <button 
                  onClick={() => {
                    setShowVoiceGate(false);
                    setShowAdModal(true);
                    setAdProgress(0);
                    let progress = 0;
                    const interval = setInterval(() => {
                      progress += 2; // 5 seconds total
                      setAdProgress(progress);
                      if (progress >= 100) {
                        clearInterval(interval);
                        setTimeout(() => {
                          setShowAdModal(false);
                          setHasVoicePass(true);
                        }, 500);
                      }
                    }, 100);
                  }}
                  className="w-full py-4 rounded-[24px] bg-white/5 border border-white/10 text-white font-bold flex items-center justify-center gap-3 hover:bg-white/10 transition-all"
                >
                  <Play className="w-5 h-5" />
                  Watch Ad (1 Use)
                </button>
                
                <button 
                  onClick={() => {
                    setShowVoiceGate(false);
                    setView('settings');
                    setTimeout(() => setIsPricingModalOpen(true), 300);
                  }}
                  className="w-full py-4 rounded-[24px] bg-[#00f0c5] text-black font-bold flex items-center justify-center gap-3 hover:bg-[#00d4b0] transition-all shadow-[0_8px_25px_rgba(0,240,197,0.3)]"
                >
                  <Gem className="w-5 h-5 fill-black shadow-sm" />
                  Subscribe Now
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Simulated Ad Modal (Google AdSense) */}
      <AnimatePresence>
        {showAdModal && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/95 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="w-full max-w-md p-6 flex flex-col items-center justify-center text-center bg-[#1a1a1a] rounded-[32px] border border-white/10"
            >
              <h2 className="text-xl font-bold text-white mb-4">
                Sponsored Ad
              </h2>

              {/* Google AdSense Container */}
              <div className="w-full h-[250px] bg-white/5 rounded-xl mb-6 flex items-center justify-center overflow-hidden relative">
                <ins className="adsbygoogle"
                     style={{ display: 'block', width: '300px', height: '250px' }}
                     data-ad-client="ca-pub-XXXXXXXXXXXXXXXX"
                     data-ad-slot="XXXXXXXXXX"
                     data-ad-format="auto"
                     data-full-width-responsive="true"></ins>
              </div>

              <p className="text-white/60 mb-6 text-sm">
                Please wait to unlock the feature...
              </p>
              
              <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                <motion.div 
                  className="h-full bg-[#00f0c5]"
                  animate={{ width: `${adProgress}%` }}
                  transition={{ duration: 0.1 }}
                />
              </div>
              <p className="text-white/40 text-sm mt-4 font-mono">
                {Math.ceil(5 - (adProgress / 100) * 5)}s
              </p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Listening Overlay */}
      <AnimatePresence>
        {isRecordingVoice && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => stopRecording(true)}
              className="absolute inset-0 bg-black/60 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.9, y: 50, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: 50, opacity: 0 }}
              className="relative w-full max-w-md bg-[var(--background)] rounded-t-[32px] sm:rounded-[32px] p-8 overflow-hidden flex flex-col items-center justify-center min-h-[300px]"
            >
              <div className="absolute inset-0 bg-white/5 pointer-events-none" />
              
              <div className="relative z-10 flex flex-col items-center">
                <div className="w-24 h-24 rounded-full bg-white/10 border border-white/20 flex items-center justify-center mb-8 relative">
                  <div className="absolute inset-0 rounded-full bg-white/20 animate-ping" style={{ animationDuration: '1.5s' }} />
                  <Mic className="w-10 h-10 text-white animate-pulse" />
                </div>
                
                <h3 className="text-2xl font-bold text-[var(--foreground)] mb-2">
                  Listening...
                </h3>
                <p className="text-[var(--muted-foreground)] text-sm text-center max-w-[250px]">
                  Speak now to add expenses, e.g., "Coffee 5 and Gas 20"
                </p>

                <div className="mt-8 flex items-center gap-1 h-8">
                  {[...Array(5)].map((_, i) => (
                    <motion.div
                      key={i}
                      animate={{
                        height: ["20%", "100%", "20%"],
                      }}
                      transition={{
                        duration: 1,
                        repeat: Infinity,
                        delay: i * 0.1,
                        ease: "easeInOut",
                      }}
                      className="w-1.5 bg-white/40 rounded-full"
                    />
                  ))}
                </div>

                <div className="mt-8 flex items-center gap-4">
                  <Button 
                    onClick={() => stopRecording(true)}
                    variant="ghost"
                    className="text-white hover:text-white hover:bg-white/5 dark:hover:bg-white/10 rounded-[32px] px-6"
                  >
                    {t('cancel')}
                  </Button>
                  <Button 
                    onClick={() => stopRecording(false)}
                    className="bg-white text-black hover:bg-white/90 rounded-[32px] px-8"
                  >
                    Submit
                  </Button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Success Message Overlay */}
      <AnimatePresence>
        {successMessage && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 20 }}
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[100] bg-white/20 text-white px-6 py-4 rounded-[32px] flex flex-col items-center gap-3"
          >
            <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-white" />
            </div>
            <p className="font-bold text-center">{successMessage}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </ErrorBoundary>
  );
}
