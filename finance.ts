import { getCategoryLabel } from '../domain/categories';
import type {
  Budget,
  BudgetStatus,
  BudgetThreshold,
  CurrencyCode,
  FxRateConfig,
  SavingsGoal,
  TimePeriodKey,
  Transaction,
} from '../domain/types';
import {
  convertMinorUsingRates,
  getTransactionAmountInCurrency,
} from './currency';

export interface DateRange {
  start: string; // YYYY-MM-DD
  end: string; // YYYY-MM-DD
  label: string;
}

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function toYearMonth(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatDisplayMonth(yearMonth: string): string {
  const [yearStr, monthStr] = yearMonth.split('-');
  const y = Number.parseInt(yearStr, 10);
  const m = Number.parseInt(monthStr, 10);
  if (!Number.isFinite(y) || !Number.isFinite(m)) return yearMonth;
  const date = new Date(y, m - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function resolveTimePeriodRange(
  period: TimePeriodKey,
  referenceDate: Date = new Date()
): DateRange {
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth();

  switch (period) {
    case 'this_month': {
      const start = new Date(year, month, 1);
      const end = new Date(year, month + 1, 0);
      return {
        start: toIsoDate(start),
        end: toIsoDate(end),
        label: start.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
      };
    }
    case 'last_month': {
      const start = new Date(year, month - 1, 1);
      const end = new Date(year, month, 0);
      return {
        start: toIsoDate(start),
        end: toIsoDate(end),
        label: start.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
      };
    }
    case 'last_3_months': {
      const start = new Date(year, month - 2, 1);
      const end = new Date(year, month + 1, 0);
      return {
        start: toIsoDate(start),
        end: toIsoDate(end),
        label: `${start.toLocaleDateString('en-US', { month: 'short' })}–${end.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`,
      };
    }
    case 'ytd': {
      const start = new Date(year, 0, 1);
      const end = new Date(year, month + 1, 0);
      return {
        start: toIsoDate(start),
        end: toIsoDate(end),
        label: `Jan–${end.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`,
      };
    }
    case 'all_time': {
      return {
        start: '0000-01-01',
        end: '9999-12-31',
        label: 'All Recorded History',
      };
    }
  }
}

export function filterTransactionsByScope(
  transactions: Transaction[],
  memberFilter: string | 'all',
  dateRange?: { start: string; end: string }
): Transaction[] {
  return transactions.filter((tx) => {
    if (memberFilter !== 'all' && tx.memberId !== memberFilter) {
      return false;
    }
    if (dateRange) {
      if (tx.date < dateRange.start || tx.date > dateRange.end) {
        return false;
      }
    }
    return true;
  });
}

export interface FinancialSummary {
  /** Cumulative net balance across all dates for selected member scope (in primary currency minor units) */
  cumulativeNetBalanceMinor: number;
  /** Period income in primary currency minor units */
  periodIncomeMinor: number;
  /** Period expenses in primary currency minor units */
  periodExpensesMinor: number;
  /** Period net flow = periodIncomeMinor - periodExpensesMinor */
  periodNetFlowMinor: number;
  /** Percentage 0..100+ or null if income is 0 */
  savingsRatePercent: number | null;
  /** Total budgeted limit for the active month (overall if present, otherwise sum of category budgets) */
  monthlyBudgetLimitMinor: number;
  /** Remaining available budget for the active month */
  availableBudgetMinor: number;
}

export function computeFinancialSummary(params: {
  allTransactions: Transaction[];
  periodTransactions: Transaction[];
  budgets: Budget[];
  activeMonth: string; // YYYY-MM
  memberFilter: string | 'all';
  primaryCurrency: CurrencyCode;
  fxRates: FxRateConfig;
}): FinancialSummary {
  const {
    allTransactions,
    periodTransactions,
    budgets,
    activeMonth,
    memberFilter,
    primaryCurrency,
    fxRates,
  } = params;

  const memberAllTx = filterTransactionsByScope(allTransactions, memberFilter);
  let cumulativeNetBalanceMinor = 0;
  for (const tx of memberAllTx) {
    const amt = getTransactionAmountInCurrency(tx, primaryCurrency, fxRates.ratesPerUsd);
    cumulativeNetBalanceMinor += tx.type === 'income' ? amt : -amt;
  }

  let periodIncomeMinor = 0;
  let periodExpensesMinor = 0;
  for (const tx of periodTransactions) {
    const amt = getTransactionAmountInCurrency(tx, primaryCurrency, fxRates.ratesPerUsd);
    if (tx.type === 'income') {
      periodIncomeMinor += amt;
    } else {
      periodExpensesMinor += amt;
    }
  }

  const periodNetFlowMinor = periodIncomeMinor - periodExpensesMinor;
  const savingsRatePercent =
    periodIncomeMinor > 0
      ? Math.round(((periodIncomeMinor - periodExpensesMinor) / periodIncomeMinor) * 1000) / 10
      : null;

  const statuses = evaluateBudgets({
    budgets,
    transactions: allTransactions,
    month: activeMonth,
    memberFilter,
    primaryCurrency,
    fxRates,
  });

  const overallBudget = statuses.find((s) => s.budget.categoryId === 'overall');
  let monthlyBudgetLimitMinor = 0;
  let availableBudgetMinor = 0;

  if (overallBudget) {
    monthlyBudgetLimitMinor = overallBudget.limitInPrimaryMinor;
    availableBudgetMinor = overallBudget.remainingInPrimaryMinor;
  } else if (statuses.length > 0) {
    for (const st of statuses) {
      monthlyBudgetLimitMinor += st.limitInPrimaryMinor;
      availableBudgetMinor += st.remainingInPrimaryMinor;
    }
  }

  return {
    cumulativeNetBalanceMinor,
    periodIncomeMinor,
    periodExpensesMinor,
    periodNetFlowMinor,
    savingsRatePercent,
    monthlyBudgetLimitMinor,
    availableBudgetMinor,
  };
}

export function getTriggeredThreshold(utilizationPercent: number): BudgetThreshold | null {
  if (utilizationPercent >= 100) return 100;
  if (utilizationPercent >= 90) return 90;
  if (utilizationPercent >= 75) return 75;
  if (utilizationPercent >= 50) return 50;
  return null;
}

export function evaluateBudgets(params: {
  budgets: Budget[];
  transactions: Transaction[];
  month: string; // YYYY-MM
  memberFilter: string | 'all';
  primaryCurrency: CurrencyCode;
  fxRates: FxRateConfig;
}): BudgetStatus[] {
  const { budgets, transactions, month, memberFilter, primaryCurrency, fxRates } = params;

  const scopedBudgets = budgets.filter((b) => {
    if (b.month !== month) return false;
    if (memberFilter !== 'all' && b.memberId !== 'all' && b.memberId !== memberFilter) {
      return false;
    }
    return true;
  });

  return scopedBudgets.map((budget) => {
    const limitInPrimaryMinor = convertMinorUsingRates(
      budget.limit_amount,
      budget.currency,
      primaryCurrency,
      fxRates.ratesPerUsd
    );

    const effectiveMember =
      memberFilter !== 'all' ? memberFilter : budget.memberId;

    let spentInPrimaryMinor = 0;
    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      if (!tx.date.startsWith(month)) continue;
      if (effectiveMember !== 'all' && tx.memberId !== effectiveMember) continue;
      if (budget.categoryId !== 'overall' && tx.categoryId !== budget.categoryId) continue;

      spentInPrimaryMinor += getTransactionAmountInCurrency(
        tx,
        primaryCurrency,
        fxRates.ratesPerUsd
      );
    }

    const remainingInPrimaryMinor = limitInPrimaryMinor - spentInPrimaryMinor;
    const utilizationPercent =
      limitInPrimaryMinor > 0
        ? Math.round((spentInPrimaryMinor / limitInPrimaryMinor) * 1000) / 10
        : 0;

    return {
      budget,
      limitInPrimaryMinor,
      spentInPrimaryMinor,
      remainingInPrimaryMinor,
      utilizationPercent,
      triggeredThreshold: getTriggeredThreshold(utilizationPercent),
    };
  });
}

export interface CategoryBreakdownItem {
  categoryId: string;
  label: string;
  amountMinor: number;
  sharePercent: number;
  count: number;
}

export function computeCategoryBreakdown(params: {
  transactions: Transaction[];
  type: 'expense' | 'income';
  primaryCurrency: CurrencyCode;
  fxRates: FxRateConfig;
}): CategoryBreakdownItem[] {
  const { transactions, type, primaryCurrency, fxRates } = params;
  const map = new Map<string, { amountMinor: number; count: number }>();
  let totalMinor = 0;

  for (const tx of transactions) {
    if (tx.type !== type) continue;
    const amt = getTransactionAmountInCurrency(tx, primaryCurrency, fxRates.ratesPerUsd);
    totalMinor += amt;
    const current = map.get(tx.categoryId) ?? { amountMinor: 0, count: 0 };
    map.set(tx.categoryId, {
      amountMinor: current.amountMinor + amt,
      count: current.count + 1,
    });
  }

  return Array.from(map.entries())
    .map(([categoryId, data]) => ({
      categoryId,
      label: getCategoryLabel(categoryId),
      amountMinor: data.amountMinor,
      sharePercent:
        totalMinor > 0 ? Math.round((data.amountMinor / totalMinor) * 1000) / 10 : 0,
      count: data.count,
    }))
    .sort((a, b) => b.amountMinor - a.amountMinor);
}

export interface CashflowPoint {
  bucket: string;
  label: string;
  incomeMajor: number;
  expenseMajor: number;
  netMajor: number;
  incomeMinor: number;
  expenseMinor: number;
}

export function buildCashflowSeries(params: {
  transactions: Transaction[];
  period: TimePeriodKey;
  primaryCurrency: CurrencyCode;
  fxRates: FxRateConfig;
  referenceDate?: Date;
}): CashflowPoint[] {
  const {
    transactions,
    period,
    primaryCurrency,
    fxRates,
    referenceDate = new Date(),
  } = params;

  const useDailyBuckets = period === 'this_month' || period === 'last_month';
  const buckets = new Map<string, { label: string; incomeMinor: number; expenseMinor: number }>();

  if (useDailyBuckets) {
    const range = resolveTimePeriodRange(period, referenceDate);
    const [sy, sm, sd] = range.start.split('-').map(Number);
    const [ey, em, ed] = range.end.split('-').map(Number);
    const cursor = new Date(sy, sm - 1, sd);
    const endDate = new Date(ey, em - 1, ed);

    while (cursor <= endDate) {
      const iso = toIsoDate(cursor);
      buckets.set(iso, {
        label: cursor.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        incomeMinor: 0,
        expenseMinor: 0,
      });
      cursor.setDate(cursor.getDate() + 1);
    }

    for (const tx of transactions) {
      const existing = buckets.get(tx.date);
      if (!existing) continue;
      const amt = getTransactionAmountInCurrency(tx, primaryCurrency, fxRates.ratesPerUsd);
      if (tx.type === 'income') {
        existing.incomeMinor += amt;
      } else {
        existing.expenseMinor += amt;
      }
    }
  } else {
    // Monthly buckets
    const monthKeys = new Set<string>();
    if (period === 'last_3_months') {
      for (let i = 2; i >= 0; i--) {
        const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - i, 1);
        monthKeys.add(toYearMonth(d));
      }
    } else if (period === 'ytd') {
      for (let m = 0; m <= referenceDate.getMonth(); m++) {
        const d = new Date(referenceDate.getFullYear(), m, 1);
        monthKeys.add(toYearMonth(d));
      }
    }

    for (const tx of transactions) {
      monthKeys.add(tx.date.slice(0, 7));
    }

    const sortedMonths = Array.from(monthKeys).sort();
    for (const ym of sortedMonths) {
      const [y, m] = ym.split('-').map(Number);
      const d = new Date(y, m - 1, 1);
      buckets.set(ym, {
        label: d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
        incomeMinor: 0,
        expenseMinor: 0,
      });
    }

    for (const tx of transactions) {
      const ym = tx.date.slice(0, 7);
      const existing = buckets.get(ym);
      if (!existing) continue;
      const amt = getTransactionAmountInCurrency(tx, primaryCurrency, fxRates.ratesPerUsd);
      if (tx.type === 'income') {
        existing.incomeMinor += amt;
      } else {
        existing.expenseMinor += amt;
      }
    }
  }

  return Array.from(buckets.entries()).map(([bucket, vals]) => ({
    bucket,
    label: vals.label,
    incomeMinor: vals.incomeMinor,
    expenseMinor: vals.expenseMinor,
    incomeMajor: vals.incomeMinor / 100,
    expenseMajor: vals.expenseMinor / 100,
    netMajor: (vals.incomeMinor - vals.expenseMinor) / 100,
  }));
}

export function computeGoalProgress(
  goal: SavingsGoal,
  primaryCurrency: CurrencyCode,
  fxRates: FxRateConfig
): {
  savedInGoalCurrencyMinor: number;
  targetInPrimaryMinor: number;
  savedInPrimaryMinor: number;
  progressPercent: number;
} {
  let savedInGoalCurrencyMinor = 0;
  for (const c of goal.contributions) {
    savedInGoalCurrencyMinor += c.amount_in_goal_currency_minor;
  }

  const targetInPrimaryMinor = convertMinorUsingRates(
    goal.target_amount_minor,
    goal.currency,
    primaryCurrency,
    fxRates.ratesPerUsd
  );
  const savedInPrimaryMinor = convertMinorUsingRates(
    savedInGoalCurrencyMinor,
    goal.currency,
    primaryCurrency,
    fxRates.ratesPerUsd
  );

  const progressPercent =
    goal.target_amount_minor > 0
      ? Math.min(
          100,
          Math.round((savedInGoalCurrencyMinor / goal.target_amount_minor) * 1000) / 10
        )
      : 0;

  return {
    savedInGoalCurrencyMinor,
    targetInPrimaryMinor,
    savedInPrimaryMinor,
    progressPercent,
  };
}
