import { ErpDataAdapter, ErpState } from '../types/erp';

const STORAGE_KEY = 'tradeledger_mini_erp_v2';

/**
 * Default localStorage persistence adapter.
 *
 * To migrate later to another backend:
 * 1. Implement the `ErpDataAdapter` interface (or async repository methods)
 *    for Google Sheets Apps Script Web App (`fetch(SCRIPT_URL)`),
 *    Supabase (`supabase.from(...)`), or a custom REST API (`fetch('/api/...')`).
 * 2. Swap `activeAdapter` below without changing any UI module.
 */
export const localStorageAdapter: ErpDataAdapter = {
  provider: 'localStorage',
  label: 'Browser Storage (localStorage)',

  load(): ErpState | null {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as ErpState;
      if (
        !parsed ||
        !Array.isArray(parsed.products) ||
        !Array.isArray(parsed.purchaseOrders) ||
        !Array.isArray(parsed.dispatches) ||
        !Array.isArray(parsed.salesOrders) ||
        !Array.isArray(parsed.wayPlans) ||
        !Array.isArray(parsed.expenses)
      ) {
        return null;
      }
      return {
        ...parsed,
        stockLogs: Array.isArray(parsed.stockLogs) ? parsed.stockLogs : [],
      };
    } catch {
      return null;
    }
  },

  save(state: ErpState): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota exceeded or disabled; app remains usable in memory.
    }
  },

  reset(seed: ErpState): ErpState {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    } catch {
      // Ignore storage error gracefully.
    }
    return seed;
  },
};

export const activeAdapter: ErpDataAdapter = localStorageAdapter;

export function exportErpBackupJson(state: ErpState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tradeledger-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseErpBackupJson(raw: string): ErpState | null {
  try {
    const parsed = JSON.parse(raw) as ErpState;
    if (
      !parsed ||
      !Array.isArray(parsed.products) ||
      !Array.isArray(parsed.salesOrders) ||
      !Array.isArray(parsed.purchaseOrders) ||
      !Array.isArray(parsed.dispatches) ||
      !Array.isArray(parsed.wayPlans) ||
      !Array.isArray(parsed.expenses)
    ) {
      return null;
    }
    return {
      ...parsed,
      version: parsed.version || 1,
      currency: 'MMK',
      lastUpdated: new Date().toISOString(),
      stockLogs: Array.isArray(parsed.stockLogs) ? parsed.stockLogs : [],
    };
  } catch {
    return null;
  }
}
