import crypto from 'node:crypto';
import {
  ADMIN_ROLES,
  FIN_ROLES,
  OPS_ROLES,
  DomainError,
  assertOrgAccess,
  getTable,
  hasRole,
  isPeriodClosed,
  type AuthContext,
  type UnifiedMemoryStore,
  type UnifiedRole,
  type UnifiedRow,
} from './types';

export interface ResourceSpec {
  table: string;
  orgScoped: boolean;
  orgColumn?: string;
  allowedReadRoles: readonly UnifiedRole[];
  allowedWriteRoles: readonly UnifiedRole[];
  searchableColumn?: string;
  orderByAllowlist: readonly string[];
  writableColumns: readonly string[];
  quotaMetric?: 'buildings' | 'rooms' | 'staff';
  hasSoftDelete?: boolean;
  immutable?: boolean;
  commandOnlyWrite?: boolean;
  periodLockedColumn?: string;
}

const ALL_AUTHENTICATED_READ: readonly UnifiedRole[] = [
  'super_admin',
  'platform_admin',
  'org_owner',
  'property_manager',
  'building_manager',
  'receptionist',
  'accountant',
  'sales_staff',
  'maintenance',
  'broker',
  'property_owner',
  'tenant',
  'partner',
  'service_provider',
];

/**
 * Full 29-resource registry ported from NESTRA-Pro `shared/api/businessResourceRouter.ts`.
 * `partner` and `service_provider` are explicitly separated on write permissions.
 */
export const BUSINESS_RESOURCE_REGISTRY: Record<string, ResourceSpec> = {
  organizations: {
    table: 'organizations',
    orgScoped: true,
    orgColumn: 'id',
    allowedReadRoles: ALL_AUTHENTICATED_READ,
    allowedWriteRoles: ADMIN_ROLES,
    searchableColumn: 'name',
    orderByAllowlist: ['created_at', 'name'],
    writableColumns: ['name', 'city', 'timezone'],
    hasSoftDelete: true,
  },
  organization_memberships: {
    table: 'organization_memberships',
    orgScoped: true,
    allowedReadRoles: [...OPS_ROLES, 'accountant'],
    allowedWriteRoles: ADMIN_ROLES,
    orderByAllowlist: ['created_at', 'role'],
    writableColumns: ['user_id', 'role', 'status'],
    quotaMetric: 'staff',
  },
  properties: {
    table: 'properties',
    orgScoped: true,
    allowedReadRoles: [...OPS_ROLES, 'property_owner', 'accountant'],
    allowedWriteRoles: OPS_ROLES,
    searchableColumn: 'name',
    orderByAllowlist: ['created_at', 'name', 'city'],
    writableColumns: ['owner_user_id', 'name', 'property_mode', 'city', 'ward', 'street_address'],
    hasSoftDelete: true,
  },
  buildings: {
    table: 'buildings',
    orgScoped: true,
    allowedReadRoles: [...OPS_ROLES, 'property_owner', 'broker', 'service_provider'],
    allowedWriteRoles: OPS_ROLES,
    searchableColumn: 'name',
    orderByAllowlist: ['created_at', 'name', 'city'],
    writableColumns: ['property_id', 'name', 'slug', 'city', 'ward', 'street_address', 'lat', 'lng', 'location_confirmed', 'floors_count'],
    quotaMetric: 'buildings',
    hasSoftDelete: true,
  },
  floors: {
    table: 'floors',
    orgScoped: true,
    allowedReadRoles: [...OPS_ROLES, 'property_owner'],
    allowedWriteRoles: OPS_ROLES,
    orderByAllowlist: ['floor_number'],
    writableColumns: ['building_id', 'floor_number', 'label'],
  },
  rooms: {
    table: 'rooms',
    orgScoped: true,
    allowedReadRoles: [...OPS_ROLES, 'property_owner', 'broker', 'tenant'],
    allowedWriteRoles: OPS_ROLES,
    searchableColumn: 'code',
    orderByAllowlist: ['created_at', 'code', 'base_rent_vnd', 'occupancy_status'],
    writableColumns: ['building_id', 'floor_id', 'code', 'floor_number', 'room_type', 'area_m2', 'max_occupants', 'base_rent_vnd', 'deposit_vnd', 'occupancy_status'],
    quotaMetric: 'rooms',
    hasSoftDelete: true,
  },
  beds: {
    table: 'beds',
    orgScoped: true,
    allowedReadRoles: [...OPS_ROLES, 'broker', 'tenant'],
    allowedWriteRoles: OPS_ROLES,
    orderByAllowlist: ['code'],
    writableColumns: ['room_id', 'code', 'monthly_rent_vnd', 'status'],
  },
  listings: {
    table: 'listings',
    orgScoped: true,
    allowedReadRoles: [...OPS_ROLES, 'broker', 'property_owner', 'seeker'],
    allowedWriteRoles: OPS_ROLES,
    searchableColumn: 'title',
    orderByAllowlist: ['created_at', 'title', 'is_published'],
    writableColumns: ['room_id', 'slug', 'title', 'description', 'is_verified', 'is_published', 'location_source', 'location_confirmed'],
    hasSoftDelete: true,
  },
  tenants: {
    table: 'tenants',
    orgScoped: true,
    allowedReadRoles: [...OPS_ROLES, 'accountant'],
    allowedWriteRoles: OPS_ROLES,
    searchableColumn: 'full_name',
    orderByAllowlist: ['created_at', 'full_name', 'status'],
    writableColumns: ['user_id', 'full_name', 'email', 'phone_masked', 'status'],
    hasSoftDelete: true,
  },
  contracts: {
    table: 'contracts',
    orgScoped: true,
    allowedReadRoles: [...OPS_ROLES, 'accountant', 'tenant', 'property_owner'],
    allowedWriteRoles: [...OPS_ROLES, 'accountant'],
    searchableColumn: 'code',
    orderByAllowlist: ['created_at', 'start_date', 'end_date', 'status'],
    writableColumns: ['status', 'end_date', 'monthly_rent_vnd'],
  },
  master_leases: {
    table: 'master_leases',
    orgScoped: true,
    allowedReadRoles: [...FIN_ROLES, 'property_owner'],
    allowedWriteRoles: FIN_ROLES,
    searchableColumn: 'code',
    orderByAllowlist: ['created_at', 'end_date'],
    writableColumns: ['owner_user_id', 'building_id', 'code', 'monthly_payable_vnd', 'owner_deposit_vnd', 'revenue_share_percent', 'management_fee_percent', 'start_date', 'end_date', 'status'],
  },
  deposits: {
    table: 'deposits',
    orgScoped: true,
    allowedReadRoles: [...FIN_ROLES, 'tenant', 'property_owner'],
    allowedWriteRoles: [],
    orderByAllowlist: ['created_at', 'status'],
    writableColumns: [],
    commandOnlyWrite: true,
  },
  invoices: {
    table: 'invoices',
    orgScoped: true,
    allowedReadRoles: [...FIN_ROLES, 'tenant'],
    allowedWriteRoles: FIN_ROLES,
    searchableColumn: 'code',
    orderByAllowlist: ['created_at', 'due_date', 'status', 'total_vnd'],
    writableColumns: ['code', 'contract_id', 'room_id', 'period', 'due_date', 'total_vnd', 'discount_vnd', 'status'],
    periodLockedColumn: 'period',
  },
  payments: {
    table: 'payments',
    orgScoped: true,
    allowedReadRoles: [...FIN_ROLES, 'tenant', 'property_owner'],
    allowedWriteRoles: [],
    orderByAllowlist: ['created_at', 'amount_vnd'],
    writableColumns: [],
    commandOnlyWrite: true,
  },
  utility_meters: {
    table: 'utility_meters',
    orgScoped: true,
    allowedReadRoles: [...OPS_ROLES, 'maintenance', 'tenant'],
    allowedWriteRoles: OPS_ROLES,
    orderByAllowlist: ['created_at', 'serial_number'],
    writableColumns: ['room_id', 'meter_type', 'serial_number', 'last_reading'],
  },
  meter_readings: {
    table: 'meter_readings',
    orgScoped: true,
    allowedReadRoles: [...OPS_ROLES, 'maintenance', 'tenant'],
    allowedWriteRoles: [...OPS_ROLES, 'maintenance'],
    orderByAllowlist: ['created_at', 'period'],
    writableColumns: ['meter_id', 'period', 'previous_value', 'current_value'],
  },
  maintenance_tickets: {
    table: 'maintenance_tickets',
    orgScoped: true,
    allowedReadRoles: [...OPS_ROLES, 'maintenance', 'service_provider', 'tenant'],
    allowedWriteRoles: [...OPS_ROLES, 'maintenance', 'service_provider', 'tenant'],
    searchableColumn: 'title',
    orderByAllowlist: ['created_at', 'priority', 'status'],
    writableColumns: ['building_id', 'room_id', 'title', 'description', 'priority', 'status', 'cost_vnd'],
  },
  visitors: {
    table: 'visitors',
    orgScoped: true,
    allowedReadRoles: [...OPS_ROLES, 'tenant'],
    allowedWriteRoles: [...OPS_ROLES, 'tenant'],
    orderByAllowlist: ['created_at', 'visit_date', 'status'],
    writableColumns: ['building_id', 'tenant_id', 'visitor_name', 'visit_date', 'purpose', 'status'],
  },
  broker_leads: {
    table: 'broker_leads',
    orgScoped: true,
    allowedReadRoles: [...OPS_ROLES, 'broker'],
    allowedWriteRoles: [...OPS_ROLES, 'broker'],
    orderByAllowlist: ['created_at', 'status', 'protected_until'],
    writableColumns: ['broker_user_id', 'contact_hash', 'target_room_id', 'status', 'protected_until'],
  },
  broker_commissions: {
    table: 'broker_commissions',
    orgScoped: true,
    allowedReadRoles: [...FIN_ROLES, 'broker'],
    allowedWriteRoles: [],
    orderByAllowlist: ['created_at', 'status'],
    writableColumns: [],
    commandOnlyWrite: true,
  },
  owner_settlements: {
    table: 'owner_settlements',
    orgScoped: true,
    allowedReadRoles: [...FIN_ROLES, 'property_owner'],
    allowedWriteRoles: [],
    orderByAllowlist: ['created_at', 'period'],
    writableColumns: [],
    commandOnlyWrite: true,
  },
  minimart_products: {
    table: 'minimart_products',
    orgScoped: true,
    allowedReadRoles: [...OPS_ROLES, 'sales_staff', 'partner', 'tenant'],
    allowedWriteRoles: [...OPS_ROLES, 'sales_staff', 'partner'],
    searchableColumn: 'name',
    orderByAllowlist: ['created_at', 'name', 'sale_price_vnd'],
    writableColumns: ['sku', 'name', 'cost_price_vnd', 'sale_price_vnd', 'stock_qty', 'active'],
  },
  minimart_orders: {
    table: 'minimart_orders',
    orgScoped: true,
    allowedReadRoles: [...OPS_ROLES, 'sales_staff', 'partner', 'tenant'],
    allowedWriteRoles: [],
    orderByAllowlist: ['created_at', 'status'],
    writableColumns: [],
    commandOnlyWrite: true,
  },
  notification_outbox: {
    table: 'notification_outbox',
    orgScoped: true,
    allowedReadRoles: ADMIN_ROLES,
    allowedWriteRoles: [],
    orderByAllowlist: ['created_at', 'status'],
    writableColumns: [],
    commandOnlyWrite: true,
  },
  documents: {
    table: 'documents',
    orgScoped: true,
    allowedReadRoles: [...OPS_ROLES, 'property_owner', 'tenant', 'accountant'],
    allowedWriteRoles: [],
    orderByAllowlist: ['created_at', 'title'],
    writableColumns: [],
    commandOnlyWrite: true,
  },
  ledger_entries: {
    table: 'ledger_entries',
    orgScoped: true,
    allowedReadRoles: FIN_ROLES,
    allowedWriteRoles: [],
    orderByAllowlist: ['created_at', 'period'],
    writableColumns: [],
    immutable: true,
    periodLockedColumn: 'period',
  },
  audit_logs: {
    table: 'audit_logs',
    orgScoped: true,
    allowedReadRoles: ADMIN_ROLES,
    allowedWriteRoles: [],
    orderByAllowlist: ['created_at'],
    writableColumns: [],
    immutable: true,
  },
  reservations: {
    table: 'reservations',
    orgScoped: true,
    allowedReadRoles: [...OPS_ROLES, 'broker'],
    allowedWriteRoles: OPS_ROLES,
    searchableColumn: 'prospect_name',
    orderByAllowlist: ['created_at', 'expires_at', 'status'],
    writableColumns: ['status', 'move_in_target_date'],
    hasSoftDelete: true,
  },
  contract_signatures: {
    table: 'contract_signatures',
    orgScoped: true,
    allowedReadRoles: [...OPS_ROLES, 'accountant', 'tenant', 'property_owner'],
    allowedWriteRoles: [],
    orderByAllowlist: ['signed_at'],
    writableColumns: [],
    immutable: true,
    commandOnlyWrite: true,
  },
};

// Alias matching NESTRA-Pro shorthand without adding a 30th canonical resource
export function resolveResourceSpec(resource: string): { canonicalName: string; spec: ResourceSpec } {
  const normalized = resource === 'memberships' ? 'organization_memberships' : resource;
  const spec = BUSINESS_RESOURCE_REGISTRY[normalized];
  if (!spec) {
    throw new DomainError('UNKNOWN_RESOURCE', `Tài nguyên không tồn tại: ${resource}`, 404);
  }
  return { canonicalName: normalized, spec };
}

export interface ParameterizedQueryPlan {
  sql: string;
  params: unknown[];
}

/**
 * Generates strictly parameterized SQL (`$1, $2...`) for Supabase/PostgreSQL execution.
 * Rejects any column outside `spec.writableColumns` to prevent mass assignment.
 */
export function buildParameterizedInsertSql(
  resource: string,
  organizationId: string,
  payload: Record<string, unknown>
): ParameterizedQueryPlan {
  const { spec } = resolveResourceSpec(resource);
  const cols: string[] = ['organization_id'];
  const params: unknown[] = [organizationId];
  for (const key of Object.keys(payload)) {
    if (!spec.writableColumns.includes(key)) {
      throw new DomainError('FORBIDDEN_FIELD', `Trường không được phép ghi trực tiếp: ${key}`, 400);
    }
    cols.push(key);
    params.push(payload[key]);
  }
  const placeholders = params.map((_, idx) => `$${idx + 1}`).join(', ');
  return {
    sql: `INSERT INTO ${spec.table} (${cols.join(', ')}) VALUES (${placeholders}) RETURNING *`,
    params,
  };
}

function sanitizeWritablePayload(spec: ResourceSpec, body: Record<string, unknown>): Record<string, unknown> {
  const filtered: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(body)) {
    if (spec.writableColumns.includes(k)) {
      filtered[k] = v;
    }
  }
  return filtered;
}

export function listUnifiedResource(
  store: UnifiedMemoryStore,
  ctx: AuthContext,
  resource: string,
  options: { organizationId?: string; search?: string; limit?: number; offset?: number } = {}
): { items: UnifiedRow[]; total: number; limit: number; offset: number; canonicalName: string } {
  const { canonicalName, spec } = resolveResourceSpec(resource);
  if (!hasRole(ctx, spec.allowedReadRoles)) {
    throw new DomainError('FORBIDDEN', `Không có quyền đọc tài nguyên ${canonicalName}.`, 403);
  }
  const targetOrg = options.organizationId || ctx.organizationId;
  assertOrgAccess(ctx, targetOrg);

  const limit = Math.min(Math.max(1, Number(options.limit || 25)), 100);
  const offset = Math.max(0, Number(options.offset || 0));
  const orgCol = spec.orgColumn || 'organization_id';

  let rows = getTable(store, spec.table).filter((r) => String(r[orgCol] || '') === targetOrg);
  if (spec.hasSoftDelete) {
    rows = rows.filter((r) => !r.deleted_at);
  }
  if (options.search && spec.searchableColumn) {
    const q = options.search.trim().toLowerCase();
    rows = rows.filter((r) => String(r[spec.searchableColumn!] || '').toLowerCase().includes(q));
  }
  return {
    canonicalName,
    total: rows.length,
    limit,
    offset,
    items: rows.slice(offset, offset + limit),
  };
}

export function createUnifiedResource(
  store: UnifiedMemoryStore,
  ctx: AuthContext,
  resource: string,
  body: Record<string, unknown>,
  options: { organizationId?: string } = {}
): UnifiedRow {
  const { canonicalName, spec } = resolveResourceSpec(resource);
  if (spec.immutable) {
    throw new DomainError('IMMUTABLE_RESOURCE', `${canonicalName} là dữ liệu bất biến, không được phép ghi trực tiếp.`, 403);
  }
  if (spec.commandOnlyWrite) {
    throw new DomainError('COMMAND_REQUIRED', `${canonicalName} chỉ được ghi thông qua lệnh nghiệp vụ atomic.`, 403);
  }
  if (!hasRole(ctx, spec.allowedWriteRoles)) {
    throw new DomainError('FORBIDDEN', `Không có quyền tạo ${canonicalName}.`, 403);
  }
  const targetOrg = options.organizationId || ctx.organizationId;
  assertOrgAccess(ctx, targetOrg);

  const data = sanitizeWritablePayload(spec, body);
  if (Object.keys(data).length === 0) {
    throw new DomainError('EMPTY_PAYLOAD', `Không có trường hợp lệ để tạo ${canonicalName}.`, 400);
  }
  if (spec.periodLockedColumn && typeof data[spec.periodLockedColumn] === 'string') {
    if (isPeriodClosed(store, targetOrg, data[spec.periodLockedColumn] as string)) {
      throw new DomainError('PERIOD_CLOSED', `Kỳ kế toán ${data[spec.periodLockedColumn]} đã khóa.`, 409);
    }
  }

  const now = new Date().toISOString();
  const row: UnifiedRow = {
    id: crypto.randomUUID(),
    organization_id: targetOrg,
    created_at: now,
    updated_at: now,
    deleted_at: null,
    ...data,
  };
  getTable(store, spec.table).push(row);
  return row;
}

export function getUnifiedResourceById(
  store: UnifiedMemoryStore,
  ctx: AuthContext,
  resource: string,
  id: string
): UnifiedRow {
  const { canonicalName, spec } = resolveResourceSpec(resource);
  if (!hasRole(ctx, spec.allowedReadRoles)) {
    throw new DomainError('FORBIDDEN', `Không có quyền xem ${canonicalName}.`, 403);
  }
  const orgCol = spec.orgColumn || 'organization_id';
  const row = getTable(store, spec.table).find((r) => r.id === id && (!spec.hasSoftDelete || !r.deleted_at));
  if (!row) throw new DomainError('NOT_FOUND', `Không tìm thấy ${canonicalName}.`, 404);
  assertOrgAccess(ctx, String(row[orgCol] || ''));
  return row;
}

export function updateUnifiedResource(
  store: UnifiedMemoryStore,
  ctx: AuthContext,
  resource: string,
  id: string,
  body: Record<string, unknown>
): UnifiedRow {
  const { canonicalName, spec } = resolveResourceSpec(resource);
  if (spec.immutable) {
    throw new DomainError('IMMUTABLE_RESOURCE', `${canonicalName} là dữ liệu bất biến, cấm chỉnh sửa.`, 403);
  }
  if (spec.commandOnlyWrite) {
    throw new DomainError('COMMAND_REQUIRED', `${canonicalName} chỉ được cập nhật qua lệnh atomic.`, 403);
  }
  if (!hasRole(ctx, spec.allowedWriteRoles)) {
    throw new DomainError('FORBIDDEN', `Không có quyền sửa ${canonicalName}.`, 403);
  }
  const row = getUnifiedResourceById(store, ctx, resource, id);
  if (spec.periodLockedColumn && typeof row[spec.periodLockedColumn] === 'string') {
    if (isPeriodClosed(store, row.organization_id, row[spec.periodLockedColumn] as string)) {
      throw new DomainError(
        'PERIOD_CLOSED',
        `Kỳ kế toán ${row[spec.periodLockedColumn]} đã khóa, không được phép sửa trực tiếp.`,
        409
      );
    }
  }
  const updates = sanitizeWritablePayload(spec, body);
  if (Object.keys(updates).length === 0) {
    throw new DomainError('EMPTY_PAYLOAD', 'Không có trường hợp lệ để cập nhật.', 400);
  }
  Object.assign(row, updates, { updated_at: new Date().toISOString() });
  return row;
}

export function deleteUnifiedResource(
  store: UnifiedMemoryStore,
  ctx: AuthContext,
  resource: string,
  id: string
): { deleted: boolean; mode: 'SOFT' | 'HARD' } {
  const { canonicalName, spec } = resolveResourceSpec(resource);
  if (spec.immutable || spec.commandOnlyWrite) {
    throw new DomainError('IMMUTABLE_RESOURCE', `${canonicalName} cấm xóa trực tiếp.`, 403);
  }
  if (!hasRole(ctx, spec.allowedWriteRoles)) {
    throw new DomainError('FORBIDDEN', `Không có quyền xóa ${canonicalName}.`, 403);
  }
  const row = getUnifiedResourceById(store, ctx, resource, id);
  if (spec.periodLockedColumn && typeof row[spec.periodLockedColumn] === 'string') {
    if (isPeriodClosed(store, row.organization_id, row[spec.periodLockedColumn] as string)) {
      throw new DomainError('PERIOD_CLOSED', `Kỳ kế toán ${row[spec.periodLockedColumn]} đã khóa, cấm xóa.`, 409);
    }
  }
  if (spec.hasSoftDelete) {
    row.deleted_at = new Date().toISOString();
    return { deleted: true, mode: 'SOFT' };
  }
  const table = getTable(store, spec.table);
  const idx = table.findIndex((r) => r.id === id);
  if (idx >= 0) table.splice(idx, 1);
  return { deleted: true, mode: 'HARD' };
}

export const ALL_29_RESOURCES = Object.keys(BUSINESS_RESOURCE_REGISTRY);
