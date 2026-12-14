import { getCategoryLabel } from '../domain/categories';
import {
  SUPPORTED_CURRENCIES,
  type CurrencyCode,
  type FamilyMember,
  type KoxWorkspaceSnapshot,
  type Transaction,
} from '../domain/types';
import { getTransactionAmountInCurrency, minorToMajorInputString } from '../engine/currency';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && (SUPPORTED_CURRENCIES as readonly string[]).includes(value);
}

export function validateWorkspaceSnapshot(raw: unknown): KoxWorkspaceSnapshot {
  if (!isRecord(raw)) {
    throw new Error('Backup file must contain a JSON object.');
  }
  if (raw.schemaVersion !== 1) {
    throw new Error('Unsupported backup schema version.');
  }
  if (!isRecord(raw.preferences) || !isRecord(raw.fxRates)) {
    throw new Error('Backup is missing required preferences or FX rates.');
  }
  if (!isCurrencyCode(raw.preferences.primaryCurrency)) {
    throw new Error('Backup contains an invalid primary currency.');
  }
  if (!isRecord(raw.fxRates.ratesPerUsd)) {
    throw new Error('Backup contains invalid FX rates.');
  }
  for (const code of SUPPORTED_CURRENCIES) {
    const rate = raw.fxRates.ratesPerUsd[code];
    if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) {
      throw new Error(`Invalid FX rate for ${code}.`);
    }
  }
  if (
    !Array.isArray(raw.members) ||
    !Array.isArray(raw.transactions) ||
    !Array.isArray(raw.budgets) ||
    !Array.isArray(raw.goals)
  ) {
    throw new Error('Backup collections must be valid arrays.');
  }

  return raw as unknown as KoxWorkspaceSnapshot;
}

function escapeCsvCell(value: string): string {
  if (value.includes('"') || value.includes(',') || value.includes('\n') || value.includes('\r')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildTransactionsCsv(params: {
  transactions: Transaction[];
  members: FamilyMember[];
  primaryCurrency: CurrencyCode;
  ratesPerUsd: Record<CurrencyCode, number>;
}): string {
  const { transactions, members, primaryCurrency, ratesPerUsd } = params;
  const memberMap = new Map(members.map((m) => [m.id, m.name]));

  const headers = [
    'Date',
    'Type',
    'Title',
    'Category',
    'Member',
    'Original Amount',
    'Original Currency',
    'FX Snapshot Rate',
    'Snapshot Target Currency',
    `Converted Amount (${primaryCurrency})`,
    'Notes',
  ];

  const rows = transactions.map((tx) => {
    const convertedMinor = getTransactionAmountInCurrency(tx, primaryCurrency, ratesPerUsd);
    return [
      tx.date,
      tx.type,
      tx.merchantOrTitle,
      getCategoryLabel(tx.categoryId),
      memberMap.get(tx.memberId) ?? tx.memberId,
      minorToMajorInputString(tx.original_amount),
      tx.original_currency,
      String(tx.exchange_rate_snapshot),
      tx.snapshot_target_currency,
      minorToMajorInputString(convertedMinor),
      tx.notes,
    ].map(escapeCsvCell);
  });

  return [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
