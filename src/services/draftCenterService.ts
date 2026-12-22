/**
 * Universal Draft Center 2.0 (V3.2 — BATCH 04)
 * - Strict userId + workspaceId isolation
 * - Explicit persistence state: PERSISTED | SESSION_ONLY | FAILED
 * - Fixes stale memoryFallback reads when localStorage returns null
 * - Per-draft-type allowlist schemas + targeted sensitive key filter
 *   (preserves benign keys like "mapPin" while blocking "smartLockPin", "password", "cccd", etc.)
 * - Validates schemaVersion, timestamps, and expiry strictly (rejects invalid dates)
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

export const DRAFT_SCHEMA_VERSION = 2;
const DEFAULT_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const STORAGE_KEY_PREFIX = 'nestra:draft:v1:';

export type DraftPersistenceState = 'PERSISTED' | 'SESSION_ONLY' | 'FAILED';

export interface DraftRecord<T = unknown> {
  draftId: string;
  userId: string;
  workspaceId: string;
  draftType: DraftType;
  payload: T;
  schemaVersion: number;
  updatedAt: string;
  expiresAt: string;
  persistenceState?: DraftPersistenceState;
}

/**
 * Per-draft-type allowlist schemas (unknown top-level keys dropped cleanly on save).
 */
export const DRAFT_PAYLOAD_ALLOWLIST: Readonly<Record<DraftType, readonly string[]>> = Object.freeze({
  LISTING: [
    'title',
    'category',
    'city',
    'district',
    'address',
    'mapPin',
    'baseRent',
    'depositAmount',
    'area',
    'maxOccupants',
    'amenities',
    'description',
    'electricityMode',
    'waterMode',
    'petAllowed',
    'availableFromDate',
    'nested',
  ],
  SEARCH: [
    'q',
    'query',
    'city',
    'district',
    'category',
    'landmarkId',
    'maxRent',
    'minRent',
    'bedrooms',
    'minArea',
    'amenities',
    'mapPin',
    'radiusKm',
    'sortBy',
  ],
  TOUR: ['title', 'tourDate', 'startTime', 'endTime', 'travelMode', 'pickedSelections', 'note', 'mapPin', 'nested'],
  OFFER: ['listingId', 'roomId', 'bedId', 'offeredRent', 'depositAmount', 'moveInDate', 'leaseTermMonths', 'occupants', 'note'],
  RENTAL_REQUEST: [
    'city',
    'district',
    'preferredPropertyTypes',
    'budgetMin',
    'budgetMax',
    'budgetMode',
    'occupants',
    'moveInDate',
    'leaseTermMonths',
    'requiredAmenities',
    'note',
  ],
  GROUP: ['groupName', 'city', 'targetDistricts', 'targetMoveIn', 'budgetPerPerson', 'memberInvites', 'note'],
  PASSPORT: ['displayName', 'occupationGroup', 'moveInDate', 'occupants', 'petSummary', 'bio', 'preferredAreas'],
  SERVICE_REQUEST: ['serviceCategory', 'listingId', 'roomId', 'preferredDate', 'timeSlot', 'items', 'budgetEstimate', 'note'],
});

// Memory store ONLY for keys explicitly written in SESSION_ONLY mode (e.g., quota/SSR/private mode)
const sessionOnlyStore = new Map<string, string>();

const SENSITIVE_EXACT_KEYS = new Set([
  'password',
  'passwd',
  'token',
  'accesstoken',
  'refreshtoken',
  'apitoken',
  'secret',
  'apikey',
  'cccd',
  'idnumber',
  'idnumbermasked',
  'cmnd',
  'passportnumber',
  'smartlockpin',
  'doorpin',
  'dooraccesscode',
  'cardpin',
  'cvv',
  'cardnumber',
  'banksecret',
  'privatekey',
  'biometric',
  'fingerprint',
]);

/**
 * Targeted sensitive key filter:
 * Blocks real credentials/PII while preserving benign UI keys such as "mapPin" or "pinLocation".
 */
export function isSensitiveDraftKey(key: string): boolean {
  const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (normalized === 'mappin' || normalized === 'pinlocation' || normalized === 'locationpin') {
    return false;
  }
  if (SENSITIVE_EXACT_KEYS.has(normalized)) return true;
  return (
    normalized.includes('password') ||
    normalized.includes('passwd') ||
    normalized.includes('secret') ||
    normalized.includes('apikey') ||
    normalized.includes('accesstoken') ||
    normalized.includes('refreshtoken') ||
    normalized.includes('apitoken') ||
    normalized.includes('smartlock') ||
    normalized.includes('doorpin') ||
    normalized.includes('cardpin') ||
    normalized.includes('privatekey') ||
    normalized.includes('cccd') ||
    normalized.includes('cmnd') ||
    normalized.includes('passportnumber') ||
    normalized.includes('biometric') ||
    normalized.includes('fingerprint')
  );
}

export function stripSensitiveDraftFields<T>(value: T, depth = 0): T {
  if (depth > 8 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripSensitiveDraftFields(item, depth + 1)) as unknown as T;
  }
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (isSensitiveDraftKey(k)) continue;
    clean[k] = stripSensitiveDraftFields(v, depth + 1);
  }
  return clean as T;
}

function applyAllowlistForType<T>(draftType: DraftType, payload: T): T {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return stripSensitiveDraftFields(payload);
  }
  const allowed = new Set(DRAFT_PAYLOAD_ALLOWLIST[draftType] || []);
  const filtered: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(payload as Record<string, unknown>)) {
    if (!allowed.has(k)) continue;
    if (isSensitiveDraftKey(k)) continue;
    filtered[k] = stripSensitiveDraftFields(v, 1);
  }
  return filtered as T;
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

function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim()) return false;
  const ms = Date.parse(value);
  return Number.isFinite(ms);
}

/**
 * Fix from V3.1: NEVER read stale memoryFallback when localStorage is available and returned null!
 * Only fall back to sessionOnlyStore for keys explicitly marked SESSION_ONLY or when storage is absent/broken.
 */
function storageGet(key: string): { raw: string | null; source: DraftPersistenceState } {
  if (hasLocalStorage()) {
    try {
      const fromDisk = window.localStorage.getItem(key);
      if (fromDisk !== null) {
        sessionOnlyStore.delete(key);
        return { raw: fromDisk, source: 'PERSISTED' };
      }
      if (sessionOnlyStore.has(key)) {
        return { raw: sessionOnlyStore.get(key) ?? null, source: 'SESSION_ONLY' };
      }
      return { raw: null, source: 'PERSISTED' };
    } catch {
      return {
        raw: sessionOnlyStore.get(key) ?? null,
        source: sessionOnlyStore.has(key) ? 'SESSION_ONLY' : 'FAILED',
      };
    }
  }
  return { raw: sessionOnlyStore.get(key) ?? null, source: 'SESSION_ONLY' };
}

function storageSet(key: string, value: string): DraftPersistenceState {
  if (hasLocalStorage()) {
    try {
      window.localStorage.setItem(key, value);
      sessionOnlyStore.delete(key);
      return 'PERSISTED';
    } catch {
      try {
        sessionOnlyStore.set(key, value);
        return 'SESSION_ONLY';
      } catch {
        return 'FAILED';
      }
    }
  }
  sessionOnlyStore.set(key, value);
  return 'SESSION_ONLY';
}

function storageRemove(key: string): void {
  if (hasLocalStorage()) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
  sessionOnlyStore.delete(key);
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
  for (const k of sessionOnlyStore.keys()) {
    if (k.startsWith(prefix)) keys.add(k);
  }
  return Array.from(keys);
}

export function isDraftStorageSessionOnly(): boolean {
  if (!hasLocalStorage()) return true;
  try {
    const probeKey = '__nestra_draft_probe__';
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return sessionOnlyStore.size > 0;
  } catch {
    return true;
  }
}

export function saveDraft<T>(input: {
  userId: string;
  workspaceId: string;
  draftType: DraftType;
  draftId?: string;
  payload: T;
  ttlMs?: number;
  nowMs?: number;
}):
  | {
      ok: true;
      draft: DraftRecord<T>;
      persistenceState: DraftPersistenceState;
      persistedToStorage: boolean;
      warning?: string;
    }
  | { ok: false; persistenceState: 'FAILED'; error: string } {
  if (!input.userId?.trim()) {
    return { ok: false, persistenceState: 'FAILED', error: 'Thiếu userId để lưu bản nháp an toàn.' };
  }
  if (!DRAFT_TYPES.includes(input.draftType)) {
    return { ok: false, persistenceState: 'FAILED', error: `Loại bản nháp không hợp lệ: ${String(input.draftType)}` };
  }

  const nowMs = Number.isFinite(input.nowMs) ? (input.nowMs as number) : Date.now();
  const ttlMs = Math.max(60_000, Number.isFinite(input.ttlMs) ? (input.ttlMs as number) : DEFAULT_TTL_MS);
  const draftId = input.draftId?.trim() || 'active';
  const workspaceId = input.workspaceId?.trim() || 'default';
  const sanitizedPayload = applyAllowlistForType(input.draftType, input.payload);

  const key = makeStorageKey(input.userId.trim(), workspaceId, input.draftType, draftId);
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

  const persistenceState = storageSet(key, JSON.stringify(draft));
  if (persistenceState === 'FAILED') {
    return { ok: false, persistenceState: 'FAILED', error: 'Không thể lưu bản nháp trên thiết bị này.' };
  }

  draft.persistenceState = persistenceState;
  return {
    ok: true,
    draft,
    persistenceState,
    persistedToStorage: persistenceState === 'PERSISTED',
    warning:
      persistenceState === 'SESSION_ONLY'
        ? 'Bản nháp chỉ đang lưu tạm trong phiên (SESSION_ONLY), có thể mất khi tải lại trang.'
        : undefined,
  };
}

function validateParsedDraft<T>(
  parsed: unknown,
  expected: { userId: string; workspaceId: string; draftType?: DraftType; nowMs: number }
): DraftRecord<T> | null {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const rec = parsed as Partial<DraftRecord<T>>;
  if (typeof rec.draftId !== 'string' || !rec.draftId.trim()) return null;
  if (typeof rec.userId !== 'string' || rec.userId !== expected.userId) return null;
  if (typeof rec.workspaceId !== 'string' || rec.workspaceId !== expected.workspaceId) return null;
  if (typeof rec.draftType !== 'string' || !DRAFT_TYPES.includes(rec.draftType as DraftType)) return null;
  if (expected.draftType && rec.draftType !== expected.draftType) return null;
  if (typeof rec.schemaVersion !== 'number' || (rec.schemaVersion !== 1 && rec.schemaVersion !== DRAFT_SCHEMA_VERSION)) {
    return null;
  }
  if (!isValidIsoDate(rec.updatedAt) || !isValidIsoDate(rec.expiresAt)) return null;
  if (Date.parse(rec.expiresAt) <= expected.nowMs) return null;
  if (!('payload' in rec) || rec.payload === null || typeof rec.payload !== 'object') return null;
  return rec as DraftRecord<T>;
}

export function loadDraft<T = unknown>(input: {
  userId: string;
  workspaceId: string;
  draftType: DraftType;
  draftId?: string;
  nowMs?: number;
}): DraftRecord<T> | null {
  if (!input.userId?.trim()) return null;
  const userId = input.userId.trim();
  const workspaceId = input.workspaceId?.trim() || 'default';
  const draftId = input.draftId?.trim() || 'active';
  const key = makeStorageKey(userId, workspaceId, input.draftType, draftId);
  const { raw, source } = storageGet(key);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    const valid = validateParsedDraft<T>(parsed, {
      userId,
      workspaceId,
      draftType: input.draftType,
      nowMs: Number.isFinite(input.nowMs) ? (input.nowMs as number) : Date.now(),
    });
    if (!valid) {
      storageRemove(key);
      return null;
    }
    return { ...valid, persistenceState: source };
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
  const userId = input.userId.trim();
  const workspaceId = input.workspaceId?.trim() || 'default';
  const safeUser = encodeURIComponent(userId);
  const safeWs = encodeURIComponent(workspaceId);
  const prefix = input.draftType
    ? `${STORAGE_KEY_PREFIX}${safeUser}:${safeWs}:${input.draftType}:`
    : `${STORAGE_KEY_PREFIX}${safeUser}:${safeWs}:`;

  const nowMs = Number.isFinite(input.nowMs) ? (input.nowMs as number) : Date.now();
  const results: DraftRecord[] = [];
  for (const key of storageListKeys(prefix)) {
    const { raw, source } = storageGet(key);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      const valid = validateParsedDraft(parsed, {
        userId,
        workspaceId,
        draftType: input.draftType,
        nowMs,
      });
      if (!valid) {
        storageRemove(key);
        continue;
      }
      results.push({ ...valid, persistenceState: source });
    } catch {
      storageRemove(key);
    }
  }
  return results.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function clearExpiredDrafts(nowMs: number = Date.now()): number {
  let removed = 0;
  for (const key of storageListKeys(STORAGE_KEY_PREFIX)) {
    const { raw } = storageGet(key);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as Partial<DraftRecord>;
      if (!isValidIsoDate(parsed.expiresAt) || Date.parse(parsed.expiresAt) <= nowMs) {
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
