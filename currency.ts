import type { CurrencyCode, FxRateConfig, Transaction } from '../domain/types';

export interface CurrencyMetadata {
  code: CurrencyCode;
  name: string;
  symbol: string;
  minorDigits: 2;
}

export const CURRENCY_META: Record<CurrencyCode, CurrencyMetadata> = {
  EGP: { code: 'EGP', name: 'Egyptian Pound', symbol: 'EGP', minorDigits: 2 },
  USD: { code: 'USD', name: 'US Dollar', symbol: '$', minorDigits: 2 },
  EUR: { code: 'EUR', name: 'Euro', symbol: '€', minorDigits: 2 },
  SAR: { code: 'SAR', name: 'Saudi Riyal', symbol: 'SAR', minorDigits: 2 },
  AED: { code: 'AED', name: 'UAE Dirham', symbol: 'AED', minorDigits: 2 },
  GBP: { code: 'GBP', name: 'British Pound', symbol: '£', minorDigits: 2 },
};

export const DEFAULT_FX_RATES: FxRateConfig = {
  ratesPerUsd: {
    USD: 1,
    EGP: 49.5,
    EUR: 0.92,
    SAR: 3.75,
    AED: 3.6725,
    GBP: 0.79,
  },
  lastUpdatedAt: new Date().toISOString(),
  sourceLabel: 'user-configured',
};

const RATE_SCALE = 1_000_000n;

function toScaledRateBigInt(rate: number): bigint {
  if (!Number.isFinite(rate) || rate <= 0) {
    throw new Error(`Invalid FX rate: ${rate}`);
  }
  const normalized = rate.toFixed(6);
  const [intPart, fracPart = ''] = normalized.split('.');
  const paddedFrac = fracPart.padEnd(6, '0').slice(0, 6);
  return BigInt(intPart) * RATE_SCALE + BigInt(paddedFrac);
}

/**
 * Parses a decimal string like "1234.56" into exact integer minor units (123456)
 * without IEEE-754 floating-point multiplication errors.
 */
export function parseMajorToMinor(input: string): number {
  const cleaned = input.replace(/,/g, '').trim();
  if (!cleaned) return 0;

  const match = /^([+-]?)(\d*)(?:\.(\d*))?$/.exec(cleaned);
  if (!match) return Number.NaN;

  const sign = match[1] === '-' ? -1 : 1;
  const intDigits = match[2] || '0';
  const fracRaw = match[3] || '';
  const paddedFrac = (fracRaw + '00').slice(0, 2);

  const major = Number.parseInt(intDigits, 10);
  const minor = Number.parseInt(paddedFrac, 10);

  if (!Number.isSafeInteger(major) || !Number.isSafeInteger(minor)) {
    return Number.NaN;
  }

  let total = major * 100 + minor;
  // Round half-up if user typed more than 2 decimals
  if (fracRaw.length > 2) {
    const thirdDigit = Number.parseInt(fracRaw[2], 10);
    if (thirdDigit >= 5) {
      total += 1;
    }
  }
  return sign * total;
}

export function minorToMajorInputString(minorAmount: number): string {
  const abs = Math.abs(Math.trunc(minorAmount));
  const major = Math.floor(abs / 100);
  const minor = abs % 100;
  const sign = minorAmount < 0 ? '-' : '';
  return `${sign}${major}.${String(minor).padStart(2, '0')}`;
}

/**
 * Formats integer minor units with exact decimal separation and tabular numerals.
 */
export function formatMinorCurrency(
  minorAmount: number,
  currency: CurrencyCode,
  options?: { compact?: boolean; showSign?: boolean }
): string {
  const safeMinor = Number.isFinite(minorAmount) ? Math.trunc(minorAmount) : 0;
  const isNegative = safeMinor < 0;
  const absMinor = Math.abs(safeMinor);

  const majorFloat = absMinor / 100;

  let formattedNumber: string;
  if (options?.compact && absMinor >= 100_000_00) {
    formattedNumber = new Intl.NumberFormat('en-US', {
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(majorFloat);
  } else {
    formattedNumber = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(majorFloat);
  }

  const symbol = CURRENCY_META[currency].symbol;
  const prefix = symbol === '$' || symbol === '€' || symbol === '£' ? symbol : `${symbol} `;
  const sign = isNegative ? '-' : options?.showSign && safeMinor > 0 ? '+' : '';

  return `${sign}${prefix}${formattedNumber}`;
}

/**
 * Computes exact cross rate from `from` -> `to` using ratesPerUsd map.
 * Returns a deterministic decimal rounded to 6 places.
 */
export function computeCrossRate(
  from: CurrencyCode,
  to: CurrencyCode,
  ratesPerUsd: Record<CurrencyCode, number>
): number {
  if (from === to) return 1;
  const fromScaled = toScaledRateBigInt(ratesPerUsd[from]);
  const toScaled = toScaledRateBigInt(ratesPerUsd[to]);
  // Multiply by 1_000_000n before dividing to keep 6 decimal digits of precision
  const numerator = toScaled * RATE_SCALE;
  const quotient = (numerator + fromScaled / 2n) / fromScaled;
  return Number(quotient) / 1_000_000;
}

/**
 * Converts integer minor units between two currencies using BigInt fixed-point arithmetic
 * with round-half-up, avoiding IEEE-754 float inaccuracy.
 */
export function convertMinorUsingRates(
  minorAmount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  ratesPerUsd: Record<CurrencyCode, number>
): number {
  const safeMinor = Math.trunc(minorAmount);
  if (from === to || safeMinor === 0) return safeMinor;

  const sign = safeMinor < 0 ? -1n : 1n;
  const absMinor = BigInt(Math.abs(safeMinor));
  const fromScaled = toScaledRateBigInt(ratesPerUsd[from]);
  const toScaled = toScaledRateBigInt(ratesPerUsd[to]);

  const numerator = absMinor * toScaled;
  const convertedAbs = (numerator + fromScaled / 2n) / fromScaled;
  return Number(sign * convertedAbs);
}

/**
 * Resolves a transaction's monetary value in the currently selected display currency.
 * - If displayCurrency === transaction.original_currency: returns exact original_amount.
 * - If displayCurrency === transaction.snapshot_target_currency: returns immutable snapshot_converted_amount.
 * - Otherwise converts original_amount using the transaction's immutable rates_per_usd_snapshot
 *   (falling back to current rates only if snapshot lacks the target currency).
 */
export function getTransactionAmountInCurrency(
  tx: Transaction,
  displayCurrency: CurrencyCode,
  fallbackRatesPerUsd?: Record<CurrencyCode, number>
): number {
  if (displayCurrency === tx.original_currency) {
    return tx.original_amount;
  }
  if (displayCurrency === tx.snapshot_target_currency) {
    return tx.snapshot_converted_amount;
  }
  const rates = tx.rates_per_usd_snapshot ?? fallbackRatesPerUsd ?? DEFAULT_FX_RATES.ratesPerUsd;
  return convertMinorUsingRates(
    tx.original_amount,
    tx.original_currency,
    displayCurrency,
    rates
  );
}

export function buildTransactionFxSnapshot(
  originalAmountMinor: number,
  originalCurrency: CurrencyCode,
  primaryCurrency: CurrencyCode,
  ratesPerUsd: Record<CurrencyCode, number>
): Pick<
  Transaction,
  | 'snapshot_target_currency'
  | 'exchange_rate_snapshot'
  | 'snapshot_converted_amount'
  | 'rates_per_usd_snapshot'
> {
  const rate = computeCrossRate(originalCurrency, primaryCurrency, ratesPerUsd);
  const converted = convertMinorUsingRates(
    originalAmountMinor,
    originalCurrency,
    primaryCurrency,
    ratesPerUsd
  );
  return {
    snapshot_target_currency: primaryCurrency,
    exchange_rate_snapshot: rate,
    snapshot_converted_amount: converted,
    rates_per_usd_snapshot: { ...ratesPerUsd },
  };
}
