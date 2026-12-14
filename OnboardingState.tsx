import { ArrowRight, Database, FilePlus2 } from 'lucide-react';
import { useWorkspace } from '../state/WorkspaceContext';

export function OnboardingState({ onAddFirstTransaction }: { onAddFirstTransaction: () => void }) {
  const { startFresh, loadSampleData } = useWorkspace();

  return (
    <div className="mx-auto max-w-3xl py-12 px-4 sm:py-20">
      <div className="kox-panel rounded-2xl p-8 sm:p-10">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          KOX v1 · Client-Side Ledger · Local Persistence
        </p>
        <h1 className="mt-3 text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 [text-wrap:balance]">
          Personal and family accounting, stored locally on your device.
        </h1>
        <p className="mt-3 max-w-2xl text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
          Track income, expenses, monthly category budgets, and savings goals in exact integer minor units across EGP, USD, EUR, SAR, AED, and GBP. Zero external servers; export your ledger anytime as JSON or CSV.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-[#0A0E12]/60 p-6 flex flex-col justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Start Fresh
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Begin with an empty household ledger, configure your currency rates, and record your first transaction.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  startFresh();
                  onAddFirstTransaction();
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 px-4 py-2 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FilePlus2 className="h-4 w-4" />
                Log First Entry
              </button>
              <button
                type="button"
                onClick={startFresh}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-white/15 px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open Empty Workspace
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-[#0A0E12]/60 p-6 flex flex-col justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Load Sample Family Data
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Populate three months of realistic multi-currency family transactions, active budget threshold alerts, and savings goals. Removable in one click.
              </p>
            </div>
            <div className="mt-6">
              <button
                type="button"
                onClick={loadSampleData}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#171F26] hover:bg-slate-100 dark:hover:bg-white/10 px-4 py-2 text-sm font-medium text-slate-900 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Database className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                Load Sample Family Data
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
