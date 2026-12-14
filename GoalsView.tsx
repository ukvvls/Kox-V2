import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Pencil, Plus, Trash2, X } from 'lucide-react';
import { SUPPORTED_CURRENCIES, type CurrencyCode, type SavingsGoal } from '../domain/types';
import {
  formatMinorCurrency,
  minorToMajorInputString,
  parseMajorToMinor,
} from '../engine/currency';
import { computeGoalProgress, toIsoDate } from '../engine/finance';
import { useWorkspace } from '../state/WorkspaceContext';

export function GoalsView() {
  const {
    workspace,
    addGoal,
    updateGoal,
    deleteGoal,
    logGoalContribution,
    deleteGoalContribution,
  } = useWorkspace();
  const { primaryCurrency, activeMemberFilter } = workspace.preferences;

  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTargetInput, setGoalTargetInput] = useState('');
  const [goalCurrency, setGoalCurrency] = useState<CurrencyCode>(primaryCurrency);
  const [goalTargetDate, setGoalTargetDate] = useState(toIsoDate(new Date()));
  const [goalMemberId, setGoalMemberId] = useState<string>('all');
  const [goalError, setGoalError] = useState<string | null>(null);

  // Contribution modal state
  const [contribGoal, setContribGoal] = useState<SavingsGoal | null>(null);
  const [contribAmountInput, setContribAmountInput] = useState('');
  const [contribCurrency, setContribCurrency] = useState<CurrencyCode>(primaryCurrency);
  const [contribMemberId, setContribMemberId] = useState<string>(
    workspace.members[0]?.id ?? 'member-primary'
  );
  const [contribDate, setContribDate] = useState(toIsoDate(new Date()));
  const [contribNote, setContribNote] = useState('');
  const [contribError, setContribError] = useState<string | null>(null);

  const [expandedGoalIds, setExpandedGoalIds] = useState<Record<string, boolean>>({});

  const memberNameById = useMemo(
    () => new Map(workspace.members.map((m) => [m.id, m.name])),
    [workspace.members]
  );

  const visibleGoals = useMemo(() => {
    if (activeMemberFilter === 'all') return workspace.goals;
    return workspace.goals.filter(
      (g) => g.memberId === 'all' || g.memberId === activeMemberFilter
    );
  }, [workspace.goals, activeMemberFilter]);

  const openCreateGoal = () => {
    setEditingGoal(null);
    setGoalTitle('');
    setGoalTargetInput('');
    setGoalCurrency(primaryCurrency);
    const future = new Date();
    future.setMonth(future.getMonth() + 6);
    setGoalTargetDate(toIsoDate(future));
    setGoalMemberId(activeMemberFilter);
    setGoalError(null);
    setIsGoalModalOpen(true);
  };

  const openEditGoal = (g: SavingsGoal) => {
    setEditingGoal(g);
    setGoalTitle(g.title);
    setGoalTargetInput(minorToMajorInputString(g.target_amount_minor));
    setGoalCurrency(g.currency);
    setGoalTargetDate(g.targetDate);
    setGoalMemberId(g.memberId);
    setGoalError(null);
    setIsGoalModalOpen(true);
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const targetMinor = parseMajorToMinor(goalTargetInput);
    if (!goalTitle.trim()) {
      setGoalError('Enter a goal title.');
      return;
    }
    if (!Number.isFinite(targetMinor) || targetMinor <= 0) {
      setGoalError('Enter a valid positive target amount.');
      return;
    }

    const payload = {
      title: goalTitle.trim(),
      target_amount_minor: targetMinor,
      currency: goalCurrency,
      targetDate: goalTargetDate,
      memberId: goalMemberId,
    };

    if (editingGoal) {
      updateGoal(editingGoal.id, payload);
    } else {
      addGoal(payload);
    }
    setIsGoalModalOpen(false);
  };

  const openContributionModal = (goal: SavingsGoal) => {
    setContribGoal(goal);
    setContribAmountInput('');
    setContribCurrency(goal.currency);
    setContribMemberId(
      activeMemberFilter !== 'all'
        ? activeMemberFilter
        : workspace.members[0]?.id ?? 'member-primary'
    );
    setContribDate(toIsoDate(new Date()));
    setContribNote('');
    setContribError(null);
  };

  const handleSaveContribution = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contribGoal) return;
    const minor = parseMajorToMinor(contribAmountInput);
    if (!Number.isFinite(minor) || minor <= 0) {
      setContribError('Enter a valid positive contribution amount.');
      return;
    }

    logGoalContribution({
      goalId: contribGoal.id,
      amount_minor: minor,
      currency: contribCurrency,
      memberId: contribMemberId,
      date: contribDate,
      note: contribNote.trim() || 'Goal contribution',
    });
    setContribGoal(null);
  };

  const toggleExpanded = (goalId: string) => {
    setExpandedGoalIds((prev) => ({ ...prev, [goalId]: !prev[goalId] }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
            Savings Goals & Contribution Logs
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Track multi-currency targets with auditable family contribution logs.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateGoal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs sm:text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          New Goal
        </button>
      </div>

      {visibleGoals.length === 0 ? (
        <div className="kox-panel rounded-2xl p-10 text-center">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No savings goals configured yet.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Create an emergency reserve, education fund, or household target to track contributions.
          </p>
          <button
            type="button"
            onClick={openCreateGoal}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-medium text-white transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Create Goal
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleGoals.map((goal) => {
            const prog = computeGoalProgress(goal, primaryCurrency, workspace.fxRates);
            const memberLabel =
              goal.memberId === 'all'
                ? 'Whole Household'
                : memberNameById.get(goal.memberId) ?? 'Member';
            const isExpanded = Boolean(expandedGoalIds[goal.id]);
            const remainingGoalMinor = Math.max(
              0,
              goal.target_amount_minor - prog.savedInGoalCurrencyMinor
            );

            return (
              <div key={goal.id} className="kox-panel rounded-2xl p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
                      {goal.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className="text-violet-600 dark:text-violet-400">{memberLabel}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-numeric tabular-nums">Target date {goal.targetDate}</span>
                      <span aria-hidden="true"> · </span>
                      <span>
                        {goal.contributions.length}{' '}
                        {goal.contributions.length === 1 ? 'contribution' : 'contributions'}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openContributionModal(goal)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Log Contribution
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditGoal(goal)}
                      aria-label={`Edit ${goal.title}`}
                      className="rounded-md p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteGoal(goal.id)}
                      aria-label={`Delete ${goal.title}`}
                      className="rounded-md p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-5">
                  <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${Math.min(100, prog.progressPercent)}%` }}
                    />
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-2 text-xs font-numeric tabular-nums">
                    <span className="text-slate-700 dark:text-slate-300">
                      Saved{' '}
                      <strong className="font-semibold text-slate-950 dark:text-white">
                        {formatMinorCurrency(prog.savedInGoalCurrencyMinor, goal.currency)}
                      </strong>{' '}
                      of {formatMinorCurrency(goal.target_amount_minor, goal.currency)}
                      {goal.currency !== primaryCurrency && (
                        <span className="text-slate-500 dark:text-slate-400">
                          {' '}
                          (≈ {formatMinorCurrency(prog.savedInPrimaryMinor, primaryCurrency)})
                        </span>
                      )}
                    </span>
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      {prog.progressPercent.toFixed(1)}% ·{' '}
                      {remainingGoalMinor === 0
                        ? 'Target reached'
                        : `${formatMinorCurrency(remainingGoalMinor, goal.currency)} remaining`}
                    </span>
                  </div>
                </div>

                {/* Expandable Contribution Log */}
                <div className="mt-4 pt-3 border-t border-slate-200/80 dark:border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => toggleExpanded(goal.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                  >
                    {isExpanded ? (
                      <>
                        <ChevronUp className="h-3.5 w-3.5" />
                        Hide contribution log
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-3.5 w-3.5" />
                        Show contribution log ({goal.contributions.length})
                      </>
                    )}
                  </button>

                  {isExpanded && (
                    <div className="mt-3 divide-y divide-slate-200/70 dark:divide-white/[0.06] rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-[#0A0E12]/50">
                      {goal.contributions.length === 0 ? (
                        <p className="p-4 text-xs text-slate-500 dark:text-slate-400">
                          No contributions logged yet.
                        </p>
                      ) : (
                        goal.contributions.map((c) => (
                          <div
                            key={c.id}
                            className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                                {c.note || 'Contribution'}
                              </p>
                              <p className="text-slate-500 dark:text-slate-400">
                                <span className="text-violet-600 dark:text-violet-400">
                                  {memberNameById.get(c.memberId) ?? 'Member'}
                                </span>
                                <span aria-hidden="true"> · </span>
                                <span className="font-numeric tabular-nums">{c.date}</span>
                              </p>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <div className="text-right font-numeric tabular-nums">
                                <p className="font-semibold text-emerald-600 dark:text-emerald-400">
                                  +{formatMinorCurrency(c.amount_in_goal_currency_minor, goal.currency)}
                                </p>
                                {c.currency !== goal.currency && (
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {formatMinorCurrency(c.amount_minor, c.currency)}
                                  </p>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => deleteGoalContribution(goal.id, c.id)}
                                aria-label="Delete contribution"
                                className="rounded p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Goal Create/Edit Modal */}
      {isGoalModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="kox-panel kox-floating-elevation w-full max-w-md rounded-2xl p-6">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingGoal ? 'Edit Savings Goal' : 'New Savings Goal'}
              </h2>
              <button
                type="button"
                onClick={() => setIsGoalModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveGoal} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Goal Title
                </label>
                <input
                  type="text"
                  placeholder="e.g., Family Emergency Reserve"
                  value={goalTitle}
                  onChange={(e) => setGoalTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Target Amount
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={goalTargetInput}
                    onChange={(e) => setGoalTargetInput(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] px-3 py-2 text-sm font-numeric tabular-nums text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Currency
                  </label>
                  <select
                    value={goalCurrency}
                    onChange={(e) => setGoalCurrency(e.target.value as CurrencyCode)}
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Target Date
                  </label>
                  <input
                    type="date"
                    value={goalTargetDate}
                    onChange={(e) => setGoalTargetDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] px-3 py-2 text-sm font-numeric tabular-nums text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Assigned To
                  </label>
                  <select
                    value={goalMemberId}
                    onChange={(e) => setGoalMemberId(e.target.value)}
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
              </div>

              {goalError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{goalError}</p>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setIsGoalModalOpen(false)}
                  className="rounded-lg border border-slate-300 dark:border-white/15 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 hover:bg-blue-500 px-4 py-2 text-sm font-medium text-white cursor-pointer"
                >
                  {editingGoal ? 'Save Goal' : 'Create Goal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Contribution Modal */}
      {contribGoal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="kox-panel kox-floating-elevation w-full max-w-md rounded-2xl p-6">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                Log Contribution · {contribGoal.title}
              </h2>
              <button
                type="button"
                onClick={() => setContribGoal(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveContribution} className="mt-4 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Amount
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={contribAmountInput}
                    onChange={(e) => setContribAmountInput(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] px-3 py-2 text-sm font-numeric tabular-nums text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Currency
                  </label>
                  <select
                    value={contribCurrency}
                    onChange={(e) => setContribCurrency(e.target.value as CurrencyCode)}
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Contributor
                  </label>
                  <select
                    value={contribMemberId}
                    onChange={(e) => setContribMemberId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  >
                    {workspace.members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Date
                  </label>
                  <input
                    type="date"
                    value={contribDate}
                    onChange={(e) => setContribDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] px-3 py-2 text-sm font-numeric tabular-nums text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g., Monthly transfer"
                  value={contribNote}
                  onChange={(e) => setContribNote(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>

              {contribError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {contribError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setContribGoal(null)}
                  className="rounded-lg border border-slate-300 dark:border-white/15 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-sm font-medium text-white cursor-pointer"
                >
                  Save Contribution
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
