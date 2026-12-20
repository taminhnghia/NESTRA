const IDB_NAME = 'nestra_v2';
const IDB_VERSION = 1;
const STORE_NAME = 'app_state';
const STATE_KEY = 'unified_db_v1';
const FALLBACK_LS_KEY = 'nestra_v2_unified_db_fallback';
const UI_PREF_CURRENT_USER_KEY = 'nestra_v2_current_user_id';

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

export async function clearPersistedState(): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(STATE_KEY);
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
    } catch {
      // ignore
    }
  }
  memoryStore.delete(STATE_KEY);
}

export function loadCurrentUserId(fallback = 'usr-landlord-1'): string {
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
