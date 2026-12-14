import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { ALL_CATEGORIES, getCategoryLabel } from '../domain/categories';
import { SUPPORTED_CURRENCIES, type CurrencyCode, type Transaction, type TransactionType } from '../domain/types';
import { formatMinorCurrency, getTransactionAmountInCurrency } from '../engine/currency';
import { useWorkspace } from '../state/WorkspaceContext';

interface TransactionsViewProps {
  onAddTransaction: () => void;
  onEditTransaction: (tx: Transaction) => void;
}

export function TransactionsView({
  onAddTransaction,
  onEditTransaction,
}: TransactionsViewProps) {
  const { workspace, deleteTransaction } = useWorkspace();
  const { primaryCurrency, activeMemberFilter } = workspace.preferences;

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [currencyFilter, setCurrencyFilter] = useState<'all' | CurrencyCode>('all');
  const [localMemberFilter, setLocalMemberFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const effectiveMemberFilter =
    localMemberFilter !== 'all' ? localMemberFilter : activeMemberFilter;

  const memberNameById = useMemo(
    () => new Map(workspace.members.map((m) => [m.id, m.name])),
    [workspace.members]
  );

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workspace.transactions
      .filter((tx) => {
        if (effectiveMemberFilter !== 'all' && tx.memberId !== effectiveMemberFilter) {
          return false;
        }
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (categoryFilter !== 'all' && tx.categoryId !== categoryFilter) return false;
        if (currencyFilter !== 'all' && tx.original_currency !== currencyFilter) return false;
        if (dateFrom && tx.date < dateFrom) return false;
        if (dateTo && tx.date > dateTo) return false;
        if (q) {
          const catLabel = getCategoryLabel(tx.categoryId).toLowerCase();
          const memLabel = (memberNameById.get(tx.memberId) ?? '').toLowerCase();
          const hay = `${tx.merchantOrTitle} ${tx.notes} ${catLabel} ${memLabel}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }, [
    workspace.transactions,
    effectiveMemberFilter,
    typeFilter,
    categoryFilter,
    currencyFilter,
    dateFrom,
    dateTo,
    searchQuery,
    memberNameById,
  ]);

  const filteredTotals = useMemo(() => {
    let incomeMinor = 0;
    let expenseMinor = 0;
    for (const tx of filteredTransactions) {
      const amt = getTransactionAmountInCurrency(
        tx,
        primaryCurrency,
        workspace.fxRates.ratesPerUsd
      );
      if (tx.type === 'income') incomeMinor += amt;
      else expenseMinor += amt;
    }
    return {
      incomeMinor,
      expenseMinor,
      netMinor: incomeMinor - expenseMinor,
    };
  }, [filteredTransactions, primaryCurrency, workspace.fxRates.ratesPerUsd]);

  const clearFilters = () => {
    setSearchQuery('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setCurrencyFilter('all');
    setLocalMemberFilter('all');
    setDateFrom('');
    setDateTo('');
  };

  const hasFilters =
    Boolean(searchQuery) ||
    typeFilter !== 'all' ||
    categoryFilter !== 'all' ||
    currencyFilter !== 'all' ||
    localMemberFilter !== 'all' ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
            Transactions Ledger
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Every entry preserves its original amount, currency, and immutable FX snapshot.
          </p>
        </div>

        <button
          type="button"
          onClick={onAddTransaction}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs sm:text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add Transaction
        </button>
      </div>

      {/* Filter Bar */}
      <section className="kox-panel rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search merchant, notes, category..."
              className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0A0E12] pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | TransactionType)}
            className="rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0A0E12] px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
          >
            <option value="all">All Types</option>
            <option value="expense">Expenses Only</option>
            <option value="income">Income Only</option>
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0A0E12] px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
          >
            <option value="all">All Categories</option>
            {ALL_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by currency"
            value={currencyFilter}
            onChange={(e) => setCurrencyFilter(e.target.value as 'all' | CurrencyCode)}
            className="rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0A0E12] px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
          >
            <option value="all">All Currencies</option>
            {SUPPORTED_CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by family member"
            value={localMemberFilter}
            onChange={(e) => setLocalMemberFilter(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0A0E12] px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
          >
            <option value="all">Use Scope Filter</option>
            {workspace.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="text-slate-500 dark:text-slate-400">From</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="rounded-md border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0A0E12] px-2.5 py-1 text-xs font-numeric tabular-nums text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            />
            <label className="text-slate-500 dark:text-slate-400">To</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="rounded-md border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0A0E12] px-2.5 py-1 text-xs font-numeric tabular-nums text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            />
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="ml-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>

          {/* Filtered Summary Strip */}
          <div className="flex flex-wrap items-center gap-3 text-xs font-numeric tabular-nums">
            <span className="text-slate-500 dark:text-slate-400">
              {filteredTransactions.length} entries
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-white/15">
              ·
            </span>
            <span className="text-emerald-600 dark:text-emerald-400">
              +{formatMinorCurrency(filteredTotals.incomeMinor, primaryCurrency)}
            </span>
            <span className="text-rose-600 dark:text-rose-400">
              -{formatMinorCurrency(filteredTotals.expenseMinor, primaryCurrency)}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-white/15">
              ·
            </span>
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              Net {formatMinorCurrency(filteredTotals.netMinor, primaryCurrency, { showSign: true })}
            </span>
          </div>
        </div>
      </section>

      {/* Transactions Table */}
      <section className="kox-panel rounded-2xl overflow-hidden">
        {filteredTransactions.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No matching transactions found.
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {hasFilters
                ? 'Adjust your search or date filters to broaden results.'
                : 'Click Add Transaction to record your first income or expense.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/[0.08] text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 sm:px-6">Date</th>
                  <th className="py-3 px-4">Description & Details</th>
                  <th className="py-3 px-4">FX Snapshot</th>
                  <th className="py-3 px-4 text-right">Amount ({primaryCurrency})</th>
                  <th className="py-3 px-4 sm:px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-white/[0.06] text-sm">
                {filteredTransactions.map((tx) => {
                  const displayMinor = getTransactionAmountInCurrency(
                    tx,
                    primaryCurrency,
                    workspace.fxRates.ratesPerUsd
                  );
                  const memberName = memberNameById.get(tx.memberId) ?? 'Member';
                  const isForeign = tx.original_currency !== primaryCurrency;

                  return (
                    <tr
                      key={tx.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="py-3 px-4 sm:px-6 font-numeric tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {tx.date}
                      </td>
                      <td className="py-3 px-4 min-w-[200px]">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {tx.merchantOrTitle}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          <span>{getCategoryLabel(tx.categoryId)}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="text-violet-600 dark:text-violet-400">{memberName}</span>
                          {tx.notes && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>{tx.notes}</span>
                            </>
                          )}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs font-numeric tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {tx.original_currency !== tx.snapshot_target_currency ? (
                          <div>
                            <p>
                              {formatMinorCurrency(tx.original_amount, tx.original_currency)}
                            </p>
                            <p className="text-[11px]">
                              1 {tx.original_currency} = {tx.exchange_rate_snapshot.toFixed(4)}{' '}
                              {tx.snapshot_target_currency}
                            </p>
                          </div>
                        ) : isForeign ? (
                          <span>
                            {formatMinorCurrency(tx.original_amount, tx.original_currency)}
                          </span>
                        ) : (
                          <span>Native {tx.original_currency}</span>
                        )}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-numeric tabular-nums font-semibold whitespace-nowrap ${
                          tx.type === 'income'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatMinorCurrency(displayMinor, primaryCurrency)}
                      </td>
                      <td className="py-3 px-4 sm:px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditTransaction(tx)}
                            aria-label={`Edit ${tx.merchantOrTitle}`}
                            className="rounded-md p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTransaction(tx.id)}
                            aria-label={`Delete ${tx.merchantOrTitle}`}
                            className="rounded-md p-1.5 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
