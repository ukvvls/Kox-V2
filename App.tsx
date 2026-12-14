/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AppShell } from './components/AppShell';
import { OnboardingState } from './components/OnboardingState';
import { TransactionModal } from './components/TransactionModal';
import type { Transaction } from './domain/types';
import { WorkspaceProvider, useWorkspace } from './state/WorkspaceContext';
import { AnalyticsView } from './views/AnalyticsView';
import { BudgetsView } from './views/BudgetsView';
import { DashboardView } from './views/DashboardView';
import { GoalsView } from './views/GoalsView';
import { SettingsView } from './views/SettingsView';
import { TransactionsView } from './views/TransactionsView';

function KoxRouterContent() {
  const { isHydrated, workspace, route } = useWorkspace();
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const openNewTransaction = () => {
    setEditingTx(null);
    setTxModalOpen(true);
  };

  const openEditTransaction = (tx: Transaction) => {
    setEditingTx(tx);
    setTxModalOpen(true);
  };

  const closeTxModal = () => {
    setTxModalOpen(false);
    setEditingTx(null);
  };

  const showOnboarding =
    isHydrated &&
    !workspace.preferences.hasCompletedOnboarding &&
    workspace.transactions.length === 0 &&
    workspace.budgets.length === 0 &&
    workspace.goals.length === 0;

  return (
    <AppShell onAddTransaction={openNewTransaction}>
      {!isHydrated ? (
        <div className="space-y-4 py-8">
          <div className="h-44 rounded-2xl bg-slate-200/70 dark:bg-white/[0.04] animate-pulse" />
          <div className="h-64 rounded-2xl bg-slate-200/70 dark:bg-white/[0.04] animate-pulse" />
        </div>
      ) : showOnboarding ? (
        <OnboardingState onAddFirstTransaction={openNewTransaction} />
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={route}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {route === 'dashboard' && (
              <DashboardView
                onAddTransaction={openNewTransaction}
                onEditTransaction={openEditTransaction}
              />
            )}
            {route === 'transactions' && (
              <TransactionsView
                onAddTransaction={openNewTransaction}
                onEditTransaction={openEditTransaction}
              />
            )}
            {route === 'budgets' && <BudgetsView />}
            {route === 'analytics' && <AnalyticsView />}
            {route === 'goals' && <GoalsView />}
            {route === 'settings' && <SettingsView />}
          </motion.div>
        </AnimatePresence>
      )}

      <TransactionModal
        isOpen={txModalOpen}
        editingTransaction={editingTx}
        onClose={closeTxModal}
      />
    </AppShell>
  );
}

export default function App() {
  return (
    <WorkspaceProvider>
      <KoxRouterContent />
    </WorkspaceProvider>
  );
}
