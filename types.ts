export type CurrencyCode = 'EGP' | 'USD' | 'EUR' | 'SAR' | 'AED' | 'GBP';

export const SUPPORTED_CURRENCIES: readonly CurrencyCode[] = [
  'EGP',
  'USD',
  'EUR',
  'SAR',
  'AED',
  'GBP',
] as const;

export type TransactionType = 'income' | 'expense';

export type BudgetThreshold = 50 | 75 | 90 | 100;

export type ThemeMode = 'dark' | 'light';
export type LanguageCode = 'ar' | 'en';

export type AppRoute =
  | 'dashboard'
  | 'transactions'
  | 'budgets'
  | 'analytics'
  | 'goals'
  | 'settings';

export type TimePeriodKey =
  | 'this_month'
  | 'last_month'
  | 'last_3_months'
  | 'ytd'
  | 'all_time';

export interface FamilyMember {
  id: string;
  name: string;
  role: string;
  accentTone: 'violet' | 'blue' | 'emerald' | 'amber' | 'rose' | 'slate';
  createdAt: string;
}

/**
 * Rates are stored as units per 1 USD (base anchor).
 * Example: EGP = 49.50 means 1 USD = 49.50 EGP.
 * All monetary conversions convert via BigInt scaled fixed-point math.
 */
export interface FxRateConfig {
  ratesPerUsd: Record<CurrencyCode, number>;
  lastUpdatedAt: string;
  sourceLabel: 'user-configured';
}

export interface Transaction {
  id: string;
  type: TransactionType;
  /** Integer minor units (piastres / cents) in original_currency */
  original_amount: number;
  original_currency: CurrencyCode;
  /** Primary currency active when transaction was recorded */
  snapshot_target_currency: CurrencyCode;
  /**
   * Immutable exchange rate snapshot from original_currency -> snapshot_target_currency
   * captured at record creation/edit time.
   */
  exchange_rate_snapshot: number;
  /** Integer minor units in snapshot_target_currency using exchange_rate_snapshot */
  snapshot_converted_amount: number;
  /** Snapshot of all rates per USD at creation time for cross-currency consistency */
  rates_per_usd_snapshot: Record<CurrencyCode, number>;
  categoryId: string;
  memberId: string;
  date: string; // YYYY-MM-DD
  merchantOrTitle: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Budget {
  id: string;
  name: string;
  /** 'overall' applies to all expense categories in the month; otherwise a specific expense categoryId */
  categoryId: string | 'overall';
  /** Integer minor units in budget currency */
  limit_amount: number;
  currency: CurrencyCode;
  /** 'all' for household-wide budget, or a specific FamilyMember.id */
  memberId: string | 'all';
  month: string; // YYYY-MM
  createdAt: string;
}

export interface BudgetStatus {
  budget: Budget;
  limitInPrimaryMinor: number;
  spentInPrimaryMinor: number;
  remainingInPrimaryMinor: number;
  utilizationPercent: number; // integer or 1-decimal exact percentage
  triggeredThreshold: BudgetThreshold | null;
}

export interface GoalContribution {
  id: string;
  amount_minor: number;
  currency: CurrencyCode;
  amount_in_goal_currency_minor: number;
  memberId: string;
  date: string; // YYYY-MM-DD
  note: string;
  createdAt: string;
}

export interface SavingsGoal {
  id: string;
  title: string;
  target_amount_minor: number;
  currency: CurrencyCode;
  targetDate: string; // YYYY-MM-DD
  memberId: string | 'all';
  contributions: GoalContribution[];
  createdAt: string;
}

export interface AppPreferences {
  primaryCurrency: CurrencyCode;
  theme: ThemeMode;
  language: LanguageCode;
  glassIntensity: number;
  activeMemberFilter: string | 'all';
  activePeriod: TimePeriodKey;
  hasCompletedOnboarding: boolean;
  isSampleDataActive: boolean;
}

export interface KoxWorkspaceSnapshot {
  schemaVersion: 1;
  updatedAt: string;
  preferences: AppPreferences;
  fxRates: FxRateConfig;
  members: FamilyMember[];
  transactions: Transaction[];
  budgets: Budget[];
  goals: SavingsGoal[];
}
