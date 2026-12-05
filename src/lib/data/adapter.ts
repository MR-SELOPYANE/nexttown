/**
 * DATA ACCESS SEAM
 * --------------------------------------------------------------------------
 * This module defines the boundary between the application's business logic
 * and the underlying data source.
 *
 * In development, the LocalStorageAdapter is used.
 * In production, the SupabaseAdapter replaces it.
 *
 * The UI and domain services should never import localStorage or Supabase
 * directly. They should use the repository interfaces defined here.
 *
 * Migration path:
 * - Each existing localStorage service (auth-service, booking-service, etc.)
 *   will be migrated to implement the appropriate repository interface below.
 * - The domain services continue to call the same methods; only the
 *   underlying implementation changes.
 */

// ── Adapter Interface ──────────────────────────────────────────────

export interface DataAdapter {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
}

// ── Local Storage Adapter (Development / Offline) ──────────────────

export const LocalStorageAdapter: DataAdapter = {
  async get<T>(key: string): Promise<T | null> {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  },
  async set<T>(key: string, value: T): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage full */
    }
  },
  async remove(key: string): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  },
};

// ── Adapter Selector ───────────────────────────────────────────────

let currentAdapter: DataAdapter | null = null;

export function setDataAdapter(adapter: DataAdapter): void {
  currentAdapter = adapter;
}

export function getDataAdapter(): DataAdapter {
  if (!currentAdapter) {
    return LocalStorageAdapter;
  }
  return currentAdapter;
}

export function isProductionAdapter(): boolean {
  return currentAdapter !== LocalStorageAdapter;
}

// -- Supabase Adapter Interface ---------------------------------
// Planned for implementation in a future prompt.
// This interface mirrors DataAdapter but is typed for Supabase
// collections (tables) rather than generic key-value storage.

export interface SupabaseAdapter extends DataAdapter {
  // Supabase-specific methods will be added here when implemented.
}
