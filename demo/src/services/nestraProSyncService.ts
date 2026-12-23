import type { NestraProSyncAdapter } from '../types/v14';
import type {
  NestraProConflict,
  NestraProReferralLead,
  NestraProSyncLog,
  UnifiedDatabaseState,
} from '../types/domain';

export const NESTRA_PRO_CONTRACT_VERSION = '3.2.0';
export const NESTRA_PRO_MAX_PAYLOAD_BYTES = 32_768;
export const NESTRA_PRO_MAX_PAYLOAD_DEPTH = 6;

export const NESTRA_PRO_RETRY_POLICY = Object.freeze({
  maxAttempts: 4,
  baseDelayMs: 500,
  maxDelayMs: 15_000,
  backoffMultiplier: 2,
  retryableStatusCodes: [408, 429, 500, 502, 503, 504],
});

export type NestraProInboundEventType =
  | 'BUILDING_CREATED'
  | 'PUBLIC_PROPERTY_UPDATED'
  | 'ROOM_STATUS_CHANGED'
  | 'ROOM_PRICE_UPDATED'
  | 'MEDIA_UPDATED'
  | 'LISTING_PUBLISHED'
  | 'OPERATOR_PROFILE_UPDATED';

export type NestraProOutboundEventType =
  | 'LEAD_TRANSFERRED'
  | 'VIEWING_APPOINTMENT_REQUESTED'
  | 'RENTAL_APPLICATION_SUBMITTED'
  | 'ACCEPTED_OFFER_RECORDED'
  | 'MOVE_IN_REQUESTED'
  | 'REFERRAL_CREATED'
  | 'SERVICE_REQUEST_CREATED';

export type NestraProSyncEventType = NestraProInboundEventType | NestraProOutboundEventType;

export type NestraProBridgeStatus =
  | 'MOCK_SUCCESS'
  | 'NOT_CONFIGURED'
  | 'QUEUED'
  | 'SYNCED'
  | 'FAILED'
  | 'REJECTED';

export interface NestraProBridgeEvent {
  eventId: string;
  eventType: NestraProSyncEventType;
  schemaVersion: string;
  source: 'NESTRA_MARKETPLACE' | 'NESTRA_PRO';
  destination: 'NESTRA_MARKETPLACE' | 'NESTRA_PRO';
  organizationId: string;
  occurredAt: string;
  idempotencyKey: string;
  correlationId: string;
  payload: Record<string, unknown>;
}

export interface NestraProOutboxItem {
  event: NestraProBridgeEvent;
  status: NestraProBridgeStatus;
  attempts: number;
  maxAttempts: number;
  lastErrorCode?: string;
  lastErrorMessage?: string;
  deadLettered: boolean;
  updatedAt: string;
}

export interface NestraProExternalRefMap {
  nestraEntityType: 'BUILDING' | 'ROOM' | 'LISTING' | 'LEAD' | 'APPOINTMENT' | 'OFFER';
  nestraId: string;
  nestraProExternalId: string;
  sourceOfTruth: 'NESTRA_MARKETPLACE' | 'NESTRA_PRO';
  lastSyncedAt: string;
}

export interface NestraProIntegrationAdapter {
  readonly mode: 'MOCK' | 'FUTURE_API';
  readonly providerName: string;
  readonly isConnected: boolean;
  readonly contractVersion: string;
  readonly supportsAutoLockDisableOnDebt: false;
  syncEvent(event: {
    eventType: NestraProSyncEventType;
    idempotencyKey: string;
    payload: Record<string, unknown>;
    schemaVersion?: string;
  }): Promise<{
    ok: boolean;
    status: NestraProBridgeStatus;
    errorCode?: string;
    error?: string;
    blockedFields?: string[];
    unknownFields?: string[];
  }>;
}

/**
 * Defense-in-depth sensitive field list (SECONDARY layer).
 * Primary enforcement uses strict event-specific ALLOWLIST schemas below.
 */
export const FORBIDDEN_NESTRA_PRO_SYNC_FIELDS = [
  'cccd',
  'idNumber',
  'idNumberMasked',
  'cmnd',
  'passportNumber',
  'privateContractPdf',
  'privateContract',
  'privateDebt',
  'debtLedger',
  'smartLockPin',
  'smartLockCredential',
  'doorAccessCode',
  'accessToken',
  'refreshToken',
  'apiKey',
  'password',
  'secret',
  'fingerprintHash',
  'fingerprint',
  'cameraStreamUrl',
  'cctvUrl',
  'cameraUrl',
  'biometricData',
  'biometric',
  'autoLockDisable',
] as const;

/**
 * PRIMARY SECURITY LAYER (BATCH 07 — Bridge 3.0):
 * Strict per-event runtime schemas enforcing:
 *  - Required vs optional fields
 *  - Primitive types, string lengths, numeric ranges (reject negative rent!), integer checks
 *  - Enum values (reject invalid room status, invalid visitType, invalid currency)
 *  - ISO timestamp format validation
 *  - Nested object & array element schemas (reject unknown nested keys!)
 *  - Consent enforcement on personal/lead events (consentGranted === true)
 *  - Legal boundary guard: ACCEPTED_OFFER_RECORDED MUST NOT set isLegalContract === true
 *  - Safe error codes only (never echoes sensitive payload values!)
 */
type PropRule =
  | { kind: 'string'; required?: boolean; maxLen?: number; isoDate?: boolean; enum?: readonly string[] }
  | { kind: 'number'; required?: boolean; min?: number; max?: number; integer?: boolean }
  | { kind: 'boolean'; required?: boolean; mustBe?: boolean }
  | { kind: 'stringArray'; required?: boolean; maxItems?: number; maxItemLen?: number }
  | { kind: 'object'; required?: boolean; fields: Record<string, PropRule> };

export const VALID_ROOM_STATUSES = [
  'AVAILABLE',
  'VACANT',
  'HOLD',
  'RESERVED',
  'OCCUPIED',
  'MAINTENANCE',
  'UNAVAILABLE',
] as const;

export const VALID_VISIT_TYPES = ['IN_PERSON', 'VIDEO_CALL'] as const;
export const VALID_CURRENCIES = ['VND', 'USD'] as const;

const GEO_PIN_RULE: PropRule = {
  kind: 'object',
  fields: {
    lat: { kind: 'number', required: true, min: -90, max: 90 },
    lng: { kind: 'number', required: true, min: -180, max: 180 },
  },
};

export const INBOUND_EVENT_TYPES: readonly NestraProInboundEventType[] = [
  'BUILDING_CREATED',
  'PUBLIC_PROPERTY_UPDATED',
  'ROOM_STATUS_CHANGED',
  'ROOM_PRICE_UPDATED',
  'MEDIA_UPDATED',
  'LISTING_PUBLISHED',
  'OPERATOR_PROFILE_UPDATED',
] as const;

export const OUTBOUND_EVENT_TYPES: readonly NestraProOutboundEventType[] = [
  'LEAD_TRANSFERRED',
  'VIEWING_APPOINTMENT_REQUESTED',
  'RENTAL_APPLICATION_SUBMITTED',
  'ACCEPTED_OFFER_RECORDED',
  'MOVE_IN_REQUESTED',
  'REFERRAL_CREATED',
  'SERVICE_REQUEST_CREATED',
] as const;

export const EVENT_RUNTIME_SCHEMAS: Readonly<Record<NestraProSyncEventType, Readonly<Record<string, PropRule>>>> = Object.freeze({
  BUILDING_CREATED: {
    buildingId: { kind: 'string', required: true, maxLen: 120 },
    propertyId: { kind: 'string', maxLen: 120 },
    name: { kind: 'string', required: true, maxLen: 200 },
    city: { kind: 'string', required: true, maxLen: 100 },
    district: { kind: 'string', maxLen: 100 },
    address: { kind: 'string', maxLen: 300 },
    totalRooms: { kind: 'number', min: 1, max: 5000, integer: true },
    amenities: { kind: 'stringArray', maxItems: 50, maxItemLen: 80 },
    location: GEO_PIN_RULE,
  },
  PUBLIC_PROPERTY_UPDATED: {
    propertyId: { kind: 'string', required: true, maxLen: 120 },
    buildingId: { kind: 'string', maxLen: 120 },
    title: { kind: 'string', maxLen: 240 },
    category: { kind: 'string', maxLen: 80 },
    amenities: { kind: 'stringArray', maxItems: 50, maxItemLen: 80 },
    publicNotes: { kind: 'string', maxLen: 2000 },
  },
  ROOM_STATUS_CHANGED: {
    roomId: { kind: 'string', required: true, maxLen: 120 },
    unitId: { kind: 'string', maxLen: 120 },
    buildingId: { kind: 'string', maxLen: 120 },
    status: { kind: 'string', required: true, enum: VALID_ROOM_STATUSES },
    availableFromDate: { kind: 'string', isoDate: true, maxLen: 40 },
    updatedAt: { kind: 'string', isoDate: true, maxLen: 40 },
  },
  ROOM_PRICE_UPDATED: {
    roomId: { kind: 'string', required: true, maxLen: 120 },
    unitId: { kind: 'string', maxLen: 120 },
    buildingId: { kind: 'string', maxLen: 120 },
    baseRent: { kind: 'number', required: true, min: 0, max: 2_000_000_000 },
    depositAmount: { kind: 'number', min: 0, max: 10_000_000_000 },
    currency: { kind: 'string', enum: VALID_CURRENCIES },
    effectiveDate: { kind: 'string', isoDate: true, maxLen: 40 },
  },
  MEDIA_UPDATED: {
    listingId: { kind: 'string', maxLen: 120 },
    roomId: { kind: 'string', maxLen: 120 },
    buildingId: { kind: 'string', maxLen: 120 },
    mediaIds: { kind: 'stringArray', maxItems: 100, maxItemLen: 120 },
    mediaCount: { kind: 'number', min: 0, max: 500, integer: true },
  },
  LISTING_PUBLISHED: {
    listingId: { kind: 'string', required: true, maxLen: 120 },
    roomId: { kind: 'string', maxLen: 120 },
    buildingId: { kind: 'string', maxLen: 120 },
    title: { kind: 'string', required: true, maxLen: 240 },
    status: { kind: 'string', required: true, maxLen: 40 },
    baseRent: { kind: 'number', required: true, min: 0, max: 2_000_000_000 },
    publishedAt: { kind: 'string', isoDate: true, maxLen: 40 },
  },
  OPERATOR_PROFILE_UPDATED: {
    operatorId: { kind: 'string', required: true, maxLen: 120 },
    displayName: { kind: 'string', required: true, maxLen: 160 },
    verifiedBadge: { kind: 'boolean' },
    managedBuildingsCount: { kind: 'number', min: 0, max: 10_000, integer: true },
    city: { kind: 'string', maxLen: 100 },
  },
  LEAD_TRANSFERRED: {
    leadId: { kind: 'string', required: true, maxLen: 120 },
    listingId: { kind: 'string', required: true, maxLen: 120 },
    roomId: { kind: 'string', maxLen: 120 },
    moveInDate: { kind: 'string', isoDate: true, maxLen: 40 },
    occupants: { kind: 'number', min: 1, max: 50, integer: true },
    budgetMax: { kind: 'number', min: 0, max: 2_000_000_000 },
    consentGranted: { kind: 'boolean', required: true, mustBe: true },
  },
  VIEWING_APPOINTMENT_REQUESTED: {
    appointmentId: { kind: 'string', required: true, maxLen: 120 },
    listingId: { kind: 'string', required: true, maxLen: 120 },
    roomId: { kind: 'string', maxLen: 120 },
    scheduledDate: { kind: 'string', required: true, isoDate: true, maxLen: 40 },
    slotLabel: { kind: 'string', maxLen: 60 },
    visitType: { kind: 'string', enum: VALID_VISIT_TYPES },
    consentGranted: { kind: 'boolean', required: true, mustBe: true },
  },
  RENTAL_APPLICATION_SUBMITTED: {
    applicationId: { kind: 'string', required: true, maxLen: 120 },
    listingId: { kind: 'string', required: true, maxLen: 120 },
    roomId: { kind: 'string', maxLen: 120 },
    moveInDate: { kind: 'string', isoDate: true, maxLen: 40 },
    leaseTermMonths: { kind: 'number', min: 1, max: 120, integer: true },
    occupants: { kind: 'number', min: 1, max: 50, integer: true },
    consentGranted: { kind: 'boolean', required: true, mustBe: true },
  },
  ACCEPTED_OFFER_RECORDED: {
    offerId: { kind: 'string', required: true, maxLen: 120 },
    listingId: { kind: 'string', required: true, maxLen: 120 },
    roomId: { kind: 'string', maxLen: 120 },
    agreedRent: { kind: 'number', required: true, min: 0, max: 2_000_000_000 },
    agreedDeposit: { kind: 'number', min: 0, max: 10_000_000_000 },
    leaseTermMonths: { kind: 'number', min: 1, max: 120, integer: true },
    isLegalContract: { kind: 'boolean', required: true, mustBe: false },
  },
  MOVE_IN_REQUESTED: {
    moveInId: { kind: 'string', required: true, maxLen: 120 },
    listingId: { kind: 'string', required: true, maxLen: 120 },
    roomId: { kind: 'string', maxLen: 120 },
    preferredDate: { kind: 'string', required: true, isoDate: true, maxLen: 40 },
    checklistProgressPct: { kind: 'number', min: 0, max: 100 },
  },
  REFERRAL_CREATED: {
    referralId: { kind: 'string', required: true, maxLen: 120 },
    brokerId: { kind: 'string', required: true, maxLen: 120 },
    listingId: { kind: 'string', required: true, maxLen: 120 },
    referralCode: { kind: 'string', required: true, maxLen: 64 },
    consentGranted: { kind: 'boolean', required: true, mustBe: true },
  },
  SERVICE_REQUEST_CREATED: {
    serviceRequestId: { kind: 'string', required: true, maxLen: 120 },
    listingId: { kind: 'string', maxLen: 120 },
    roomId: { kind: 'string', maxLen: 120 },
    serviceCategory: { kind: 'string', required: true, maxLen: 80 },
    preferredDate: { kind: 'string', isoDate: true, maxLen: 40 },
  },
});

export const EVENT_PAYLOAD_ALLOWLIST: Readonly<Record<NestraProSyncEventType, readonly string[]>> = Object.freeze(
  (Object.keys(EVENT_RUNTIME_SCHEMAS) as NestraProSyncEventType[]).reduce((acc, eventType) => {
    acc[eventType] = Object.freeze(Object.keys(EVENT_RUNTIME_SCHEMAS[eventType]));
    return acc;
  }, {} as Record<NestraProSyncEventType, readonly string[]>)
);

const NORMALIZED_FORBIDDEN_EXACT = new Set(
  FORBIDDEN_NESTRA_PRO_SYNC_FIELDS.map((f) => f.toLowerCase().replace(/[^a-z0-9]/g, ''))
);

function normalizeFieldName(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function isForbiddenFieldName(key: string): boolean {
  const norm = normalizeFieldName(key);
  if (NORMALIZED_FORBIDDEN_EXACT.has(norm)) return true;
  return (
    norm.includes('cccd') ||
    norm.includes('cmnd') ||
    norm.includes('biometric') ||
    norm.includes('fingerprint') ||
    norm.includes('smartlock') ||
    norm.includes('dooraccess') ||
    norm.includes('camerastream') ||
    norm.includes('cctv') ||
    norm.includes('debtledger') ||
    norm.includes('privatedebt') ||
    norm.includes('privatecontract') ||
    norm.includes('accesstoken') ||
    norm.includes('refreshtoken') ||
    norm.includes('password') ||
    norm.includes('autolockdisable') ||
    norm === 'idnumber' ||
    norm === 'passportnumber'
  );
}

export function detectForbiddenSyncFields(value: unknown, path = '', depth = 0): string[] {
  if (depth > NESTRA_PRO_MAX_PAYLOAD_DEPTH || value === null || typeof value !== 'object') {
    return [];
  }
  const found: string[] = [];
  if (Array.isArray(value)) {
    value.forEach((item, idx) => {
      found.push(...detectForbiddenSyncFields(item, `${path}[${idx}]`, depth + 1));
    });
    return found;
  }
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    const fieldPath = path ? `${path}.${key}` : key;
    if (isForbiddenFieldName(key)) {
      found.push(fieldPath);
    }
    found.push(...detectForbiddenSyncFields(val, fieldPath, depth + 1));
  }
  return Array.from(new Set(found));
}

export interface PayloadValidationResult {
  ok: boolean;
  errorCode?:
    | 'INVALID_SCHEMA_VERSION'
    | 'INVALID_EVENT_TYPE'
    | 'INVALID_DIRECTION'
    | 'INVALID_ORGANIZATION_SCOPE'
    | 'PAYLOAD_TOO_LARGE'
    | 'PAYLOAD_TOO_DEEP'
    | 'INVALID_PAYLOAD_TYPE'
    | 'FORBIDDEN_FIELDS_DETECTED'
    | 'UNKNOWN_FIELDS_REJECTED'
    | 'MISSING_REQUIRED_FIELD'
    | 'EMPTY_MEDIA_TARGET'
    | 'INVALID_FIELD_TYPE'
    | 'INVALID_FIELD_RANGE'
    | 'INVALID_ENUM_VALUE'
    | 'INVALID_TIMESTAMP'
    | 'CONSENT_REQUIRED'
    | 'CONSENT_INVALID'
    | 'DUPLICATE_EVENT_REPLAY'
    | 'OUT_OF_ORDER_SEQUENCE'
    | 'LEGAL_CONTRACT_FORBIDDEN';
  errorMessage?: string; // Safe message: NEVER echoes sensitive payload values
  blockedFields: string[];
  unknownFields: string[];
  invalidFields: string[];
  payloadBytes: number;
}

function isValidIsoTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim()) return false;
  return Number.isFinite(Date.parse(value));
}

function measureDepth(value: unknown, current = 0): number {
  if (value === null || typeof value !== 'object') return current;
  if (current > NESTRA_PRO_MAX_PAYLOAD_DEPTH) return current;
  if (Array.isArray(value)) {
    return value.reduce((max, item) => Math.max(max, measureDepth(item, current + 1)), current);
  }
  return Object.values(value as Record<string, unknown>).reduce<number>(
    (max, v) => Math.max(max, measureDepth(v, current + 1)),
    current
  );
}

function validatePropRule(
  fieldPath: string,
  value: unknown,
  rule: PropRule,
  payloadBytes: number
): PayloadValidationResult | null {
  if (value === undefined || value === null) {
    if (rule.required) {
      const code = fieldPath === 'consentGranted' ? 'CONSENT_REQUIRED' : 'MISSING_REQUIRED_FIELD';
      return {
        ok: false,
        errorCode: code,
        errorMessage: `Thiếu trường bắt buộc: ${fieldPath}.`,
        blockedFields: [],
        unknownFields: [],
        invalidFields: [fieldPath],
        payloadBytes,
      };
    }
    return null;
  }

  switch (rule.kind) {
    case 'string': {
      if (typeof value !== 'string') {
        return {
          ok: false,
          errorCode: 'INVALID_FIELD_TYPE',
          errorMessage: `Trường ${fieldPath} phải là chuỗi.`,
          blockedFields: [],
          unknownFields: [],
          invalidFields: [fieldPath],
          payloadBytes,
        };
      }
      if (rule.required && !value.trim()) {
        return {
          ok: false,
          errorCode: 'MISSING_REQUIRED_FIELD',
          errorMessage: `Trường bắt buộc ${fieldPath} không được rỗng.`,
          blockedFields: [],
          unknownFields: [],
          invalidFields: [fieldPath],
          payloadBytes,
        };
      }
      if (rule.maxLen && value.length > rule.maxLen) {
        return {
          ok: false,
          errorCode: 'INVALID_FIELD_RANGE',
          errorMessage: `Trường ${fieldPath} vượt quá độ dài cho phép (${rule.maxLen}).`,
          blockedFields: [],
          unknownFields: [],
          invalidFields: [fieldPath],
          payloadBytes,
        };
      }
      if (rule.enum && !rule.enum.includes(value)) {
        return {
          ok: false,
          errorCode: 'INVALID_ENUM_VALUE',
          errorMessage: `Giá trị enum không hợp lệ cho trường ${fieldPath}.`,
          blockedFields: [],
          unknownFields: [],
          invalidFields: [fieldPath],
          payloadBytes,
        };
      }
      if (rule.isoDate && !isValidIsoTimestamp(value)) {
        return {
          ok: false,
          errorCode: 'INVALID_TIMESTAMP',
          errorMessage: `Trường thời gian ${fieldPath} không đúng định dạng ISO.`,
          blockedFields: [],
          unknownFields: [],
          invalidFields: [fieldPath],
          payloadBytes,
        };
      }
      return null;
    }
    case 'number': {
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        return {
          ok: false,
          errorCode: 'INVALID_FIELD_TYPE',
          errorMessage: `Trường ${fieldPath} phải là số hợp lệ.`,
          blockedFields: [],
          unknownFields: [],
          invalidFields: [fieldPath],
          payloadBytes,
        };
      }
      if (rule.integer && !Number.isInteger(value)) {
        return {
          ok: false,
          errorCode: 'INVALID_FIELD_TYPE',
          errorMessage: `Trường ${fieldPath} phải là số nguyên.`,
          blockedFields: [],
          unknownFields: [],
          invalidFields: [fieldPath],
          payloadBytes,
        };
      }
      if (typeof rule.min === 'number' && value < rule.min) {
        return {
          ok: false,
          errorCode: 'INVALID_FIELD_RANGE',
          errorMessage: `Trường ${fieldPath} nhỏ hơn giới hạn tối thiểu (${rule.min}).`,
          blockedFields: [],
          unknownFields: [],
          invalidFields: [fieldPath],
          payloadBytes,
        };
      }
      if (typeof rule.max === 'number' && value > rule.max) {
        return {
          ok: false,
          errorCode: 'INVALID_FIELD_RANGE',
          errorMessage: `Trường ${fieldPath} vượt quá giới hạn tối đa (${rule.max}).`,
          blockedFields: [],
          unknownFields: [],
          invalidFields: [fieldPath],
          payloadBytes,
        };
      }
      return null;
    }
    case 'boolean': {
      if (typeof value !== 'boolean') {
        return {
          ok: false,
          errorCode: 'INVALID_FIELD_TYPE',
          errorMessage: `Trường ${fieldPath} phải là boolean.`,
          blockedFields: [],
          unknownFields: [],
          invalidFields: [fieldPath],
          payloadBytes,
        };
      }
      if (typeof rule.mustBe === 'boolean' && value !== rule.mustBe) {
        if (fieldPath === 'isLegalContract') {
          return {
            ok: false,
            errorCode: 'LEGAL_CONTRACT_FORBIDDEN',
            errorMessage: 'ACCEPTED_OFFER_RECORDED không được phép đặt isLegalContract = true.',
            blockedFields: [],
            unknownFields: [],
            invalidFields: [fieldPath],
            payloadBytes,
          };
        }
        if (fieldPath === 'consentGranted') {
          return {
            ok: false,
            errorCode: 'CONSENT_REQUIRED',
            errorMessage: 'Bắt buộc có sự đồng ý (consentGranted = true) trước khi chuyển dữ liệu cá nhân/lead.',
            blockedFields: [],
            unknownFields: [],
            invalidFields: [fieldPath],
            payloadBytes,
          };
        }
        return {
          ok: false,
          errorCode: 'INVALID_FIELD_RANGE',
          errorMessage: `Giá trị trường ${fieldPath} không được phép.`,
          blockedFields: [],
          unknownFields: [],
          invalidFields: [fieldPath],
          payloadBytes,
        };
      }
      return null;
    }
    case 'stringArray': {
      if (!Array.isArray(value)) {
        return {
          ok: false,
          errorCode: 'INVALID_FIELD_TYPE',
          errorMessage: `Trường ${fieldPath} phải là mảng chuỗi.`,
          blockedFields: [],
          unknownFields: [],
          invalidFields: [fieldPath],
          payloadBytes,
        };
      }
      if (rule.maxItems && value.length > rule.maxItems) {
        return {
          ok: false,
          errorCode: 'INVALID_FIELD_RANGE',
          errorMessage: `Mảng ${fieldPath} vượt quá số phần tử cho phép (${rule.maxItems}).`,
          blockedFields: [],
          unknownFields: [],
          invalidFields: [fieldPath],
          payloadBytes,
        };
      }
      for (let i = 0; i < value.length; i += 1) {
        if (typeof value[i] !== 'string' || (rule.maxItemLen && value[i].length > rule.maxItemLen)) {
          return {
            ok: false,
            errorCode: 'INVALID_FIELD_TYPE',
            errorMessage: `Phần tử ${fieldPath}[${i}] không hợp lệ.`,
            blockedFields: [],
            unknownFields: [],
            invalidFields: [`${fieldPath}[${i}]`],
            payloadBytes,
          };
        }
      }
      return null;
    }
    case 'object': {
      if (typeof value !== 'object' || Array.isArray(value)) {
        return {
          ok: false,
          errorCode: 'INVALID_FIELD_TYPE',
          errorMessage: `Trường ${fieldPath} phải là object.`,
          blockedFields: [],
          unknownFields: [],
          invalidFields: [fieldPath],
          payloadBytes,
        };
      }
      const obj = value as Record<string, unknown>;
      const unknownNested = Object.keys(obj).filter((k) => !(k in rule.fields));
      if (unknownNested.length > 0) {
        return {
          ok: false,
          errorCode: 'UNKNOWN_FIELDS_REJECTED',
          errorMessage: `Từ chối trường lồng nhau ngoài allowlist tại ${fieldPath}.`,
          blockedFields: [],
          unknownFields: unknownNested.map((k) => `${fieldPath}.${k}`),
          invalidFields: [],
          payloadBytes,
        };
      }
      for (const [k, subRule] of Object.entries(rule.fields)) {
        const subErr = validatePropRule(`${fieldPath}.${k}`, obj[k], subRule, payloadBytes);
        if (subErr) return subErr;
      }
      return null;
    }
  }
}

/**
 * Full runtime validation combining:
 * 1) Schema version check
 * 2) Payload size & depth bounds
 * 3) Recursive forbidden-field blocking (objects, nested objects, arrays, nested arrays)
 * 4) Event-specific strict allowlist + nested object schema enforcement
 * 5) Required fields, types, numeric ranges, enums, ISO timestamps, consent & legal-contract guards
 */
export function validateNestraProPayload(
  eventType: NestraProSyncEventType,
  payload: unknown,
  schemaVersion: string = NESTRA_PRO_CONTRACT_VERSION
): PayloadValidationResult {
  if (schemaVersion !== NESTRA_PRO_CONTRACT_VERSION && schemaVersion !== '3.1.0') {
    return {
      ok: false,
      errorCode: 'INVALID_SCHEMA_VERSION',
      errorMessage: 'Phiên bản hợp đồng không được hỗ trợ.',
      blockedFields: [],
      unknownFields: [],
      invalidFields: [],
      payloadBytes: 0,
    };
  }
  const schema = EVENT_RUNTIME_SCHEMAS[eventType];
  if (!schema) {
    return {
      ok: false,
      errorCode: 'INVALID_EVENT_TYPE',
      errorMessage: 'Loại sự kiện không hợp lệ.',
      blockedFields: [],
      unknownFields: [],
      invalidFields: [],
      payloadBytes: 0,
    };
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      ok: false,
      errorCode: 'INVALID_PAYLOAD_TYPE',
      errorMessage: 'Payload phải là JSON object hợp lệ.',
      blockedFields: [],
      unknownFields: [],
      invalidFields: [],
      payloadBytes: 0,
    };
  }

  let serialized = '';
  try {
    serialized = JSON.stringify(payload);
  } catch {
    return {
      ok: false,
      errorCode: 'INVALID_PAYLOAD_TYPE',
      errorMessage: 'Payload không thể tuần tự hóa JSON an toàn.',
      blockedFields: [],
      unknownFields: [],
      invalidFields: [],
      payloadBytes: 0,
    };
  }

  const payloadBytes = new TextEncoder().encode(serialized).length;
  if (payloadBytes > NESTRA_PRO_MAX_PAYLOAD_BYTES) {
    return {
      ok: false,
      errorCode: 'PAYLOAD_TOO_LARGE',
      errorMessage: `Payload vượt quá giới hạn ${NESTRA_PRO_MAX_PAYLOAD_BYTES} bytes.`,
      blockedFields: [],
      unknownFields: [],
      invalidFields: [],
      payloadBytes,
    };
  }

  const depth = measureDepth(payload);
  if (depth > NESTRA_PRO_MAX_PAYLOAD_DEPTH) {
    return {
      ok: false,
      errorCode: 'PAYLOAD_TOO_DEEP',
      errorMessage: `Cấu trúc payload lồng nhau vượt quá độ sâu tối đa (${NESTRA_PRO_MAX_PAYLOAD_DEPTH}).`,
      blockedFields: [],
      unknownFields: [],
      invalidFields: [],
      payloadBytes,
    };
  }

  const blockedFields = detectForbiddenSyncFields(payload);
  if (blockedFields.length > 0) {
    return {
      ok: false,
      errorCode: 'FORBIDDEN_FIELDS_DETECTED',
      errorMessage: `Đã chặn sự kiện vì chứa trường dữ liệu nhạy cảm: ${blockedFields.join(', ')}.`,
      blockedFields,
      unknownFields: [],
      invalidFields: [],
      payloadBytes,
    };
  }

  const obj = payload as Record<string, unknown>;
  const unknownFields = Object.keys(obj).filter((k) => !(k in schema));
  if (unknownFields.length > 0) {
    return {
      ok: false,
      errorCode: 'UNKNOWN_FIELDS_REJECTED',
      errorMessage: `Từ chối trường ngoài allowlist của sự kiện ${eventType}: ${unknownFields.join(', ')}.`,
      blockedFields: [],
      unknownFields,
      invalidFields: [],
      payloadBytes,
    };
  }

  for (const [key, rule] of Object.entries(schema)) {
    const fieldErr = validatePropRule(key, obj[key], rule, payloadBytes);
    if (fieldErr) return fieldErr;
  }

  // BATCH 16: MEDIA_UPDATED must identify at least one target entity and cannot be an empty payload
  if (eventType === 'MEDIA_UPDATED') {
    const hasTarget =
      (typeof obj.listingId === 'string' && obj.listingId.trim().length > 0) ||
      (typeof obj.roomId === 'string' && obj.roomId.trim().length > 0) ||
      (typeof obj.buildingId === 'string' && obj.buildingId.trim().length > 0);
    if (!hasTarget) {
      return {
        ok: false,
        errorCode: 'EMPTY_MEDIA_TARGET',
        errorMessage: 'Sự kiện MEDIA_UPDATED bắt buộc có listingId, roomId hoặc buildingId hợp lệ.',
        blockedFields: [],
        unknownFields: [],
        invalidFields: ['listingId', 'roomId', 'buildingId'],
        payloadBytes,
      };
    }
  }

  return {
    ok: true,
    blockedFields: [],
    unknownFields: [],
    invalidFields: [],
    payloadBytes,
  };
}

// ==================================================
// CONSENT RECORD & REPLAY PROTECTION (BATCH 16 — v3.2.0 compatible)
// Connected authorization requires an explicit, non-expired, non-revoked ConsentRecord.
// ==================================================
export interface NestraProConsentRecord {
  consentId: string;
  grantingUserId: string;
  receivingOrganizationId: string;
  allowedPurpose: string;
  allowedFields: string[];
  grantedAt: string;
  expiresAt: string;
  revokedAt?: string;
}

export function validateConsentRecord(
  record: NestraProConsentRecord | null | undefined,
  context: {
    grantingUserId: string;
    receivingOrganizationId: string;
    purpose: string;
    requestedFields: readonly string[];
  },
  nowMs: number = Date.now()
): { ok: true } | { ok: false; errorCode: 'CONSENT_REQUIRED' | 'CONSENT_INVALID'; message: string } {
  if (!record || typeof record !== 'object' || typeof record.consentId !== 'string' || !record.consentId.trim()) {
    return { ok: false, errorCode: 'CONSENT_REQUIRED', message: 'Thiếu bản ghi đồng ý chia sẻ dữ liệu (ConsentRecord).' };
  }
  if (!Number.isFinite(nowMs)) {
    return { ok: false, errorCode: 'CONSENT_INVALID', message: 'Mốc thời gian xác minh không hợp lệ.' };
  }
  if (record.revokedAt) {
    return { ok: false, errorCode: 'CONSENT_INVALID', message: 'Quyền đồng ý chia sẻ dữ liệu đã bị thu hồi.' };
  }
  if (!isValidIsoTimestamp(record.grantedAt) || !isValidIsoTimestamp(record.expiresAt)) {
    return { ok: false, errorCode: 'CONSENT_INVALID', message: 'Thời gian hiệu lực của ConsentRecord không hợp lệ.' };
  }
  const grantedMs = Date.parse(record.grantedAt);
  const expiresMs = Date.parse(record.expiresAt);
  if (grantedMs > nowMs) {
    return { ok: false, errorCode: 'CONSENT_INVALID', message: 'ConsentRecord chưa đến thời điểm có hiệu lực.' };
  }
  if (expiresMs <= grantedMs) {
    return { ok: false, errorCode: 'CONSENT_INVALID', message: 'Thời gian hết hạn phải lớn hơn thời gian cấp quyền.' };
  }
  if (expiresMs <= nowMs) {
    return { ok: false, errorCode: 'CONSENT_INVALID', message: 'ConsentRecord đã hết hạn.' };
  }
  if (typeof record.grantingUserId !== 'string' || !record.grantingUserId.trim() || record.grantingUserId !== context.grantingUserId) {
    return { ok: false, errorCode: 'CONSENT_INVALID', message: 'ConsentRecord không thuộc người dùng cấp quyền.' };
  }
  if (
    typeof record.receivingOrganizationId !== 'string' ||
    !record.receivingOrganizationId.trim() ||
    record.receivingOrganizationId !== context.receivingOrganizationId
  ) {
    return { ok: false, errorCode: 'CONSENT_INVALID', message: 'ConsentRecord không cấp cho tổ chức nhận này.' };
  }
  if (typeof record.allowedPurpose !== 'string' || !record.allowedPurpose.trim() || record.allowedPurpose !== context.purpose) {
    return { ok: false, errorCode: 'CONSENT_INVALID', message: 'Mục đích sử dụng dữ liệu không khớp ConsentRecord.' };
  }
  if (!Array.isArray(record.allowedFields) || !record.allowedFields.every((f) => typeof f === 'string' && f.trim().length > 0)) {
    return { ok: false, errorCode: 'CONSENT_INVALID', message: 'Danh sách trường được phép (allowedFields) không hợp lệ.' };
  }
  if (!Array.isArray(context.requestedFields)) {
    return { ok: false, errorCode: 'CONSENT_INVALID', message: 'Danh sách trường yêu cầu không hợp lệ.' };
  }
  const allowed = new Set(record.allowedFields);
  const disallowed = context.requestedFields.filter((f) => !allowed.has(f));
  if (disallowed.length > 0) {
    return {
      ok: false,
      errorCode: 'CONSENT_INVALID',
      message: `Trường dữ liệu ngoài phạm vi đồng ý: ${disallowed.join(', ')}.`,
    };
  }
  return { ok: true };
}

export interface BridgeReplayState {
  seenIdempotencyKeys: Set<string>;
  lastSequenceByOrg: Map<string, number>;
  reservedKeys?: Set<string>;
  committedResults?: Map<string, { committedAt: string; resultRef: string }>;
}

/**
 * Replay key strictly scoped by source, destination, organizationId, eventType stream, and idempotencyKey.
 * Prevents cross-organization / cross-stream collisions.
 */
export function buildScopedReplayKey(event: Pick<NestraProBridgeEvent, 'source' | 'destination' | 'organizationId' | 'eventType' | 'idempotencyKey'>): string {
  return `${event.source}:${event.destination}:${event.organizationId}:${event.eventType}:${event.idempotencyKey}`;
}

/**
 * PURE validation (Prompt 09 — BATCH 07 / N03):
 * NEVER mutates state.seenIdempotencyKeys or state.lastSequenceByOrg!
 * Calling this repeatedly produces identical output with zero side effects.
 */
export function validateBridgeEventReplayProtection(
  event: NestraProBridgeEvent & { sequenceNumber?: number },
  state: Readonly<BridgeReplayState>
): { ok: true; replayKey: string } | { ok: false; errorCode: 'DUPLICATE_EVENT_REPLAY' | 'OUT_OF_ORDER_SEQUENCE' | 'INVALID_FIELD_RANGE' | 'INVALID_ORGANIZATION_SCOPE'; message: string } {
  if (!event.organizationId || !event.organizationId.trim()) {
    return { ok: false, errorCode: 'INVALID_ORGANIZATION_SCOPE', message: 'Thiếu organizationId hợp lệ.' };
  }
  const replayKey = buildScopedReplayKey(event);
  if (state.seenIdempotencyKeys.has(replayKey) || state.seenIdempotencyKeys.has(event.idempotencyKey)) {
    return {
      ok: false,
      errorCode: 'DUPLICATE_EVENT_REPLAY',
      message: 'Sự kiện trùng khóa idempotency trong cùng stream (replay bị chặn).',
    };
  }
  if (event.sequenceNumber !== undefined) {
    if (typeof event.sequenceNumber !== 'number' || !Number.isSafeInteger(event.sequenceNumber) || event.sequenceNumber < 0) {
      return {
        ok: false,
        errorCode: 'INVALID_FIELD_RANGE',
        message: 'sequenceNumber phải là số nguyên an toàn không âm (từ chối NaN/Infinity/số âm).',
      };
    }
    const streamSeqKey = `${event.source}:${event.destination}:${event.organizationId}`;
    const last = state.lastSequenceByOrg.get(streamSeqKey) ?? state.lastSequenceByOrg.get(event.organizationId) ?? -1;
    if (event.sequenceNumber <= last) {
      return {
        ok: false,
        errorCode: 'OUT_OF_ORDER_SEQUENCE',
        message: 'Số thứ tự sự kiện nhỏ hơn hoặc bằng sự kiện đã commit.',
      };
    }
  }
  return { ok: true, replayKey };
}

// ==================================================
// 9-STATE EVENT PROCESSING LIFECYCLE (Prompt 09 — BATCH 07–08)
// Sequence advances ONLY on commitEvent() after business processing succeeds!
// ==================================================
export const EVENT_PROCESSING_STAGES = [
  'VALIDATED',
  'RESERVED',
  'PROCESSING',
  'COMMITTED',
  'ACKNOWLEDGED',
] as const;

export type EventProcessingStage = (typeof EVENT_PROCESSING_STAGES)[number];

export const EVENT_LIFECYCLE_STATES = [
  'RECEIVED',
  'VALIDATED',
  'RESERVED',
  'PROCESSING',
  'COMMITTED',
  'ACKNOWLEDGED',
  'RETRY_PENDING',
  'FAILED',
  'DEAD_LETTER',
] as const;

export type EventLifecycleState = (typeof EVENT_LIFECYCLE_STATES)[number];

export function canAdvanceEventStage(from: EventProcessingStage, to: EventProcessingStage): boolean {
  const fromIdx = EVENT_PROCESSING_STAGES.indexOf(from);
  const toIdx = EVENT_PROCESSING_STAGES.indexOf(to);
  return fromIdx >= 0 && toIdx === fromIdx + 1;
}

export interface ManagedBridgeEventRecord {
  event: NestraProBridgeEvent & { sequenceNumber?: number };
  lifecycleState: EventLifecycleState;
  replayKey: string;
  attempts: number;
  maxAttempts: number;
  resultRef?: string;
  lastErrorCode?: string;
  lastErrorMessage?: string;
  updatedAt: string;
}

export function validateEvent(
  event: NestraProBridgeEvent & { sequenceNumber?: number },
  replayState: Readonly<BridgeReplayState>,
  nowIso: string = new Date().toISOString()
): { ok: true; record: ManagedBridgeEventRecord } | { ok: false; errorCode: string; message: string } {
  const envCheck = validateBridgeEventEnvelope(event);
  if (!envCheck.ok) {
    return { ok: false, errorCode: envCheck.errorCode || 'VALIDATION_FAILED', message: envCheck.errorMessage || 'Payload không hợp lệ.' };
  }
  const replayCheck = validateBridgeEventReplayProtection(event, replayState);
  if (!replayCheck.ok) {
    return { ok: false, errorCode: replayCheck.errorCode, message: replayCheck.message };
  }
  return {
    ok: true,
    record: {
      event,
      lifecycleState: 'VALIDATED',
      replayKey: replayCheck.replayKey,
      attempts: 0,
      maxAttempts: NESTRA_PRO_RETRY_POLICY.maxAttempts,
      updatedAt: nowIso,
    },
  };
}

export function reserveEvent(
  record: ManagedBridgeEventRecord,
  replayState: BridgeReplayState,
  nowIso: string = new Date().toISOString()
): { ok: true; record: ManagedBridgeEventRecord } | { ok: false; errorCode: string; message: string } {
  if (record.lifecycleState !== 'VALIDATED' && record.lifecycleState !== 'RETRY_PENDING') {
    return { ok: false, errorCode: 'INVALID_TRANSITION', message: `Không thể reserve từ trạng thái ${record.lifecycleState}.` };
  }
  if (replayState.seenIdempotencyKeys.has(record.replayKey)) {
    return { ok: false, errorCode: 'ALREADY_COMMITTED', message: 'Sự kiện đã được commit trước đó.' };
  }
  const reserved = replayState.reservedKeys || new Set<string>();
  if (reserved.has(record.replayKey)) {
    return { ok: false, errorCode: 'CONCURRENT_RESERVATION', message: 'Sự kiện đang được xử lý bởi tiến trình khác.' };
  }
  reserved.add(record.replayKey);
  replayState.reservedKeys = reserved;
  return { ok: true, record: { ...record, lifecycleState: 'RESERVED', updatedAt: nowIso } };
}

export function processEvent(
  record: ManagedBridgeEventRecord,
  replayState: BridgeReplayState,
  processor: () => { ok: true; resultRef: string } | { ok: false; errorCode: string; message: string },
  nowIso: string = new Date().toISOString()
): ManagedBridgeEventRecord {
  if (record.lifecycleState !== 'RESERVED') {
    return { ...record, lastErrorCode: 'INVALID_TRANSITION', lastErrorMessage: `Phải RESERVED trước khi xử lý (${record.lifecycleState}).`, updatedAt: nowIso };
  }
  const nextAttempts = record.attempts + 1;
  const result = processor();
  if (!result.ok) {
    // Release reservation on failure and DO NOT advance sequence!
    replayState.reservedKeys?.delete(record.replayKey);
    const deadLetter = nextAttempts >= record.maxAttempts;
    return {
      ...record,
      lifecycleState: deadLetter ? 'DEAD_LETTER' : 'RETRY_PENDING',
      attempts: nextAttempts,
      lastErrorCode: result.errorCode,
      lastErrorMessage: result.message,
      updatedAt: nowIso,
    };
  }
  return {
    ...record,
    lifecycleState: 'PROCESSING',
    attempts: nextAttempts,
    resultRef: result.resultRef,
    lastErrorCode: undefined,
    lastErrorMessage: undefined,
    updatedAt: nowIso,
  };
}

export function commitEvent(
  record: ManagedBridgeEventRecord,
  replayState: BridgeReplayState,
  nowIso: string = new Date().toISOString()
): ManagedBridgeEventRecord {
  if (record.lifecycleState === 'COMMITTED' || record.lifecycleState === 'ACKNOWLEDGED') {
    return record; // Idempotent commit no-op
  }
  if (record.lifecycleState !== 'PROCESSING') {
    return { ...record, lifecycleState: 'FAILED', lastErrorCode: 'INVALID_TRANSITION', updatedAt: nowIso };
  }
  // ONLY advance sequence & seenIdempotencyKeys here upon successful commit!
  replayState.seenIdempotencyKeys.add(record.replayKey);
  replayState.reservedKeys?.delete(record.replayKey);
  if (record.event.sequenceNumber !== undefined) {
    const streamSeqKey = `${record.event.source}:${record.event.destination}:${record.event.organizationId}`;
    const prev = replayState.lastSequenceByOrg.get(streamSeqKey) ?? -1;
    if (record.event.sequenceNumber > prev) {
      replayState.lastSequenceByOrg.set(streamSeqKey, record.event.sequenceNumber);
    }
  }
  const committedMap = replayState.committedResults || new Map<string, { committedAt: string; resultRef: string }>();
  committedMap.set(record.replayKey, { committedAt: nowIso, resultRef: record.resultRef || record.event.eventId });
  replayState.committedResults = committedMap;
  return { ...record, lifecycleState: 'COMMITTED', updatedAt: nowIso };
}

export function acknowledgeEvent(
  record: ManagedBridgeEventRecord,
  options: { simulateAckFailure?: boolean; nowIso?: string } = {}
): ManagedBridgeEventRecord {
  const nowIso = options.nowIso || new Date().toISOString();
  if (record.lifecycleState === 'ACKNOWLEDGED') return record;
  if (record.lifecycleState !== 'COMMITTED') {
    return { ...record, lastErrorCode: 'NOT_COMMITTED', lastErrorMessage: 'Chỉ acknowledge sau khi COMMITTED.', updatedAt: nowIso };
  }
  if (options.simulateAckFailure) {
    // Stay COMMITTED so retry only retries ACK without re-running business processing!
    return { ...record, lastErrorCode: 'ACK_FAILED_RETRYABLE', lastErrorMessage: 'Lỗi gửi ACK; sự kiện vẫn đã COMMITTED.', updatedAt: nowIso };
  }
  return { ...record, lifecycleState: 'ACKNOWLEDGED', lastErrorCode: undefined, lastErrorMessage: undefined, updatedAt: nowIso };
}

/**
 * Dispatch-time ConsentRecord re-validation (Prompt 09 — BATCH 09):
 * Blocks pending dispatch if consent was revoked or expired AFTER enqueue!
 */
export function dispatchEventWithConsentCheck(
  item: NestraProOutboxItem,
  consent: NestraProConsentRecord | null | undefined,
  context: {
    grantingUserId: string;
    receivingOrganizationId: string;
    purpose: string;
    requestedFields: readonly string[];
  },
  options: { simulateFailure?: boolean; nowMs?: number } = {}
): NestraProOutboxItem {
  const nowMs = options.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const consentCheck = validateConsentRecord(consent, context, nowMs);
  if (!consentCheck.ok) {
    return {
      ...item,
      status: 'REJECTED',
      attempts: item.attempts + 1,
      lastErrorCode: consentCheck.errorCode,
      lastErrorMessage: consentCheck.message,
      deadLettered: true,
      updatedAt: nowIso,
    };
  }
  return simulateOutboxDispatch(item, { simulateFailure: options.simulateFailure, nowIso });
}

/**
 * Validates the full bridge event envelope including directionality (INBOUND vs OUTBOUND)
 * and organizationId scope before dispatch.
 */
export function validateBridgeEventEnvelope(event: NestraProBridgeEvent): PayloadValidationResult {
  if (!event.organizationId || !event.organizationId.trim()) {
    return {
      ok: false,
      errorCode: 'INVALID_ORGANIZATION_SCOPE',
      errorMessage: 'Sự kiện thiếu organizationId hợp lệ.',
      blockedFields: [],
      unknownFields: [],
      invalidFields: ['organizationId'],
      payloadBytes: 0,
    };
  }
  const isInbound = (INBOUND_EVENT_TYPES as readonly string[]).includes(event.eventType);
  const isOutbound = (OUTBOUND_EVENT_TYPES as readonly string[]).includes(event.eventType);
  if (
    (isInbound && (event.source !== 'NESTRA_PRO' || event.destination !== 'NESTRA_MARKETPLACE')) ||
    (isOutbound && (event.source !== 'NESTRA_MARKETPLACE' || event.destination !== 'NESTRA_PRO'))
  ) {
    return {
      ok: false,
      errorCode: 'INVALID_DIRECTION',
      errorMessage: `Chiều đồng bộ không hợp lệ cho sự kiện ${event.eventType}.`,
      blockedFields: [],
      unknownFields: [],
      invalidFields: ['source', 'destination'],
      payloadBytes: 0,
    };
  }
  if (!isValidIsoTimestamp(event.occurredAt)) {
    return {
      ok: false,
      errorCode: 'INVALID_TIMESTAMP',
      errorMessage: 'Trường occurredAt của event envelope không đúng định dạng ISO.',
      blockedFields: [],
      unknownFields: [],
      invalidFields: ['occurredAt'],
      payloadBytes: 0,
    };
  }
  return validateNestraProPayload(event.eventType, event.payload, event.schemaVersion);
}

export function createBridgeEvent(input: {
  eventType: NestraProSyncEventType;
  source: 'NESTRA_MARKETPLACE' | 'NESTRA_PRO';
  destination: 'NESTRA_MARKETPLACE' | 'NESTRA_PRO';
  organizationId: string;
  idempotencyKey: string;
  correlationId?: string;
  payload: Record<string, unknown>;
  nowIso?: string;
}): NestraProBridgeEvent {
  const nowIso = input.nowIso || new Date().toISOString();
  return {
    eventId: `npe-${Date.now()}-${Math.floor(Math.random() * 10_000)}`,
    eventType: input.eventType,
    schemaVersion: NESTRA_PRO_CONTRACT_VERSION,
    source: input.source,
    destination: input.destination,
    organizationId: input.organizationId,
    occurredAt: nowIso,
    idempotencyKey: input.idempotencyKey,
    correlationId: input.correlationId || input.idempotencyKey,
    payload: input.payload,
  };
}

export function simulateOutboxDispatch(
  item: NestraProOutboxItem,
  options: { simulateFailure?: boolean; nowIso?: string } = {}
): NestraProOutboxItem {
  const nowIso = options.nowIso || new Date().toISOString();
  const validation = validateNestraProPayload(item.event.eventType, item.event.payload, item.event.schemaVersion);
  if (!validation.ok) {
    return {
      ...item,
      status: 'REJECTED',
      attempts: item.attempts + 1,
      lastErrorCode: validation.errorCode,
      lastErrorMessage: validation.errorMessage,
      deadLettered: true,
      updatedAt: nowIso,
    };
  }

  const nextAttempts = item.attempts + 1;
  if (options.simulateFailure) {
    const isDeadLetter = nextAttempts >= item.maxAttempts;
    return {
      ...item,
      status: 'FAILED',
      attempts: nextAttempts,
      lastErrorCode: isDeadLetter ? 'DEAD_LETTER_MAX_RETRIES' : 'MOCK_TRANSIENT_ERROR',
      lastErrorMessage: isDeadLetter
        ? `Chuyển vào Dead-Letter sau ${nextAttempts} lần thử.`
        : `Lỗi mô phỏng tạm thời (lần ${nextAttempts}/${item.maxAttempts}).`,
      deadLettered: isDeadLetter,
      updatedAt: nowIso,
    };
  }

  // Strictly MOCK_SUCCESS — never fakes SYNCED when real backend is disconnected!
  return {
    ...item,
    status: 'MOCK_SUCCESS',
    attempts: nextAttempts,
    lastErrorCode: undefined,
    lastErrorMessage: undefined,
    deadLettered: false,
    updatedAt: nowIso,
  };
}

export const demoNestraProSyncAdapter: NestraProSyncAdapter = {
  providerName: 'NESTRA Pro Sync Bridge (Mock Demo — Not Connected)',
  isConnected: false,
  async pullAvailabilityUpdates() {
    return [];
  },
  async pushListingLink() {
    return {
      ok: false,
      error: 'NESTRA Pro chưa được kết nối thật trong chế độ Demo. Hệ thống chỉ mô phỏng hợp đồng đồng bộ nội bộ.',
    };
  },
};

export const mockIntegrationAdapter: NestraProIntegrationAdapter = {
  mode: 'MOCK',
  providerName: 'NESTRA Pro Mock Adapter (v3.2.0 Local Only)',
  isConnected: false,
  contractVersion: NESTRA_PRO_CONTRACT_VERSION,
  supportsAutoLockDisableOnDebt: false,
  async syncEvent(event) {
    const validation = validateNestraProPayload(event.eventType, event.payload, event.schemaVersion);
    if (!validation.ok) {
      return {
        ok: false,
        status: 'REJECTED',
        errorCode: validation.errorCode,
        blockedFields: validation.blockedFields,
        unknownFields: validation.unknownFields,
        error: validation.errorMessage,
      };
    }
    return { ok: true, status: 'MOCK_SUCCESS' };
  },
};

export const futureApiIntegrationAdapter: NestraProIntegrationAdapter = {
  mode: 'FUTURE_API',
  providerName: 'NESTRA Pro Future API Adapter (Disabled in Beta)',
  isConnected: false,
  contractVersion: NESTRA_PRO_CONTRACT_VERSION,
  supportsAutoLockDisableOnDebt: false,
  async syncEvent(event) {
    const validation = validateNestraProPayload(event.eventType, event.payload, event.schemaVersion);
    if (!validation.ok) {
      return {
        ok: false,
        status: 'REJECTED',
        errorCode: validation.errorCode,
        blockedFields: validation.blockedFields,
        unknownFields: validation.unknownFields,
        error: validation.errorMessage,
      };
    }
    return {
      ok: false,
      status: 'NOT_CONFIGURED',
      error: 'NESTRA Pro API endpoint chưa được cấu hình ở chế độ Beta.',
    };
  },
};

export function runMockNestraProSync(
  state: UnifiedDatabaseState,
  input: {
    direction: 'PULL' | 'PUSH' | 'EVENT';
    mode: 'INITIAL' | 'INCREMENTAL' | 'MANUAL' | 'EVENT';
    idempotencyKey: string;
    samplePayload?: Record<string, unknown>;
    eventType?: NestraProSyncEventType;
  },
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; log: NestraProSyncLog; deduplicated: boolean } {
  const existingLogs = state.nestraProSyncLogs || [];
  const dup = existingLogs.find((l) => l.idempotencyKey === input.idempotencyKey);
  if (dup) {
    const skipped: NestraProSyncLog = {
      id: `npsl-${Date.now()}`,
      direction: input.direction,
      mode: input.mode,
      idempotencyKey: input.idempotencyKey,
      status: 'SKIPPED_DUPLICATE',
      summary: `Bỏ qua sự kiện trùng idempotencyKey (${input.idempotencyKey}).`,
      recordsProcessed: 0,
      createdAt: nowIso,
    };
    return {
      ok: true,
      deduplicated: true,
      log: skipped,
      nextState: {
        ...state,
        nestraProSyncLogs: [skipped, ...existingLogs],
        updatedAt: nowIso,
      },
    };
  }

  const blocked = input.samplePayload ? detectForbiddenSyncFields(input.samplePayload) : [];
  if (blocked.length > 0) {
    const blockedLog: NestraProSyncLog = {
      id: `npsl-${Date.now()}`,
      direction: input.direction,
      mode: input.mode,
      idempotencyKey: input.idempotencyKey,
      status: 'BLOCKED_FORBIDDEN_FIELDS',
      summary: `Đã chặn đồng bộ vì chứa trường dữ liệu nhạy cảm: ${blocked.join(', ')}.`,
      recordsProcessed: 0,
      blockedFields: blocked,
      createdAt: nowIso,
    };
    return {
      ok: true,
      deduplicated: false,
      log: blockedLog,
      nextState: {
        ...state,
        nestraProSyncLogs: [blockedLog, ...existingLogs],
        updatedAt: nowIso,
      },
    };
  }

  if (input.eventType && input.samplePayload) {
    const validation = validateNestraProPayload(input.eventType, input.samplePayload);
    if (!validation.ok) {
      const rejectedLog: NestraProSyncLog = {
        id: `npsl-${Date.now()}`,
        direction: input.direction,
        mode: input.mode,
        idempotencyKey: input.idempotencyKey,
        status: 'BLOCKED_FORBIDDEN_FIELDS',
        summary: validation.errorMessage || 'Payload không hợp lệ theo allowlist.',
        recordsProcessed: 0,
        blockedFields: [...validation.blockedFields, ...validation.unknownFields],
        createdAt: nowIso,
      };
      return {
        ok: true,
        deduplicated: false,
        log: rejectedLog,
        nextState: {
          ...state,
          nestraProSyncLogs: [rejectedLog, ...existingLogs],
          updatedAt: nowIso,
        },
      };
    }
  }

  const okLog: NestraProSyncLog = {
    id: `npsl-${Date.now()}`,
    direction: input.direction,
    mode: input.mode,
    idempotencyKey: input.idempotencyKey,
    status: 'SUCCESS_MOCK',
    summary: `Đồng bộ mô phỏng (${input.mode}) hợp đồng v${NESTRA_PRO_CONTRACT_VERSION} thành công (MOCK_SUCCESS, KHÔNG phải SYNCED production).`,
    recordsProcessed: (state.nestraProMappings || []).length,
    createdAt: nowIso,
  };

  return {
    ok: true,
    deduplicated: false,
    log: okLog,
    nextState: {
      ...state,
      nestraProSyncLogs: [okLog, ...existingLogs],
      updatedAt: nowIso,
    },
  };
}

export function resolveNestraProConflict(
  state: UnifiedDatabaseState,
  conflictId: string,
  resolution: 'KEEP_LOCAL' | 'ACCEPT_EXTERNAL',
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; conflict: NestraProConflict } | { ok: false; error: string } {
  const existing = (state.nestraProConflicts || []).find((c) => c.id === conflictId);
  if (!existing) return { ok: false, error: 'Không tìm thấy xung đột đồng bộ.' };
  const updated: NestraProConflict = { ...existing, resolution, resolvedAt: nowIso };
  return {
    ok: true,
    conflict: updated,
    nextState: {
      ...state,
      nestraProConflicts: (state.nestraProConflicts || []).map((c) => (c.id === conflictId ? updated : c)),
      updatedAt: nowIso,
    },
  };
}

export function submitNestraProReferralLead(
  state: UnifiedDatabaseState,
  input: {
    submittedByUserId: string;
    organizationName: string;
    contactName: string;
    phone: string;
    email: string;
    estimatedRooms: number;
    city: string;
    consentToContact: boolean;
    note?: string;
  },
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; lead: NestraProReferralLead } | { ok: false; error: string } {
  if (!input.consentToContact) {
    return { ok: false, error: 'Cần xác nhận đồng ý để được đội ngũ NESTRA Pro liên hệ tư vấn.' };
  }
  if (!input.organizationName.trim() || !input.phone.trim() || !input.email.trim()) {
    return { ok: false, error: 'Vui lòng nhập tên đơn vị, số điện thoại và email.' };
  }
  const lead: NestraProReferralLead = {
    id: `prolead-${Date.now()}`,
    submittedByUserId: input.submittedByUserId,
    organizationName: input.organizationName.trim(),
    contactName: input.contactName.trim() || input.organizationName.trim(),
    phone: input.phone.trim(),
    email: input.email.trim(),
    estimatedRooms: Math.max(1, Math.round(input.estimatedRooms || 1)),
    city: input.city.trim() || 'TP. Hồ Chí Minh',
    consentToContact: true,
    status: 'SUBMITTED_DEMO',
    note: input.note?.trim() || undefined,
    createdAt: nowIso,
  };
  return {
    ok: true,
    lead,
    nextState: {
      ...state,
      nestraProReferralLeads: [lead, ...(state.nestraProReferralLeads || [])],
      updatedAt: nowIso,
    },
  };
}
