/**
 * Master Lease Operator ERP & Canonical Inventory Distribution Service
 *
 * - Restores full Master Lease lifecycle (scope conflicts, rent escalation,
 *   rent-free & prepaid schedules, idempotent AP001 payable generation,
 *   sublease authorization validation, and safe termination without deleting tenant contracts).
 * - Adds Prompt 08 explicit subletting publish right checks (never assumed by default)
 *   and deterministic canonical broker referral attribution (preventing duplicate commissions).
 */

import type { DemoUser, UnifiedDatabaseState } from '../types/domain';
import type {
  EscalationType,
  MasterLease,
  MasterLeaseRentScheduleItem,
  MasterLeaseStatus,
  OperatingScope,
  OperatorDepositLedgerEntry,
  Payable,
  PaymentCycle,
  SubleaseAuthorization,
} from '../types/v13';
import { resolveClampedDueDate } from './financeService';

const ACTIVE_LEASE_STATUSES = new Set<MasterLeaseStatus>([
  'SCHEDULED',
  'ACTIVE',
  'EXPIRING_SOON',
  'RENEWAL_PENDING',
]);

export function doOperatingScopesConflict(a: OperatingScope, b: OperatingScope): boolean {
  if (a.buildingId !== b.buildingId) return false;
  if (a.scopeKind === 'WHOLE_BUILDING' || b.scopeKind === 'WHOLE_BUILDING') return true;
  if (a.scopeKind === 'FLOORS' && b.scopeKind === 'FLOORS') {
    const setA = new Set(a.floorNumbers || []);
    return (b.floorNumbers || []).some((f) => setA.has(f));
  }
  if (a.scopeKind === 'ROOMS' && b.scopeKind === 'ROOMS') {
    const setA = new Set(a.roomIds || []);
    return (b.roomIds || []).some((r) => setA.has(r));
  }
  // Cross-kind FLOORS vs ROOMS on same building is conservatively treated as overlapping
  return true;
}

function datesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  return startA <= endB && startB <= endA;
}

export function calculateEscalatedRent(
  baseRent: number,
  yearIndex: number,
  escalationType: EscalationType,
  escalationValue: number,
  escalationCapPercent?: number
): number {
  let rent = Math.round(baseRent);
  if (yearIndex <= 0 || escalationType === 'NONE' || escalationValue <= 0) {
    return Math.max(0, rent);
  }
  for (let y = 0; y < yearIndex; y += 1) {
    if (escalationType === 'PERCENTAGE' || escalationType === 'STEPPED') {
      const effectivePct =
        typeof escalationCapPercent === 'number' && escalationCapPercent > 0
          ? Math.min(escalationValue, escalationCapPercent)
          : escalationValue;
      rent = Math.round(rent * (1 + effectivePct / 100));
    } else if (escalationType === 'FIXED_AMOUNT') {
      rent = Math.round(rent + escalationValue);
    }
  }
  return Math.max(0, rent);
}

export function generateMasterLeaseSchedule(lease: MasterLease): MasterLeaseRentScheduleItem[] {
  const start = new Date(`${lease.startDate.slice(0, 10)}T00:00:00.000Z`);
  const end = new Date(`${lease.endDate.slice(0, 10)}T00:00:00.000Z`);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end < start) {
    return [];
  }

  const items: MasterLeaseRentScheduleItem[] = [];
  let remainingFreeDays = Math.max(0, (lease.rentFreeDays || 0) + (lease.renovationGraceDays || 0));
  let remainingPrepaid = Math.max(0, Math.round((lease.prepaidMonths || 0) * lease.monthlyRent));

  const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
  const endMonth = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1));
  let monthIndex = 0;

  while (cursor <= endMonth && monthIndex < 120) {
    const year = cursor.getUTCFullYear();
    const monthOneBased = cursor.getUTCMonth() + 1;
    const daysInMonth = new Date(Date.UTC(year, monthOneBased, 0)).getUTCDate();
    const periodLabel = `${year}-${String(monthOneBased).padStart(2, '0')}`;
    const periodStart = `${periodLabel}-01`;
    const periodEnd = `${periodLabel}-${String(daysInMonth).padStart(2, '0')}`;
    const dueDate = resolveClampedDueDate(year, monthOneBased, lease.dueDay || 5);

    const yearIndex = Math.floor(monthIndex / 12);
    const baseRentAmount = calculateEscalatedRent(
      lease.monthlyRent,
      yearIndex,
      lease.escalationType,
      lease.escalationValue,
      lease.escalationCapPercent
    );

    const freeDaysApplied = Math.min(remainingFreeDays, daysInMonth);
    remainingFreeDays -= freeDaysApplied;
    const rentFreeDiscount = Math.round((baseRentAmount * freeDaysApplied) / daysInMonth);
    const afterDiscount = Math.max(0, baseRentAmount - rentFreeDiscount);

    const prepaidApplied = Math.min(remainingPrepaid, afterDiscount);
    remainingPrepaid -= prepaidApplied;
    const payableAmount = Math.max(0, afterDiscount - prepaidApplied);

    items.push({
      id: `mls-${lease.id}-${periodLabel}`,
      masterLeaseId: lease.id,
      periodLabel,
      dueDate,
      periodStart,
      periodEnd,
      baseRentAmount,
      rentFreeDiscount,
      payableAmount,
      allocatedExpense: afterDiscount,
      prepaidApplied,
      status: payableAmount === 0 && afterDiscount === 0 ? 'WAIVED' : 'SCHEDULED',
    });

    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    monthIndex += 1;
  }

  return items;
}

export interface CreateMasterLeaseInput {
  contractCode?: string;
  organizationId: string;
  ownerId: string;
  buildingId: string;
  scopes: OperatingScope[];
  signedDate?: string;
  handoverDate?: string;
  startDate: string;
  endDate: string;
  monthlyRent: number;
  paymentCycle?: PaymentCycle;
  dueDay?: number;
  prepaidMonths?: number;
  depositPaidAmount?: number;
  rentFreeDays?: number;
  renovationGraceDays?: number;
  escalationType?: EscalationType;
  escalationValue?: number;
  escalationCapPercent?: number;
  renovationAllowed?: boolean;
  subleaseAllowed?: boolean;
  repairResponsibility?: string;
  utilityResponsibility?: string;
  renewalTerms?: string;
  terminationTerms?: string;
  depositRefundTerms?: string;
  activateImmediately?: boolean;
  notes?: string;
}

export function createMasterLease(
  state: UnifiedDatabaseState,
  input: CreateMasterLeaseInput,
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; lease: MasterLease } | { ok: false; error: string } {
  if (!input.organizationId || !input.ownerId || !input.buildingId) {
    return { ok: false, error: 'Thiếu thông tin tổ chức, chủ sở hữu hoặc tòa nhà.' };
  }
  if (!input.scopes?.length) {
    return { ok: false, error: 'Cần chọn ít nhất một phạm vi vận hành.' };
  }
  if (!input.startDate || !input.endDate || input.endDate < input.startDate) {
    return { ok: false, error: 'Ngày kết thúc hợp đồng phải sau ngày bắt đầu.' };
  }
  const monthlyRent = Math.round(input.monthlyRent);
  if (!Number.isFinite(monthlyRent) || monthlyRent <= 0) {
    return { ok: false, error: 'Tiền thuê gốc hàng tháng phải lớn hơn 0.' };
  }

  const existingLeases = state.masterLeases || [];
  const willBeActive = Boolean(input.activateImmediately);
  if (willBeActive) {
    const conflict = existingLeases.find(
      (ml) =>
        ACTIVE_LEASE_STATUSES.has(ml.status) &&
        ml.buildingId === input.buildingId &&
        datesOverlap(ml.startDate, ml.endDate, input.startDate, input.endDate) &&
        ml.scopes.some((s1) => input.scopes.some((s2) => doOperatingScopesConflict(s1, s2)))
    );
    if (conflict) {
      return {
        ok: false,
        error: `Phạm vi vận hành bị chồng lấn với hợp đồng thuê gốc ${conflict.contractCode} đang hiệu lực.`,
      };
    }
  }

  const id = `ml-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const contractCode =
    input.contractCode?.trim() ||
    `ML-${nowIso.slice(0, 4)}-${String(existingLeases.length + 1).padStart(3, '0')}`;
  const depositPaidAmount = Math.max(0, Math.round(input.depositPaidAmount || 0));
  const today = nowIso.slice(0, 10);

  const lease: MasterLease = {
    id,
    contractCode,
    organizationId: input.organizationId,
    ownerId: input.ownerId,
    buildingId: input.buildingId,
    scopes: input.scopes,
    signedDate: input.signedDate || today,
    handoverDate: input.handoverDate || input.startDate,
    startDate: input.startDate,
    endDate: input.endDate,
    monthlyRent,
    paymentCycle: input.paymentCycle || 'MONTHLY',
    dueDay: Math.max(1, Math.min(28, Math.round(input.dueDay || 5))),
    prepaidMonths: Math.max(0, Math.round(input.prepaidMonths || 0)),
    depositPaidAmount,
    depositPaidHeld: depositPaidAmount,
    rentFreeDays: Math.max(0, Math.round(input.rentFreeDays || 0)),
    renovationGraceDays: Math.max(0, Math.round(input.renovationGraceDays || 0)),
    escalationType: input.escalationType || 'NONE',
    escalationValue: Math.max(0, input.escalationValue || 0),
    escalationCapPercent: input.escalationCapPercent,
    renovationAllowed: Boolean(input.renovationAllowed),
    subleaseAllowed: Boolean(input.subleaseAllowed),
    repairResponsibility: input.repairResponsibility || 'Chủ sở hữu chịu kết cấu; đơn vị vận hành chịu hao mòn nhỏ.',
    utilityResponsibility: input.utilityResponsibility || 'Đơn vị vận hành thanh toán theo công tơ thực tế.',
    renewalTerms: input.renewalTerms || 'Thông báo trước 60 ngày (DEMO).',
    terminationTerms: input.terminationTerms || 'Không tự động hủy hợp đồng cư dân đang hiệu lực.',
    depositRefundTerms: input.depositRefundTerms || 'Hoàn cọc sau 15 ngày bàn giao (DEMO).',
    status: willBeActive ? 'ACTIVE' : 'DRAFT',
    version: 1,
    versions: [
      {
        version: 1,
        changedAt: nowIso,
        changedBy: actor.id,
        reason: 'Khởi tạo hợp đồng thuê gốc (DEMO)',
        monthlyRent,
        endDate: input.endDate,
        subleaseAllowed: Boolean(input.subleaseAllowed),
      },
    ],
    notes: input.notes,
    signedMode: 'DEMO_DRAFT',
    createdAt: nowIso,
    createdBy: actor.id,
    updatedAt: nowIso,
  };

  const schedules = generateMasterLeaseSchedule(lease);
  const subleaseAuthorizations: SubleaseAuthorization[] = [...(state.subleaseAuthorizations || [])];
  if (lease.subleaseAllowed && willBeActive) {
    const allowedRoomIds = Array.from(
      new Set(lease.scopes.flatMap((s) => (s.scopeKind === 'ROOMS' ? s.roomIds || [] : [])))
    );
    subleaseAuthorizations.push({
      id: `subauth-${id}`,
      organizationId: lease.organizationId,
      masterLeaseId: id,
      buildingId: lease.buildingId,
      allowedRoomIds,
      maxEndDate: lease.endDate,
      status: 'ACTIVE',
      grantedAt: nowIso,
    });
  }

  const operatorDeposits: OperatorDepositLedgerEntry[] = [...(state.operatorDeposits || [])];
  if (depositPaidAmount > 0) {
    operatorDeposits.push({
      id: `odep-${id}`,
      organizationId: lease.organizationId,
      masterLeaseId: id,
      ownerId: lease.ownerId,
      buildingId: lease.buildingId,
      direction: 'DEPOSIT_PAID',
      type: 'PAID',
      amount: depositPaidAmount,
      note: `Tiền cọc thuê đầu vào ${contractCode} (DEMO)`,
      createdAt: nowIso,
    });
  }

  const nextState: UnifiedDatabaseState = {
    ...state,
    masterLeases: [lease, ...existingLeases],
    masterLeaseSchedules: [...(state.masterLeaseSchedules || []), ...schedules],
    subleaseAuthorizations,
    operatorDeposits,
  };

  return { ok: true, nextState, lease };
}

export function generateMasterLeasePayablesForPeriod(
  state: UnifiedDatabaseState,
  periodLabel: string,
  nowIso: string = new Date().toISOString()
): { nextState: UnifiedDatabaseState; createdCount: number; skippedDuplicates: number } {
  const leases = state.masterLeases || [];
  const leaseMap = new Map(leases.map((ml) => [ml.id, ml]));
  const ownersMap = new Map((state.propertyOwners || []).map((o) => [o.id, o]));
  const existingPayables = state.payables || [];
  const existingKeys = new Set(existingPayables.map((p) => p.idempotencyKey));
  const today = nowIso.slice(0, 10);

  const newPayables: Payable[] = [];
  let skippedDuplicates = 0;

  const updatedSchedules = (state.masterLeaseSchedules || []).map((item) => {
    if (item.periodLabel !== periodLabel || item.payableAmount <= 0 || item.status === 'WAIVED') {
      return item;
    }
    const lease = leaseMap.get(item.masterLeaseId);
    if (!lease || !ACTIVE_LEASE_STATUSES.has(lease.status)) {
      return item;
    }
    const idempotencyKey = `ap001-ml-${lease.id}-${periodLabel}`;
    if (existingKeys.has(idempotencyKey)) {
      skippedDuplicates += 1;
      return item;
    }
    existingKeys.add(idempotencyKey);
    const owner = ownersMap.get(lease.ownerId);
    const payableId = `pay-ml-${lease.id}-${periodLabel}`;
    const paymentStatus: Payable['paymentStatus'] =
      item.dueDate < today ? 'OVERDUE' : item.dueDate === today ? 'DUE_TODAY' : 'NOT_DUE';

    const payable: Payable = {
      id: payableId,
      payableCode: `AP-${periodLabel.replace('-', '')}-${String(existingPayables.length + newPayables.length + 1).padStart(3, '0')}`,
      organizationId: lease.organizationId,
      ownerId: lease.ownerId,
      buildingId: lease.buildingId,
      supplierName: owner?.displayName || 'Chủ sở hữu',
      categoryCode: 'AP001',
      referenceType: 'MASTER_LEASE',
      referenceId: lease.id,
      servicePeriod: periodLabel,
      issueDate: today,
      dueDate: item.dueDate,
      originalAmount: item.payableAmount,
      paidAmount: 0,
      outstandingAmount: item.payableAmount,
      items: [
        {
          id: `pi-ml-${lease.id}-${periodLabel}`,
          label: `Tiền thuê gốc ${lease.contractCode} (${periodLabel})`,
          amount: item.payableAmount,
        },
      ],
      approvalStatus: 'APPROVED',
      paymentStatus,
      idempotencyKey,
      notes: `Sinh tự động từ lịch thanh toán Master Lease ${lease.contractCode}`,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    newPayables.push(payable);
    return {
      ...item,
      status: 'PAYABLE_GENERATED' as const,
      payableId,
    };
  });

  return {
    nextState: {
      ...state,
      masterLeaseSchedules: updatedSchedules,
      payables: [...newPayables, ...existingPayables],
    },
    createdCount: newPayables.length,
    skippedDuplicates,
  };
}

export function validateSubleaseAuthorization(
  state: UnifiedDatabaseState,
  input: {
    organizationId: string;
    buildingId: string;
    roomId: string;
    startDate: string;
    endDate: string;
    masterLeaseId?: string;
  }
): { ok: true; masterLeaseId: string } | { ok: false; error: string } {
  const candidates = (state.masterLeases || []).filter(
    (ml) =>
      ml.organizationId === input.organizationId &&
      ml.buildingId === input.buildingId &&
      (!input.masterLeaseId || ml.id === input.masterLeaseId)
  );
  const lease = candidates[0];
  if (!lease) {
    return { ok: false, error: 'Không tìm thấy hợp đồng thuê gốc phù hợp cho tòa nhà này.' };
  }
  if (!ACTIVE_LEASE_STATUSES.has(lease.status)) {
    return { ok: false, error: 'Hợp đồng thuê gốc không còn ở trạng thái hiệu lực.' };
  }
  if (!lease.subleaseAllowed) {
    return { ok: false, error: 'Hợp đồng thuê gốc không cho phép cho thuê lại (sublease).' };
  }
  if (input.startDate < lease.startDate || input.endDate > lease.endDate) {
    return {
      ok: false,
      error: `Thời hạn cho thuê lại vượt quá hiệu lực hợp đồng thuê gốc (${lease.startDate} → ${lease.endDate}).`,
    };
  }
  const auth = (state.subleaseAuthorizations || []).find(
    (a) => a.masterLeaseId === lease.id && a.status === 'ACTIVE'
  );
  if (auth && auth.allowedRoomIds.length > 0 && !auth.allowedRoomIds.includes(input.roomId)) {
    return { ok: false, error: 'Phòng này không nằm trong danh sách được ủy quyền cho thuê lại.' };
  }
  return { ok: true, masterLeaseId: lease.id };
}

export function terminateMasterLeaseSafely(
  state: UnifiedDatabaseState,
  masterLeaseId: string,
  reason: string,
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const leases = state.masterLeases || [];
  const target = leases.find((ml) => ml.id === masterLeaseId);
  if (!target) {
    return { ok: false, error: 'Không tìm thấy hợp đồng thuê gốc.' };
  }
  const nextLeases = leases.map((ml) =>
    ml.id === masterLeaseId
      ? {
          ...ml,
          status: 'TERMINATED' as const,
          version: ml.version + 1,
          versions: [
            ...ml.versions,
            {
              version: ml.version + 1,
              changedAt: nowIso,
              changedBy: actor.id,
              reason: reason || 'Chấm dứt hợp đồng thuê gốc (giữ nguyên hợp đồng cư dân)',
              monthlyRent: ml.monthlyRent,
              endDate: ml.endDate,
              subleaseAllowed: false,
            },
          ],
          notes: [ml.notes, `[TERMINATED ${nowIso.slice(0, 10)}] ${reason}`].filter(Boolean).join(' | '),
          updatedAt: nowIso,
        }
      : ml
  );
  const nextAuths = (state.subleaseAuthorizations || []).map((a) =>
    a.masterLeaseId === masterLeaseId ? { ...a, status: 'REVOKED' as const } : a
  );
  // NEVER deletes or cancels active resident contracts!
  return {
    ok: true,
    nextState: {
      ...state,
      masterLeases: nextLeases,
      subleaseAuthorizations: nextAuths,
    },
  };
}

// ==================================================
// Prompt 08: Explicit Subletting Publish Right & Canonical Referral Attribution
// ==================================================

export interface MasterLeaseAuthorization {
  authorizationId: string;
  legalOwnerUserId: string;
  masterLesseeOrgId: string;
  sublettingAuthorized: boolean;
  effectiveDate: string;
  expiresAt: string;
  allowedRoomIds: string[];
  brokerDistributionAllowed: boolean;
  revokedAt?: string;
}

export interface SublettingPublishCheckResult {
  allowed: boolean;
  status:
    | 'AUTHORIZED'
    | 'SUBLETTING_NOT_AUTHORIZED'
    | 'EXPIRED_REVIEW_REQUIRED'
    | 'REVOKED'
    | 'ROOM_OUT_OF_SCOPE'
    | 'INVALID_DATES';
  cancelActiveResidentContracts: false;
  messageVi: string;
}

export function evaluateSublettingPublishRight(
  auth: MasterLeaseAuthorization | null | undefined,
  roomId: string,
  nowMs: number = Date.now()
): SublettingPublishCheckResult {
  if (!auth || !auth.sublettingAuthorized) {
    return {
      allowed: false,
      status: 'SUBLETTING_NOT_AUTHORIZED',
      cancelActiveResidentContracts: false,
      messageVi: 'Chưa có quyền cho thuê lại hợp lệ từ chủ sở hữu (không mặc định cấp quyền).',
    };
  }
  if (auth.revokedAt) {
    return {
      allowed: false,
      status: 'REVOKED',
      cancelActiveResidentContracts: false,
      messageVi: 'Quyền vận hành/cho thuê lại đã bị thu hồi; tin đăng cần rà soát, không tự hủy hợp đồng cư dân.',
    };
  }
  const effMs = Date.parse(auth.effectiveDate);
  const expMs = Date.parse(auth.expiresAt);
  if (!Number.isFinite(effMs) || !Number.isFinite(expMs) || expMs <= effMs) {
    return {
      allowed: false,
      status: 'INVALID_DATES',
      cancelActiveResidentContracts: false,
      messageVi: 'Thời hạn ủy quyền cho thuê lại không hợp lệ.',
    };
  }
  if (nowMs < effMs || nowMs > expMs) {
    return {
      allowed: false,
      status: 'EXPIRED_REVIEW_REQUIRED',
      cancelActiveResidentContracts: false,
      messageVi: 'Ủy quyền đã hết hạn hoặc chưa đến ngày hiệu lực; chặn đăng tin mới và chuyển trạng thái REVIEW_REQUIRED.',
    };
  }
  if (!auth.allowedRoomIds.includes(roomId)) {
    return {
      allowed: false,
      status: 'ROOM_OUT_OF_SCOPE',
      cancelActiveResidentContracts: false,
      messageVi: 'Phòng này không nằm trong danh sách được chủ sở hữu ủy quyền.',
    };
  }
  return {
    allowed: true,
    status: 'AUTHORIZED',
    cancelActiveResidentContracts: false,
    messageVi: 'Đủ quyền đăng tin cho thuê lại hợp lệ.',
  };
}

export interface CanonicalBrokerReferral {
  canonicalRoomId: string;
  leadKey: string;
  brokerId: string;
  distributionGrantActive: boolean;
  referredAt: string;
}

/**
 * Deterministic canonical referral attribution:
 * Prevents duplicate inventory and duplicate commissions when multiple brokers refer the same lead.
 */
export function resolveCanonicalReferralAttribution(
  referrals: readonly CanonicalBrokerReferral[]
): {
  canonicalRoomId: string | null;
  winningBrokerId: string | null;
  hasConflict: boolean;
  conflictingBrokerIds: string[];
  duplicateCommissionAllowed: false;
} {
  const valid = referrals
    .filter((r) => r.distributionGrantActive && Number.isFinite(Date.parse(r.referredAt)))
    .sort((a, b) => Date.parse(a.referredAt) - Date.parse(b.referredAt));

  if (valid.length === 0) {
    return {
      canonicalRoomId: referrals[0]?.canonicalRoomId || null,
      winningBrokerId: null,
      hasConflict: false,
      conflictingBrokerIds: [],
      duplicateCommissionAllowed: false,
    };
  }

  const winner = valid[0];
  const uniqueBrokers = Array.from(new Set(valid.map((r) => r.brokerId)));
  return {
    canonicalRoomId: winner.canonicalRoomId,
    winningBrokerId: winner.brokerId,
    hasConflict: uniqueBrokers.length > 1,
    conflictingBrokerIds: uniqueBrokers.filter((id) => id !== winner.brokerId),
    duplicateCommissionAllowed: false,
  };
}
