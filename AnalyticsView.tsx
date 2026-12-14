import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatMinorCurrency, getTransactionAmountInCurrency } from '../engine/currency';
import {
  buildCashflowSeries,
  computeCategoryBreakdown,
  computeFinancialSummary,
  filterTransactionsByScope,
  resolveTimePeriodRange,
  toYearMonth,
} from '../engine/finance';
import { useWorkspace } from '../state/WorkspaceContext';

const CATEGORY_COLORS = [
  '#3b82f6',
  '#8b5cf6',
  '#10b981',
  '#f59e0b',
  '#f43f5e',
  '#06b6d4',
  '#64748b',
];

export function AnalyticsView() {
  const { workspace } = useWorkspace();
  const { primaryCurrency, activeMemberFilter, activePeriod, theme } = workspace.preferences;

  const periodRange = useMemo(() => resolveTimePeriodRange(activePeriod), [activePeriod]);
  const periodTransactions = useMemo(
    () => filterTransactionsByScope(workspace.transactions, activeMemberFilter, periodRange),
    [workspace.transactions, activeMemberFilter, periodRange]
  );

  const summary = useMemo(
    () =>
      computeFinancialSummary({
        allTransactions: workspace.transactions,
        periodTransactions,
        budgets: workspace.budgets,
        activeMonth: toYearMonth(new Date()),
        memberFilter: activeMemberFilter,
        primaryCurrency,
        fxRates: workspace.fxRates,
      }),
    [
      workspace.transactions,
      periodTransactions,
      workspace.budgets,
      activeMemberFilter,
      primaryCurrency,
      workspace.fxRates,
    ]
  );

  const comparisonSeries = useMemo(
    () =>
      buildCashflowSeries({
        transactions: periodTransactions,
        period: activePeriod,
        primaryCurrency,
        fxRates: workspace.fxRates,
      }),
    [periodTransactions, activePeriod, primaryCurrency, workspace.fxRates]
  );

  const expenseBreakdown = useMemo(
    () =>
      computeCategoryBreakdown({
        transactions: periodTransactions,
        type: 'expense',
        primaryCurrency,
        fxRates: workspace.fxRates,
      }),
    [periodTransactions, primaryCurrency, workspace.fxRates]
  );

  const memberBreakdown = useMemo(() => {
    const map = new Map<string, { incomeMinor: number; expenseMinor: number; count: number }>();
    for (const m of workspace.members) {
      map.set(m.id, { incomeMinor: 0, expenseMinor: 0, count: 0 });
    }
    for (const tx of periodTransactions) {
      const bucket = map.get(tx.memberId) ?? { incomeMinor: 0, expenseMinor: 0, count: 0 };
      const amt = getTransactionAmountInCurrency(tx, primaryCurrency, workspace.fxRates.ratesPerUsd);
      if (tx.type === 'income') bucket.incomeMinor += amt;
      else bucket.expenseMinor += amt;
      bucket.count += 1;
      map.set(tx.memberId, bucket);
    }
    return workspace.members.map((m) => {
      const data = map.get(m.id) ?? { incomeMinor: 0, expenseMinor: 0, count: 0 };
      return {
        member: m,
        ...data,
        netMinor: data.incomeMinor - data.expenseMinor,
      };
    });
  }, [workspace.members, periodTransactions, primaryCurrency, workspace.fxRates.ratesPerUsd]);

  const activeScopeName =
    activeMemberFilter === 'all'
      ? 'Whole Household'
      : workspace.members.find((m) => m.id === activeMemberFilter)?.name ?? 'Member';

  const chartAxisColor = theme === 'dark' ? '#94a3b8' : '#64748b';
  const chartGridColor =
    theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.07)';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
          Financial Analytics
        </h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          {periodRange.label} · {activeScopeName} · {primaryCurrency}
        </p>
      </div>

      {/* Period Summary Strip */}
      <section className="kox-panel rounded-2xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-white/[0.08]">
        <div className="p-5 sm:p-6">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Period Income · {periodRange.label}
          </p>
          <p className="mt-2 text-2xl font-numeric tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
            {formatMinorCurrency(summary.periodIncomeMinor, primaryCurrency)}
          </p>
        </div>
        <div className="p-5 sm:p-6">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Period Expenses · {periodRange.label}
          </p>
          <p className="mt-2 text-2xl font-numeric tabular-nums font-semibold text-rose-600 dark:text-rose-400">
            {formatMinorCurrency(summary.periodExpensesMinor, primaryCurrency)}
          </p>
        </div>
        <div className="p-5 sm:p-6">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Savings Rate · {periodRange.label}
          </p>
          <p className="mt-2 text-2xl font-numeric tabular-nums font-semibold text-slate-950 dark:text-white">
            {summary.savingsRatePercent !== null
              ? `${summary.savingsRatePercent.toFixed(1)}%`
              : '—'}
          </p>
        </div>
      </section>

      {/* Income vs Expense Comparison Bar Chart */}
      <section className="kox-panel rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Income vs. Expense Comparison
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {periodRange.label} · {activeScopeName}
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
          <div className="h-64 flex items-center justify-center border border-dashed border-slate-200 dark:border-white/10 rounded-xl text-xs text-slate-500 dark:text-slate-400">
            No transactions recorded in {periodRange.label}.
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: chartAxisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={18}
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
                <Bar dataKey="incomeMajor" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="expenseMajor" fill="#f43f5e" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Category Breakdown & Family Member Ledger Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 kox-panel rounded-2xl p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Expense Category Breakdown
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {periodRange.label} · Ranked by share of spend
            </p>
          </div>

          {expenseBreakdown.length === 0 ? (
            <div className="h-48 flex items-center justify-center border border-dashed border-slate-200 dark:border-white/10 rounded-xl text-xs text-slate-500 dark:text-slate-400">
              No expense entries in {periodRange.label}.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={expenseBreakdown.slice(0, 7).map((item) => ({
                      ...item,
                      amountMajor: item.amountMinor / 100,
                    }))}
                    layout="vertical"
                    margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fill: chartAxisColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: number) =>
                        new Intl.NumberFormat('en-US', {
                          notation: 'compact',
                          maximumFractionDigits: 1,
                        }).format(v)
                      }
                    />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={130}
                      tick={{ fill: chartAxisColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const row = payload[0]?.payload as
                          | { label: string; amountMinor: number; sharePercent: number }
                          | undefined;
                        if (!row) return null;
                        return (
                          <div className="kox-panel kox-floating-elevation rounded-xl px-3 py-2 text-xs font-numeric tabular-nums">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {row.label}
                            </p>
                            <p className="mt-1 text-slate-600 dark:text-slate-300">
                              {formatMinorCurrency(row.amountMinor, primaryCurrency)} ({row.sharePercent.toFixed(1)}%)
                            </p>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="amountMajor" radius={[0, 4, 4, 0]} maxBarSize={20}>
                      {expenseBreakdown.slice(0, 7).map((entry, idx) => (
                        <Cell
                          key={entry.categoryId}
                          fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="divide-y divide-slate-200/80 dark:divide-white/[0.06] border-t border-slate-200 dark:border-white/[0.08]">
                {expenseBreakdown.map((item) => (
                  <div
                    key={item.categoryId}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {item.label}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {' · '}
                        {item.count} {item.count === 1 ? 'entry' : 'entries'}
                      </span>
                    </div>
                    <div className="font-numeric tabular-nums text-right shrink-0">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {formatMinorCurrency(item.amountMinor, primaryCurrency)}
                      </span>
                      <span className="ml-2 text-slate-500 dark:text-slate-400">
                        {item.sharePercent.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Family Member Breakdown */}
        <section className="lg:col-span-5 kox-panel rounded-2xl p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Household Member Breakdown
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {periodRange.label} · Income & spending by member
            </p>
          </div>

          <div className="divide-y divide-slate-200/80 dark:divide-white/[0.06]">
            {memberBreakdown.map(({ member, incomeMinor, expenseMinor, netMinor, count }) => (
              <div key={member.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {member.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {member.role} · {count} {count === 1 ? 'entry' : 'entries'}
                    </p>
                  </div>
                  <p
                    className={`text-sm font-numeric tabular-nums font-semibold ${
                      netMinor >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {formatMinorCurrency(netMinor, primaryCurrency, { showSign: true })}
                  </p>
                </div>
                <div className="mt-2 flex items-center justify-between text-xs font-numeric tabular-nums text-slate-600 dark:text-slate-400">
                  <span>In: {formatMinorCurrency(incomeMinor, primaryCurrency)}</span>
                  <span>Out: {formatMinorCurrency(expenseMinor, primaryCurrency)}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
