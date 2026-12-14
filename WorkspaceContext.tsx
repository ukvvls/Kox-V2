import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createSampleFamilyWorkspace } from '../data/sampleData';
import type {
  AppRoute,
  Budget,
  CurrencyCode,
  FamilyMember,
  GoalContribution,
  KoxWorkspaceSnapshot,
  SavingsGoal,
  ThemeMode,
  LanguageCode,
  TimePeriodKey,
  Transaction,
  TransactionType,
} from '../domain/types';
import {
  buildTransactionFxSnapshot,
  convertMinorUsingRates,
  DEFAULT_FX_RATES,
} from '../engine/currency';
import {
  createEmptyWorkspaceSnapshot,
  defaultStorageAdapter,
} from '../storage/StorageAdapter';

function parseHashRoute(): AppRoute {
  if (typeof window === 'undefined') return 'dashboard';
  const raw = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  const valid: AppRoute[] = [
    'dashboard',
    'transactions',
    'budgets',
    'analytics',
    'goals',
    'settings',
  ];
  return (valid as string[]).includes(raw) ? (raw as AppRoute) : 'dashboard';
}

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export interface TransactionInput {
  type: TransactionType;
  original_amount: number;
  original_currency: CurrencyCode;
  categoryId: string;
  memberId: string;
  date: string;
  merchantOrTitle: string;
  notes: string;
}

export interface BudgetInput {
  name: string;
  categoryId: string | 'overall';
  limit_amount: number;
  currency: CurrencyCode;
  memberId: string | 'all';
  month: string;
}

export interface GoalInput {
  title: string;
  target_amount_minor: number;
  currency: CurrencyCode;
  targetDate: string;
  memberId: string | 'all';
}

export interface ContributionInput {
  goalId: string;
  amount_minor: number;
  currency: CurrencyCode;
  memberId: string;
  date: string;
  note: string;
}

interface WorkspaceContextValue {
  isHydrated: boolean;
  workspace: KoxWorkspaceSnapshot;
  route: AppRoute;
  navigate: (nextRoute: AppRoute) => void;
  setTheme: (theme: ThemeMode) => void;
  setLanguage: (language: LanguageCode) => void;
  setGlassIntensity: (intensity: number) => void;
  toggleTheme: () => void;
  setPrimaryCurrency: (currency: CurrencyCode) => void;
  setMemberFilter: (memberId: string | 'all') => void;
  setPeriod: (period: TimePeriodKey) => void;
  startFresh: () => void;
  loadSampleData: () => void;
  clearSampleData: () => void;
  resetAllData: () => Promise<void>;
  importWorkspace: (snapshot: KoxWorkspaceSnapshot) => void;
  // Transactions
  addTransaction: (input: TransactionInput) => Transaction;
  updateTransaction: (id: string, input: TransactionInput) => void;
  deleteTransaction: (id: string) => void;
  // Budgets
  addBudget: (input: BudgetInput) => void;
  updateBudget: (id: string, input: BudgetInput) => void;
  deleteBudget: (id: string) => void;
  // Family Members
  addMember: (name: string, role: string, accentTone: FamilyMember['accentTone']) => void;
  updateMember: (id: string, name: string, role: string, accentTone: FamilyMember['accentTone']) => void;
  deleteMember: (id: string) => { ok: boolean; reason?: string };
  // Savings Goals
  addGoal: (input: GoalInput) => void;
  updateGoal: (id: string, input: GoalInput) => void;
  deleteGoal: (id: string) => void;
  logGoalContribution: (input: ContributionInput) => void;
  deleteGoalContribution: (goalId: string, contributionId: string) => void;
  // FX Rates
  updateFxRates: (ratesPerUsd: Record<CurrencyCode, number>) => void;
  resetFxRatesToDefault: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [workspace, setWorkspace] = useState<KoxWorkspaceSnapshot>(() =>
    createEmptyWorkspaceSnapshot()
  );
  const [route, setRoute] = useState<AppRoute>(() => parseHashRoute());

  // Sync hash navigation so refreshing sub-routes never triggers 404 on GitHub Pages
  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute) => {
    window.location.hash = `#/${nextRoute}`;
    setRoute(nextRoute);
  }, []);

  // Load persisted snapshot on mount
  useEffect(() => {
    let active = true;
    defaultStorageAdapter
      .load()
      .then((loaded) => {
        if (!active) return;
        if (loaded) {
          const defaults = createEmptyWorkspaceSnapshot().preferences;
          setWorkspace({
            ...loaded,
            preferences: { ...defaults, ...loaded.preferences },
          });
        }
      })
      .finally(() => {
        if (active) setIsHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (workspace.preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [workspace.preferences.theme]);

  // Sync document language and text direction.
  useEffect(() => {
    const root = document.documentElement;
    const language = workspace.preferences.language ?? 'ar';
    root.lang = language;
    root.dir = language === 'ar' ? 'rtl' : 'ltr';
  }, [workspace.preferences.language]);

  // Keep glass intensity subtle and bounded; CSS consumes these variables.
  useEffect(() => {
    const root = document.documentElement;
    const intensity = Math.min(100, Math.max(0, workspace.preferences.glassIntensity ?? 68));
    const isDark = workspace.preferences.theme === 'dark';
    const alpha = isDark
      ? 0.42 + (intensity / 100) * 0.24
      : 0.52 + (intensity / 100) * 0.22;
    const blur = 10 + (intensity / 100) * 12;
    root.style.setProperty('--kox-glass-alpha', alpha.toFixed(2));
    root.style.setProperty('--kox-glass-blur', `${Math.round(blur)}px`);
  }, [workspace.preferences.glassIntensity, workspace.preferences.theme]);

  // Persist snapshot whenever workspace mutates after hydration
  const commitWorkspace = useCallback(
    (updater: (prev: KoxWorkspaceSnapshot) => KoxWorkspaceSnapshot) => {
      setWorkspace((prev) => {
        const next = updater(prev);
        void defaultStorageAdapter.save(next);
        return next;
      });
    },
    []
  );

  const setTheme = useCallback(
    (theme: ThemeMode) => {
      commitWorkspace((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, theme },
      }));
    },
    [commitWorkspace]
  );

  const setLanguage = useCallback(
    (language: LanguageCode) => {
      commitWorkspace((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, language },
      }));
    },
    [commitWorkspace]
  );

  const setGlassIntensity = useCallback(
    (glassIntensity: number) => {
      const safeIntensity = Math.min(100, Math.max(0, Math.round(glassIntensity)));
      commitWorkspace((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, glassIntensity: safeIntensity },
      }));
    },
    [commitWorkspace]
  );

  const toggleTheme = useCallback(() => {
    commitWorkspace((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        theme: prev.preferences.theme === 'dark' ? 'light' : 'dark',
      },
    }));
  }, [commitWorkspace]);

  const setPrimaryCurrency = useCallback(
    (primaryCurrency: CurrencyCode) => {
      commitWorkspace((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, primaryCurrency },
      }));
    },
    [commitWorkspace]
  );

  const setMemberFilter = useCallback(
    (activeMemberFilter: string | 'all') => {
      commitWorkspace((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, activeMemberFilter },
      }));
    },
    [commitWorkspace]
  );

  const setPeriod = useCallback(
    (activePeriod: TimePeriodKey) => {
      commitWorkspace((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, activePeriod },
      }));
    },
    [commitWorkspace]
  );

  const startFresh = useCallback(() => {
    commitWorkspace((prev) =>
      createEmptyWorkspaceSnapshot({
        preferences: {
          ...prev.preferences,
          hasCompletedOnboarding: true,
          isSampleDataActive: false,
          activeMemberFilter: 'all',
        },
        fxRates: prev.fxRates,
      })
    );
  }, [commitWorkspace]);

  const loadSampleData = useCallback(() => {
    const currentTheme = workspace.preferences.theme;
    const sample = createSampleFamilyWorkspace();
    sample.preferences.theme = currentTheme;
    setWorkspace(sample);
    void defaultStorageAdapter.save(sample);
  }, [workspace.preferences.theme]);

  const clearSampleData = useCallback(() => {
    commitWorkspace((prev) =>
      createEmptyWorkspaceSnapshot({
        preferences: {
          ...prev.preferences,
          hasCompletedOnboarding: true,
          isSampleDataActive: false,
          activeMemberFilter: 'all',
        },
        fxRates: prev.fxRates,
      })
    );
  }, [commitWorkspace]);

  const resetAllData = useCallback(async () => {
    await defaultStorageAdapter.clear();
    const fresh = createEmptyWorkspaceSnapshot({
      preferences: {
        primaryCurrency: workspace.preferences.primaryCurrency,
        theme: workspace.preferences.theme,
        activeMemberFilter: 'all',
        activePeriod: 'this_month',
        hasCompletedOnboarding: false,
        isSampleDataActive: false,
      },
    });
    setWorkspace(fresh);
  }, [workspace.preferences.primaryCurrency, workspace.preferences.theme]);

  const importWorkspace = useCallback((snapshot: KoxWorkspaceSnapshot) => {
    const normalized: KoxWorkspaceSnapshot = {
      ...snapshot,
      preferences: {
        ...snapshot.preferences,
        hasCompletedOnboarding: true,
      },
    };
    setWorkspace(normalized);
    void defaultStorageAdapter.save(normalized);
  }, []);

  const addTransaction = useCallback(
    (input: TransactionInput): Transaction => {
      const now = new Date().toISOString();
      const fx = buildTransactionFxSnapshot(
        input.original_amount,
        input.original_currency,
        workspace.preferences.primaryCurrency,
        workspace.fxRates.ratesPerUsd
      );
      const created: Transaction = {
        id: makeId('tx'),
        type: input.type,
        original_amount: input.original_amount,
        original_currency: input.original_currency,
        ...fx,
        categoryId: input.categoryId,
        memberId: input.memberId,
        date: input.date,
        merchantOrTitle: input.merchantOrTitle.trim(),
        notes: input.notes.trim(),
        createdAt: now,
        updatedAt: now,
      };
      commitWorkspace((prev) => ({
        ...prev,
        preferences: {
          ...prev.preferences,
          hasCompletedOnboarding: true,
        },
        transactions: [created, ...prev.transactions],
      }));
      return created;
    },
    [
      commitWorkspace,
      workspace.fxRates.ratesPerUsd,
      workspace.preferences.primaryCurrency,
    ]
  );

  const updateTransaction = useCallback(
    (id: string, input: TransactionInput) => {
      commitWorkspace((prev) => {
        const existing = prev.transactions.find((t) => t.id === id);
        if (!existing) return prev;
        const fx = buildTransactionFxSnapshot(
          input.original_amount,
          input.original_currency,
          prev.preferences.primaryCurrency,
          prev.fxRates.ratesPerUsd
        );
        const updated: Transaction = {
          ...existing,
          type: input.type,
          original_amount: input.original_amount,
          original_currency: input.original_currency,
          ...fx,
          categoryId: input.categoryId,
          memberId: input.memberId,
          date: input.date,
          merchantOrTitle: input.merchantOrTitle.trim(),
          notes: input.notes.trim(),
          updatedAt: new Date().toISOString(),
        };
        return {
          ...prev,
          transactions: prev.transactions.map((t) => (t.id === id ? updated : t)),
        };
      });
    },
    [commitWorkspace]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      commitWorkspace((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
      }));
    },
    [commitWorkspace]
  );

  const addBudget = useCallback(
    (input: BudgetInput) => {
      const created: Budget = {
        id: makeId('bdg'),
        name: input.name.trim(),
        categoryId: input.categoryId,
        limit_amount: input.limit_amount,
        currency: input.currency,
        memberId: input.memberId,
        month: input.month,
        createdAt: new Date().toISOString(),
      };
      commitWorkspace((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, hasCompletedOnboarding: true },
        budgets: [created, ...prev.budgets],
      }));
    },
    [commitWorkspace]
  );

  const updateBudget = useCallback(
    (id: string, input: BudgetInput) => {
      commitWorkspace((prev) => ({
        ...prev,
        budgets: prev.budgets.map((b) =>
          b.id === id
            ? {
                ...b,
                name: input.name.trim(),
                categoryId: input.categoryId,
                limit_amount: input.limit_amount,
                currency: input.currency,
                memberId: input.memberId,
                month: input.month,
              }
            : b
        ),
      }));
    },
    [commitWorkspace]
  );

  const deleteBudget = useCallback(
    (id: string) => {
      commitWorkspace((prev) => ({
        ...prev,
        budgets: prev.budgets.filter((b) => b.id !== id),
      }));
    },
    [commitWorkspace]
  );

  const addMember = useCallback(
    (name: string, role: string, accentTone: FamilyMember['accentTone']) => {
      const created: FamilyMember = {
        id: makeId('mem'),
        name: name.trim(),
        role: role.trim() || 'Member',
        accentTone,
        createdAt: new Date().toISOString(),
      };
      commitWorkspace((prev) => ({
        ...prev,
        members: [...prev.members, created],
      }));
    },
    [commitWorkspace]
  );

  const updateMember = useCallback(
    (id: string, name: string, role: string, accentTone: FamilyMember['accentTone']) => {
      commitWorkspace((prev) => ({
        ...prev,
        members: prev.members.map((m) =>
          m.id === id ? { ...m, name: name.trim(), role: role.trim() || 'Member', accentTone } : m
        ),
      }));
    },
    [commitWorkspace]
  );

  const deleteMember = useCallback(
    (id: string): { ok: boolean; reason?: string } => {
      if (workspace.members.length <= 1) {
        return { ok: false, reason: 'At least one household profile is required.' };
      }
      const inUse = workspace.transactions.some((t) => t.memberId === id);
      if (inUse) {
        return {
          ok: false,
          reason: 'Reassign or remove transactions linked to this member before deleting.',
        };
      }
      commitWorkspace((prev) => ({
        ...prev,
        members: prev.members.filter((m) => m.id !== id),
        budgets: prev.budgets.map((b) => (b.memberId === id ? { ...b, memberId: 'all' } : b)),
        preferences: {
          ...prev.preferences,
          activeMemberFilter:
            prev.preferences.activeMemberFilter === id ? 'all' : prev.preferences.activeMemberFilter,
        },
      }));
      return { ok: true };
    },
    [commitWorkspace, workspace.members.length, workspace.transactions]
  );

  const addGoal = useCallback(
    (input: GoalInput) => {
      const created: SavingsGoal = {
        id: makeId('goal'),
        title: input.title.trim(),
        target_amount_minor: input.target_amount_minor,
        currency: input.currency,
        targetDate: input.targetDate,
        memberId: input.memberId,
        contributions: [],
        createdAt: new Date().toISOString(),
      };
      commitWorkspace((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, hasCompletedOnboarding: true },
        goals: [created, ...prev.goals],
      }));
    },
    [commitWorkspace]
  );

  const updateGoal = useCallback(
    (id: string, input: GoalInput) => {
      commitWorkspace((prev) => ({
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === id
            ? {
                ...g,
                title: input.title.trim(),
                target_amount_minor: input.target_amount_minor,
                currency: input.currency,
                targetDate: input.targetDate,
                memberId: input.memberId,
              }
            : g
        ),
      }));
    },
    [commitWorkspace]
  );

  const deleteGoal = useCallback(
    (id: string) => {
      commitWorkspace((prev) => ({
        ...prev,
        goals: prev.goals.filter((g) => g.id !== id),
      }));
    },
    [commitWorkspace]
  );

  const logGoalContribution = useCallback(
    (input: ContributionInput) => {
      commitWorkspace((prev) => {
        const goal = prev.goals.find((g) => g.id === input.goalId);
        if (!goal) return prev;
        const convertedMinor = convertMinorUsingRates(
          input.amount_minor,
          input.currency,
          goal.currency,
          prev.fxRates.ratesPerUsd
        );
        const entry: GoalContribution = {
          id: makeId('gc'),
          amount_minor: input.amount_minor,
          currency: input.currency,
          amount_in_goal_currency_minor: convertedMinor,
          memberId: input.memberId,
          date: input.date,
          note: input.note.trim(),
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          goals: prev.goals.map((g) =>
            g.id === input.goalId
              ? { ...g, contributions: [entry, ...g.contributions] }
              : g
          ),
        };
      });
    },
    [commitWorkspace]
  );

  const deleteGoalContribution = useCallback(
    (goalId: string, contributionId: string) => {
      commitWorkspace((prev) => ({
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === goalId
            ? {
                ...g,
                contributions: g.contributions.filter((c) => c.id !== contributionId),
              }
            : g
        ),
      }));
    },
    [commitWorkspace]
  );

  const updateFxRates = useCallback(
    (ratesPerUsd: Record<CurrencyCode, number>) => {
      commitWorkspace((prev) => ({
        ...prev,
        fxRates: {
          ratesPerUsd: { ...ratesPerUsd, USD: 1 },
          lastUpdatedAt: new Date().toISOString(),
          sourceLabel: 'user-configured',
        },
      }));
    },
    [commitWorkspace]
  );

  const resetFxRatesToDefault = useCallback(() => {
    commitWorkspace((prev) => ({
      ...prev,
      fxRates: {
        ratesPerUsd: { ...DEFAULT_FX_RATES.ratesPerUsd },
        lastUpdatedAt: new Date().toISOString(),
        sourceLabel: 'user-configured',
      },
    }));
  }, [commitWorkspace]);

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      isHydrated,
      workspace,
      route,
      navigate,
      setTheme,
      setLanguage,
      setGlassIntensity,
      toggleTheme,
      setPrimaryCurrency,
      setMemberFilter,
      setPeriod,
      startFresh,
      loadSampleData,
      clearSampleData,
      resetAllData,
      importWorkspace,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addBudget,
      updateBudget,
      deleteBudget,
      addMember,
      updateMember,
      deleteMember,
      addGoal,
      updateGoal,
      deleteGoal,
      logGoalContribution,
      deleteGoalContribution,
      updateFxRates,
      resetFxRatesToDefault,
    }),
    [
      isHydrated,
      workspace,
      route,
      navigate,
      setTheme,
      setLanguage,
      setGlassIntensity,
      toggleTheme,
      setPrimaryCurrency,
      setMemberFilter,
      setPeriod,
      startFresh,
      loadSampleData,
      clearSampleData,
      resetAllData,
      importWorkspace,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addBudget,
      updateBudget,
      deleteBudget,
      addMember,
      updateMember,
      deleteMember,
      addGoal,
      updateGoal,
      deleteGoal,
      logGoalContribution,
      deleteGoalContribution,
      updateFxRates,
      resetFxRatesToDefault,
    ]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used within WorkspaceProvider');
  }
  return ctx;
}
