/**
 * Storage boundary. Today everything persists in the browser (localStorage).
 * To move to a database later, implement `Store` with server functions
 * (see docs/BANCO-DE-DADOS.md and docs/database-schema.sql) and swap `createStore`.
 */
export interface Store<T> { load(): T | null; save(value: T): void }

export function localStore<T>(key: string): Store<T> {
  return {
    load() {
      if (typeof window === "undefined") return null;
      try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : null; } catch { return null; }
    },
    save(value) {
      if (typeof window === "undefined") return;
      try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* quota/private mode */ }
    },
  };
}

export const createStore = localStore;

export const STORE_KEYS = { paperOps: "trade-office:paper-ops:v1", riskLimits: "trade-office:risk-limits:v1" } as const;
