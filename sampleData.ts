import type {
  Budget,
  CurrencyCode,
  FamilyMember,
  KoxWorkspaceSnapshot,
  SavingsGoal,
  Transaction,
} from '../domain/types';
import {
  buildTransactionFxSnapshot,
  convertMinorUsingRates,
  DEFAULT_FX_RATES,
} from '../engine/currency';
import { toIsoDate, toYearMonth } from '../engine/finance';

function dayInMonth(baseDate: Date, monthOffset: number, day: number): string {
  const target = new Date(baseDate.getFullYear(), baseDate.getMonth() + monthOffset, 1);
  const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  const clamped = Math.min(day, maxDay);
  return toIsoDate(new Date(target.getFullYear(), target.getMonth(), clamped));
}

export function createSampleFamilyWorkspace(referenceDate: Date = new Date()): KoxWorkspaceSnapshot {
  const nowIso = referenceDate.toISOString();
  const rates = { ...DEFAULT_FX_RATES.ratesPerUsd };
  const primaryCurrency: CurrencyCode = 'EGP';
  const currentMonth = toYearMonth(referenceDate);

  const members: FamilyMember[] = [
    {
      id: 'mem-karim',
      name: 'Karim Mansour',
      role: 'Parent',
      accentTone: 'violet',
      createdAt: nowIso,
    },
    {
      id: 'mem-nadia',
      name: 'Nadia Mansour',
      role: 'Parent',
      accentTone: 'blue',
      createdAt: nowIso,
    },
    {
      id: 'mem-omar',
      name: 'Omar Mansour',
      role: 'Dependent',
      accentTone: 'emerald',
      createdAt: nowIso,
    },
  ];

  const rawEntries: Array<{
    id: string;
    type: 'income' | 'expense';
    minor: number;
    currency: CurrencyCode;
    categoryId: string;
    memberId: string;
    date: string;
    title: string;
    notes: string;
  }> = [
    // Current month
    {
      id: 'tx-s-1',
      type: 'income',
      minor: 6500000, // 65,000.00 EGP
      currency: 'EGP',
      categoryId: 'salary',
      memberId: 'mem-karim',
      date: dayInMonth(referenceDate, 0, 1),
      title: 'Monthly Engineering Salary',
      notes: 'Direct payroll deposit',
    },
    {
      id: 'tx-s-2',
      type: 'income',
      minor: 145000, // $1,450.00 USD
      currency: 'USD',
      categoryId: 'freelance',
      memberId: 'mem-nadia',
      date: dayInMonth(referenceDate, 0, 4),
      title: 'UX Advisory Retainer',
      notes: 'Remote client invoice #204',
    },
    {
      id: 'tx-s-3',
      type: 'expense',
      minor: 2400000, // 24,000.00 EGP
      currency: 'EGP',
      categoryId: 'housing',
      memberId: 'mem-karim',
      date: dayInMonth(referenceDate, 0, 2),
      title: 'Apartment Lease',
      notes: 'Monthly rent transfer',
    },
    {
      id: 'tx-s-4',
      type: 'expense',
      minor: 1185000, // 11,850.00 EGP (hits ~79% of 15,000 budget -> 75% alert!)
      currency: 'EGP',
      categoryId: 'groceries',
      memberId: 'mem-nadia',
      date: dayInMonth(referenceDate, 0, 6),
      title: 'Weekly Household Groceries',
      notes: 'Produce, pantry staples, dairy',
    },
    {
      id: 'tx-s-5',
      type: 'expense',
      minor: 365000, // 3,650.00 EGP
      currency: 'EGP',
      categoryId: 'utilities',
      memberId: 'mem-karim',
      date: dayInMonth(referenceDate, 0, 7),
      title: 'Electricity & Fiber Internet',
      notes: 'Monthly household bills',
    },
    {
      id: 'tx-s-6',
      type: 'expense',
      minor: 940000, // 9,400.00 EGP (with 9,000 budget -> >100% alert!)
      currency: 'EGP',
      categoryId: 'education',
      memberId: 'mem-omar',
      date: dayInMonth(referenceDate, 0, 8),
      title: 'Term Tuition & Books',
      notes: 'Lab fees and textbooks',
    },
    {
      id: 'tx-s-7',
      type: 'expense',
      minor: 4800, // $48.00 USD
      currency: 'USD',
      categoryId: 'subscriptions',
      memberId: 'mem-karim',
      date: dayInMonth(referenceDate, 0, 9),
      title: 'Cloud Storage & Family Software',
      notes: 'Recurring SaaS bundle',
    },
    {
      id: 'tx-s-8',
      type: 'expense',
      minor: 460000, // 4,600.00 EGP (with 5,000 dining budget -> 92% alert!)
      currency: 'EGP',
      categoryId: 'dining',
      memberId: 'mem-nadia',
      date: dayInMonth(referenceDate, 0, 11),
      title: 'Family Weekend Dinners',
      notes: 'Two family outings',
    },
    {
      id: 'tx-s-9',
      type: 'expense',
      minor: 290000, // 2,900.00 EGP
      currency: 'EGP',
      categoryId: 'transport',
      memberId: 'mem-karim',
      date: dayInMonth(referenceDate, 0, 12),
      title: 'Fuel & Highway Tolls',
      notes: 'Commute refill',
    },
    {
      id: 'tx-s-10',
      type: 'expense',
      minor: 18500, // 185.00 EUR
      currency: 'EUR',
      categoryId: 'shopping',
      memberId: 'mem-omar',
      date: dayInMonth(referenceDate, 0, 13),
      title: 'Winter Coat & Running Shoes',
      notes: 'Seasonal apparel',
    },
    // Previous month (-1)
    {
      id: 'tx-s-11',
      type: 'income',
      minor: 6500000,
      currency: 'EGP',
      categoryId: 'salary',
      memberId: 'mem-karim',
      date: dayInMonth(referenceDate, -1, 1),
      title: 'Monthly Engineering Salary',
      notes: 'Direct payroll deposit',
    },
    {
      id: 'tx-s-12',
      type: 'income',
      minor: 420000, // 4,200 SAR
      currency: 'SAR',
      categoryId: 'freelance',
      memberId: 'mem-nadia',
      date: dayInMonth(referenceDate, -1, 10),
      title: 'Design Workshop',
      notes: 'Riyadh remote workshop',
    },
    {
      id: 'tx-s-13',
      type: 'expense',
      minor: 2400000,
      currency: 'EGP',
      categoryId: 'housing',
      memberId: 'mem-karim',
      date: dayInMonth(referenceDate, -1, 2),
      title: 'Apartment Lease',
      notes: 'Monthly rent transfer',
    },
    {
      id: 'tx-s-14',
      type: 'expense',
      minor: 1320000,
      currency: 'EGP',
      categoryId: 'groceries',
      memberId: 'mem-nadia',
      date: dayInMonth(referenceDate, -1, 14),
      title: 'Monthly Groceries Consolidated',
      notes: 'Household food & supplies',
    },
    {
      id: 'tx-s-15',
      type: 'expense',
      minor: 520000,
      currency: 'EGP',
      categoryId: 'healthcare',
      memberId: 'mem-omar',
      date: dayInMonth(referenceDate, -1, 19),
      title: 'Dental Checkup & Pharmacy',
      notes: 'Routine checkup',
    },
    {
      id: 'tx-s-16',
      type: 'expense',
      minor: 410000,
      currency: 'EGP',
      categoryId: 'dining',
      memberId: 'mem-nadia',
      date: dayInMonth(referenceDate, -1, 22),
      title: 'Family Dining & Coffee',
      notes: 'Cafes and dinner',
    },
    // Two months ago (-2)
    {
      id: 'tx-s-17',
      type: 'income',
      minor: 6200000,
      currency: 'EGP',
      categoryId: 'salary',
      memberId: 'mem-karim',
      date: dayInMonth(referenceDate, -2, 1),
      title: 'Monthly Engineering Salary',
      notes: 'Direct payroll deposit',
    },
    {
      id: 'tx-s-18',
      type: 'income',
      minor: 110000, // $1,100 USD
      currency: 'USD',
      categoryId: 'freelance',
      memberId: 'mem-nadia',
      date: dayInMonth(referenceDate, -2, 11),
      title: 'Design System Audit',
      notes: 'Client project milestone',
    },
    {
      id: 'tx-s-19',
      type: 'expense',
      minor: 2400000,
      currency: 'EGP',
      categoryId: 'housing',
      memberId: 'mem-karim',
      date: dayInMonth(referenceDate, -2, 2),
      title: 'Apartment Lease',
      notes: 'Monthly rent transfer',
    },
    {
      id: 'tx-s-20',
      type: 'expense',
      minor: 1250000,
      currency: 'EGP',
      categoryId: 'groceries',
      memberId: 'mem-nadia',
      date: dayInMonth(referenceDate, -2, 15),
      title: 'Monthly Groceries',
      notes: 'Supermarket runs',
    },
    {
      id: 'tx-s-21',
      type: 'expense',
      minor: 680000,
      currency: 'EGP',
      categoryId: 'travel',
      memberId: 'mem-karim',
      date: dayInMonth(referenceDate, -2, 21),
      title: 'Coastal Weekend Train & Stay',
      notes: 'Alexandria trip',
    },
  ];

  const transactions: Transaction[] = rawEntries.map((item) => {
    const fx = buildTransactionFxSnapshot(item.minor, item.currency, primaryCurrency, rates);
    return {
      id: item.id,
      type: item.type,
      original_amount: item.minor,
      original_currency: item.currency,
      ...fx,
      categoryId: item.categoryId,
      memberId: item.memberId,
      date: item.date,
      merchantOrTitle: item.title,
      notes: item.notes,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  });

  const budgets: Budget[] = [
    {
      id: 'bdg-overall',
      name: 'Household Monthly Cap',
      categoryId: 'overall',
      limit_amount: 8000000, // 80,000 EGP (~86% spent -> 75% alert, or ~70%)
      currency: 'EGP',
      memberId: 'all',
      month: currentMonth,
      createdAt: nowIso,
    },
    {
      id: 'bdg-groceries',
      name: 'Groceries Allowance',
      categoryId: 'groceries',
      limit_amount: 1500000, // 15,000 EGP (11,850 spent = 79% -> 75% threshold)
      currency: 'EGP',
      memberId: 'all',
      month: currentMonth,
      createdAt: nowIso,
    },
    {
      id: 'bdg-dining',
      name: 'Dining & Coffee',
      categoryId: 'dining',
      limit_amount: 500000, // 5,000 EGP (4,600 spent = 92% -> 90% threshold)
      currency: 'EGP',
      memberId: 'all',
      month: currentMonth,
      createdAt: nowIso,
    },
    {
      id: 'bdg-education',
      name: 'Education & School',
      categoryId: 'education',
      limit_amount: 900000, // 9,000 EGP (9,400 spent = 104.4% -> 100% threshold)
      currency: 'EGP',
      memberId: 'mem-omar',
      month: currentMonth,
      createdAt: nowIso,
    },
    {
      id: 'bdg-transport',
      name: 'Transport & Fuel',
      categoryId: 'transport',
      limit_amount: 500000, // 5,000 EGP (2,900 spent = 58% -> 50% threshold)
      currency: 'EGP',
      memberId: 'all',
      month: currentMonth,
      createdAt: nowIso,
    },
  ];

  const goals: SavingsGoal[] = [
    {
      id: 'goal-emergency',
      title: '6-Month Family Emergency Reserve',
      target_amount_minor: 30000000, // 300,000 EGP
      currency: 'EGP',
      targetDate: dayInMonth(referenceDate, 10, 28),
      memberId: 'all',
      contributions: [
        {
          id: 'gc-1',
          amount_minor: 8500000,
          currency: 'EGP',
          amount_in_goal_currency_minor: 8500000,
          memberId: 'mem-karim',
          date: dayInMonth(referenceDate, -2, 5),
          note: 'Initial reserve transfer',
          createdAt: nowIso,
        },
        {
          id: 'gc-2',
          amount_minor: 100000, // $1,000 USD
          currency: 'USD',
          amount_in_goal_currency_minor: convertMinorUsingRates(100000, 'USD', 'EGP', rates),
          memberId: 'mem-nadia',
          date: dayInMonth(referenceDate, -1, 12),
          note: 'USD consulting surplus',
          createdAt: nowIso,
        },
        {
          id: 'gc-3',
          amount_minor: 4500000,
          currency: 'EGP',
          amount_in_goal_currency_minor: 4500000,
          memberId: 'mem-karim',
          date: dayInMonth(referenceDate, 0, 5),
          note: 'Monthly automated savings',
          createdAt: nowIso,
        },
      ],
      createdAt: nowIso,
    },
    {
      id: 'goal-tuition',
      title: 'Annual Tuition Fund',
      target_amount_minor: 350000, // $3,500 USD
      currency: 'USD',
      targetDate: dayInMonth(referenceDate, 7, 15),
      memberId: 'mem-omar',
      contributions: [
        {
          id: 'gc-4',
          amount_minor: 150000, // $1,500 USD
          currency: 'USD',
          amount_in_goal_currency_minor: 150000,
          memberId: 'mem-karim',
          date: dayInMonth(referenceDate, -1, 20),
          note: 'Q1 allocation',
          createdAt: nowIso,
        },
        {
          id: 'gc-5',
          amount_minor: 2500000, // 25,000 EGP
          currency: 'EGP',
          amount_in_goal_currency_minor: convertMinorUsingRates(2500000, 'EGP', 'USD', rates),
          memberId: 'mem-nadia',
          date: dayInMonth(referenceDate, 0, 10),
          note: 'Converted EGP contribution',
          createdAt: nowIso,
        },
      ],
      createdAt: nowIso,
    },
  ];

  return {
    schemaVersion: 1,
    updatedAt: nowIso,
    preferences: {
      primaryCurrency,
      theme: 'dark',
      activeMemberFilter: 'all',
      activePeriod: 'this_month',
      hasCompletedOnboarding: true,
      isSampleDataActive: true,
    },
    fxRates: {
      ratesPerUsd: rates,
      lastUpdatedAt: nowIso,
      sourceLabel: 'user-configured',
    },
    members,
    transactions,
    budgets,
    goals,
  };
}
