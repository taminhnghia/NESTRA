import crypto from 'node:crypto';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { createServerSupabaseClientAsync, verifySupabaseBearerToken } from './supabasePaymentPersistence.js';
import {
  ADMIN_ROLES,
  FIN_ROLES,
  OPS_ROLES,
  PLATFORM_ADMIN_ROLES,
  computeCanonicalHash,
  dateRangesOverlap,
  resolvePeriodVN,
  type UnifiedRole,
} from '../../shared/unified/types.js';
import { resolveResourceSpec, type ResourceSpec } from '../../shared/unified/businessResourceRouter.js';
import { ALL_18_COMMANDS } from '../../shared/unified/commandEngine.js';

export interface ResolvedCaller {
  client: SupabaseClient;
  user: User;
  role: UnifiedRole;
  organizationId: string;
  isPlatformAdmin: boolean;
}

const VALID_ROLES = new Set<string>([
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
  'seeker',
]);

function normalizeDbRole(raw: unknown): UnifiedRole {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'rental_operator') return 'property_manager';
  if (s === 'agency_owner' || s === 'agency_manager') return 'broker';
  if (VALID_ROLES.has(s)) return s as UnifiedRole;
  return 'seeker';
}

function getHeaderValue(headers: Record<string, string | string[] | undefined> | undefined, key: string): string {
  const raw = headers?.[key] ?? headers?.[key.toLowerCase()];
  const v = Array.isArray(raw) ? raw[0] : raw;
  return String(v || '').trim();
}

/**
 * Authenticates the caller via Supabase Bearer JWT and resolves their real
 * server-side role and organization membership from `organization_memberships`.
 * Never trusts client-supplied roles or unverified `X-Organization-Id` headers.
 */
export async function resolveUnifiedCaller(
  headers: Record<string, string | string[] | undefined> | undefined,
  options: { requireOrg?: boolean; env?: NodeJS.ProcessEnv } = {}
): Promise<{ ok: true; caller: ResolvedCaller } | { ok: false; status: number; code: string; error: string }> {
  const env = options.env ?? process.env;
  const auth = await verifySupabaseBearerToken(getHeaderValue(headers, 'authorization'), env);
  if (!auth.ok) {
    return { ok: false, status: auth.status, code: auth.status === 503 ? 'SUPABASE_NOT_CONFIGURED' : 'UNAUTHORIZED', error: auth.error };
  }

  const client = await createServerSupabaseClientAsync(env);
  if (!client) {
    return {
      ok: false,
      status: 503,
      code: 'SUPABASE_NOT_CONFIGURED',
      error: 'Thiếu cấu hình máy chủ Supabase (SUPABASE_URL / SUPABASE_SECRET_KEY).',
    };
  }

  const requestedOrgId = getHeaderValue(headers, 'x-organization-id');
  const primarySuperAdminEmail = (env.PRIMARY_SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
  const isVerifiedPrimaryAdmin = Boolean(
    primarySuperAdminEmail &&
    auth.user.email &&
    auth.user.email.toLowerCase() === primarySuperAdminEmail &&
    auth.user.email_confirmed_at
  );

  // Lookup real active memberships in Supabase
  const { data: memberships, error: memErr } = await client
    .from('organization_memberships')
    .select('organization_id, role, status')
    .eq('user_id', auth.user.id)
    .eq('status', 'ACTIVE');

  if (memErr) {
    return {
      ok: false,
      status: 502,
      code: 'MEMBERSHIP_LOOKUP_FAILED',
      error: `Không thể đọc phân quyền từ cơ sở dữ liệu: ${memErr.message}`,
    };
  }

  const activeList = Array.isArray(memberships) ? memberships : [];
  const isPlatformAdmin =
    isVerifiedPrimaryAdmin ||
    activeList.some((m) => m.role === 'platform_admin' || m.role === 'super_admin');

  if (options.requireOrg !== false && !requestedOrgId) {
    const fallbackOrg = activeList[0]?.organization_id;
    if (!fallbackOrg) {
      return {
        ok: false,
        status: 400,
        code: 'ORG_HEADER_REQUIRED',
        error: 'Thiếu X-Organization-Id hoặc tài khoản chưa thuộc tổ chức nào.',
      };
    }
  }

  const resolvedOrgId = requestedOrgId || String(activeList[0]?.organization_id || '');
  const matched = activeList.find((m) => String(m.organization_id) === resolvedOrgId);

  if (options.requireOrg !== false && resolvedOrgId && !matched && !isPlatformAdmin) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN_ORG',
      error: 'Bạn không có quyền truy cập dữ liệu của tổ chức này.',
    };
  }

  const role: UnifiedRole = isPlatformAdmin
    ? (isVerifiedPrimaryAdmin ? 'super_admin' : 'platform_admin')
    : matched
      ? normalizeDbRole(matched.role)
      : 'seeker';

  return {
    ok: true,
    caller: {
      client,
      user: auth.user,
      role,
      organizationId: resolvedOrgId,
      isPlatformAdmin,
    },
  };
}

function hasCallerRole(caller: ResolvedCaller, allowed: readonly string[]): boolean {
  return caller.isPlatformAdmin || allowed.includes(caller.role);
}

function sanitizeFields(spec: ResourceSpec, body: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(body)) {
    if (spec.writableColumns.includes(k)) {
      out[k] = v;
    }
  }
  return out;
}

async function isDbPeriodClosed(client: SupabaseClient, organizationId: string, period: string): Promise<boolean> {
  const { data } = await client
    .from('accounting_periods')
    .select('status')
    .eq('organization_id', organizationId)
    .eq('period', period)
    .maybeSingle();
  return data?.status === 'CLOSED' || data?.status === 'LOCKED';
}

async function writeAuditLog(
  client: SupabaseClient,
  caller: ResolvedCaller,
  action: string,
  entity: string,
  entityId: string,
  metadata: Record<string, unknown>
): Promise<void> {
  const reasonText =
    typeof metadata.reason === 'string' && metadata.reason.trim()
      ? metadata.reason.trim()
      : Object.keys(metadata).length > 0
        ? JSON.stringify(metadata).slice(0, 500)
        : null;
  await client.from('audit_logs').insert({
    organization_id: caller.organizationId || null,
    actor_user_id: caller.user.id,
    actor_role: caller.role,
    action,
    target: `${entity}:${entityId}`,
    reason: reasonText,
  });
}

/**
 * Executes real Supabase CRUD across all 29 canonical business resources.
 */
export async function executeSupabaseResourceRequest(
  caller: ResolvedCaller,
  input: {
    method: string;
    resource: string;
    id?: string;
    search?: string;
    limit?: number;
    offset?: number;
    body?: Record<string, unknown>;
  }
): Promise<{ status: number; body: Record<string, unknown> }> {
  const { canonicalName, spec } = resolveResourceSpec(input.resource);
  const method = input.method.toUpperCase();
  const orgCol = spec.orgColumn || 'organization_id';

  if (method === 'GET') {
    if (!hasCallerRole(caller, spec.allowedReadRoles)) {
      return { status: 403, body: { ok: false, code: 'FORBIDDEN', error: `Không có quyền đọc ${canonicalName}.` } };
    }
    const limit = Math.min(Math.max(1, Number(input.limit || 25)), 100);
    const offset = Math.max(0, Number(input.offset || 0));

    if (input.id) {
      let q = caller.client.from(spec.table).select('*').eq('id', input.id);
      if (spec.orgScoped && caller.organizationId) q = q.eq(orgCol, caller.organizationId);
      if (spec.hasSoftDelete) q = q.is('deleted_at', null);
      const { data, error } = await q.maybeSingle();
      if (error) return { status: 502, body: { ok: false, code: 'DB_ERROR', error: error.message } };
      if (!data) return { status: 404, body: { ok: false, code: 'NOT_FOUND', error: `Không tìm thấy ${canonicalName}.` } };
      return { status: 200, body: { ok: true, resource: canonicalName, data } };
    }

    let q = caller.client.from(spec.table).select('*', { count: 'exact' });
    if (spec.orgScoped && caller.organizationId) q = q.eq(orgCol, caller.organizationId);
    if (spec.hasSoftDelete) q = q.is('deleted_at', null);
    if (input.search && spec.searchableColumn) {
      const safeSearch = input.search.replace(/[%_,]/g, '').trim();
      if (safeSearch) q = q.ilike(spec.searchableColumn, `%${safeSearch}%`);
    }
    const orderCol = spec.orderByAllowlist[0] || 'created_at';
    const { data, error, count } = await q.order(orderCol, { ascending: false }).range(offset, offset + limit - 1);
    if (error) return { status: 502, body: { ok: false, code: 'DB_ERROR', error: error.message } };
    return {
      status: 200,
      body: { ok: true, resource: canonicalName, items: data ?? [], total: count ?? 0, limit, offset },
    };
  }

  if (spec.immutable) {
    return { status: 403, body: { ok: false, code: 'IMMUTABLE_RESOURCE', error: `${canonicalName} là dữ liệu bất biến.` } };
  }
  if (spec.commandOnlyWrite) {
    return { status: 403, body: { ok: false, code: 'COMMAND_REQUIRED', error: `${canonicalName} phải ghi qua /api/v1/commands.` } };
  }
  if (!hasCallerRole(caller, spec.allowedWriteRoles)) {
    return { status: 403, body: { ok: false, code: 'FORBIDDEN', error: `Không có quyền thay đổi ${canonicalName}.` } };
  }

  if (method === 'POST') {
    const clean = sanitizeFields(spec, input.body ?? {});
    if (Object.keys(clean).length === 0) {
      return { status: 400, body: { ok: false, code: 'EMPTY_PAYLOAD', error: 'Không có trường hợp lệ để tạo bản ghi.' } };
    }
    if (spec.periodLockedColumn && typeof clean[spec.periodLockedColumn] === 'string') {
      if (await isDbPeriodClosed(caller.client, caller.organizationId, clean[spec.periodLockedColumn] as string)) {
        return { status: 409, body: { ok: false, code: 'PERIOD_CLOSED', error: 'Kỳ kế toán đã khóa.' } };
      }
    }
    const rowPayload = spec.orgScoped && orgCol === 'organization_id'
      ? { ...clean, organization_id: caller.organizationId }
      : clean;
    const { data, error } = await caller.client.from(spec.table).insert(rowPayload).select('*').single();
    if (error) return { status: error.code === '23505' ? 409 : 400, body: { ok: false, code: error.code || 'DB_INSERT_ERROR', error: error.message } };
    await writeAuditLog(caller.client, caller, `${canonicalName.toUpperCase()}_CREATE`, canonicalName, String(data?.id || ''), { fields: Object.keys(clean) });
    return { status: 201, body: { ok: true, resource: canonicalName, data } };
  }

  if (method === 'PATCH' || method === 'PUT') {
    if (!input.id) return { status: 400, body: { ok: false, code: 'ID_REQUIRED', error: 'Thiếu id bản ghi.' } };
    const clean = sanitizeFields(spec, input.body ?? {});
    if (Object.keys(clean).length === 0) {
      return { status: 400, body: { ok: false, code: 'EMPTY_PAYLOAD', error: 'Không có trường hợp lệ để cập nhật.' } };
    }
    if (spec.periodLockedColumn) {
      const { data: existing } = await caller.client
        .from(spec.table)
        .select(spec.periodLockedColumn)
        .eq('id', input.id)
        .eq(orgCol, caller.organizationId)
        .maybeSingle();
      const existingPeriod = (existing as Record<string, unknown> | null)?.[spec.periodLockedColumn];
      if (typeof existingPeriod === 'string' && await isDbPeriodClosed(caller.client, caller.organizationId, existingPeriod)) {
        return { status: 409, body: { ok: false, code: 'PERIOD_CLOSED', error: `Kỳ kế toán ${existingPeriod} đã khóa.` } };
      }
    }
    const { data, error } = await caller.client
      .from(spec.table)
      .update({ ...clean, updated_at: new Date().toISOString() })
      .eq('id', input.id)
      .eq(orgCol, caller.organizationId)
      .select('*')
      .maybeSingle();
    if (error) return { status: 400, body: { ok: false, code: error.code || 'DB_UPDATE_ERROR', error: error.message } };
    if (!data) return { status: 404, body: { ok: false, code: 'NOT_FOUND', error: `Không tìm thấy ${canonicalName}.` } };
    await writeAuditLog(caller.client, caller, `${canonicalName.toUpperCase()}_UPDATE`, canonicalName, input.id, { fields: Object.keys(clean) });
    return { status: 200, body: { ok: true, resource: canonicalName, data } };
  }

  if (method === 'DELETE') {
    if (!input.id) return { status: 400, body: { ok: false, code: 'ID_REQUIRED', error: 'Thiếu id bản ghi.' } };
    if (spec.hasSoftDelete) {
      const { data, error } = await caller.client
        .from(spec.table)
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', input.id)
        .eq(orgCol, caller.organizationId)
        .select('id')
        .maybeSingle();
      if (error) return { status: 400, body: { ok: false, code: 'DB_DELETE_ERROR', error: error.message } };
      if (!data) return { status: 404, body: { ok: false, code: 'NOT_FOUND', error: `Không tìm thấy ${canonicalName}.` } };
      await writeAuditLog(caller.client, caller, `${canonicalName.toUpperCase()}_DELETE`, canonicalName, input.id, { mode: 'SOFT' });
      return { status: 200, body: { ok: true, deleted: true, mode: 'SOFT' } };
    }
    const { error } = await caller.client.from(spec.table).delete().eq('id', input.id).eq(orgCol, caller.organizationId);
    if (error) return { status: 400, body: { ok: false, code: 'DB_DELETE_ERROR', error: error.message } };
    await writeAuditLog(caller.client, caller, `${canonicalName.toUpperCase()}_DELETE`, canonicalName, input.id, { mode: 'HARD' });
    return { status: 200, body: { ok: true, deleted: true, mode: 'HARD' } };
  }

  return { status: 405, body: { ok: false, code: 'METHOD_NOT_ALLOWED', error: `Không hỗ trợ phương thức ${method}.` } };
}

/**
 * Executes real Supabase-backed unified commands (18 commands) with idempotency,
 * closed-period locking, double-booking overlap checks, and self-approval guards.
 */
export async function executeSupabaseCommand(
  caller: ResolvedCaller,
  input: {
    command: string;
    payload: Record<string, unknown>;
    idempotencyKey?: string;
    env?: NodeJS.ProcessEnv;
  }
): Promise<{ status: number; body: Record<string, unknown> }> {
  const command = input.command.trim().toUpperCase();
  const env = input.env ?? process.env;
  const p = input.payload || {};

  if (!(ALL_18_COMMANDS as readonly string[]).includes(command)) {
    return { status: 400, body: { ok: false, code: 'UNKNOWN_COMMAND', error: `Lệnh không được hỗ trợ: ${command}`, supported: ALL_18_COMMANDS } };
  }

  // Idempotency lookup against `idempotency_keys` (key, organization_id, domain, response_hash, expires_at)
  const idemKey = input.idempotencyKey?.trim();
  const compositeKey = idemKey ? `${caller.organizationId}:${command}:${idemKey}` : '';
  const payloadHash = computeCanonicalHash({ command, payload: p });
  if (compositeKey) {
    const { data: existingIdem } = await caller.client
      .from('idempotency_keys')
      .select('response_hash')
      .eq('key', compositeKey)
      .eq('organization_id', caller.organizationId)
      .maybeSingle();
    if (existingIdem) {
      if (existingIdem.response_hash && existingIdem.response_hash !== payloadHash) {
        return { status: 409, body: { ok: false, code: 'IDEMPOTENCY_CONFLICT', error: 'Idempotency-Key đã dùng cho dữ liệu khác.' } };
      }
      return {
        status: 200,
        body: { ok: true, command, idempotencyKey: idemKey, replayed: true },
      };
    }
  }

  const finish = async (status: number, body: Record<string, unknown>) => {
    if (compositeKey && status >= 200 && status < 300) {
      await caller.client.from('idempotency_keys').upsert({
        key: compositeKey,
        organization_id: caller.organizationId,
        domain: command,
        response_hash: payloadHash,
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      }, { onConflict: 'key' });
    }
    return { status, body };
  };

  const deny = () => ({ status: 403, body: { ok: false, code: 'FORBIDDEN', error: `Không có quyền thực thi lệnh ${command}.` } });

  switch (command) {
    case 'CONTRACT_CREATE': {
      if (!hasCallerRole(caller, OPS_ROLES)) return deny();
      const { data: row, error } = await caller.client.from('contracts').insert({
        organization_id: caller.organizationId,
        code: String(p.code || `HD-${Date.now()}`),
        room_id: String(p.roomId || ''),
        tenant_id: String(p.tenantId || ''),
        monthly_rent_vnd: Math.round(Number(p.monthlyRentVnd || 0)),
        deposit_vnd: Math.round(Number(p.depositVnd || 0)),
        start_date: String(p.startDate || ''),
        end_date: String(p.endDate || ''),
        status: 'ACTIVE',
      }).select('*').single();
      if (error) return { status: error.code === '23505' ? 409 : 400, body: { ok: false, code: error.code || 'CONTRACT_CREATE_FAILED', error: error.message } };
      await writeAuditLog(caller.client, caller, 'CONTRACT_CREATE', 'contracts', String(row.id), {});
      return finish(201, { ok: true, data: { contract: row } });
    }

    case 'INVOICE_ISSUE': {
      if (!hasCallerRole(caller, FIN_ROLES)) return deny();
      const period = String(p.period || resolvePeriodVN());
      if (await isDbPeriodClosed(caller.client, caller.organizationId, period)) {
        return { status: 409, body: { ok: false, code: 'PERIOD_CLOSED', error: `Kỳ kế toán ${period} đã khóa.` } };
      }
      const { data: row, error } = await caller.client.from('invoices').insert({
        organization_id: caller.organizationId,
        code: String(p.code || `INV-${Date.now()}`),
        contract_id: String(p.contractId || ''),
        room_id: String(p.roomId || ''),
        period,
        due_date: String(p.dueDate || new Date().toISOString().slice(0, 10)),
        total_vnd: Math.round(Number(p.totalVnd || 0)),
        discount_vnd: Math.round(Number(p.discountVnd || 0)),
        paid_vnd: 0,
        status: 'ISSUED',
      }).select('*').single();
      if (error) return { status: 400, body: { ok: false, code: error.code || 'INVOICE_ISSUE_FAILED', error: error.message } };
      await writeAuditLog(caller.client, caller, 'INVOICE_ISSUE', 'invoices', String(row.id), { period });
      return finish(201, { ok: true, data: { invoice: row } });
    }

    case 'PERIOD_CLOSE': {
      if (!hasCallerRole(caller, FIN_ROLES)) return deny();
      const period = String(p.period || resolvePeriodVN());
      if (!/^\d{4}-\d{2}$/.test(period)) {
        return { status: 400, body: { ok: false, code: 'INVALID_PERIOD', error: 'Kỳ kế toán phải có dạng YYYY-MM.' } };
      }
      const { data, error } = await caller.client.from('accounting_periods').upsert({
        organization_id: caller.organizationId,
        period,
        status: 'CLOSED',
        closed_by: caller.user.id,
        closed_at: new Date().toISOString(),
      }, { onConflict: 'organization_id,period' }).select('*').single();
      if (error) return { status: 400, body: { ok: false, code: error.code || 'PERIOD_CLOSE_FAILED', error: error.message } };
      return finish(200, { ok: true, data: { period: data } });
    }

    case 'BROKER_COMMISSION': {
      if (!hasCallerRole(caller, FIN_ROLES)) return deny();
      const brokerUserId = String(p.brokerUserId || '');
      if (brokerUserId === caller.user.id) {
        return { status: 403, body: { ok: false, code: 'SELF_APPROVAL_FORBIDDEN', error: 'Cấm tự duyệt hoa hồng cho chính mình.' } };
      }
      const { data, error } = await caller.client.from('broker_commissions').insert({
        organization_id: caller.organizationId,
        contract_id: String(p.contractId || ''),
        broker_user_id: brokerUserId,
        amount_vnd: Math.round(Number(p.amountVnd || 0)),
        policy_ref: String(p.policyRef || 'STANDARD'),
        status: 'APPROVED',
        idempotency_key: idemKey || `COMM-${crypto.randomUUID()}`,
      }).select('*').single();
      if (error) return { status: 400, body: { ok: false, code: error.code || 'COMMISSION_FAILED', error: error.message } };
      return finish(201, { ok: true, data: { commission: data } });
    }

    case 'RESERVATION_CREATE': {
      if (!hasCallerRole(caller, OPS_ROLES)) return deny();
      const roomId = String(p.roomId || '');
      const checkIn = String(p.checkInDate || p.moveInTargetDate || '');
      const checkOut = String(p.checkOutDate || p.expiresAt || '');
      const { data: existing } = await caller.client
        .from('reservations')
        .select('id, move_in_target_date, expires_at, status')
        .eq('organization_id', caller.organizationId)
        .eq('room_id', roomId)
        .eq('status', 'ACTIVE');
      const conflict = (existing ?? []).find((r) =>
        dateRangesOverlap(String(r.move_in_target_date || ''), String(r.expires_at || ''), checkIn, checkOut)
      );
      if (conflict) {
        return { status: 409, body: { ok: false, code: 'RESERVATION_OVERLAP', error: 'Phòng đã có lịch giữ chỗ trùng khoảng ngày.' } };
      }
      const { data, error } = await caller.client.from('reservations').insert({
        organization_id: caller.organizationId,
        room_id: roomId,
        prospect_name: String(p.prospectName || ''),
        move_in_target_date: checkIn || null,
        expires_at: checkOut || new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
        status: 'ACTIVE',
        idempotency_key: idemKey || `RSV-${crypto.randomUUID()}`,
        created_by: caller.user.id,
      }).select('*').single();
      if (error) return { status: 400, body: { ok: false, code: error.code || 'RESERVATION_FAILED', error: error.message } };
      return finish(201, { ok: true, data: { reservation: data } });
    }

    case 'CONTRACT_SIGN': {
      if (!hasCallerRole(caller, [...OPS_ROLES, ...FIN_ROLES, 'tenant', 'property_owner'])) return deny();
      const contractId = String(p.contractId || '');
      const signedAt = new Date().toISOString();
      const evidenceHash = computeCanonicalHash({ contractId, userId: caller.user.id, role: caller.role, signedAt });
      const { data, error } = await caller.client.from('contract_signatures').insert({
        organization_id: caller.organizationId,
        contract_id: contractId,
        signer_user_id: caller.user.id,
        signer_name: String(p.signerName || caller.user.email || 'Signer'),
        signer_role: caller.role,
        signer_email: caller.user.email || null,
        method: String(p.method || 'AUTHENTICATED_CONSENT'),
        document_sha256: evidenceHash,
        signed_at: signedAt,
      }).select('*').single();
      if (error) return { status: 400, body: { ok: false, code: error.code || 'CONTRACT_SIGN_FAILED', error: error.message } };
      return finish(201, { ok: true, data: { signature: data } });
    }

    case 'PAYMENT_HISTORY': {
      if (!hasCallerRole(caller, [...FIN_ROLES, 'tenant', 'property_owner'])) return deny();
      const limit = Math.min(Math.max(1, Number(p.limit || 25)), 100);
      let q = caller.client.from('payments').select('*', { count: 'exact' }).eq('organization_id', caller.organizationId);
      if (p.invoiceId) q = q.eq('invoice_id', String(p.invoiceId));
      const { data, count, error } = await q.order('paid_at', { ascending: false }).limit(limit);
      if (error) return { status: 502, body: { ok: false, code: 'DB_ERROR', error: error.message } };
      return { status: 200, body: { ok: true, data: { items: data ?? [], total: count ?? 0 } } };
    }

    case 'PAYOS_STATUS': {
      if (!hasCallerRole(caller, FIN_ROLES)) return deny();
      const orderCode = String(p.orderCode || '');
      const { data, error } = await caller.client
        .from('payment_intents')
        .select('*')
        .eq('organization_id', caller.organizationId)
        .eq('order_code', orderCode)
        .maybeSingle();
      if (error) return { status: 502, body: { ok: false, code: 'DB_ERROR', error: error.message } };
      return { status: 200, body: { ok: true, data: data ?? { orderCode, status: 'NOT_FOUND', paymentMode: env.PAYMENT_MODE || 'DISABLED' } } };
    }

    case 'PAYOS_CANCEL': {
      if (!hasCallerRole(caller, FIN_ROLES)) return deny();
      const orderCode = String(p.orderCode || '');
      const { data, error } = await caller.client
        .from('payment_intents')
        .update({ status: 'CANCELLED', updated_at: new Date().toISOString() })
        .eq('organization_id', caller.organizationId)
        .eq('order_code', orderCode)
        .not('status', 'in', '(PAID,REFUNDED)')
        .select('*')
        .maybeSingle();
      if (error) return { status: 400, body: { ok: false, code: 'PAYOS_CANCEL_FAILED', error: error.message } };
      return finish(200, { ok: true, data: data ?? { orderCode, status: 'NOT_FOUND' } });
    }

    case 'EMAIL_DISPATCH': {
      if (!hasCallerRole(caller, [...ADMIN_ROLES, ...OPS_ROLES])) return deny();
      const recipient = String(p.to || '').trim();
      if (!recipient.includes('@')) return { status: 400, body: { ok: false, code: 'INVALID_EMAIL', error: 'Email người nhận không hợp lệ.' } };
      const { data, error } = await caller.client.from('notification_outbox').insert({
        organization_id: caller.organizationId,
        channel: 'EMAIL',
        template_code: String(p.templateCode || 'OPS_ALERT').toUpperCase(),
        recipient_masked: recipient.replace(/^(.).+(@.+)$/, '$1***$2'),
        payload: { vars: p.vars ?? {}, locale: String(p.language || 'vi') },
        status: 'PENDING',
        idempotency_key: idemKey || crypto.randomUUID(),
      }).select('*').single();
      if (error) return { status: 400, body: { ok: false, code: error.code || 'EMAIL_DISPATCH_FAILED', error: error.message } };
      return finish(202, { ok: true, data: { outbox: data } });
    }

    case 'CONNECT_RETRY_DLQ': {
      if (!hasCallerRole(caller, PLATFORM_ADMIN_ROLES)) return deny();
      const eventId = String(p.eventId || '');
      const { data: dlqRow, error: dlqErr } = await caller.client
        .from('dead_letter_events')
        .select('*')
        .eq('id', eventId)
        .maybeSingle();
      if (dlqErr) return { status: 400, body: { ok: false, code: 'DLQ_LOOKUP_FAILED', error: dlqErr.message } };
      if (!dlqRow) return { status: 404, body: { ok: false, code: 'NOT_FOUND', error: 'Không tìm thấy sự kiện DLQ.' } };
      await writeAuditLog(caller.client, caller, 'CONNECT_RETRY_DLQ', 'dead_letter_events', eventId, {
        sourceEventId: dlqRow.source_event_id,
      });
      return finish(202, { ok: true, data: { event: dlqRow, status: 'RETRY_QUEUED' } });
    }

    case 'CONTRACT_RENEW': {
      if (!hasCallerRole(caller, OPS_ROLES)) return deny();
      const { data, error } = await caller.client
        .from('contracts')
        .update({
          end_date: String(p.newEndDate || ''),
          monthly_rent_vnd: Math.round(Number(p.newMonthlyRentVnd || 0)),
          status: 'RENEWED',
          updated_at: new Date().toISOString(),
        })
        .eq('id', String(p.contractId || ''))
        .eq('organization_id', caller.organizationId)
        .select('*')
        .maybeSingle();
      if (error) return { status: 400, body: { ok: false, code: 'RENEW_FAILED', error: error.message } };
      if (!data) return { status: 404, body: { ok: false, code: 'NOT_FOUND', error: 'Không tìm thấy hợp đồng.' } };
      return finish(200, { ok: true, data: { contract: data } });
    }

    case 'RESIDENT_CHECKOUT': {
      if (!hasCallerRole(caller, OPS_ROLES)) return deny();
      const { data, error } = await caller.client
        .from('contracts')
        .update({ status: 'SETTLED', updated_at: new Date().toISOString() })
        .eq('id', String(p.contractId || ''))
        .eq('organization_id', caller.organizationId)
        .select('*')
        .maybeSingle();
      if (error) return { status: 400, body: { ok: false, code: 'CHECKOUT_FAILED', error: error.message } };
      if (!data) return { status: 404, body: { ok: false, code: 'NOT_FOUND', error: 'Không tìm thấy hợp đồng.' } };
      return finish(200, { ok: true, data: { contract: data } });
    }

    case 'PAYMENT_POST': {
      if (!hasCallerRole(caller, FIN_ROLES)) return deny();
      const amount = Math.round(Number(p.amountVnd || 0));
      if (amount <= 0) return { status: 400, body: { ok: false, code: 'INVALID_AMOUNT', error: 'Số tiền phải lớn hơn 0.' } };
      const { data, error } = await caller.client.from('payments').insert({
        organization_id: caller.organizationId,
        invoice_id: String(p.invoiceId || ''),
        amount_vnd: amount,
        provider: String(p.provider || 'BANK_TRANSFER').toUpperCase(),
        provider_reference: p.providerReference ? String(p.providerReference) : null,
        idempotency_key: idemKey || `PAY-${crypto.randomUUID()}`,
      }).select('*').single();
      if (error) return { status: 400, body: { ok: false, code: error.code || 'PAYMENT_POST_FAILED', error: error.message } };
      return finish(201, { ok: true, data: { payment: data } });
    }

    case 'PAYMENT_REVERSE': {
      if (!hasCallerRole(caller, [...ADMIN_ROLES, 'accountant'])) return deny();
      const reason = String(p.reason || '').trim();
      if (!reason) return { status: 400, body: { ok: false, code: 'REASON_REQUIRED', error: 'Bắt buộc nhập lý do đảo bút toán.' } };
      await writeAuditLog(caller.client, caller, 'PAYMENT_REVERSE_REQUEST', 'payments', String(p.paymentId || ''), { reason });
      return finish(200, { ok: true, data: { paymentId: p.paymentId, status: 'REVERSAL_LOGGED', reason } });
    }

    case 'OWNER_SETTLEMENT': {
      if (!hasCallerRole(caller, FIN_ROLES)) return deny();
      const gross = Math.max(0, Math.round(Number(p.grossRentCollectedVnd || 0)));
      const opex = Math.max(0, Math.round(Number(p.operatingExpenseVnd || 0)));
      const feePct = Math.max(0, Math.min(100, Number(p.managementFeePercent || 0)));
      const mgmtFee = Math.round((gross * feePct) / 100);
      const { data, error } = await caller.client.from('owner_settlements').insert({
        organization_id: caller.organizationId,
        owner_user_id: String(p.ownerUserId || ''),
        building_id: String(p.buildingId || ''),
        period: String(p.period || resolvePeriodVN()),
        gross_rent_collected_vnd: gross,
        operating_expense_vnd: opex,
        management_fee_vnd: mgmtFee,
        net_payable_vnd: gross - opex - mgmtFee,
        idempotency_key: idemKey || `SET-${crypto.randomUUID()}`,
      }).select('*').single();
      if (error) return { status: 400, body: { ok: false, code: error.code || 'SETTLEMENT_FAILED', error: error.message } };
      return finish(201, { ok: true, data: { settlement: data } });
    }

    case 'MINIMART_ORDER': {
      if (!hasCallerRole(caller, [...OPS_ROLES, 'sales_staff', 'tenant'])) return deny();
      const { data, error } = await caller.client.from('minimart_orders').insert({
        organization_id: caller.organizationId,
        order_code: String(p.orderCode || `MM-${Date.now()}`),
        total_vnd: Math.round(Number(p.totalVnd || 0)),
        status: 'PENDING',
        idempotency_key: idemKey || `MM-${crypto.randomUUID()}`,
      }).select('*').single();
      if (error) return { status: 400, body: { ok: false, code: error.code || 'MINIMART_FAILED', error: error.message } };
      return finish(201, { ok: true, data: { order: data } });
    }

    case 'EMAIL_TEMPLATE_PREVIEW': {
      if (!hasCallerRole(caller, [...OPS_ROLES, ...FIN_ROLES])) return deny();
      const { executeUnifiedCommand } = await import('../../shared/unified/commandEngine.js');
      const { createUnifiedMemoryStore } = await import('../../shared/unified/types.js');
      const res = executeUnifiedCommand(
        createUnifiedMemoryStore(),
        { userId: caller.user.id, organizationId: caller.organizationId, role: caller.role },
        'EMAIL_TEMPLATE_PREVIEW',
        p
      );
      return { status: res.status, body: { ok: true, data: res.data } };
    }
  }

  return { status: 400, body: { ok: false, code: 'UNKNOWN_COMMAND', error: `Không hỗ trợ lệnh ${command}.` } };
}

/**
 * Computes real BI KPIs directly from live Supabase rows.
 * Refundable deposits are strictly excluded from recognized revenue & NOI.
 */
export async function computeSupabaseBIReport(
  caller: ResolvedCaller,
  period: string = resolvePeriodVN()
): Promise<{ status: number; body: Record<string, unknown> }> {
  if (!hasCallerRole(caller, [...FIN_ROLES, 'property_owner'])) {
    return { status: 403, body: { ok: false, code: 'FORBIDDEN', error: 'Không có quyền xem báo cáo BI.' } };
  }
  const orgId = caller.organizationId;

  const [roomsRes, invRes, payRes, contractRes, ticketRes] = await Promise.all([
    caller.client.from('rooms').select('occupancy_status').eq('organization_id', orgId).is('deleted_at', null),
    caller.client.from('invoices').select('period, total_vnd, paid_vnd, discount_vnd, status').eq('organization_id', orgId),
    caller.client.from('payments').select('amount_vnd, paid_at').eq('organization_id', orgId),
    caller.client.from('contracts').select('deposit_vnd, status').eq('organization_id', orgId).in('status', ['ACTIVE', 'EXPIRING_SOON']),
    caller.client.from('maintenance_tickets').select('cost_vnd').eq('organization_id', orgId),
  ]);

  const firstErr = roomsRes.error || invRes.error || payRes.error || contractRes.error || ticketRes.error;
  if (firstErr) {
    return { status: 502, body: { ok: false, code: 'BI_QUERY_FAILED', error: firstErr.message } };
  }

  const rooms = roomsRes.data ?? [];
  const totalRooms = rooms.length;
  const occupiedRooms = rooms.filter((r) => r.occupancy_status === 'OCCUPIED').length;
  const vacantRooms = rooms.filter((r) => r.occupancy_status === 'AVAILABLE' || r.occupancy_status === 'AVAILABLE_SOON').length;

  const invoices = invRes.data ?? [];
  const recognizedRentRevenueVnd = invoices
    .filter((i) => i.period === period)
    .reduce((s, i) => s + Number(i.total_vnd || 0) - Number(i.discount_vnd || 0), 0);
  const receivablesVnd = invoices
    .filter((i) => i.status === 'ISSUED' || i.status === 'PARTIALLY_PAID' || i.status === 'OVERDUE')
    .reduce((s, i) => s + Math.max(0, Number(i.total_vnd || 0) - Number(i.paid_vnd || 0)), 0);
  const overdueBalancesVnd = invoices
    .filter((i) => i.status === 'OVERDUE')
    .reduce((s, i) => s + Math.max(0, Number(i.total_vnd || 0) - Number(i.paid_vnd || 0)), 0);

  const cashCollectionsVnd = (payRes.data ?? [])
    .filter((p) => String(p.paid_at || '').slice(0, 7) === period)
    .reduce((s, p) => s + Number(p.amount_vnd || 0), 0);

  const depositLiabilityHeldVnd = (contractRes.data ?? [])
    .reduce((s, c) => s + Number(c.deposit_vnd || 0), 0);

  const operatingExpensesVnd = (ticketRes.data ?? [])
    .reduce((s, t) => s + Number(t.cost_vnd || 0), 0);

  return {
    status: 200,
    body: {
      ok: true,
      source: 'SUPABASE_LIVE',
      data: {
        organizationId: orgId,
        period,
        totalRooms,
        occupiedRooms,
        vacantRooms,
        occupancyRatePercent: totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 1000) / 10 : 0,
        cashCollectionsVnd,
        recognizedRentRevenueVnd,
        receivablesVnd,
        overdueBalancesVnd,
        operatingExpensesVnd,
        netOperatingIncomeVnd: recognizedRentRevenueVnd - operatingExpensesVnd,
        depositLiabilityHeldVnd,
      },
    },
  };
}
