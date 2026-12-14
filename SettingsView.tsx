import React, { useRef, useState } from 'react';
import {
  Database,
  Download,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { SUPPORTED_CURRENCIES, type CurrencyCode, type FamilyMember } from '../domain/types';
import { CURRENCY_META } from '../engine/currency';
import { defaultStorageAdapter } from '../storage/StorageAdapter';
import {
  buildTransactionsCsv,
  triggerFileDownload,
  validateWorkspaceSnapshot,
} from '../storage/portability';
import { useWorkspace } from '../state/WorkspaceContext';

export function SettingsView() {
  const {
    workspace,
    addMember,
    updateMember,
    deleteMember,
    updateFxRates,
    resetFxRatesToDefault,
    importWorkspace,
    loadSampleData,
    clearSampleData,
    resetAllData,
    setLanguage,
    setTheme,
    setGlassIntensity,
  } = useWorkspace();

  // FX draft state
  const [rateDrafts, setRateDrafts] = useState<Record<CurrencyCode, string>>(() => {
    const init = {} as Record<CurrencyCode, string>;
    for (const code of SUPPORTED_CURRENCIES) {
      init[code] = String(workspace.fxRates.ratesPerUsd[code]);
    }
    return init;
  });
  const [fxFeedback, setFxFeedback] = useState<string | null>(null);

  // Member add/edit state
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('Member');
  const [memberFeedback, setMemberFeedback] = useState<string | null>(null);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editMemberName, setEditMemberName] = useState('');
  const [editMemberRole, setEditMemberRole] = useState('');

  // Backup import feedback
  const [backupFeedback, setBackupFeedback] = useState<string | null>(null);
  const [confirmResetArmed, setConfirmResetArmed] = useState(false);
  const { language, theme, glassIntensity } = workspace.preferences;
  const appearanceCopy = language === 'ar' ? {
    title: 'المظهر والتفضيلات', description: 'خصص اللغة والمظهر ودرجة شفافية الزجاج.',
    language: 'اللغة', theme: 'المظهر', dark: 'داكن', light: 'فاتح',
    glass: 'كثافة الزجاج', clear: 'شفاف', balanced: 'متوازن', frosted: 'مصنفر',
  } : {
    title: 'Appearance & Preferences', description: 'Choose the language, theme, and glass intensity.',
    language: 'Language', theme: 'Theme', dark: 'Dark', light: 'Light',
    glass: 'Glass intensity', clear: 'Clear', balanced: 'Balanced', frosted: 'Frosted',
  };
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSaveRates = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = {} as Record<CurrencyCode, number>;
    for (const code of SUPPORTED_CURRENCIES) {
      if (code === 'USD') {
        parsed.USD = 1;
        continue;
      }
      const num = Number.parseFloat(rateDrafts[code]);
      if (!Number.isFinite(num) || num <= 0) {
        setFxFeedback(`Invalid rate for ${code}. Enter a positive number.`);
        return;
      }
      parsed[code] = num;
    }
    updateFxRates(parsed);
    setFxFeedback('User-configured exchange rates saved.');
  };

  const handleResetDefaultRates = () => {
    resetFxRatesToDefault();
    setRateDrafts({
      USD: '1',
      EGP: '49.5',
      EUR: '0.92',
      SAR: '3.75',
      AED: '3.6725',
      GBP: '0.79',
    });
    setFxFeedback('Restored baseline user-configured rates.');
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName.trim()) {
      setMemberFeedback('Enter a member name.');
      return;
    }
    const tones: FamilyMember['accentTone'][] = [
      'violet',
      'blue',
      'emerald',
      'amber',
      'rose',
      'slate',
    ];
    const tone = tones[workspace.members.length % tones.length];
    addMember(newMemberName, newMemberRole, tone);
    setNewMemberName('');
    setNewMemberRole('Member');
    setMemberFeedback(null);
  };

  const handleStartEditMember = (m: FamilyMember) => {
    setEditingMemberId(m.id);
    setEditMemberName(m.name);
    setEditMemberRole(m.role);
    setMemberFeedback(null);
  };

  const handleSaveEditMember = (id: string, tone: FamilyMember['accentTone']) => {
    if (!editMemberName.trim()) return;
    updateMember(id, editMemberName, editMemberRole, tone);
    setEditingMemberId(null);
  };

  const handleDeleteMember = (id: string) => {
    const res = deleteMember(id);
    if (!res.ok) {
      setMemberFeedback(res.reason ?? 'Could not remove member.');
    } else {
      setMemberFeedback(null);
    }
  };

  const handleExportJson = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(
      `kox-v2-backup-${dateStamp}.json`,
      JSON.stringify(workspace, null, 2),
      'application/json'
    );
    setBackupFeedback('JSON backup exported.');
  };

  const handleExportCsv = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    const csv = buildTransactionsCsv({
      transactions: workspace.transactions,
      members: workspace.members,
      primaryCurrency: workspace.preferences.primaryCurrency,
      ratesPerUsd: workspace.fxRates.ratesPerUsd,
    });
    triggerFileDownload(
      `kox-v2-transactions-${dateStamp}.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
    setBackupFeedback(`CSV exported (${workspace.transactions.length} transactions).`);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const validated = validateWorkspaceSnapshot(parsed);
      importWorkspace(validated);

      const nextDrafts = {} as Record<CurrencyCode, string>;
      for (const code of SUPPORTED_CURRENCIES) {
        nextDrafts[code] = String(validated.fxRates.ratesPerUsd[code]);
      }
      setRateDrafts(nextDrafts);
      setBackupFeedback(
        `Restored backup (${validated.transactions.length} transactions, ${validated.members.length} members).`
      );
    } catch (err) {
      setBackupFeedback(
        err instanceof Error ? err.message : 'Failed to parse JSON backup file.'
      );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
          Family Profiles, FX Rates & Data Portability
        </h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Storage adapter: {defaultStorageAdapter.driverName} · Zero remote server calls.
        </p>
      </div>

      <section className="kox-panel p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-[var(--kox-text-primary)]">{appearanceCopy.title}</h2>
          <p className="text-xs text-[var(--kox-text-secondary)]">{appearanceCopy.description}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[var(--kox-text-secondary)] mb-2">{appearanceCopy.language}</label>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--kox-surface-subtle)] p-1 border border-[var(--kox-border)]">
              {(['ar', 'en'] as const).map((code) => (
                <button key={code} type="button" onClick={() => setLanguage(code)} aria-pressed={language === code}
                  className={`rounded-lg py-2 text-xs font-medium transition-colors cursor-pointer ${language === code ? 'bg-[var(--kox-accent-soft)] text-[var(--kox-text-primary)] border border-[var(--kox-border-strong)]' : 'text-[var(--kox-text-secondary)]'}`}>
                  {code === 'ar' ? 'العربية' : 'English'}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--kox-text-secondary)] mb-2">{appearanceCopy.theme}</label>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--kox-surface-subtle)] p-1 border border-[var(--kox-border)]">
              <button type="button" onClick={() => setTheme('dark')} aria-pressed={theme === 'dark'} className={`rounded-lg py-2 text-xs font-medium transition-colors cursor-pointer ${theme === 'dark' ? 'bg-[var(--kox-accent-soft)] text-[var(--kox-text-primary)] border border-[var(--kox-border-strong)]' : 'text-[var(--kox-text-secondary)]'}`}>{appearanceCopy.dark}</button>
              <button type="button" onClick={() => setTheme('light')} aria-pressed={theme === 'light'} className={`rounded-lg py-2 text-xs font-medium transition-colors cursor-pointer ${theme === 'light' ? 'bg-[var(--kox-accent-soft)] text-[var(--kox-text-primary)] border border-[var(--kox-border-strong)]' : 'text-[var(--kox-text-secondary)]'}`}>{appearanceCopy.light}</button>
            </div>
          </div>
        </div>
        <div className="pt-3 border-t border-[var(--kox-border)]">
          <div className="flex items-center justify-between text-xs mb-2">
            <label htmlFor="kox-glass-intensity" className="font-medium text-[var(--kox-text-secondary)]">{appearanceCopy.glass}</label>
            <output htmlFor="kox-glass-intensity" className="font-numeric tabular-nums font-semibold text-[var(--kox-accent-blue)]">{glassIntensity}%</output>
          </div>
          <input id="kox-glass-intensity" type="range" min={0} max={100} step={1} value={glassIntensity} onChange={(e) => setGlassIntensity(Number(e.target.value))} className="w-full accent-[var(--kox-accent-blue)] cursor-pointer" />
          <div className="mt-1 flex justify-between text-[11px] text-[var(--kox-text-muted)]"><span>{appearanceCopy.clear}</span><span>{appearanceCopy.balanced}</span><span>{appearanceCopy.frosted}</span></div>
        </div>
      </section>

      {/* Section 1: Family Members */}
      <section className="kox-panel rounded-2xl p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Family Member Profiles
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Assign transactions, budgets, and goals per member, then filter the workspace from the top scope selector.
          </p>
        </div>

        <div className="divide-y divide-slate-200/80 dark:divide-white/[0.06] border-y border-slate-200/80 dark:border-white/[0.06]">
          {workspace.members.map((m) => (
            <div
              key={m.id}
              className="py-3 flex flex-wrap items-center justify-between gap-3"
            >
              {editingMemberId === m.id ? (
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <input
                    type="text"
                    value={editMemberName}
                    onChange={(e) => setEditMemberName(e.target.value)}
                    className="rounded-md border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] px-2.5 py-1 text-sm text-slate-900 dark:text-slate-100"
                  />
                  <input
                    type="text"
                    value={editMemberRole}
                    onChange={(e) => setEditMemberRole(e.target.value)}
                    className="rounded-md border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] px-2.5 py-1 text-sm text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveEditMember(m.id, m.accentTone)}
                    className="rounded-md bg-blue-600 px-3 py-1 text-xs font-medium text-white cursor-pointer"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingMemberId(null)}
                    className="rounded-md border border-slate-300 dark:border-white/15 px-3 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <>
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {m.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{m.role}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleStartEditMember(m)}
                      className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                    >
                      Edit
                    </button>
                    {workspace.members.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteMember(m.id)}
                        className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={handleAddMember} className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[180px]">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Member Name
            </label>
            <input
              type="text"
              placeholder="e.g., Layla Mansour"
              value={newMemberName}
              onChange={(e) => setNewMemberName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="w-40">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Role
            </label>
            <input
              type="text"
              placeholder="Parent / Dependent"
              value={newMemberRole}
              onChange={(e) => setNewMemberRole(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 px-4 py-2 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            Add Member
          </button>
        </form>

        {memberFeedback && (
          <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{memberFeedback}</p>
        )}
      </section>

      {/* Section 2: User-Configured Exchange Rates */}
      <section className="kox-panel rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Exchange Rates (User-Configured)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manual reference rates per 1.00 USD · Last updated{' '}
              <span className="font-numeric tabular-nums">
                {new Date(workspace.fxRates.lastUpdatedAt).toLocaleString()}
              </span>
              . Existing transactions retain their immutable creation-time snapshot.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetDefaultRates}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-white/15 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Baseline Rates
          </button>
        </div>

        <form onSubmit={handleSaveRates} className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {SUPPORTED_CURRENCIES.map((code) => {
              const meta = CURRENCY_META[code];
              const isBase = code === 'USD';
              return (
                <div key={code}>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    {code} · {meta.name}
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    disabled={isBase}
                    value={isBase ? '1.0000' : rateDrafts[code]}
                    onChange={(e) =>
                      setRateDrafts((prev) => ({ ...prev, [code]: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] disabled:opacity-60 px-3 py-2 text-sm font-numeric tabular-nums text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {fxFeedback ?? 'Values represent currency units per 1 USD.'}
            </p>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 hover:bg-blue-500 px-4 py-2 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Save Exchange Rates
            </button>
          </div>
        </form>
      </section>

      {/* Section 3: Backup, Restore & Sample Data */}
      <section className="kox-panel rounded-2xl p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Backup, Export & Workspace Data
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Full data portability in JSON (complete snapshot) or CSV (transactions ledger).
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] hover:bg-slate-100 dark:hover:bg-white/5 px-4 py-2 text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            Export JSON Backup
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] hover:bg-slate-100 dark:hover:bg-white/5 px-4 py-2 text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Import JSON Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0A0E12] hover:bg-slate-100 dark:hover:bg-white/5 px-4 py-2 text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            Export Transactions CSV
          </button>

          {import.meta.env.DEV && (
            <>
              <a
                href="./kox-v2-dist.zip"
                download="kox-v2-github-pages-dist.zip"
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs sm:text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="h-4 w-4" />
                Download Built Site (.zip)
              </a>
              <a
                href="./kox-v2-source.zip"
                download="kox-v2-source.zip"
                className="inline-flex items-center gap-2 rounded-lg border border-blue-500/40 bg-blue-500/10 hover:bg-blue-500/20 px-4 py-2 text-xs sm:text-sm font-medium text-blue-700 dark:text-blue-300 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="h-4 w-4" />
                Download Source Code (.zip)
              </a>
            </>
          )}
        </div>

        {backupFeedback && (
          <p className="text-xs font-medium text-blue-600 dark:text-blue-400">{backupFeedback}</p>
        )}

        <div className="pt-4 border-t border-slate-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2.5">
            {workspace.preferences.isSampleDataActive ? (
              <button
                type="button"
                onClick={clearSampleData}
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/30 bg-violet-500/10 px-3.5 py-2 text-xs font-medium text-violet-700 dark:text-violet-300 hover:bg-violet-500/20 transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Sample Data
              </button>
            ) : (
              <button
                type="button"
                onClick={loadSampleData}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-white/15 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
              >
                <Database className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                Load Sample Family Data
              </button>
            )}
          </div>

          <div>
            {!confirmResetArmed ? (
              <button
                type="button"
                onClick={() => setConfirmResetArmed(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 px-3.5 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 rotate-45" />
                Erase Local Storage
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                  Erase all local records?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void resetAllData();
                    setConfirmResetArmed(false);
                  }}
                  className="rounded-md bg-rose-600 hover:bg-rose-500 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                >
                  Confirm Erase
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetArmed(false)}
                  className="rounded-md border border-slate-300 dark:border-white/15 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
