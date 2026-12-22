/**
 * Universal Draft Center (V3.1.0-beta.1)
 * Local-first draft persistence scoped strictly by userId + workspaceId.
 * Automatically strips sensitive keys and enforces expiry windows.
 */

export type DraftType =
  | 'LISTING'
  | 'SEARCH'
  | 'TOUR'
  | 'OFFER'
  | 'RENTAL_REQUEST'
  | 'GROUP'
  | 'PASSPORT'
  | 'SERVICE_REQUEST';

export const DRAFT_TYPES: readonly DraftType[] = [
  'LISTING',
  'SEARCH',
  'TOUR',
  'OFFER',
  'RENTAL_REQUEST',
  'GROUP',
  'PASSPORT',
  'SERVICE_REQUEST',
] as const;

export const DRAFT_SCHEMA_VERSION = 1;
const DEFAULT_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const STORAGE_KEY_PREFIX = 'nestra:draft:v1:';

const SENSITIVE_KEY_PATTERNS = [
  'password',
  'passwd',
  'token',
  'secret',
  'apikey',
  'api_key',
  'cccd',
  'idnumber',
  'cmnd',
  'passportnumber',
  'smartlockpin',
  'pin',
  'cvv',
  'cardnumber',
  'banksecret',
  'privatekey',
];

export interface DraftRecord<T = unknown> {
  draftId: string;
  userId: string;
  workspaceId: string;
  draftType: DraftType;
  payload: T;
  schemaVersion: number;
  updatedAt: string;
  expiresAt: string;
}

// In-memory fallback for non-browser environments (Node tests / private mode quota errors)
const memoryFallback = new Map<string, string>();

function isSensitiveKey(key: string): boolean {
  const normalized = key.toLowerCase().replace(/[^a-z0-9_]/g, '');
  return SENSITIVE_KEY_PATTERNS.some((pattern) => normalized.includes(pattern));
}

export function stripSensitiveDraftFields<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripSensitiveDraftFields(item)) as unknown as T;
  }
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (isSensitiveKey(k)) continue;
    clean[k] = stripSensitiveDraftFields(v);
  }
  return clean as T;
}

function makeStorageKey(userId: string, workspaceId: string, draftType: DraftType, draftId: string): string {
  const safeUser = encodeURIComponent(userId || 'anon');
  const safeWs = encodeURIComponent(workspaceId || 'default');
  const safeId = encodeURIComponent(draftId || 'active');
  return `${STORAGE_KEY_PREFIX}${safeUser}:${safeWs}:${draftType}:${safeId}`;
}

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

function storageGet(key: string): string | null {
  if (hasLocalStorage()) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      // fall through
    }
  }
  return memoryFallback.get(key) ?? null;
}

function storageSet(key: string, value: string): boolean {
  if (hasLocalStorage()) {
    try {
      window.localStorage.setItem(key, value);
      return true;
    } catch {
      // Quota or security restriction: keep memory copy so current session still works
      memoryFallback.set(key, value);
      return false;
    }
  }
  memoryFallback.set(key, value);
  return true;
}

function storageRemove(key: string): void {
  if (hasLocalStorage()) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
  memoryFallback.delete(key);
}

function storageListKeys(prefix: string): string[] {
  const keys = new Set<string>();
  if (hasLocalStorage()) {
    try {
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(prefix)) keys.add(k);
      }
    } catch {
      // ignore
    }
  }
  for (const k of memoryFallback.keys()) {
    if (k.startsWith(prefix)) keys.add(k);
  }
  return Array.from(keys);
}

export function saveDraft<T>(input: {
  userId: string;
  workspaceId: string;
  draftType: DraftType;
  draftId?: string;
  payload: T;
  ttlMs?: number;
  nowMs?: number;
}): { ok: true; draft: DraftRecord<T>; persistedToStorage: boolean } | { ok: false; error: string } {
  if (!input.userId?.trim()) {
    return { ok: false, error: 'Thiếu userId để lưu bản nháp an toàn.' };
  }
  if (!DRAFT_TYPES.includes(input.draftType)) {
    return { ok: false, error: `Loại bản nháp không hợp lệ: ${String(input.draftType)}` };
  }

  const nowMs = input.nowMs ?? Date.now();
  const ttlMs = Math.max(60_000, input.ttlMs ?? DEFAULT_TTL_MS);
  const draftId = input.draftId?.trim() || 'active';
  const workspaceId = input.workspaceId?.trim() || 'default';
  const sanitizedPayload = stripSensitiveDraftFields(input.payload);

  const draft: DraftRecord<T> = {
    draftId,
    userId: input.userId.trim(),
    workspaceId,
    draftType: input.draftType,
    payload: sanitizedPayload,
    schemaVersion: DRAFT_SCHEMA_VERSION,
    updatedAt: new Date(nowMs).toISOString(),
    expiresAt: new Date(nowMs + ttlMs).toISOString(),
  };

  const key = makeStorageKey(draft.userId, draft.workspaceId, draft.draftType, draft.draftId);
  const persistedToStorage = storageSet(key, JSON.stringify(draft));
  return { ok: true, draft, persistedToStorage };
}

export function loadDraft<T = unknown>(input: {
  userId: string;
  workspaceId: string;
  draftType: DraftType;
  draftId?: string;
  nowMs?: number;
}): DraftRecord<T> | null {
  if (!input.userId?.trim()) return null;
  const workspaceId = input.workspaceId?.trim() || 'default';
  const draftId = input.draftId?.trim() || 'active';
  const key = makeStorageKey(input.userId.trim(), workspaceId, input.draftType, draftId);
  const raw = storageGet(key);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as DraftRecord<T>;
    if (!parsed || typeof parsed !== 'object') return null;
    // Strict scope verification
    if (parsed.userId !== input.userId.trim() || parsed.workspaceId !== workspaceId) {
      return null;
    }
    if (parsed.draftType !== input.draftType) return null;
    const nowMs = input.nowMs ?? Date.now();
    if (parsed.expiresAt && new Date(parsed.expiresAt).getTime() <= nowMs) {
      storageRemove(key);
      return null;
    }
    return parsed;
  } catch {
    storageRemove(key);
    return null;
  }
}

export function deleteDraft(input: {
  userId: string;
  workspaceId: string;
  draftType: DraftType;
  draftId?: string;
}): void {
  if (!input.userId?.trim()) return;
  const workspaceId = input.workspaceId?.trim() || 'default';
  const draftId = input.draftId?.trim() || 'active';
  storageRemove(makeStorageKey(input.userId.trim(), workspaceId, input.draftType, draftId));
}

export function listDraftsForUser(input: {
  userId: string;
  workspaceId: string;
  draftType?: DraftType;
  nowMs?: number;
}): DraftRecord[] {
  if (!input.userId?.trim()) return [];
  const safeUser = encodeURIComponent(input.userId.trim());
  const safeWs = encodeURIComponent(input.workspaceId?.trim() || 'default');
  const prefix = input.draftType
    ? `${STORAGE_KEY_PREFIX}${safeUser}:${safeWs}:${input.draftType}:`
    : `${STORAGE_KEY_PREFIX}${safeUser}:${safeWs}:`;

  const nowMs = input.nowMs ?? Date.now();
  const results: DraftRecord[] = [];
  for (const key of storageListKeys(prefix)) {
    const raw = storageGet(key);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as DraftRecord;
      if (parsed.userId !== input.userId.trim()) continue;
      if (parsed.workspaceId !== (input.workspaceId?.trim() || 'default')) continue;
      if (parsed.expiresAt && new Date(parsed.expiresAt).getTime() <= nowMs) {
        storageRemove(key);
        continue;
      }
      results.push(parsed);
    } catch {
      storageRemove(key);
    }
  }
  return results.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function clearExpiredDrafts(nowMs: number = Date.now()): number {
  let removed = 0;
  for (const key of storageListKeys(STORAGE_KEY_PREFIX)) {
    const raw = storageGet(key);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as Partial<DraftRecord>;
      if (!parsed.expiresAt || new Date(parsed.expiresAt).getTime() <= nowMs) {
        storageRemove(key);
        removed += 1;
      }
    } catch {
      storageRemove(key);
      removed += 1;
    }
  }
  return removed;
}
