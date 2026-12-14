import React, { useMemo, useState } from 'react';
import { AlertTriangle, Pencil, Plus, Trash2, X } from 'lucide-react';
import { EXPENSE_CATEGORIES, getCategoryLabel } from '../domain/categories';
import { SUPPORTED_CURRENCIES, type Budget, type CurrencyCode } from '../domain/types';
import {
  formatMinorCurrency,
  minorToMajorInputString,
  parseMajorToMinor,
} from '../engine/currency';
import { evaluateBudgets, formatDisplayMonth, toYearMonth } from '../engine/finance';
import { useWorkspace } from '../state/WorkspaceContext';

export function BudgetsView() {
  const { workspace, addBudget, updateBudget, deleteBudget } = useWorkspace();
  const { primaryCurrency, activeMemberFilter } = workspace.preferences;

  const [selectedMonth, setSelectedMonth] = useState<string>(() => toYearMonth(new Date()));
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState<string>('overall');
  const [limitInput, setLimitInput] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(primaryCurrency);
  const [memberId, setMemberId] = useState<string>('all');
  const [formError, setFormError] = useState<string | null>(null);

  const memberNameById = useMemo(
    () => new Map(workspace.members.map((m) => [m.id, m.name])),
    [workspace.members]
  );

  const statuses = useMemo(
    () =>
      evaluateBudgets({
        budgets: workspace.budgets,
        transactions: workspace.transactions,
        month: selectedMonth,
        memberFilter: activeMemberFilter,
        primaryCurrency,
        fxRates: workspace.fxRates,
      }),
    [
      workspace.budgets,
      workspace.transactions,
      selectedMonth,
      activeMemberFilter,
      primaryCurrency,
      workspace.fxRates,
    ]
  );

  const triggeredAlerts = useMemo(
    () =>
      statuses
        .filter((s) => s.triggeredThreshold !== null)
        .sort((a, b) => b.utilizationPercent - a.utilizationPercent),
    [statuses]
  );

  const openCreate = () => {
    setEditingBudget(null);
    setName('');
    setCategoryId('overall');
    setLimitInput('');
    setCurrency(primaryCurrency);
    setMemberId(activeMemberFilter);
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEdit = (budget: Budget) => {
    setEditingBudget(budget);
    setName(budget.name);
    setCategoryId(budget.categoryId);
    setLimitInput(minorToMajorInputString(budget.limit_amount));
    setCurrency(budget.currency);
    setMemberId(budget.memberId);
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const limitMinor = parseMajorToMinor(limitInput);
    if (!Number.isFinite(limitMinor) || limitMinor <= 0) {
      setFormError('Enter a valid positive budget limit.');
      return;
    }
    const resolvedName =
      name.trim() ||
      (categoryId === 'overall' ? 'Monthly Household Cap' : getCategoryLabel(categoryId));

    const payload = {
      name: resolvedName,
      categoryId,
      limit_amount: limitMinor,
      currency,
      memberId,
      month: selectedMonth,
    };

    if (editingBudget) {
      updateBudget(editingBudget.id, payload);
    } else {
      addBudget(payload);
    }
    setIsFormOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
            Budgets & Threshold Alerts
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Automatic threshold alerts trigger at 50%, 75%, 90%, and 100% utilization.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <input
            type="month"
            aria-label="Budget month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11171D] px-3 py-2 text-xs sm:text-sm font-numeric tabular-nums text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs sm:text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            New Budget
          </button>
        </div>
      </div>

      {/* Automatic 50 / 75 / 90 / 100% Alert Banner */}
      {triggeredAlerts.length > 0 && (
        <section className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.06] dark:bg-amber-500/[0.08] p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {triggeredAlerts.length} active threshold alert
                {triggeredAlerts.length > 1 ? 's' : ''} for {formatDisplayMonth(selectedMonth)}
              </p>
              <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
                {triggeredAlerts.map((st) => (
                  <li key={st.budget.id} className="font-numeric tabular-nums">
                    <span className="font-semibold">{st.budget.name}</span> reached{' '}
                    <span
                      className={
                        st.triggeredThreshold && st.triggeredThreshold >= 90
                          ? 'font-semibold text-rose-600 dark:text-rose-400'
                          : 'font-semibold text-amber-700 dark:text-amber-300'
                      }
                    >
                      {st.utilizationPercent.toFixed(1)}% ({st.triggeredThreshold}% threshold)
                    </span>
                    {' · '}
                    {st.remainingInPrimaryMinor >= 0
                      ? `${formatMinorCurrency(st.remainingInPrimaryMinor, primaryCurrency)} remaining`
                      : `${formatMinorCurrency(Math.abs(st.remainingInPrimaryMinor), primaryCurrency)} over cap`}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Budget Cards Grid */}
      {statuses.length === 0 ? (
        <div className="kox-panel rounded-2xl p-10 text-center">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No budgets configured for {formatDisplayMonth(selectedMonth)}.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Create an overall monthly household cap or category-specific spending limits.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-medium text-white transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Create Budget
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {statuses.map((st) => {
            const pct = st.utilizationPercent;
            const barWidth = Math.min(100, Math.max(0, pct));
            const toneClass =
              pct >= 90
                ? 'bg-rose-500'
                : pct >= 75
                ? 'bg-amber-500'
                : pct >= 50
                ? 'bg-blue-500'
                : 'bg-emerald-500';
            const statusText =
              st.triggeredThreshold === 100
                ? '100% Exceeded'
                : st.triggeredThreshold === 90
                ? '90% Critical'
                : st.triggeredThreshold === 75
                ? '75% Warning'
                : st.triggeredThreshold === 50
                ? '50% Threshold'
                : 'Within Budget';
            const memberLabel =
              st.budget.memberId === 'all'
                ? 'Household'
                : memberNameById.get(st.budget.memberId) ?? 'Member';

            return (
              <div key={st.budget.id} className="kox-panel rounded-2xl p-5 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {st.budget.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span>{getCategoryLabel(st.budget.categoryId)}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="text-violet-600 dark:text-violet-400">{memberLabel}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{statusText}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(st.budget)}
                      aria-label={`Edit ${st.budget.name}`}
                      className="rounded-md p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteBudget(st.budget.id)}
                      aria-label={`Delete ${st.budget.name}`}
                      className="rounded-md p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Progress Bar with 50/75/90% markers */}
                <div className="mt-5">
                  <div className="relative h-2.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${toneClass}`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                  <div className="mt-2.5 flex items-baseline justify-between gap-2 text-xs font-numeric tabular-nums">
                    <span className="text-slate-700 dark:text-slate-300">
                      Spent{' '}
                      <strong className="font-semibold text-slate-950 dark:text-white">
                        {formatMinorCurrency(st.spentInPrimaryMinor, primaryCurrency)}
                      </strong>{' '}
                      of {formatMinorCurrency(st.limitInPrimaryMinor, primaryCurrency)}
                    </span>
                    <span
                      className={`font-semibold ${
                        pct >= 90
                          ? 'text-rose-600 dark:text-rose-400'
                          : pct >= 75
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {pct.toFixed(1)}%
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-numeric tabular-nums text-slate-500 dark:text-slate-400">
                    {st.remainingInPrimaryMinor >= 0
                      ? `${formatMinorCurrency(st.remainingInPrimaryMinor, primaryCurrency)} remaining`
                      : `${formatMinorCurrency(Math.abs(st.remainingInPrimaryMinor), primaryCurrency)} over limit`}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Budget Create/Edit Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="kox-panel kox-floating-elevation w-full max-w-md rounded-2xl p-6">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingBudget ? 'Edit Budget' : 'Create Budget'} · {formatDisplayMonth(selectedMonth)}
              </h2>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Budget Name
                </label>
                <input
                  type="text"
                  placeholder="e.g., Monthly Groceries Cap"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Scope Category
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                >
                  <option value="overall">Overall Monthly Expenses</option>
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Monthly Limit
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={limitInput}
                    onChange={(e) => setLimitInput(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] px-3 py-2 text-sm font-numeric tabular-nums text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Currency
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                    className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  >
                    {SUPPORTED_CURRENCIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Family Member Scope
                </label>
                <select
                  value={memberId}
                  onChange={(e) => setMemberId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                >
                  <option value="all">Whole Household</option>
                  {workspace.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              {formError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{formError}</p>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="rounded-lg border border-slate-300 dark:border-white/15 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 hover:bg-blue-500 px-4 py-2 text-sm font-medium text-white cursor-pointer"
                >
                  {editingBudget ? 'Save Budget' : 'Create Budget'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
