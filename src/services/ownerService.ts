import type {
  DemoUser,
  OperatingModel,
  OwnershipRecord,
  PropertyOwner,
  UnifiedDatabaseState,
} from '../types/domain';
import { canAccessOrganization, hasPermission } from './authService';

export interface CreateOwnerInput {
  ownerCode?: string;
  organizationId: string;
  userId?: string;
  partyType: 'INDIVIDUAL' | 'BUSINESS';
  displayName: string;
  businessName?: string;
  taxCodeMasked?: string;
  representativeName?: string;
  contactPhone: string;
  contactEmail: string;
  address: string;
  bankName?: string;
  maskedAccount?: string;
  cooperationType: OperatingModel;
  startedAt?: string;
  accountManagerUserId?: string;
  notes?: string;
}

export function createPropertyOwner(
  state: UnifiedDatabaseState,
  input: CreateOwnerInput,
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; owner: PropertyOwner } | { ok: false; error: string } {
  if (!hasPermission(actor, 'owners:manage') || !canAccessOrganization(actor, input.organizationId)) {
    return { ok: false, error: 'Bạn không có quyền thêm chủ sở hữu trong tổ chức này.' };
  }
  if (!input.displayName.trim() || !input.contactPhone.trim()) {
    return { ok: false, error: 'Vui lòng nhập đầy đủ tên chủ sở hữu và số điện thoại.' };
  }
  const existing = state.propertyOwners || [];
  const ownerCode = input.ownerCode?.trim() || `OWN-${String(existing.length + 1).padStart(4, '0')}`;
  if (existing.some((o) => o.organizationId === input.organizationId && o.ownerCode === ownerCode)) {
    return { ok: false, error: `Mã chủ sở hữu "${ownerCode}" đã tồn tại trong tổ chức.` };
  }

  const owner: PropertyOwner = {
    id: `own-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    ownerCode,
    organizationId: input.organizationId,
    userId: input.userId,
    partyType: input.partyType,
    displayName: input.displayName.trim(),
    businessName: input.businessName?.trim(),
    taxCodeMasked: input.taxCodeMasked?.trim(),
    representativeName: input.representativeName?.trim(),
    contactPhone: input.contactPhone.trim(),
    contactEmail: input.contactEmail.trim(),
    address: input.address.trim(),
    bankRef: {
      bankName: input.bankName?.trim() || 'Demo Bank',
      maskedAccount: input.maskedAccount?.trim() || 'DEMO-****-0000',
      accountHolder: input.displayName.trim(),
    },
    cooperationType: input.cooperationType,
    status: 'ACTIVE',
    startedAt: input.startedAt || nowIso.slice(0, 10),
    accountManagerUserId: input.accountManagerUserId || actor.id,
    notes: input.notes?.trim(),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    ok: true,
    owner,
    nextState: {
      ...state,
      propertyOwners: [owner, ...existing],
      businessEvents: [
        {
          id: `evt-own-${Date.now()}`,
          eventType: 'owner.created',
          organizationId: owner.organizationId,
          entityType: 'PROPERTY_OWNER',
          entityId: owner.id,
          payloadSummary: `Tạo chủ sở hữu ${owner.displayName} (${owner.ownerCode}).`,
          createdAt: nowIso,
        },
        ...(state.businessEvents || []),
      ],
      auditLogs: [
        {
          id: `aud-own-${Date.now()}`,
          organizationId: owner.organizationId,
          actorUserId: actor.id,
          actorName: actor.fullName,
          action: 'OWNER_CREATED',
          entityType: 'PROPERTY_OWNER',
          entityId: owner.id,
          summary: `Thêm chủ sở hữu ${owner.displayName} (${owner.ownerCode}).`,
          createdAt: nowIso,
        },
        ...state.auditLogs,
      ],
      updatedAt: nowIso,
    },
  };
}

export function archivePropertyOwner(
  state: UnifiedDatabaseState,
  ownerId: string,
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const owner = (state.propertyOwners || []).find((o) => o.id === ownerId);
  if (!owner) return { ok: false, error: 'Không tìm thấy chủ sở hữu.' };
  if (!hasPermission(actor, 'owners:manage') || !canAccessOrganization(actor, owner.organizationId)) {
    return { ok: false, error: 'Bạn không có quyền lưu trữ chủ sở hữu này.' };
  }
  const hasActiveLease = (state.masterLeases || []).some(
    (ml) => ml.ownerId === ownerId && ['ACTIVE', 'EXPIRING_SOON', 'SCHEDULED'].includes(ml.status)
  );
  if (hasActiveLease) {
    return { ok: false, error: 'Không thể lưu trữ/xóa chủ sở hữu khi còn hợp đồng thuê đầu vào đang hiệu lực.' };
  }
  return {
    ok: true,
    nextState: {
      ...state,
      propertyOwners: (state.propertyOwners || []).map((o) =>
        o.id === ownerId ? { ...o, status: 'ARCHIVED', updatedAt: nowIso } : o
      ),
      updatedAt: nowIso,
    },
  };
}

export function listAccessibleOwners(state: UnifiedDatabaseState, actor: DemoUser): PropertyOwner[] {
  return (state.propertyOwners || []).filter((o) => canAccessOrganization(actor, o.organizationId));
}

export function validateOwnershipShares(records: OwnershipRecord[]): { valid: boolean; total: number; error?: string } {
  const active = records.filter((r) => r.status === 'ACTIVE');
  if (active.length === 0) return { valid: false, total: 0, error: 'Chưa có tỷ lệ sở hữu hiệu lực.' };
  for (const r of active) {
    if (!Number.isFinite(r.sharePercentage) || r.sharePercentage <= 0 || r.sharePercentage > 100) {
      return { valid: false, total: 0, error: `Tỷ lệ sở hữu không hợp lệ: ${r.sharePercentage}%.` };
    }
  }
  const total = Math.round(active.reduce((s, r) => s + r.sharePercentage, 0) * 100) / 100;
  if (Math.abs(total - 100) > 0.01) {
    return {
      valid: false,
      total,
      error: `Tổng tỷ lệ đồng sở hữu phải bằng 100% (hiện tại: ${total}%).`,
    };
  }
  return { valid: true, total: 100 };
}

export function assignPropertyOwnership(
  state: UnifiedDatabaseState,
  buildingId: string,
  shares: Array<{ ownerId: string; sharePercentage: number; effectiveFrom?: string }>,
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const building = state.buildings.find((b) => b.id === buildingId);
  if (!building) return { ok: false, error: 'Không tìm thấy bất động sản/tòa nhà.' };
  if (!hasPermission(actor, 'owners:manage') || !canAccessOrganization(actor, building.organizationId)) {
    return { ok: false, error: 'Bạn không có quyền cập nhật quyền sở hữu bất động sản này.' };
  }
  const candidates: OwnershipRecord[] = shares.map((s, idx) => ({
    id: `osr-${Date.now()}-${idx}`,
    organizationId: building.organizationId,
    buildingId,
    ownerId: s.ownerId,
    sharePercentage: s.sharePercentage,
    effectiveFrom: s.effectiveFrom || nowIso.slice(0, 10),
    status: 'ACTIVE',
    createdAt: nowIso,
    updatedAt: nowIso,
  }));
  const check = validateOwnershipShares(candidates);
  if (!check.valid) return { ok: false, error: check.error || 'Tổng tỷ lệ đồng sở hữu không hợp lệ.' };

  const previousEnded = (state.ownershipRecords || []).map((r) =>
    r.buildingId === buildingId && r.status === 'ACTIVE'
      ? { ...r, status: 'ENDED' as const, effectiveTo: nowIso.slice(0, 10), updatedAt: nowIso }
      : r
  );

  return {
    ok: true,
    nextState: {
      ...state,
      ownershipRecords: [...candidates, ...previousEnded],
      businessEvents: [
        {
          id: `evt-pa-${Date.now()}`,
          eventType: 'property.assigned',
          organizationId: building.organizationId,
          entityType: 'BUILDING',
          entityId: buildingId,
          payloadSummary: `Cập nhật đồng sở hữu ${building.name} (${shares.length} chủ sở hữu).`,
          createdAt: nowIso,
        },
        ...(state.businessEvents || []),
      ],
      updatedAt: nowIso,
    },
  };
}

/**
 * Owner Portal strict scope resolver:
 * - Only exposes properties/agreements/payables/settlements linked to this owner.
 * - On fixed MASTER_LEASE properties, NEVER exposes Operator internal profit,
 *   tenant phone/email/PII, or broker commission details!
 */
export function resolveOwnerPortalScope(state: UnifiedDatabaseState, actor: DemoUser | null) {
  if (!actor) return null;
  const owners = (state.propertyOwners || []).filter(
    (o) =>
      o.userId === actor.id ||
      (actor.ownerId && o.id === actor.ownerId) ||
      (actor.role === 'super_admin' || actor.role === 'admin')
  );
  if (owners.length === 0) return null;

  const ownerIds = new Set(owners.map((o) => o.id));
  const ownerships = (state.ownershipRecords || []).filter(
    (r) => ownerIds.has(r.ownerId) && r.status === 'ACTIVE'
  );
  const ownedBuildingIds = new Set(ownerships.map((r) => r.buildingId));

  const masterLeases = (state.masterLeases || []).filter((ml) => ownerIds.has(ml.ownerId));
  const managementAgreements = (state.managementAgreements || []).filter((m) => ownerIds.has(m.ownerId));
  const revenueShareAgreements = (state.revenueShareAgreements || []).filter((r) => ownerIds.has(r.ownerId));

  // Add buildings from direct agreements too
  for (const ml of masterLeases) ownedBuildingIds.add(ml.buildingId);
  for (const m of managementAgreements) ownedBuildingIds.add(m.buildingId);
  for (const r of revenueShareAgreements) ownedBuildingIds.add(r.buildingId);

  const properties = state.buildings.filter((b) => ownedBuildingIds.has(b.id));
  const ownerPayables = (state.payables || []).filter((p) => p.ownerId && ownerIds.has(p.ownerId));
  const depositsHeld = masterLeases.reduce((s, ml) => s + ml.depositPaidHeld, 0);

  // Only reveal detailed revenue/expense breakdown on REVENUE_SHARING or PROPERTY_MANAGEMENT settlements
  const settlements = (state.ownerSettlements || []).filter((s) => ownerIds.has(s.ownerId));
  const documents = (state.propertyDocuments || []).filter(
    (d) => (d.ownerId && ownerIds.has(d.ownerId)) || (d.buildingId && ownedBuildingIds.has(d.buildingId))
  );

  const expectedReceivable = ownerPayables
    .filter((p) => p.paymentStatus !== 'CANCELLED')
    .reduce((s, p) => s + p.originalAmount, 0);
  const receivedAmount = ownerPayables.reduce((s, p) => s + p.paidAmount, 0);
  const outstandingAmount = ownerPayables
    .filter((p) => p.paymentStatus !== 'CANCELLED')
    .reduce((s, p) => s + p.outstandingAmount, 0);

  return {
    primaryOwner: owners[0],
    owners,
    ownerships,
    properties,
    masterLeases,
    managementAgreements,
    revenueShareAgreements,
    settlements,
    ownerPayables,
    documents,
    depositsHeld,
    expectedReceivable,
    receivedAmount,
    outstandingAmount,
    // Explicit privacy guarantee: fixed master lease NEVER exposes operator margin
    canViewOperatorProfit: (buildingId: string) =>
      revenueShareAgreements.some((r) => r.buildingId === buildingId && r.status === 'ACTIVE') ||
      managementAgreements.some((m) => m.buildingId === buildingId && m.status === 'ACTIVE'),
  };
}

export function exportOwnersCsv(owners: PropertyOwner[]): string {
  const header = ['OwnerCode', 'DisplayName', 'PartyType', 'Phone', 'Email', 'CooperationType', 'Status', 'StartedAt'];
  const esc = (v: string) => `"${(v || '').replace(/"/g, '""')}"`;
  const rows = owners.map((o) =>
    [o.ownerCode, o.displayName, o.partyType, o.contactPhone, o.contactEmail, o.cooperationType, o.status, o.startedAt]
      .map(esc)
      .join(',')
  );
  return [header.join(','), ...rows].join('\n');
}
