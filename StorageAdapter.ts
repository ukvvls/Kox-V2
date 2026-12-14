import type { KoxWorkspaceSnapshot } from '../domain/types';
import { DEFAULT_FX_RATES } from '../engine/currency';

export interface StorageAdapter {
  readonly driverName: string;
  load(): Promise<KoxWorkspaceSnapshot | null>;
  save(snapshot: KoxWorkspaceSnapshot): Promise<void>;
  clear(): Promise<void>;
}

const LOCAL_STORAGE_KEY = 'kox_v1_workspace_snapshot';
const IDB_NAME = 'kox_v1_finance_db';
const IDB_VERSION = 1;
const IDB_STORE = 'workspace';
const IDB_RECORD_KEY = 'primary';

export function createEmptyWorkspaceSnapshot(
  overrides?: Partial<KoxWorkspaceSnapshot>
): KoxWorkspaceSnapshot {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    updatedAt: now,
    preferences: {
      primaryCurrency: 'EGP',
      theme: 'dark',
      language: 'en',
      glassIntensity: 68,
      activeMemberFilter: 'all',
      activePeriod: 'this_month',
      hasCompletedOnboarding: false,
      isSampleDataActive: false,
    },
    fxRates: {
      ...DEFAULT_FX_RATES,
      ratesPerUsd: { ...DEFAULT_FX_RATES.ratesPerUsd },
      lastUpdatedAt: now,
    },
    members: [
      {
        id: 'member-primary',
        name: 'Primary Account',
        role: 'Household Lead',
        accentTone: 'violet',
        createdAt: now,
      },
    ],
    transactions: [],
    budgets: [],
    goals: [],
    ...overrides,
  };
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = window.indexedDB.open(IDB_NAME, IDB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const store = tx.objectStore(IDB_STORE);
    const req = store.get(key);
    req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB read failed'));
  });
}

async function idbPut<T>(key: string, value: T): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    const req = store.put(value, key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error('IndexedDB write failed'));
  });
}

async function idbDelete(key: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    const req = store.delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error('IndexedDB delete failed'));
  });
}

/**
 * Local-first storage adapter backed by IndexedDB with automatic localStorage mirror/fallback.
 * Implements async StorageAdapter interface so a remote backend (e.g., Supabase) can replace it cleanly.
 */
export class LocalHybridStorageAdapter implements StorageAdapter {
  public readonly driverName = 'IndexedDB + localStorage';

  async load(): Promise<KoxWorkspaceSnapshot | null> {
    try {
      const idbData = await idbGet<KoxWorkspaceSnapshot>(IDB_RECORD_KEY);
      if (idbData && idbData.schemaVersion === 1) {
        return idbData;
      }
    } catch (error) {
      console.warn('[KOX storage] IndexedDB read failed; trying localStorage fallback.', error);
    }

    try {
      const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as KoxWorkspaceSnapshot;
      if (parsed && parsed.schemaVersion === 1) {
        return parsed;
      }
    } catch (error) {
      console.warn('[KOX storage] Could not read the local backup.', error);
      return null;
    }

    return null;
  }

  async save(snapshot: KoxWorkspaceSnapshot): Promise<void> {
    const stamped: KoxWorkspaceSnapshot = {
      ...snapshot,
      updatedAt: new Date().toISOString(),
    };

    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(stamped));
    } catch (error) {
      console.warn('[KOX storage] localStorage mirror could not be updated.', error);
    }

    try {
      await idbPut(IDB_RECORD_KEY, stamped);
    } catch (error) {
      console.warn('[KOX storage] IndexedDB write failed; localStorage mirror remains available.', error);
    }
  }

  async clear(): Promise<void> {
    try {
      window.localStorage.removeItem(LOCAL_STORAGE_KEY);
    } catch (error) {
      console.warn('[KOX storage] Could not clear localStorage backup.', error);
    }
    try {
      await idbDelete(IDB_RECORD_KEY);
    } catch (error) {
      console.warn('[KOX storage] Could not clear IndexedDB record.', error);
    }
  }
}

export const defaultStorageAdapter: StorageAdapter = new LocalHybridStorageAdapter();
