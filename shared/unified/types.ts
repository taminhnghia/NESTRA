import crypto from 'node:crypto';

export type UnifiedRole =
  | 'platform_admin'
  | 'super_admin'
  | 'org_owner'
  | 'property_manager'
  | 'building_manager'
  | 'receptionist'
  | 'accountant'
  | 'sales_staff'
  | 'maintenance'
  | 'broker'
  | 'property_owner'
  | 'tenant'
  | 'partner'
  | 'service_provider'
  | 'seeker';

export const OPS_ROLES: readonly UnifiedRole[] = [
  'org_owner',
  'property_manager',
  'building_manager',
  'receptionist',
  'platform_admin',
  'super_admin',
];

export const FIN_ROLES: readonly UnifiedRole[] = [
  'org_owner',
  'property_manager',
  'accountant',
  'platform_admin',
  'super_admin',
];

export const ADMIN_ROLES: readonly UnifiedRole[] = [
  'org_owner',
  'platform_admin',
  'super_admin',
];

export const PLATFORM_ADMIN_ROLES: readonly UnifiedRole[] = [
  'platform_admin',
  'super_admin',
];

export interface AuthContext {
  userId: string;
  organizationId: string;
  role: UnifiedRole;
  email?: string | null;
  membershipOrgIds?: string[];
}

export class DomainError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = 'DomainError';
    this.code = code;
    this.status = status;
  }
}

export function hasRole(ctx: AuthContext, allowed: readonly UnifiedRole[]): boolean {
  return allowed.includes(ctx.role);
}

export function assertOrgAccess(ctx: AuthContext, targetOrgId: string): void {
  if (hasRole(ctx, PLATFORM_ADMIN_ROLES)) return;
  const allowedOrgs = ctx.membershipOrgIds?.length ? ctx.membershipOrgIds : [ctx.organizationId];
  if (!allowedOrgs.includes(targetOrgId)) {
    throw new DomainError('FORBIDDEN_ORG', 'Không có quyền truy cập tổ chức khác.', 403);
  }
}

export function resolvePeriodVN(dateIso?: string): string {
  const d = dateIso ? new Date(dateIso) : new Date();
  if (!Number.isFinite(d.getTime())) {
    const now = new Date();
    return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  }
  // Vietnam UTC+7
  const vn = new Date(d.getTime() + 7 * 3600 * 1000);
  return `${vn.getUTCFullYear()}-${String(vn.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function computeCanonicalHash(payload: Record<string, unknown>): string {
  const stable = JSON.stringify(sortKeysDeep(payload));
  return crypto.createHash('sha256').update(stable).digest('hex');
}

function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeysDeep);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      out[key] = sortKeysDeep((value as Record<string, unknown>)[key]);
    }
    return out;
  }
  return value;
}

export interface ApiEnvelope<T = unknown> {
  ok: boolean;
  code?: string;
  message?: string;
  data?: T;
  requestId: string;
}

export function makeRequestId(): string {
  return crypto.randomUUID();
}

export function okEnvelope<T>(data: T, requestId: string): ApiEnvelope<T> {
  return { ok: true, data, requestId };
}

export function errEnvelope(code: string, message: string, requestId: string): ApiEnvelope<never> {
  return { ok: false, code, message, requestId };
}

export interface UnifiedRow {
  id: string;
  organization_id: string;
  created_at: string;
  updated_at?: string;
  deleted_at?: string | null;
  [key: string]: unknown;
}

export interface IdempotencyRecord {
  key: string;
  organizationId: string;
  command: string;
  payloadHash: string;
  status: number;
  response: Record<string, unknown>;
  createdAt: string;
}

/**
 * Deterministic in-memory transactional state used by unit/integration tests
 * and local simulation mode. Never shares data with production Supabase tables.
 */
export interface UnifiedMemoryStore {
  tables: Record<string, UnifiedRow[]>;
  closedPeriods: Set<string>; // key: `${orgId}::${YYYY-MM}`
  idempotency: Map<string, IdempotencyRecord>;
  simulatedLedger: Array<Record<string, unknown>>;
  simulatedPayOSIntents: Map<string, Record<string, unknown>>;
  connectDlq: Array<{ id: string; organization_id: string; event_type: string; status: string; attempts: number; last_error?: string }>;
}

export function createUnifiedMemoryStore(): UnifiedMemoryStore {
  return {
    tables: {},
    closedPeriods: new Set<string>(),
    idempotency: new Map<string, IdempotencyRecord>(),
    simulatedLedger: [],
    simulatedPayOSIntents: new Map<string, Record<string, unknown>>(),
    connectDlq: [],
  };
}

export function getTable(store: UnifiedMemoryStore, table: string): UnifiedRow[] {
  if (!store.tables[table]) store.tables[table] = [];
  return store.tables[table];
}

export function periodLockKey(orgId: string, period: string): string {
  return `${orgId}::${period}`;
}

export function isPeriodClosed(store: UnifiedMemoryStore, orgId: string, period: string): boolean {
  return store.closedPeriods.has(periodLockKey(orgId, period));
}

export function dateRangesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  const a1 = Date.parse(startA);
  const a2 = Date.parse(endA);
  const b1 = Date.parse(startB);
  const b2 = Date.parse(endB);
  if (!Number.isFinite(a1) || !Number.isFinite(a2) || !Number.isFinite(b1) || !Number.isFinite(b2)) {
    return false;
  }
  return a1 < b2 && b1 < a2;
}
