/**
 * Universal Draft Center 3.0 (BATCH 03 & BATCH 04)
 * - Strict userId + workspaceId isolation
 * - Explicit persistence state: PERSISTED | SESSION_ONLY | FAILED
 * - Data-loss fix: compares BOTH persistent storage & sessionOnlyStore by (revision, updatedAt);
 *   an older persisted draft NEVER overwrites or deletes a newer SESSION_ONLY draft.
 * - Deletion tombstone + retry queue when persistent storage deletion fails.
 * - Strict per-draft-type runtime schema validation for all 8 draft types:
 *   types, ranges, string lengths, array item types, strict nested object schemas (mapPin {lat, lng}),
 *   max depth (4), max payload size (16 KB), targeted sensitive key blocking (preserves mapPin).
 * - Automatic v1 -> v2 schema migration preserving valid drafts.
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
export const DRAFT_MAX_DEPTH = 4;
export const DRAFT_MAX_PAYLOAD_BYTES = 16_384; // 16 KB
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
  revision: number;
  updatedAt: string;
  expiresAt: string;
  persistenceState?: DraftPersistenceState;
}

export interface DraftDeleteResult {
  ok: boolean;
  status: 'DELETED' | 'TOMBSTONED_PENDING_RETRY' | 'FAILED';
  pendingRetry: boolean;
  error?: string;
}

export interface DraftSchemaValidationResult {
  ok: boolean;
  errorCode?:
    | 'INVALID_PAYLOAD_TYPE'
    | 'PAYLOAD_TOO_LARGE'
    | 'PAYLOAD_TOO_DEEP'
    | 'FORBIDDEN_FIELD'
    | 'UNKNOWN_FIELD'
    | 'INVALID_FIELD_TYPE'
    | 'INVALID_FIELD_RANGE'
    | 'INVALID_DATE_FORMAT';
  field?: string;
  message?: string;
}

// Per-draft-type strict field specs
type FieldRule =
  | { kind: 'string'; maxLen?: number; isoDate?: boolean; enum?: readonly string[] }
  | { kind: 'number'; min?: number; max?: number; integer?: boolean }
  | { kind: 'boolean' }
  | { kind: 'stringArray'; maxItems?: number; maxItemLen?: number }
  | { kind: 'mapPin' }
  | { kind: 'objectArray'; maxItems?: number; fields: Record<string, FieldRule> };

const MAP_PIN_FIELDS: Readonly<Record<string, FieldRule>> = Object.freeze({
  lat: { kind: 'number', min: -90, max: 90 },
  lng: { kind: 'number', min: -180, max: 180 },
  label: { kind: 'string', maxLen: 200 },
});

const TOUR_STOP_FIELDS: Readonly<Record<string, FieldRule>> = Object.freeze({
  selectionId: { kind: 'string', maxLen: 240 },
  listingId: { kind: 'string', maxLen: 120 },
  buildingId: { kind: 'string', maxLen: 120 },
  roomId: { kind: 'string', maxLen: 120 },
  bedId: { kind: 'string', maxLen: 120 },
  visitType: { kind: 'string', enum: ['ROOM_VISIT', 'BUILDING_VISIT'] },
  note: { kind: 'string', maxLen: 500 },
});

const MEMBER_INVITE_FIELDS: Readonly<Record<string, FieldRule>> = Object.freeze({
  name: { kind: 'string', maxLen: 120 },
  email: { kind: 'string', maxLen: 180 },
  role: { kind: 'string', enum: ['OWNER', 'MEMBER', 'VIEWER'] },
});

const SERVICE_ITEM_FIELDS: Readonly<Record<string, FieldRule>> = Object.freeze({
  label: { kind: 'string', maxLen: 160 },
  quantity: { kind: 'number', min: 1, max: 500, integer: true },
  note: { kind: 'string', maxLen: 300 },
});

export const DRAFT_FIELD_SCHEMAS: Readonly<Record<DraftType, Readonly<Record<string, FieldRule>>>> = Object.freeze({
  LISTING: {
    title: { kind: 'string', maxLen: 240 },
    category: { kind: 'string', maxLen: 80 },
    city: { kind: 'string', maxLen: 100 },
    district: { kind: 'string', maxLen: 100 },
    address: { kind: 'string', maxLen: 300 },
    mapPin: { kind: 'mapPin' },
    baseRent: { kind: 'number', min: 0, max: 2_000_000_000 },
    depositAmount: { kind: 'number', min: 0, max: 10_000_000_000 },
    area: { kind: 'number', min: 0, max: 10_000 },
    maxOccupants: { kind: 'number', min: 1, max: 50, integer: true },
    amenities: { kind: 'stringArray', maxItems: 50, maxItemLen: 80 },
    description: { kind: 'string', maxLen: 4000 },
    electricityMode: { kind: 'string', maxLen: 40 },
    waterMode: { kind: 'string', maxLen: 40 },
    petAllowed: { kind: 'boolean' },
    availableFromDate: { kind: 'string', maxLen: 40, isoDate: true },
  },
  SEARCH: {
    q: { kind: 'string', maxLen: 240 },
    query: { kind: 'string', maxLen: 240 },
    city: { kind: 'string', maxLen: 100 },
    district: { kind: 'string', maxLen: 100 },
    category: { kind: 'string', maxLen: 80 },
    landmarkId: { kind: 'string', maxLen: 120 },
    maxRent: { kind: 'number', min: 0, max: 2_000_000_000 },
    minRent: { kind: 'number', min: 0, max: 2_000_000_000 },
    bedrooms: { kind: 'number', min: 0, max: 30, integer: true },
    minArea: { kind: 'number', min: 0, max: 10_000 },
    amenities: { kind: 'stringArray', maxItems: 40, maxItemLen: 80 },
    mapPin: { kind: 'mapPin' },
    radiusKm: { kind: 'number', min: 0.1, max: 100 },
    sortBy: { kind: 'string', maxLen: 60 },
  },
  TOUR: {
    title: { kind: 'string', maxLen: 200 },
    tourDate: { kind: 'string', maxLen: 40, isoDate: true },
    startTime: { kind: 'string', maxLen: 20 },
    endTime: { kind: 'string', maxLen: 20 },
    travelMode: { kind: 'string', maxLen: 40 },
    pickedSelections: { kind: 'objectArray', maxItems: 20, fields: TOUR_STOP_FIELDS },
    note: { kind: 'string', maxLen: 1000 },
    mapPin: { kind: 'mapPin' },
  },
  OFFER: {
    listingId: { kind: 'string', maxLen: 120 },
    roomId: { kind: 'string', maxLen: 120 },
    bedId: { kind: 'string', maxLen: 120 },
    offeredRent: { kind: 'number', min: 0, max: 2_000_000_000 },
    depositAmount: { kind: 'number', min: 0, max: 10_000_000_000 },
    moveInDate: { kind: 'string', maxLen: 40, isoDate: true },
    leaseTermMonths: { kind: 'number', min: 1, max: 120, integer: true },
    occupants: { kind: 'number', min: 1, max: 50, integer: true },
    note: { kind: 'string', maxLen: 1500 },
  },
  RENTAL_REQUEST: {
    city: { kind: 'string', maxLen: 100 },
    district: { kind: 'string', maxLen: 100 },
    preferredPropertyTypes: { kind: 'stringArray', maxItems: 20, maxItemLen: 80 },
    budgetMin: { kind: 'number', min: 0, max: 2_000_000_000 },
    budgetMax: { kind: 'number', min: 0, max: 2_000_000_000 },
    budgetMode: { kind: 'string', maxLen: 40 },
    occupants: { kind: 'number', min: 1, max: 50, integer: true },
    moveInDate: { kind: 'string', maxLen: 40, isoDate: true },
    leaseTermMonths: { kind: 'number', min: 1, max: 120, integer: true },
    requiredAmenities: { kind: 'stringArray', maxItems: 40, maxItemLen: 80 },
    note: { kind: 'string', maxLen: 1500 },
  },
  GROUP: {
    groupName: { kind: 'string', maxLen: 160 },
    city: { kind: 'string', maxLen: 100 },
    targetDistricts: { kind: 'stringArray', maxItems: 20, maxItemLen: 100 },
    targetMoveIn: { kind: 'string', maxLen: 40, isoDate: true },
    budgetPerPerson: { kind: 'number', min: 0, max: 1_000_000_000 },
    memberInvites: { kind: 'objectArray', maxItems: 20, fields: MEMBER_INVITE_FIELDS },
    note: { kind: 'string', maxLen: 1000 },
  },
  PASSPORT: {
    displayName: { kind: 'string', maxLen: 120 },
    occupationGroup: { kind: 'string', maxLen: 100 },
    moveInDate: { kind: 'string', maxLen: 40, isoDate: true },
    occupants: { kind: 'number', min: 1, max: 50, integer: true },
    petSummary: { kind: 'string', maxLen: 240 },
    bio: { kind: 'string', maxLen: 1000 },
    preferredAreas: { kind: 'stringArray', maxItems: 20, maxItemLen: 100 },
  },
  SERVICE_REQUEST: {
    serviceCategory: { kind: 'string', maxLen: 80 },
    listingId: { kind: 'string', maxLen: 120 },
    roomId: { kind: 'string', maxLen: 120 },
    preferredDate: { kind: 'string', maxLen: 40, isoDate: true },
    timeSlot: { kind: 'string', maxLen: 60 },
    items: { kind: 'objectArray', maxItems: 30, fields: SERVICE_ITEM_FIELDS },
    budgetEstimate: { kind: 'number', min: 0, max: 1_000_000_000 },
    note: { kind: 'string', maxLen: 1500 },
  },
});

/**
 * Derived allowlist exported for backward compatibility with existing callers/tests.
 */
export const DRAFT_PAYLOAD_ALLOWLIST: Readonly<Record<DraftType, readonly string[]>> = Object.freeze(
  DRAFT_TYPES.reduce((acc, type) => {
    acc[type] = Object.freeze(Object.keys(DRAFT_FIELD_SCHEMAS[type]));
    return acc;
  }, {} as Record<DraftType, readonly string[]>)
);

// Session-only store for drafts written while localStorage is unavailable or quota-full
const sessionOnlyStore = new Map<string, string>();
// Tombstones for keys deleted while localStorage failed to remove (prevent resurrection!)
const pendingDeleteTombstones = new Set<string>();
// Monotonic per-key revision tracker to prevent stale overwrite even within the same millisecond
const keyRevisionCounter = new Map<string, number>();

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

const PROTOTYPE_POLLUTION_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Fail-closed recursive sanitizer (BATCH 02):
 * - NEVER returns uninspected raw objects when depth exceeds DRAFT_MAX_DEPTH (returns undefined).
 * - Blocks circular references using WeakSet tracking (returns undefined).
 * - Blocks prototype-pollution keys (__proto__, constructor, prototype).
 * - Strips all sensitive keys recursively.
 */
export function stripSensitiveDraftFields<T>(
  value: T,
  depth = 0,
  seen: WeakSet<object> = new WeakSet()
): T {
  if (value === null || typeof value !== 'object') return value;
  if (depth > DRAFT_MAX_DEPTH) {
    // Fail-closed: NEVER return uninspected raw objects beyond max depth
    return (Array.isArray(value) ? [] : undefined) as unknown as T;
  }
  const objRef = value as object;
  if (seen.has(objRef)) {
    // Fail-closed on circular references
    return (Array.isArray(value) ? [] : undefined) as unknown as T;
  }
  seen.add(objRef);
  try {
    if (Array.isArray(value)) {
      const out: unknown[] = [];
      for (const item of value) {
        const cleaned = stripSensitiveDraftFields(item, depth + 1, seen);
        if (cleaned !== undefined) out.push(cleaned);
      }
      return out as unknown as T;
    }
    const clean: Record<string, unknown> = Object.create(null);
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (PROTOTYPE_POLLUTION_KEYS.has(k)) continue;
      if (isSensitiveDraftKey(k)) continue;
      const cleaned = stripSensitiveDraftFields(v, depth + 1, seen);
      if (cleaned !== undefined) clean[k] = cleaned;
    }
    // Convert back to plain object without inheriting polluted prototypes
    return Object.assign({}, clean) as T;
  } finally {
    seen.delete(objRef);
  }
}

/**
 * Honest advisory check: key filtering alone cannot guarantee PII-free free text.
 * Detects obvious Vietnamese CCCD (12 digits), long card-like numbers, or inline passwords.
 */
export function detectPotentialPiiInFreeText(value: unknown, path = '', depth = 0): string[] {
  if (depth > DRAFT_MAX_DEPTH || value === null || value === undefined) return [];
  if (typeof value === 'string') {
    const warnings: string[] = [];
    if (/\b\d{12}\b/.test(value)) warnings.push(`${path || 'text'}:POSSIBLE_ID_NUMBER`);
    if (/\b(?:\d[ -]*?){15,16}\b/.test(value)) warnings.push(`${path || 'text'}:POSSIBLE_CARD_NUMBER`);
    if (/(?:password|mat\s*khau|mật\s*khẩu)\s*[:=]\s*\S+/i.test(value)) {
      warnings.push(`${path || 'text'}:POSSIBLE_INLINE_PASSWORD`);
    }
    return warnings;
  }
  if (typeof value !== 'object') return [];
  if (Array.isArray(value)) {
    return value.flatMap((item, idx) => detectPotentialPiiInFreeText(item, `${path}[${idx}]`, depth + 1));
  }
  return Object.entries(value as Record<string, unknown>).flatMap(([k, v]) =>
    detectPotentialPiiInFreeText(v, path ? `${path}.${k}` : k, depth + 1)
  );
}

function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim()) return false;
  const ms = Date.parse(value);
  return Number.isFinite(ms);
}

function measureDepth(value: unknown, current = 0, seen: WeakSet<object> = new WeakSet()): number {
  if (value === null || typeof value !== 'object') return current;
  if (current > DRAFT_MAX_DEPTH + 1) return current;
  const objRef = value as object;
  if (seen.has(objRef)) return DRAFT_MAX_DEPTH + 2; // treat circular ref as too deep (fail-closed)
  seen.add(objRef);
  try {
    if (Array.isArray(value)) {
      return value.reduce<number>((max, item) => Math.max(max, measureDepth(item, current + 1, seen)), current);
    }
    return Object.values(value as Record<string, unknown>).reduce<number>(
      (max, v) => Math.max(max, measureDepth(v, current + 1, seen)),
      current
    );
  } finally {
    seen.delete(objRef);
  }
}

function detectSensitiveKeyRecursive(
  value: unknown,
  path = '',
  depth = 0,
  seen: WeakSet<object> = new WeakSet()
): string | null {
  if (depth > DRAFT_MAX_DEPTH + 1 || value === null || typeof value !== 'object') return null;
  const objRef = value as object;
  if (seen.has(objRef)) return path || 'CIRCULAR_REF';
  seen.add(objRef);
  try {
    if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i += 1) {
        const hit = detectSensitiveKeyRecursive(value[i], `${path}[${i}]`, depth + 1, seen);
        if (hit) return hit;
      }
      return null;
    }
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const fieldPath = path ? `${path}.${k}` : k;
      if (PROTOTYPE_POLLUTION_KEYS.has(k)) return fieldPath;
      if (isSensitiveDraftKey(k)) return fieldPath;
      const hit = detectSensitiveKeyRecursive(v, fieldPath, depth + 1, seen);
      if (hit) return hit;
    }
    return null;
  } finally {
    seen.delete(objRef);
  }
}

function validateFieldValue(fieldPath: string, value: unknown, rule: FieldRule): DraftSchemaValidationResult {
  if (value === undefined || value === null) return { ok: true };

  switch (rule.kind) {
    case 'string': {
      if (typeof value !== 'string') {
        return { ok: false, errorCode: 'INVALID_FIELD_TYPE', field: fieldPath, message: `Trường ${fieldPath} phải là chuỗi.` };
      }
      if (rule.maxLen && value.length > rule.maxLen) {
        return {
          ok: false,
          errorCode: 'INVALID_FIELD_RANGE',
          field: fieldPath,
          message: `Trường ${fieldPath} vượt quá độ dài ${rule.maxLen} ký tự.`,
        };
      }
      if (rule.enum && value !== '' && !rule.enum.includes(value)) {
        return {
          ok: false,
          errorCode: 'INVALID_FIELD_RANGE',
          field: fieldPath,
          message: `Giá trị trường ${fieldPath} không hợp lệ.`,
        };
      }
      if (rule.isoDate && value !== '' && !isValidIsoDate(value)) {
        return {
          ok: false,
          errorCode: 'INVALID_DATE_FORMAT',
          field: fieldPath,
          message: `Trường ngày ${fieldPath} không đúng định dạng ISO.`,
        };
      }
      return { ok: true };
    }
    case 'number': {
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        return { ok: false, errorCode: 'INVALID_FIELD_TYPE', field: fieldPath, message: `Trường ${fieldPath} phải là số hợp lệ.` };
      }
      if (rule.integer && !Number.isInteger(value)) {
        return { ok: false, errorCode: 'INVALID_FIELD_TYPE', field: fieldPath, message: `Trường ${fieldPath} phải là số nguyên.` };
      }
      if (typeof rule.min === 'number' && value < rule.min) {
        return { ok: false, errorCode: 'INVALID_FIELD_RANGE', field: fieldPath, message: `Trường ${fieldPath} nhỏ hơn mức tối thiểu ${rule.min}.` };
      }
      if (typeof rule.max === 'number' && value > rule.max) {
        return { ok: false, errorCode: 'INVALID_FIELD_RANGE', field: fieldPath, message: `Trường ${fieldPath} vượt quá mức tối đa ${rule.max}.` };
      }
      return { ok: true };
    }
    case 'boolean': {
      if (typeof value !== 'boolean') {
        return { ok: false, errorCode: 'INVALID_FIELD_TYPE', field: fieldPath, message: `Trường ${fieldPath} phải là boolean.` };
      }
      return { ok: true };
    }
    case 'stringArray': {
      if (!Array.isArray(value)) {
        return { ok: false, errorCode: 'INVALID_FIELD_TYPE', field: fieldPath, message: `Trường ${fieldPath} phải là mảng chuỗi.` };
      }
      if (rule.maxItems && value.length > rule.maxItems) {
        return { ok: false, errorCode: 'INVALID_FIELD_RANGE', field: fieldPath, message: `Mảng ${fieldPath} vượt quá ${rule.maxItems} phần tử.` };
      }
      for (let i = 0; i < value.length; i += 1) {
        const item = value[i];
        if (typeof item !== 'string') {
          return { ok: false, errorCode: 'INVALID_FIELD_TYPE', field: `${fieldPath}[${i}]`, message: `Phần tử ${fieldPath}[${i}] phải là chuỗi.` };
        }
        if (rule.maxItemLen && item.length > rule.maxItemLen) {
          return { ok: false, errorCode: 'INVALID_FIELD_RANGE', field: `${fieldPath}[${i}]`, message: `Phần tử ${fieldPath}[${i}] quá dài.` };
        }
      }
      return { ok: true };
    }
    case 'mapPin': {
      if (typeof value !== 'object' || Array.isArray(value)) {
        return { ok: false, errorCode: 'INVALID_FIELD_TYPE', field: fieldPath, message: `Trường ${fieldPath} phải là tọa độ { lat, lng }.` };
      }
      const obj = value as Record<string, unknown>;
      for (const k of Object.keys(obj)) {
        const subRule = MAP_PIN_FIELDS[k];
        if (!subRule) {
          return { ok: false, errorCode: 'UNKNOWN_FIELD', field: `${fieldPath}.${k}`, message: `Trường không hợp lệ trong ${fieldPath}: ${k}.` };
        }
        const subRes = validateFieldValue(`${fieldPath}.${k}`, obj[k], subRule);
        if (!subRes.ok) return subRes;
      }
      if (typeof obj.lat !== 'number' || typeof obj.lng !== 'number') {
        return { ok: false, errorCode: 'INVALID_FIELD_TYPE', field: fieldPath, message: `${fieldPath} phải có lat và lng kiểu số.` };
      }
      return { ok: true };
    }
    case 'objectArray': {
      if (!Array.isArray(value)) {
        return { ok: false, errorCode: 'INVALID_FIELD_TYPE', field: fieldPath, message: `Trường ${fieldPath} phải là mảng đối tượng.` };
      }
      if (rule.maxItems && value.length > rule.maxItems) {
        return { ok: false, errorCode: 'INVALID_FIELD_RANGE', field: fieldPath, message: `Mảng ${fieldPath} vượt quá ${rule.maxItems} phần tử.` };
      }
      for (let i = 0; i < value.length; i += 1) {
        const item = value[i];
        if (!item || typeof item !== 'object' || Array.isArray(item)) {
          return { ok: false, errorCode: 'INVALID_FIELD_TYPE', field: `${fieldPath}[${i}]`, message: `Phần tử ${fieldPath}[${i}] phải là object.` };
        }
        const obj = item as Record<string, unknown>;
        for (const k of Object.keys(obj)) {
          const subRule = rule.fields[k];
          if (!subRule) {
            return { ok: false, errorCode: 'UNKNOWN_FIELD', field: `${fieldPath}[${i}].${k}`, message: `Trường không hợp lệ: ${fieldPath}[${i}].${k}.` };
          }
          const subRes = validateFieldValue(`${fieldPath}[${i}].${k}`, obj[k], subRule);
          if (!subRes.ok) return subRes;
        }
      }
      return { ok: true };
    }
  }
}

/**
 * Strict runtime validator for all 8 draft types.
 * Checks object type, JSON size (<=16KB), depth (<=4), forbidden keys, allowlisted keys,
 * exact primitive/nested/array element types, string lengths, numeric ranges, and ISO dates.
 */
export function validateDraftPayloadStrict(
  draftType: DraftType,
  payload: unknown
): DraftSchemaValidationResult {
  if (!DRAFT_TYPES.includes(draftType)) {
    return { ok: false, errorCode: 'INVALID_PAYLOAD_TYPE', message: `Loại bản nháp không hợp lệ: ${String(draftType)}.` };
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, errorCode: 'INVALID_PAYLOAD_TYPE', message: 'Payload bản nháp phải là JSON object.' };
  }

  let serialized = '';
  try {
    serialized = JSON.stringify(payload);
  } catch {
    return { ok: false, errorCode: 'INVALID_PAYLOAD_TYPE', message: 'Payload bản nháp không thể tuần tự hóa JSON.' };
  }

  const byteLen = new TextEncoder().encode(serialized).length;
  if (byteLen > DRAFT_MAX_PAYLOAD_BYTES) {
    return {
      ok: false,
      errorCode: 'PAYLOAD_TOO_LARGE',
      message: `Bản nháp vượt quá giới hạn ${DRAFT_MAX_PAYLOAD_BYTES} bytes.`,
    };
  }

  const depth = measureDepth(payload);
  if (depth > DRAFT_MAX_DEPTH) {
    return {
      ok: false,
      errorCode: 'PAYLOAD_TOO_DEEP',
      message: `Cấu trúc bản nháp lồng nhau vượt quá độ sâu tối đa (${DRAFT_MAX_DEPTH}).`,
    };
  }

  const sensitivePath = detectSensitiveKeyRecursive(payload);
  if (sensitivePath) {
    return {
      ok: false,
      errorCode: 'FORBIDDEN_FIELD',
      field: sensitivePath,
      message: `Từ chối lưu trường dữ liệu nhạy cảm: ${sensitivePath}.`,
    };
  }

  const schema = DRAFT_FIELD_SCHEMAS[draftType];
  for (const [k, v] of Object.entries(payload as Record<string, unknown>)) {
    const rule = schema[k];
    if (!rule) {
      return {
        ok: false,
        errorCode: 'UNKNOWN_FIELD',
        field: k,
        message: `Trường không nằm trong schema bản nháp ${draftType}: ${k}.`,
      };
    }
    const res = validateFieldValue(k, v, rule);
    if (!res.ok) return res;
  }

  return { ok: true };
}

function sanitizeAllowlistForSave<T>(draftType: DraftType, payload: T): { sanitized: T; droppedFields: string[] } {
  const droppedFields: string[] = [];
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { sanitized: stripSensitiveDraftFields(payload), droppedFields };
  }
  const schema = DRAFT_FIELD_SCHEMAS[draftType];
  const filtered: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(payload as Record<string, unknown>)) {
    if (PROTOTYPE_POLLUTION_KEYS.has(k) || isSensitiveDraftKey(k)) {
      droppedFields.push(k);
      continue;
    }
    if (!(k in schema)) {
      droppedFields.push(k);
      continue;
    }
    const cleaned = stripSensitiveDraftFields(v, 1);
    if (cleaned !== undefined) {
      filtered[k] = cleaned;
    } else {
      droppedFields.push(k);
    }
  }
  return { sanitized: filtered as T, droppedFields };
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

function compareFreshness(a: Pick<DraftRecord, 'revision' | 'updatedAt'>, b: Pick<DraftRecord, 'revision' | 'updatedAt'>): number {
  const timeA = Date.parse(a.updatedAt) || 0;
  const timeB = Date.parse(b.updatedAt) || 0;
  if (timeA !== timeB) return timeA - timeB;
  return (a.revision || 0) - (b.revision || 0);
}

/**
 * Automatic v1 -> v2 schema migration preserving valid drafts.
 */
function migrateAndValidateRecord<T>(
  raw: string,
  expected: { userId: string; workspaceId: string; draftType?: DraftType; nowMs: number }
): DraftRecord<T> | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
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
  if (!('payload' in rec) || rec.payload === null || typeof rec.payload !== 'object' || Array.isArray(rec.payload)) {
    return null;
  }

  // Migrate v1 payload cleanly by dropping unknown/sensitive legacy keys before strict validation
  const sanitizedPayload =
    rec.schemaVersion === 1
      ? sanitizeAllowlistForSave(rec.draftType as DraftType, rec.payload as T).sanitized
      : (rec.payload as T);

  const strict = validateDraftPayloadStrict(rec.draftType as DraftType, sanitizedPayload);
  if (!strict.ok) return null;

  return {
    draftId: rec.draftId,
    userId: rec.userId,
    workspaceId: rec.workspaceId,
    draftType: rec.draftType as DraftType,
    payload: sanitizedPayload,
    schemaVersion: DRAFT_SCHEMA_VERSION,
    revision: typeof rec.revision === 'number' && rec.revision > 0 ? rec.revision : 1,
    updatedAt: rec.updatedAt,
    expiresAt: rec.expiresAt,
  };
}

/**
 * Fix for P0 data-loss bug:
 * Reads BOTH localStorage AND sessionOnlyStore, validates both, respects deletion tombstones,
 * and returns the NEWER valid record without ever deleting a newer SESSION_ONLY draft!
 */
function readNewestCandidate<T>(
  key: string,
  expected: { userId: string; workspaceId: string; draftType?: DraftType; nowMs: number }
): { record: DraftRecord<T> | null; source: DraftPersistenceState } {
  if (pendingDeleteTombstones.has(key)) {
    return { record: null, source: 'PERSISTED' };
  }

  let diskRec: DraftRecord<T> | null = null;
  let diskError = false;
  if (hasLocalStorage()) {
    try {
      const rawDisk = window.localStorage.getItem(key);
      if (rawDisk !== null) {
        diskRec = migrateAndValidateRecord<T>(rawDisk, expected);
        if (!diskRec) {
          try {
            window.localStorage.removeItem(key);
          } catch {
            // ignore cleanup failure
          }
        }
      }
    } catch {
      diskError = true;
    }
  }

  let memRec: DraftRecord<T> | null = null;
  const rawMem = sessionOnlyStore.get(key);
  if (rawMem !== undefined) {
    memRec = migrateAndValidateRecord<T>(rawMem, expected);
    if (!memRec) {
      sessionOnlyStore.delete(key);
    }
  }

  if (diskRec && memRec) {
    if (compareFreshness(memRec, diskRec) > 0) {
      // Newer SESSION_ONLY draft MUST win over older persisted draft!
      return { record: memRec, source: 'SESSION_ONLY' };
    }
    // Persisted draft is equal or newer; safe to drop stale session copy
    sessionOnlyStore.delete(key);
    return { record: diskRec, source: 'PERSISTED' };
  }

  if (memRec) return { record: memRec, source: 'SESSION_ONLY' };
  if (diskRec) return { record: diskRec, source: 'PERSISTED' };
  return { record: null, source: diskError ? 'FAILED' : 'PERSISTED' };
}

function storageSet(key: string, value: string): DraftPersistenceState {
  pendingDeleteTombstones.delete(key);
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

function storageRemoveWithStatus(key: string): DraftDeleteResult {
  sessionOnlyStore.delete(key);
  if (hasLocalStorage()) {
    try {
      window.localStorage.removeItem(key);
      pendingDeleteTombstones.delete(key);
      return { ok: true, status: 'DELETED', pendingRetry: false };
    } catch {
      // Track tombstone so the failed-to-delete disk draft can NEVER resurrect on read!
      pendingDeleteTombstones.add(key);
      return {
        ok: false,
        status: 'TOMBSTONED_PENDING_RETRY',
        pendingRetry: true,
        error:
          'Không thể xóa bản nháp khỏi localStorage ngay lúc này; đã đánh dấu xóa tạm trong bộ nhớ phiên (có thể xuất hiện lại nếu tải lại trang trước khi bộ nhớ phục hồi).',
      };
    }
  }
  pendingDeleteTombstones.delete(key);
  return { ok: true, status: 'DELETED', pendingRetry: false };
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

/**
 * Retries writing SESSION_ONLY drafts and tombstoned deletions once localStorage recovers.
 */
export function flushSessionDraftsToStorage(): { flushed: number; failed: number; deletedRetries: number } {
  let flushed = 0;
  let failed = 0;
  let deletedRetries = 0;

  if (!hasLocalStorage()) {
    return { flushed, failed: sessionOnlyStore.size, deletedRetries };
  }

  for (const key of Array.from(pendingDeleteTombstones)) {
    try {
      window.localStorage.removeItem(key);
      pendingDeleteTombstones.delete(key);
      deletedRetries += 1;
    } catch {
      // keep tombstone
    }
  }

  for (const [key, raw] of Array.from(sessionOnlyStore.entries())) {
    if (pendingDeleteTombstones.has(key)) {
      sessionOnlyStore.delete(key);
      continue;
    }
    try {
      window.localStorage.setItem(key, raw);
      sessionOnlyStore.delete(key);
      flushed += 1;
    } catch {
      failed += 1;
    }
  }
  return { flushed, failed, deletedRetries };
}

export function getPendingDeleteTombstoneCount(): number {
  return pendingDeleteTombstones.size;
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
  strictSchema?: boolean; // Optional opt-in to reject unknown keys instead of stripping them
}):
  | {
      ok: true;
      draft: DraftRecord<T>;
      persistenceState: DraftPersistenceState;
      persistedToStorage: boolean;
      droppedFields?: string[];
      freeTextPiiWarnings?: string[];
      warning?: string;
    }
  | { ok: false; persistenceState: 'FAILED'; error: string; errorCode?: string } {
  if (!input.userId?.trim()) {
    return { ok: false, persistenceState: 'FAILED', errorCode: 'MISSING_USER', error: 'Thiếu userId để lưu bản nháp an toàn.' };
  }
  if (!DRAFT_TYPES.includes(input.draftType)) {
    return { ok: false, persistenceState: 'FAILED', errorCode: 'INVALID_TYPE', error: `Loại bản nháp không hợp lệ: ${String(input.draftType)}` };
  }

  const nowMs = Number.isFinite(input.nowMs) ? (input.nowMs as number) : Date.now();
  const ttlMs = Math.max(60_000, Number.isFinite(input.ttlMs) ? (input.ttlMs as number) : DEFAULT_TTL_MS);
  const draftId = input.draftId?.trim() || 'active';
  const workspaceId = input.workspaceId?.trim() || 'default';
  const userId = input.userId.trim();

  let payloadToSave: T;
  let droppedFields: string[] = [];
  if (input.strictSchema) {
    payloadToSave = input.payload;
  } else {
    const cleanRes = sanitizeAllowlistForSave(input.draftType, input.payload);
    payloadToSave = cleanRes.sanitized;
    droppedFields = cleanRes.droppedFields;
  }

  const schemaRes = validateDraftPayloadStrict(input.draftType, payloadToSave);
  if (!schemaRes.ok) {
    return {
      ok: false,
      persistenceState: 'FAILED',
      errorCode: schemaRes.errorCode,
      error: schemaRes.message || 'Payload bản nháp không hợp lệ theo schema.',
    };
  }

  const freeTextPiiWarnings = detectPotentialPiiInFreeText(payloadToSave);
  const key = makeStorageKey(userId, workspaceId, input.draftType, draftId);
  const existing = readNewestCandidate<T>(key, { userId, workspaceId, draftType: input.draftType, nowMs });
  const nextRevision = Math.max(
    (keyRevisionCounter.get(key) || 0) + 1,
    (existing.record?.revision || 0) + 1
  );
  keyRevisionCounter.set(key, nextRevision);

  const draft: DraftRecord<T> = {
    draftId,
    userId,
    workspaceId,
    draftType: input.draftType,
    payload: payloadToSave,
    schemaVersion: DRAFT_SCHEMA_VERSION,
    revision: nextRevision,
    updatedAt: new Date(nowMs).toISOString(),
    expiresAt: new Date(nowMs + ttlMs).toISOString(),
  };

  const persistenceState = storageSet(key, JSON.stringify(draft));
  if (persistenceState === 'FAILED') {
    return { ok: false, persistenceState: 'FAILED', errorCode: 'STORAGE_FAILED', error: 'Không thể lưu bản nháp trên thiết bị này.' };
  }

  draft.persistenceState = persistenceState;
  const warnings: string[] = [];
  if (persistenceState === 'SESSION_ONLY') {
    warnings.push('Bản nháp chỉ đang lưu tạm trong phiên (SESSION_ONLY), có thể mất khi tải lại trang.');
  }
  if (droppedFields.length > 0) {
    warnings.push(`Một số trường không thuộc schema hoặc nhạy cảm đã được loại bỏ: ${droppedFields.join(', ')}.`);
  }
  if (freeTextPiiWarnings.length > 0) {
    warnings.push('Phát hiện nội dung có thể chứa dữ liệu cá nhân trong văn bản tự do; vui lòng không nhập CCCD/thẻ/mật khẩu.');
  }

  return {
    ok: true,
    draft,
    persistenceState,
    persistedToStorage: persistenceState === 'PERSISTED',
    droppedFields: droppedFields.length > 0 ? droppedFields : undefined,
    freeTextPiiWarnings: freeTextPiiWarnings.length > 0 ? freeTextPiiWarnings : undefined,
    warning: warnings.length > 0 ? warnings.join(' ') : undefined,
  };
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
  const nowMs = Number.isFinite(input.nowMs) ? (input.nowMs as number) : Date.now();
  const { record, source } = readNewestCandidate<T>(key, { userId, workspaceId, draftType: input.draftType, nowMs });
  if (!record) return null;
  return { ...record, persistenceState: source };
}

export function deleteDraft(input: {
  userId: string;
  workspaceId: string;
  draftType: DraftType;
  draftId?: string;
}): DraftDeleteResult {
  if (!input.userId?.trim()) {
    return { ok: false, status: 'FAILED', pendingRetry: false, error: 'Thiếu userId.' };
  }
  const workspaceId = input.workspaceId?.trim() || 'default';
  const draftId = input.draftId?.trim() || 'active';
  const key = makeStorageKey(input.userId.trim(), workspaceId, input.draftType, draftId);
  return storageRemoveWithStatus(key);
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
    const { record, source } = readNewestCandidate(key, {
      userId,
      workspaceId,
      draftType: input.draftType,
      nowMs,
    });
    if (!record) continue;
    results.push({ ...record, persistenceState: source });
  }
  return results.sort((a, b) => compareFreshness(b, a));
}

export function clearExpiredDrafts(nowMs: number = Date.now()): number {
  let removed = 0;
  for (const key of storageListKeys(STORAGE_KEY_PREFIX)) {
    let raw: string | null = null;
    if (hasLocalStorage()) {
      try {
        raw = window.localStorage.getItem(key);
      } catch {
        raw = null;
      }
    }
    if (raw === null) raw = sessionOnlyStore.get(key) ?? null;
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as Partial<DraftRecord>;
      if (!isValidIsoDate(parsed.expiresAt) || Date.parse(parsed.expiresAt) <= nowMs) {
        storageRemoveWithStatus(key);
        removed += 1;
      }
    } catch {
      storageRemoveWithStatus(key);
      removed += 1;
    }
  }
  return removed;
}
