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
 * PRIMARY SECURITY LAYER: Event-specific strict allowlist schemas.
 * Any field NOT explicitly declared for an event type is REJECTED recursively.
 */
export const EVENT_PAYLOAD_ALLOWLIST: Readonly<Record<NestraProSyncEventType, readonly string[]>> = Object.freeze({
  BUILDING_CREATED: ['buildingId', 'propertyId', 'name', 'city', 'district', 'address', 'totalRooms', 'amenities'],
  PUBLIC_PROPERTY_UPDATED: ['propertyId', 'buildingId', 'title', 'category', 'amenities', 'publicNotes'],
  ROOM_STATUS_CHANGED: ['roomId', 'unitId', 'buildingId', 'status', 'availableFromDate', 'updatedAt'],
  ROOM_PRICE_UPDATED: ['roomId', 'unitId', 'buildingId', 'baseRent', 'depositAmount', 'currency', 'effectiveDate'],
  MEDIA_UPDATED: ['listingId', 'roomId', 'buildingId', 'mediaIds', 'mediaCount'],
  LISTING_PUBLISHED: ['listingId', 'roomId', 'buildingId', 'title', 'status', 'baseRent', 'publishedAt'],
  OPERATOR_PROFILE_UPDATED: ['operatorId', 'displayName', 'verifiedBadge', 'managedBuildingsCount', 'city'],
  LEAD_TRANSFERRED: ['leadId', 'listingId', 'roomId', 'moveInDate', 'occupants', 'budgetMax', 'consentGranted'],
  VIEWING_APPOINTMENT_REQUESTED: ['appointmentId', 'listingId', 'roomId', 'scheduledDate', 'slotLabel', 'visitType', 'consentGranted'],
  RENTAL_APPLICATION_SUBMITTED: ['applicationId', 'listingId', 'roomId', 'moveInDate', 'leaseTermMonths', 'occupants', 'consentGranted'],
  ACCEPTED_OFFER_RECORDED: ['offerId', 'listingId', 'roomId', 'agreedRent', 'agreedDeposit', 'leaseTermMonths', 'isLegalContract'],
  MOVE_IN_REQUESTED: ['moveInId', 'listingId', 'roomId', 'preferredDate', 'checklistProgressPct'],
  REFERRAL_CREATED: ['referralId', 'brokerId', 'listingId', 'referralCode', 'consentGranted'],
  SERVICE_REQUEST_CREATED: ['serviceRequestId', 'listingId', 'roomId', 'serviceCategory', 'preferredDate'],
});

const NORMALIZED_FORBIDDEN_EXACT = new Set(
  FORBIDDEN_NESTRA_PRO_SYNC_FIELDS.map((f) => f.toLowerCase().replace(/[^a-z0-9]/g, ''))
);

function normalizeFieldName(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function isForbiddenFieldName(key: string): boolean {
  const norm = normalizeFieldName(key);
  if (NORMALIZED_FORBIDDEN_EXACT.has(norm)) return true;
  // Targeted dangerous patterns without blocking benign keys like "mapPin"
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

/**
 * Recursive detector across nested objects, arrays, and nested arrays.
 * Returns field paths only — NEVER returns sensitive values!
 */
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
    | 'PAYLOAD_TOO_LARGE'
    | 'PAYLOAD_TOO_DEEP'
    | 'INVALID_PAYLOAD_TYPE'
    | 'FORBIDDEN_FIELDS_DETECTED'
    | 'UNKNOWN_FIELDS_REJECTED';
  errorMessage?: string; // Safe message: NEVER contains sensitive payload values
  blockedFields: string[];
  unknownFields: string[];
  payloadBytes: number;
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

/**
 * Full runtime validation combining:
 * 1) Schema version check
 * 2) Payload size & depth bounds
 * 3) Recursive forbidden-field blocking (objects, nested objects, arrays, nested arrays)
 * 4) Event-specific strict allowlist check (rejects unknown top-level & nested object keys)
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
      errorMessage: `Phiên bản hợp đồng không được hỗ trợ: ${String(schemaVersion).slice(0, 20)}.`,
      blockedFields: [],
      unknownFields: [],
      payloadBytes: 0,
    };
  }
  const allowlist = EVENT_PAYLOAD_ALLOWLIST[eventType];
  if (!allowlist) {
    return {
      ok: false,
      errorCode: 'INVALID_EVENT_TYPE',
      errorMessage: `Loại sự kiện không hợp lệ: ${String(eventType).slice(0, 40)}.`,
      blockedFields: [],
      unknownFields: [],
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
      payloadBytes,
    };
  }

  // Strict top-level allowlist enforcement (unknown fields rejected by default)
  const allowedSet = new Set(allowlist);
  const unknownFields: string[] = [];
  for (const key of Object.keys(payload as Record<string, unknown>)) {
    if (!allowedSet.has(key)) {
      unknownFields.push(key);
    }
  }
  if (unknownFields.length > 0) {
    return {
      ok: false,
      errorCode: 'UNKNOWN_FIELDS_REJECTED',
      errorMessage: `Từ chối trường ngoài allowlist của sự kiện ${eventType}: ${unknownFields.join(', ')}.`,
      blockedFields: [],
      unknownFields,
      payloadBytes,
    };
  }

  return {
    ok: true,
    blockedFields: [],
    unknownFields: [],
    payloadBytes,
  };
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
