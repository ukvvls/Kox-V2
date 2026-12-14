import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  ArrowDownRight,
  Pencil,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getCategoryLabel } from '../domain/categories';
import type { BudgetStatus, Transaction } from '../domain/types';
import { formatMinorCurrency, getTransactionAmountInCurrency } from '../engine/currency';
import {
  buildCashflowSeries,
  computeFinancialSummary,
  computeGoalProgress,
  evaluateBudgets,
  filterTransactionsByScope,
  formatDisplayMonth,
  resolveTimePeriodRange,
  toYearMonth,
} from '../engine/finance';
import { useWorkspace } from '../state/WorkspaceContext';

interface DashboardViewProps {
  onAddTransaction: () => void;
  onEditTransaction: (tx: Transaction) => void;
}

function thresholdLabel(status: BudgetStatus): string {
  switch (status.triggeredThreshold) {
    case 100:
      return '100% Exceeded';
    case 90:
      return '90% Critical';
    case 75:
      return '75% Warning';
    case 50:
      return '50% Reached';
    default:
      return 'On Track';
  }
}

export function DashboardView({
  onAddTransaction,
  onEditTransaction,
}: DashboardViewProps) {
  const { workspace, navigate } = useWorkspace();
  const {
    primaryCurrency,
    activeMemberFilter,
    activePeriod,
    theme,
  } = workspace.preferences;

  const currentMonth = toYearMonth(new Date());
  const periodRange = useMemo(
    () => resolveTimePeriodRange(activePeriod),
    [activePeriod]
  );

  const periodTransactions = useMemo(
    () =>
      filterTransactionsByScope(
        workspace.transactions,
        activeMemberFilter,
        periodRange
      ),
    [workspace.transactions, activeMemberFilter, periodRange]
  );

  const summary = useMemo(
    () =>
      computeFinancialSummary({
        allTransactions: workspace.transactions,
        periodTransactions,
        budgets: workspace.budgets,
        activeMonth: currentMonth,
        memberFilter: activeMemberFilter,
        primaryCurrency,
        fxRates: workspace.fxRates,
      }),
    [
      workspace.transactions,
      periodTransactions,
      workspace.budgets,
      currentMonth,
      activeMemberFilter,
      primaryCurrency,
      workspace.fxRates,
    ]
  );

  const budgetStatuses = useMemo(
    () =>
      evaluateBudgets({
        budgets: workspace.budgets,
        transactions: workspace.transactions,
        month: currentMonth,
        memberFilter: activeMemberFilter,
        primaryCurrency,
        fxRates: workspace.fxRates,
      }),
    [
      workspace.budgets,
      workspace.transactions,
      currentMonth,
      activeMemberFilter,
      primaryCurrency,
      workspace.fxRates,
    ]
  );

  const activeAlerts = useMemo(
    () =>
      budgetStatuses
        .filter((s) => s.triggeredThreshold !== null)
        .sort((a, b) => b.utilizationPercent - a.utilizationPercent),
    [budgetStatuses]
  );

  const chartSeries = useMemo(
    () =>
      buildCashflowSeries({
        transactions: periodTransactions,
        period: activePeriod,
        primaryCurrency,
        fxRates: workspace.fxRates,
      }),
    [periodTransactions, activePeriod, primaryCurrency, workspace.fxRates]
  );

  const recentTransactions = useMemo(() => {
    return [...periodTransactions]
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
      .slice(0, 6);
  }, [periodTransactions]);

  const memberNameById = useMemo(
    () => new Map(workspace.members.map((m) => [m.id, m.name])),
    [workspace.members]
  );

  const activeScopeName =
    activeMemberFilter === 'all'
      ? 'Whole Household'
      : memberNameById.get(activeMemberFilter) ?? 'Member';

  const chartAxisColor = theme === 'dark' ? '#94a3b8' : '#64748b';
  const chartGridColor =
    theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.07)';

  return (
    <div className="space-y-6">
      {/* Dominant Focal Anchor + Proportional Secondary Metrics */}
      <section className="kox-panel rounded-2xl overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Primary Hero: Total Net Balance */}
          <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-white/[0.08]">
            <div>
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>Total Net Balance · {activeScopeName}</span>
                <span className="font-numeric tabular-nums">{primaryCurrency}</span>
              </div>

              <p className="mt-3 font-numeric tabular-nums text-3xl sm:text-4xl lg:text-[2.6rem] font-semibold tracking-tight text-slate-950 dark:text-white leading-none">
                {formatMinorCurrency(summary.cumulativeNetBalanceMinor, primaryCurrency)}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                <span className="text-slate-500 dark:text-slate-400">
                  Net flow ({periodRange.label}):
                </span>
                <span
                  className={`inline-flex items-center gap-0.5 font-numeric tabular-nums font-semibold ${
                    summary.periodNetFlowMinor >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {summary.periodNetFlowMinor >= 0 ? (
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  ) : (
                    <ArrowDownRight className="h-3.5 w-3.5" />
                  )}
                  {formatMinorCurrency(summary.periodNetFlowMinor, primaryCurrency, {
                    showSign: true,
                  })}
                </span>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-200/80 dark:border-white/[0.06] flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>
                FX: User-configured rates ·{' '}
                {new Date(workspace.fxRates.lastUpdatedAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                })}
              </span>
              <button
                type="button"
                onClick={() => navigate('settings')}
                className="font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Rates
              </button>
            </div>
          </div>

          {/* Secondary Proportional Metrics Grid (no cloned colored icon boxes) */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-white/[0.08]">
            <div className="divide-y divide-slate-200 dark:divide-white/[0.08]">
              <div className="p-5 sm:p-6">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Total Income</span>
                  <span>{periodRange.label}</span>
                </div>
                <p className="mt-2 font-numeric tabular-nums text-2xl font-semibold text-emerald-600 dark:text-emerald-400">
                  {formatMinorCurrency(summary.periodIncomeMinor, primaryCurrency)}
                </p>
              </div>

              <div className="p-5 sm:p-6">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Available Budget</span>
                  <span>{formatDisplayMonth(currentMonth)}</span>
                </div>
                {summary.monthlyBudgetLimitMinor > 0 ? (
                  <div className="mt-2">
                    <p
                      className={`font-numeric tabular-nums text-2xl font-semibold ${
                        summary.availableBudgetMinor >= 0
                          ? 'text-slate-950 dark:text-slate-100'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {formatMinorCurrency(summary.availableBudgetMinor, primaryCurrency)}
                    </p>
                    <p className="mt-1 text-xs font-numeric tabular-nums text-slate-500 dark:text-slate-400">
                      of {formatMinorCurrency(summary.monthlyBudgetLimitMinor, primaryCurrency)} cap
                    </p>
                  </div>
                ) : (
                  <div className="mt-2">
                    <p className="text-sm text-slate-500 dark:text-slate-400">No monthly budget set</p>
                    <button
                      type="button"
                      onClick={() => navigate('budgets')}
                      className="mt-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Configure budget
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-white/[0.08]">
              <div className="p-5 sm:p-6">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Total Expenses</span>
                  <span>{periodRange.label}</span>
                </div>
                <p className="mt-2 font-numeric tabular-nums text-2xl font-semibold text-rose-600 dark:text-rose-400">
                  {formatMinorCurrency(summary.periodExpensesMinor, primaryCurrency)}
                </p>
              </div>

              <div className="p-5 sm:p-6">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Savings Rate</span>
                  <span>{periodRange.label}</span>
                </div>
                <p className="mt-2 font-numeric tabular-nums text-2xl font-semibold text-slate-950 dark:text-slate-100">
                  {summary.savingsRatePercent !== null
                    ? `${summary.savingsRatePercent.toFixed(1)}%`
                    : '—'}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {summary.savingsRatePercent !== null
                    ? summary.savingsRatePercent >= 20
                      ? 'Healthy surplus retention'
                      : summary.savingsRatePercent >= 0
                      ? 'Positive net retention'
                      : 'Expenses exceed income'
                    : 'Log income to compute rate'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Active Budget Threshold Alerts (50%, 75%, 90%, 100%) */}
      {activeAlerts.length > 0 && (
        <section aria-label="Active budget alerts" className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Budget Threshold Alerts · {formatDisplayMonth(currentMonth)}
            </h2>
            <button
              type="button"
              onClick={() => navigate('budgets')}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Manage budgets
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activeAlerts.slice(0, 4).map((status) => {
              const isSevere =
                status.triggeredThreshold === 100 || status.triggeredThreshold === 90;
              return (
                <div
                  key={status.budget.id}
                  className={`rounded-xl border p-4 flex items-start justify-between gap-3 ${
                    isSevere
                      ? 'border-rose-500/30 bg-rose-500/[0.06] dark:bg-rose-500/[0.08]'
                      : 'border-amber-500/30 bg-amber-500/[0.06] dark:bg-amber-500/[0.08]'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <AlertTriangle
                      className={`h-4 w-4 mt-0.5 shrink-0 ${
                        isSevere
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {status.budget.name}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 font-numeric tabular-nums">
                        {formatMinorCurrency(status.spentInPrimaryMinor, primaryCurrency)} of{' '}
                        {formatMinorCurrency(status.limitInPrimaryMinor, primaryCurrency)} ·{' '}
                        {status.remainingInPrimaryMinor >= 0
                          ? `${formatMinorCurrency(status.remainingInPrimaryMinor, primaryCurrency)} left`
                          : `${formatMinorCurrency(Math.abs(status.remainingInPrimaryMinor), primaryCurrency)} over`}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`text-xs font-semibold font-numeric tabular-nums ${
                        isSevere
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {status.utilizationPercent.toFixed(1)}%
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      {thresholdLabel(status)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Cashflow Trend Chart + Savings Goals Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 kox-panel rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Cashflow & Spending Trend
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {periodRange.label} · {activeScopeName} · {primaryCurrency}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-emerald-500" />
                Income
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-rose-500" />
                Expenses
              </span>
            </div>
          </div>

          {periodTransactions.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-slate-200 dark:border-white/10 rounded-xl p-6">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No transactions in {periodRange.label}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Record an entry or switch the active time period above to visualize cashflow.
              </p>
              <button
                type="button"
                onClick={onAddTransaction}
                className="mt-4 rounded-lg bg-blue-600 hover:bg-blue-500 px-3.5 py-1.5 text-xs font-medium text-white transition-colors cursor-pointer"
              >
                Add Transaction
              </button>
            </div>
          ) : (
            <div className="kox-chart-frame" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="koxIncomeGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="koxExpenseGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: chartAxisColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={20}
                  />
                  <YAxis
                    tick={{ fill: chartAxisColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={58}
                    tickFormatter={(v: number) =>
                      new Intl.NumberFormat('en-US', {
                        notation: 'compact',
                        maximumFractionDigits: 1,
                      }).format(v)
                    }
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const pt = payload[0]?.payload as
                        | { incomeMinor: number; expenseMinor: number }
                        | undefined;
                      if (!pt) return null;
                      return (
                        <div className="kox-panel kox-floating-elevation rounded-xl px-3.5 py-2.5 text-xs">
                          <p className="font-semibold text-slate-900 dark:text-slate-100 mb-1.5">
                            {label}
                          </p>
                          <div className="space-y-1 font-numeric tabular-nums">
                            <p className="text-emerald-600 dark:text-emerald-400">
                              Income: {formatMinorCurrency(pt.incomeMinor, primaryCurrency)}
                            </p>
                            <p className="text-rose-600 dark:text-rose-400">
                              Expenses: {formatMinorCurrency(pt.expenseMinor, primaryCurrency)}
                            </p>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="incomeMajor"
                    stroke="#10b981"
                    strokeWidth={2}
                    fill="url(#koxIncomeGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="expenseMajor"
                    stroke="#f43f5e"
                    strokeWidth={2}
                    fill="url(#koxExpenseGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Savings Overview */}
        <section className="lg:col-span-4 kox-panel rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Savings Overview
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Active household goals
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('goals')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                All goals
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {workspace.goals.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-white/10 p-5 text-center">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No savings goals created yet.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('goals')}
                  className="mt-3 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Create a goal
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {workspace.goals.slice(0, 3).map((goal) => {
                  const prog = computeGoalProgress(goal, primaryCurrency, workspace.fxRates);
                  return (
                    <div
                      key={goal.id}
                      className="pb-4 border-b last:border-b-0 last:pb-0 border-slate-200/80 dark:border-white/[0.06]"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {goal.title}
                        </p>
                        <span className="text-xs font-numeric tabular-nums font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                          {prog.progressPercent.toFixed(1)}%
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                          style={{ width: `${Math.min(100, prog.progressPercent)}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-xs font-numeric tabular-nums text-slate-500 dark:text-slate-400">
                        {formatMinorCurrency(prog.savedInGoalCurrencyMinor, goal.currency)} /{' '}
                        {formatMinorCurrency(goal.target_amount_minor, goal.currency)}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200/80 dark:border-white/[0.06] flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{workspace.members.length} family profiles</span>
            <button
              type="button"
              onClick={() => navigate('analytics')}
              className="font-medium text-slate-700 dark:text-slate-200 hover:underline cursor-pointer"
            >
              View analytics
            </button>
          </div>
        </section>
      </div>

      {/* Recent Transactions */}
      <section className="kox-panel rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 sm:px-6 border-b border-slate-200 dark:border-white/[0.08]">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Recent Transactions
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {periodRange.label} · {activeScopeName}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('transactions')}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
          >
            Full ledger
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No transactions recorded for {periodRange.label}.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200/80 dark:divide-white/[0.06]">
            {recentTransactions.map((tx) => {
              const displayAmount = getTransactionAmountInCurrency(
                tx,
                primaryCurrency,
                workspace.fxRates.ratesPerUsd
              );
              const memberName = memberNameById.get(tx.memberId) ?? 'Member';
              const isForeign = tx.original_currency !== primaryCurrency;

              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-4 px-5 py-3.5 sm:px-6 hover:bg-slate-50/70 dark:hover:bg-white/[0.02] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {tx.merchantOrTitle}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                      <span>{getCategoryLabel(tx.categoryId)}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="text-violet-600 dark:text-violet-400">{memberName}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-numeric tabular-nums">{tx.date}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <p
                        dir="ltr"
                        className={`text-sm font-numeric tabular-nums font-semibold ${
                          tx.type === 'income'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatMinorCurrency(displayAmount, primaryCurrency)}
                      </p>
                      {isForeign && (
                        <p className="text-[11px] font-numeric tabular-nums text-slate-500 dark:text-slate-400">
                          {formatMinorCurrency(tx.original_amount, tx.original_currency)}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      aria-label={`Edit ${tx.merchantOrTitle}`}
                      className="rounded-md p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
