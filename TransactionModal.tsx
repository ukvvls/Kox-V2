import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../domain/categories';
import { SUPPORTED_CURRENCIES, type CurrencyCode, type Transaction, type TransactionType } from '../domain/types';
import {
  computeCrossRate,
  convertMinorUsingRates,
  formatMinorCurrency,
  minorToMajorInputString,
  parseMajorToMinor,
} from '../engine/currency';
import { toIsoDate } from '../engine/finance';
import { useWorkspace } from '../state/WorkspaceContext';

interface TransactionModalProps {
  isOpen: boolean;
  editingTransaction: Transaction | null;
  onClose: () => void;
}

export function TransactionModal({
  isOpen,
  editingTransaction,
  onClose,
}: TransactionModalProps) {
  const { workspace, addTransaction, updateTransaction } = useWorkspace();
  const primaryCurrency = workspace.preferences.primaryCurrency;

  const [type, setType] = useState<TransactionType>('expense');
  const [amountInput, setAmountInput] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(primaryCurrency);
  const [categoryId, setCategoryId] = useState<string>(EXPENSE_CATEGORIES[0].id);
  const [memberId, setMemberId] = useState<string>(
    workspace.members[0]?.id ?? 'member-primary'
  );
  const [date, setDate] = useState<string>(toIsoDate(new Date()));
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmountInput(minorToMajorInputString(editingTransaction.original_amount));
      setCurrency(editingTransaction.original_currency);
      setCategoryId(editingTransaction.categoryId);
      setMemberId(editingTransaction.memberId);
      setDate(editingTransaction.date);
      setTitle(editingTransaction.merchantOrTitle);
      setNotes(editingTransaction.notes);
    } else {
      setType('expense');
      setAmountInput('');
      setCurrency(primaryCurrency);
      setCategoryId(EXPENSE_CATEGORIES[0].id);
      const preferredMember =
        workspace.preferences.activeMemberFilter !== 'all'
          ? workspace.preferences.activeMemberFilter
          : workspace.members[0]?.id ?? 'member-primary';
      setMemberId(preferredMember);
      setDate(toIsoDate(new Date()));
      setTitle('');
      setNotes('');
    }
  }, [
    isOpen,
    editingTransaction,
    primaryCurrency,
    workspace.members,
    workspace.preferences.activeMemberFilter,
  ]);

  if (!isOpen) return null;

  const categories = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const parsedMinor = parseMajorToMinor(amountInput);
  const isValidAmount = Number.isFinite(parsedMinor) && parsedMinor > 0;
  const crossRate = computeCrossRate(currency, primaryCurrency, workspace.fxRates.ratesPerUsd);
  const previewPrimaryMinor = isValidAmount
    ? convertMinorUsingRates(parsedMinor, currency, primaryCurrency, workspace.fxRates.ratesPerUsd)
    : 0;

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const nextCats = nextType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
    if (!nextCats.some((c) => c.id === categoryId)) {
      setCategoryId(nextCats[0].id);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidAmount) {
      setErrorMsg('Enter a valid positive monetary amount.');
      return;
    }
    if (!title.trim()) {
      setErrorMsg('Enter a description or merchant title.');
      return;
    }

    const payload = {
      type,
      original_amount: parsedMinor,
      original_currency: currency,
      categoryId,
      memberId,
      date,
      merchantOrTitle: title.trim(),
      notes: notes.trim(),
    };

    if (editingTransaction) {
      updateTransaction(editingTransaction.id, payload);
    } else {
      addTransaction(payload);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="kox-panel kox-floating-elevation w-full max-w-lg rounded-2xl p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-4">
          <h2
            id="tx-modal-title"
            className="text-lg font-semibold text-slate-900 dark:text-slate-50"
          >
            {editingTransaction ? 'Edit Transaction' : 'New Transaction'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Segmented Type Selector */}
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 dark:bg-[#0A0E12] p-1 border border-slate-200 dark:border-white/10">
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={`rounded-md py-2 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                type === 'expense'
                  ? 'bg-rose-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              className={`rounded-md py-2 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                type === 'income'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Income
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Amount
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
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
                className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] px-3 py-2 text-sm font-medium text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              >
                {SUPPORTED_CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Immutable FX Snapshot Preview */}
          {currency !== primaryCurrency && (
            <div className="rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0E12]/80 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2">
              <span>
                Snapshot rate: 1 {currency} ={' '}
                <span className="font-numeric tabular-nums font-medium">
                  {crossRate.toFixed(4)}
                </span>{' '}
                {primaryCurrency}
              </span>
              <span className="font-numeric tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                ≈ {formatMinorCurrency(previewPrimaryMinor, primaryCurrency)}
              </span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Merchant or Description
            </label>
            <input
              type="text"
              placeholder={type === 'expense' ? 'e.g., Weekly Groceries' : 'e.g., Monthly Salary'}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Category
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Family Member
              </label>
              <select
                value={memberId}
                onChange={(e) => setMemberId(e.target.value)}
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
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] px-3 py-2 text-sm font-numeric tabular-nums text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Notes (Optional)
            </label>
            <textarea
              rows={2}
              placeholder="Receipt reference, split context, or memo..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none resize-none"
            />
          </div>

          {errorMsg && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{errorMsg}</p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 dark:border-white/15 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 hover:bg-blue-500 px-4 py-2 text-sm font-medium text-white transition-colors cursor-pointer"
            >
              {editingTransaction ? 'Save Changes' : 'Record Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
