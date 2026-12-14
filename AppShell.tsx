import React from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  LayoutDashboard,
  PiggyBank,
  Plus,
  Settings2,
  Sun,
  Moon,
  Trash2,
  Wallet,
} from 'lucide-react';
import { SUPPORTED_CURRENCIES, type AppRoute, type CurrencyCode, type TimePeriodKey } from '../domain/types';
import { resolveTimePeriodRange } from '../engine/finance';
import { useWorkspace } from '../state/WorkspaceContext';

const NAV_ITEMS: ReadonlyArray<{
  route: AppRoute;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { route: 'dashboard', label: 'Overview', shortLabel: 'Overview', icon: LayoutDashboard },
  { route: 'transactions', label: 'Transactions', shortLabel: 'Ledger', icon: ArrowLeftRight },
  { route: 'budgets', label: 'Budgets', shortLabel: 'Budgets', icon: Wallet },
  { route: 'analytics', label: 'Analytics', shortLabel: 'Analytics', icon: BarChart3 },
  { route: 'goals', label: 'Goals', shortLabel: 'Goals', icon: PiggyBank },
  { route: 'settings', label: 'Rates & Data', shortLabel: 'Data', icon: Settings2 },
];

const PERIOD_OPTIONS: ReadonlyArray<{ key: TimePeriodKey; label: string }> = [
  { key: 'this_month', label: 'This Month' },
  { key: 'last_month', label: 'Last Month' },
  { key: 'last_3_months', label: 'Last 3 Months' },
  { key: 'ytd', label: 'Year to Date' },
  { key: 'all_time', label: 'All Time' },
];

interface AppShellProps {
  children: React.ReactNode;
  onAddTransaction: () => void;
}

export function AppShell({ children, onAddTransaction }: AppShellProps) {
  const {
    workspace,
    route,
    navigate,
    toggleTheme,
    setPrimaryCurrency,
    setMemberFilter,
    setPeriod,
    clearSampleData,
  } = useWorkspace();

  const { primaryCurrency, theme, activeMemberFilter, activePeriod, isSampleDataActive, hasCompletedOnboarding } =
    workspace.preferences;
  const activePeriodRange = resolveTimePeriodRange(activePeriod);

  return (
    <div className="min-h-screen bg-[#F7F9FC] dark:bg-[#0A0E12] text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* Top Bar: strict 3-zone contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-white/[0.08] bg-[#F7F9FC]/90 dark:bg-[#0A0E12]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single-element Brand wordmark */}
          <a
            href="#/dashboard"
            onClick={(e) => {
              e.preventDefault();
              navigate('dashboard');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0"
          >
            KOX
          </a>

          {/* Zone 2: Clean typography navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {NAV_ITEMS.slice(0, 5).map((item) => {
              const isActive = route === item.route;
              return (
                <a
                  key={item.route}
                  href={`#/${item.route}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(item.route);
                  }}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    isActive
                      ? 'border-blue-600 dark:border-blue-400 text-slate-950 dark:text-white'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onAddTransaction}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs sm:text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Add Transaction</span>
            </button>
          </div>
        </div>
      </header>

      {/* Workspace Controls Toolbar (placed below header) */}
      {hasCompletedOnboarding && (
        <div className="border-b border-slate-200/70 dark:border-white/[0.06] bg-white/60 dark:bg-[#11171D]/70">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Family Member Scope */}
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="global-member-scope"
                  className="text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  Scope
                </label>
                <select
                  id="global-member-scope"
                  value={activeMemberFilter}
                  onChange={(e) => setMemberFilter(e.target.value)}
                  className="rounded-md border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0A0E12] px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-200 focus:border-blue-500 focus:outline-none cursor-pointer"
                >
                  <option value="all">Whole Household ({workspace.members.length})</option>
                  {workspace.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <span className="text-slate-300 dark:text-white/15" aria-hidden="true">
                ·
              </span>

              {/* Active Time Period */}
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="global-period-scope"
                  className="text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  Period
                </label>
                <select
                  id="global-period-scope"
                  value={activePeriod}
                  onChange={(e) => setPeriod(e.target.value as TimePeriodKey)}
                  className="rounded-md border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0A0E12] px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-200 focus:border-blue-500 focus:outline-none cursor-pointer"
                >
                  {PERIOD_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 font-numeric tabular-nums">
                  {activePeriodRange.label}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {/* Primary Currency */}
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="global-currency-select"
                  className="text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  Currency
                </label>
                <select
                  id="global-currency-select"
                  value={primaryCurrency}
                  onChange={(e) => setPrimaryCurrency(e.target.value as CurrencyCode)}
                  className="rounded-md border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0A0E12] px-2 py-1 text-xs font-numeric font-medium text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none cursor-pointer"
                >
                  {SUPPORTED_CURRENCIES.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </div>

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0A0E12] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Light</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Dark</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Explicit Sample Data Banner (One-Click Clearable) */}
          {isSampleDataActive && (
            <div className="border-t border-violet-500/20 bg-violet-500/[0.08] px-4 py-2 sm:px-6">
              <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 text-xs">
                <p className="text-violet-900 dark:text-violet-200">
                  <span className="font-semibold">Sample Family Data Active</span> · Simulated multi-currency ledger loaded for demonstration.
                </p>
                <button
                  type="button"
                  onClick={clearSampleData}
                  className="inline-flex items-center gap-1 font-medium text-violet-700 dark:text-violet-300 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear Sample Data
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Content Viewport */}
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6 sm:pt-8">
        {children}
      </main>

      {/* Floating Liquid Glass Navigation Dock */}
      {hasCompletedOnboarding && (
        <nav
          aria-label="Workspace dock navigation"
          className="fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] left-1/2 z-30 -translate-x-1/2 max-w-[calc(100vw-1.5rem)]"
        >
          <div className="kox-glass-surface kox-floating-elevation flex items-center gap-1 rounded-2xl p-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = route === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => navigate(item.route)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 sm:px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/[0.07] hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="hidden sm:inline">{item.label}</span>
                  <span className="sm:hidden">{item.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
