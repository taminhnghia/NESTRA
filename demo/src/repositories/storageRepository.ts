const IDB_NAME = 'nestra_v2';
const IDB_VERSION = 1;
const STORE_NAME = 'app_state';
const STATE_KEY = 'unified_db_v1';
const FALLBACK_LS_KEY = 'nestra_v2_unified_db_fallback';
export const UI_PREF_CURRENT_USER_KEY = 'nestra_v2_current_user_id';

export type StorageBackend = 'indexeddb' | 'localstorage' | 'memory';

const memoryStore = new Map<string, unknown>();

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB not available'));
      return;
    }
    const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

export async function loadPersistedState<T>(): Promise<{ data: T | null; backend: StorageBackend }> {
  // Try IndexedDB first
  try {
    const db = await openDB();
    const result = await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(STATE_KEY);
      getReq.onsuccess = () => resolve((getReq.result as T | undefined) ?? null);
      getReq.onerror = () => reject(getReq.error);
    });
    db.close();
    if (result !== null) {
      return { data: result, backend: 'indexeddb' };
    }
  } catch {
    // Fall back to localStorage
  }

  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(FALLBACK_LS_KEY);
      if (raw) {
        return { data: JSON.parse(raw) as T, backend: 'localstorage' };
      }
    } catch {
      // Ignore corrupt fallback
    }
    return { data: null, backend: 'indexeddb' };
  }

  const mem = memoryStore.get(STATE_KEY) as T | undefined;
  return { data: mem ?? null, backend: 'memory' };
}

export async function savePersistedState<T>(data: T): Promise<StorageBackend> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const putReq = store.put(data, STATE_KEY);
      putReq.onsuccess = () => resolve();
      putReq.onerror = () => reject(putReq.error);
    });
    db.close();
    return 'indexeddb';
  } catch {
    // Fallback gracefully
  }

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(data));
      return 'localstorage';
    } catch {
      // Quota or private mode
    }
  }

  memoryStore.set(STATE_KEY, data);
  return 'memory';
}

const STATE_REVISION_KEY = 'unified_db_rev_v1';
const FALLBACK_LS_REV_KEY = 'nestra_v2_unified_db_rev_fallback';

/**
 * Shared database lock name across ALL workspaces & writers
 * (commitDbStateDurable, debounced auto-persist, importBackupJson, resetDemoData).
 * Because one IndexedDB/localStorage key holds all workspaces together, per-workspace locks
 * cannot prevent lost updates across workspaces.
 */
export const SHARED_DB_LOCK_NAME = 'nestra-shared-demo-db-write';

export async function withSharedDbLock<T>(fn: () => Promise<T>): Promise<T> {
  const nav =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & {
          locks?: { request: <R>(name: string, callback: () => Promise<R>) => Promise<R> };
        })
      : undefined;
  if (nav?.locks?.request) {
    return nav.locks.request(SHARED_DB_LOCK_NAME, fn);
  }
  return fn();
}

export async function loadPersistedRevision(): Promise<number> {
  try {
    const db = await openDB();
    const rev = await new Promise<number | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(STATE_REVISION_KEY);
      req.onsuccess = () => resolve(typeof req.result === 'number' && Number.isFinite(req.result) ? req.result : null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (rev !== null && rev >= 0) return rev;
  } catch {
    // Fall back to localStorage
  }

  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(FALLBACK_LS_REV_KEY);
      if (raw !== null) {
        const parsed = Number(raw);
        if (Number.isFinite(parsed) && parsed >= 0) return Math.floor(parsed);
      }
    } catch {
      // ignore
    }
  }

  const memRev = memoryStore.get(STATE_REVISION_KEY);
  return typeof memRev === 'number' && Number.isFinite(memRev) ? memRev : 0;
}

/**
 * Persists state + monotonic revision atomically inside a single IndexedDB readwrite transaction.
 * Limitation: localStorage fallback cannot guarantee atomic multi-key commits across browser crashes;
 * true multi-key ACID durability requires PostgreSQL in CONNECTED_BETA.
 */
export async function savePersistedStateWithRevision<T>(data: T, revision: number): Promise<StorageBackend> {
  const safeRev = Number.isFinite(revision) && revision >= 0 ? Math.floor(revision) : 0;
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(data, STATE_KEY);
      store.put(safeRev, STATE_REVISION_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    });
    db.close();
    return 'indexeddb';
  } catch {
    // Fallback gracefully
  }

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(data));
      window.localStorage.setItem(FALLBACK_LS_REV_KEY, String(safeRev));
      return 'localstorage';
    } catch {
      // Quota or private mode
    }
  }

  memoryStore.set(STATE_KEY, data);
  memoryStore.set(STATE_REVISION_KEY, safeRev);
  return 'memory';
}

export async function clearPersistedState(): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(STATE_KEY);
      store.delete(STATE_REVISION_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(FALLBACK_LS_KEY);
      window.localStorage.removeItem(FALLBACK_LS_REV_KEY);
    } catch {
      // ignore
    }
  }
  memoryStore.delete(STATE_KEY);
  memoryStore.delete(STATE_REVISION_KEY);
}

export function loadCurrentUserId(fallback = 'usr-seeker-1'): string {
  if (typeof window === 'undefined') return fallback;
  try {
    return window.localStorage.getItem(UI_PREF_CURRENT_USER_KEY) || fallback;
  } catch {
    return fallback;
  }
}

export function saveCurrentUserId(userId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(UI_PREF_CURRENT_USER_KEY, userId);
  } catch {
    // ignore
  }
}
