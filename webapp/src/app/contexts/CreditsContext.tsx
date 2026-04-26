import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { atom } from 'jotai';
import { creditsApi, UserCredits, CreditHistoryItem, CreditTask } from '../services/api';
import { useAuth } from './AuthContext';

// Jotai atoms for global UI state (backward compatibility)
export const showInsufficientCreditsAtom = atom<boolean>(false);
export const showReferralInputAtom = atom<boolean>(false);

// 规则类型
export interface CreditRule {
  code: string;
  name: string;
  amount: number;
  type: 'reward' | 'spend' | 'limit';
  description: string;
  isActive: boolean;
}

interface CreditsContextType {
  credits: UserCredits | null;
  history: CreditHistoryItem[];
  historyError: string | null;
  tasks: CreditTask[];
  rules: CreditRule[];
  referralStats: {
    referralCode: string;
    totalInvited: number;
    totalEarned: number;
    inviteeReward: number;
    inviterReward: number;
  } | null;
  isLoading: boolean;
  // Actions
  spendCredits: (amount: number, reason: string) => Promise<boolean>;
  earnCredits: (amount: number, reason: string) => Promise<void>;
  claimDailyLogin: () => Promise<{ success: boolean; credits?: number }>;
  applyReferralCode: (code: string, ipAddress?: string) => Promise<{ success: boolean; message: string }>;
  useReferralCode: (code: string, ipAddress?: string) => Promise<{ success: boolean; message: string }>;
  completeCopyrightRegister: () => Promise<void>;
  completeFirstShare: () => Promise<void>;
  refreshCredits: () => Promise<void>;
  refreshHistory: (page?: number, pageSize?: number) => Promise<void>;
  refreshTasks: () => Promise<void>;
  refreshReferralStats: () => Promise<void>;
  hasDailyLoginToday: () => boolean;
  // Computed
  canSpend: (amount: number) => boolean;
  // Rules helpers
  getRuleAmount: (code: string) => number;
  getCreateMusicCost: () => number;
  getDailySpendLimit: () => number;
  getReferralCodeExpiryDays: () => number;
}

const CreditsContext = createContext<CreditsContextType | undefined>(undefined);

export function CreditsProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [credits, setCredits] = useState<UserCredits | null>(null);
  const [history, setHistory] = useState<CreditHistoryItem[]>([]);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [tasks, setTasks] = useState<CreditTask[]>([]);
  const [rules, setRules] = useState<CreditRule[]>([]);
  const [referralStats, setReferralStats] = useState<{
    referralCode: string;
    totalInvited: number;
    totalEarned: number;
    inviteeReward: number;
    inviterReward: number;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Refresh rules from API (public, no auth required)
  const refreshRules = useCallback(async () => {
    try {
      const data = await creditsApi.getRules();
      const rawRules = Array.isArray(data?.rules) ? data.rules : [];
      setRules(rawRules.filter((r: CreditRule) => r.isActive));
    } catch {
      // Rules API is public; failure shouldn't block the app
    }
  }, []);

  // Rule helpers
  const getRuleAmount = useCallback((code: string): number => {
    const rule = rules.find((r) => r.code === code);
    return rule?.amount ?? 0;
  }, [rules]);

  const getCreateMusicCost = useCallback((): number => {
    return getRuleAmount('create_music') || 1;
  }, [getRuleAmount]);

  const getDailySpendLimit = useCallback((): number => {
    return getRuleAmount('max_daily_spend') || 30;
  }, [getRuleAmount]);

  const getReferralCodeExpiryDays = useCallback((): number => {
    return getRuleAmount('referral_code_expiry_days') || 30;
  }, [getRuleAmount]);

  // Refresh credits from API
  const refreshCredits = useCallback(async () => {
    if (!isAuthenticated) return;

    setIsLoading(true);
    try {
      const data = await creditsApi.getCredits();
      setCredits(data);
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated]);

  // Refresh history from API
  const refreshHistory = useCallback(async (page = 1, pageSize = 20) => {
    if (!isAuthenticated) return;

    try {
      setHistoryError(null);
      const data = await creditsApi.getHistory(page, pageSize);
      setHistory(data.items);
    } catch {
      setHistory([]);
      setHistoryError("灵感值明细加载失败，请确认登录状态后重试");
    }
  }, [isAuthenticated]);

  // Refresh tasks from API
  const refreshTasks = useCallback(async () => {
    if (!isAuthenticated) return;

    try {
      const data = await creditsApi.getTasks();
      const nextTasks = Array.isArray(data) ? data : data.items;
      setTasks(Array.isArray(nextTasks) ? nextTasks : []);
    } catch {
      // Ignore errors
      setTasks([]);
    }
  }, [isAuthenticated]);

  // Refresh referral stats from API
  const refreshReferralStats = useCallback(async () => {
    if (!isAuthenticated) return;

    try {
      const data = await creditsApi.getReferralStats();
      setReferralStats(data);
    } catch {
      // Ignore errors
    }
  }, [isAuthenticated]);

  // Load rules once on mount (public, no auth required)
  useEffect(() => {
    void refreshRules();
  }, [refreshRules]);

  // Fetch credits on auth change, and trigger the real daily-login API once the user session is active.
  useEffect(() => {
    if (!isAuthenticated) {
      setCredits(null);
      setHistory([]);
      setHistoryError(null);
      setTasks([]);
      setReferralStats(null);
      return;
    }

    let cancelled = false;

    const bootstrapCredits = async () => {
      try {
        await creditsApi.claimDailyLogin();
      } catch {
        // Ignore duplicate claim / transient errors; the refresh below will sync the real state.
      }

      if (cancelled) {
        return;
      }

      await Promise.allSettled([
        refreshCredits(),
        refreshTasks(),
        refreshReferralStats(),
      ]);
    };

    void bootstrapCredits();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, refreshCredits, refreshTasks, refreshReferralStats]);

  // Check if can spend credits
  const canSpend = useCallback((amount: number): boolean => {
    if (!credits) return false;
    return credits.totalCredits >= amount;
  }, [credits]);

  // Spend credits (client-side check, actual spending happens via API)
  const spendCredits = useCallback(async (amount: number, reason: string): Promise<boolean> => {
    if (!credits || credits.totalCredits < amount) {
      return false;
    }

    // Note: Actual spending happens server-side during music generation
    // This is just a client-side check and optimistic update
    setCredits(prev => {
      if (!prev) return null;
      return {
        ...prev,
        totalCredits: prev.totalCredits - amount,
        usedToday: prev.usedToday + amount,
      };
    });

    // Refresh to get actual state
    setTimeout(() => refreshCredits(), 500);

    return true;
  }, [credits, refreshCredits]);

  // Earn credits (for client-side optimistic updates)
  const earnCredits = useCallback(async (amount: number, reason: string) => {
    setCredits(prev => {
      if (!prev) return null;
      return {
        ...prev,
        totalCredits: prev.totalCredits + amount,
      };
    });

    // Refresh to get actual state
    setTimeout(() => refreshCredits(), 500);
  }, [refreshCredits]);

  // Claim daily login reward
  const claimDailyLogin = useCallback(async (): Promise<{ success: boolean; credits?: number }> => {
    if (!isAuthenticated) return { success: false };

    try {
      const result = await creditsApi.claimDailyLogin();
      await refreshCredits();
      await refreshTasks();
      return { success: true, credits: result.credits };
    } catch (error) {
      return { success: false };
    }
  }, [isAuthenticated, refreshCredits, refreshTasks]);

  // Apply referral code
  const applyReferralCode = useCallback(async (
    code: string,
    ipAddress?: string
  ): Promise<{ success: boolean; message: string }> => {
    if (!isAuthenticated) return { success: false, message: '未登录' };

    try {
      const result = await creditsApi.applyCode(code, ipAddress);
      await refreshCredits();
      await refreshTasks();
      return { success: true, message: result.message };
    } catch (error: any) {
      return { success: false, message: error.message || '推荐码无效' };
    }
  }, [isAuthenticated, refreshCredits, refreshTasks]);

  // Backward-compatible alias used by older components.
  const useReferralCode = useCallback(
    async (code: string, ipAddress?: string): Promise<{ success: boolean; message: string }> => {
      return applyReferralCode(code, ipAddress);
    },
    [applyReferralCode]
  );

  // Complete copyright registration task
  const completeCopyrightRegister = useCallback(async () => {
    if (!isAuthenticated) return;

    // The actual reward is granted by the backend when copyright is claimed
    // Just refresh to get updated state
    await refreshCredits();
    await refreshTasks();
  }, [isAuthenticated, refreshCredits, refreshTasks]);

  // Complete first share task
  const completeFirstShare = useCallback(async () => {
    if (!isAuthenticated) return;

    // The actual reward is granted by the backend when share is created
    // Just refresh to get updated state
    await refreshCredits();
    await refreshTasks();
  }, [isAuthenticated, refreshCredits, refreshTasks]);

  // Check if daily login already claimed today
  const hasDailyLoginToday = useCallback((): boolean => {
    if (!credits) return false;
    const today = new Date().toISOString().split('T')[0];
    const lastLogin = credits.lastLoginDate;
    return lastLogin === today;
  }, [credits]);

  return (
    <CreditsContext.Provider value={{
      credits,
      history,
      historyError,
      tasks,
      rules,
      referralStats,
      isLoading,
      spendCredits,
      earnCredits,
      claimDailyLogin,
      applyReferralCode,
      useReferralCode,
      completeCopyrightRegister,
      completeFirstShare,
      refreshCredits,
      refreshHistory,
      refreshTasks,
      refreshReferralStats,
      hasDailyLoginToday,
      canSpend,
      getRuleAmount,
      getCreateMusicCost,
      getDailySpendLimit,
      getReferralCodeExpiryDays,
    }}>
      {children}
    </CreditsContext.Provider>
  );
}

export function useCredits() {
  const context = useContext(CreditsContext);
  if (context === undefined) {
    throw new Error('useCredits must be used within a CreditsProvider');
  }
  return context;
}

// Backward compatibility alias
export const useUserCredits = useCredits;
