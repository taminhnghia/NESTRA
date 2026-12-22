import type { NestraProSyncAdapter } from '../types/v14';
import type {
  NestraProConflict,
  NestraProReferralLead,
  NestraProSyncLog,
  UnifiedDatabaseState,
} from '../types/domain';

export const NESTRA_PRO_CONTRACT_VERSION = '3.1.0';

export const NESTRA_PRO_RETRY_POLICY = Object.freeze({
  maxAttempts: 4,
  baseDelayMs: 500,
  maxDelayMs: 15_000,
  backoffMultiplier: 2,
  retryableStatusCodes: [408, 429, 500, 502, 503, 504],
});

export type NestraProSyncEventType =
  | 'BUILDING_CREATED'
  | 'ROOM_STATUS_CHANGED'
  | 'ROOM_PRICE_UPDATED'
  | 'MEDIA_UPDATED'
  | 'LISTING_PUBLISHED'
  | 'LEAD_TRANSFERRED'
  | 'REFERRAL_CREATED';

export interface NestraProExternalRefMap {
  nestraEntityType: 'BUILDING' | 'ROOM' | 'LISTING' | 'LEAD';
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
  }): Promise<{ ok: boolean; status: 'SUCCESS_MOCK' | 'BLOCKED_FORBIDDEN_FIELDS' | 'NOT_CONFIGURED'; error?: string; blockedFields?: string[] }>;
}

/**
 * Fields that MUST NEVER be synced between NESTRA Marketplace and NESTRA Pro
 * to preserve tenant privacy, operational safety, and product decoupling.
 */
export const FORBIDDEN_NESTRA_PRO_SYNC_FIELDS = [
  'cccd',
  'idNumber',
  'idNumberMasked',
  'privateContractPdf',
  'privateDebt',
  'debtLedger',
  'smartLockPin',
  'doorAccessCode',
  'accessToken',
  'fingerprintHash',
  'cameraStreamUrl',
  'cctvUrl',
  'biometricData',
  'autoLockDisable',
] as const;

export function detectForbiddenSyncFields(payload: Record<string, unknown>): string[] {
  const keys = Object.keys(payload);
  return keys.filter((k) =>
    FORBIDDEN_NESTRA_PRO_SYNC_FIELDS.some((f) => k.toLowerCase().includes(f.toLowerCase()))
  );
}

/**
 * Isolated integration boundary between NESTRA Marketplace and NESTRA Pro.
 * Marketplace operates 100% independently when NESTRA Pro is not connected.
 */
export const demoNestraProSyncAdapter: NestraProSyncAdapter = {
  providerName: 'NESTRA Pro Sync Bridge (Mock Demo — Not Connected)',
  isConnected: false,
  async pullAvailabilityUpdates() {
    return [];
  },
  async pushListingLink() {
    return {
      ok: false,
      error:
        'NESTRA Pro chưa được kết nối thật trong chế độ Demo. Hệ thống chỉ mô phỏng hợp đồng đồng bộ nội bộ.',
    };
  },
};

export const mockIntegrationAdapter: NestraProIntegrationAdapter = {
  mode: 'MOCK',
  providerName: 'NESTRA Pro Mock Adapter (v3.1.0 Local Only)',
  isConnected: false,
  contractVersion: NESTRA_PRO_CONTRACT_VERSION,
  supportsAutoLockDisableOnDebt: false,
  async syncEvent(event) {
    const blocked = detectForbiddenSyncFields(event.payload);
    if (blocked.length > 0) {
      return {
        ok: false,
        status: 'BLOCKED_FORBIDDEN_FIELDS',
        blockedFields: blocked,
        error: `Đã chặn sự kiện ${event.eventType} vì chứa trường cấm: ${blocked.join(', ')}.`,
      };
    }
    return { ok: true, status: 'SUCCESS_MOCK' };
  },
};

export const futureApiIntegrationAdapter: NestraProIntegrationAdapter = {
  mode: 'FUTURE_API',
  providerName: 'NESTRA Pro Future API Adapter (Disabled in Beta)',
  isConnected: false,
  contractVersion: NESTRA_PRO_CONTRACT_VERSION,
  supportsAutoLockDisableOnDebt: false,
  async syncEvent(event) {
    const blocked = detectForbiddenSyncFields(event.payload);
    if (blocked.length > 0) {
      return {
        ok: false,
        status: 'BLOCKED_FORBIDDEN_FIELDS',
        blockedFields: blocked,
        error: `Blocked forbidden fields on future adapter: ${blocked.join(', ')}.`,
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
      summary: `Đã chặn đồng bộ vì chứa trường dữ liệu cấm chia sẻ: ${blocked.join(', ')}.`,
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

  const okLog: NestraProSyncLog = {
    id: `npsl-${Date.now()}`,
    direction: input.direction,
    mode: input.mode,
    idempotencyKey: input.idempotencyKey,
    status: 'SUCCESS_MOCK',
    summary: `Đồng bộ mô phỏng (${input.mode}) hợp đồng v${NESTRA_PRO_CONTRACT_VERSION} thành công. Lưu ý: KHÔNG phải kết nối production.`,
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

/**
 * Submits a NESTRA -> NESTRA Pro referral lead.
 * Requires explicit user consent; NEVER auto-registers an external account.
 */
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
