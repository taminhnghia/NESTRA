import type {
  Contract,
  DemoUser,
  MasterLease,
  MasterLeaseRentScheduleItem,
  MasterLeaseStatus,
  OperatingScope,
  Payable,
  SubleaseAuthorization,
  UnifiedDatabaseState,
} from '../types/domain';
import { canAccessOrganization, hasPermission } from './authService';

function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

export function doOperatingScopesConflict(
  a: OperatingScope,
  b: OperatingScope
): boolean {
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
  // Conservative: mixed FLOORS vs ROOMS on same building treated as potential conflict requiring review
  return true;
}

export function calculateEscalatedRent(
  baseRent: number,
  yearIndexZeroBased: number,
  escalationType: MasterLease['escalationType'],
  escalationValue: number,
  capPercent?: number
): number {
  if (yearIndexZeroBased <= 0 || escalationType === 'NONE') return Math.round(baseRent);
  let rent = baseRent;
  for (let y = 1; y <= yearIndexZeroBased; y++) {
    if (escalationType === 'FIXED_AMOUNT') {
      rent += escalationValue;
    } else if (escalationType === 'PERCENTAGE' || escalationType === 'STEPPED') {
      const rate = capPercent ? Math.min(escalationValue, capPercent) : escalationValue;
      rent = Math.round(rent * (1 + rate / 100));
    }
  }
  return Math.round(rent);
}

/**
 * Generates deterministic monthly rent schedules for a Master Lease lifecycle,
 * handling annual escalations, rent-free grace periods, and prepaid months.
 */
export function generateMasterLeaseSchedule(
  lease: MasterLease
): MasterLeaseRentScheduleItem[] {
  const items: MasterLeaseRentScheduleItem[] = [];
  const start = new Date(`${lease.startDate}T00:00:00Z`);
  const end = new Date(`${lease.endDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) return items;

  let remainingFreeDays = Math.max(0, (lease.rentFreeDays || 0) + (lease.renovationGraceDays || 0));
  let remainingPrepaid = Math.max(0, lease.prepaidMonths || 0);
  let cursorYear = start.getUTCFullYear();
  let cursorMonth = start.getUTCMonth();
  let monthIndex = 0;

  while (monthIndex < 120) {
    const pStartDate = new Date(Date.UTC(cursorYear, cursorMonth, 1));
    if (pStartDate > end) break;
    const daysInMonth = new Date(Date.UTC(cursorYear, cursorMonth + 1, 0)).getUTCDate();
    const pEndDate = new Date(Date.UTC(cursorYear, cursorMonth, daysInMonth));
    const clampedEnd = pEndDate > end ? end : pEndDate;
    const clampedStart = monthIndex === 0 ? start : pStartDate;

    const yearIdx = Math.floor(monthIndex / 12);
    const monthlyRent = calculateEscalatedRent(
      lease.monthlyRent,
      yearIdx,
      lease.escalationType,
      lease.escalationValue,
      lease.escalationCapPercent
    );

    const periodDays = Math.max(
      1,
      Math.round((clampedEnd.getTime() - clampedStart.getTime()) / 86_400_000) + 1
    );
    const fullProrated =
      periodDays >= daysInMonth ? monthlyRent : Math.round((monthlyRent * periodDays) / daysInMonth);

    let freeDiscount = 0;
    if (remainingFreeDays > 0) {
      const freeUsed = Math.min(remainingFreeDays, periodDays);
      freeDiscount = freeUsed >= daysInMonth ? fullProrated : Math.round((monthlyRent * freeUsed) / daysInMonth);
      remainingFreeDays -= freeUsed;
    }

    const netAfterFree = Math.max(0, fullProrated - freeDiscount);
    let prepaidApplied = 0;
    if (remainingPrepaid > 0 && netAfterFree > 0) {
      prepaidApplied = netAfterFree;
      remainingPrepaid -= 1;
    }

    const periodLabel = `${cursorYear}-${String(cursorMonth + 1).padStart(2, '0')}`;
    const dueDayClamped = Math.min(lease.dueDay || 5, daysInMonth);
    const dueDate = `${cursorYear}-${String(cursorMonth + 1).padStart(2, '0')}-${String(dueDayClamped).padStart(2, '0')}`;

    items.push({
      id: `mls-${lease.id}-${periodLabel}`,
      masterLeaseId: lease.id,
      periodLabel,
      dueDate,
      periodStart: clampedStart.toISOString().slice(0, 10),
      periodEnd: clampedEnd.toISOString().slice(0, 10),
      baseRentAmount: fullProrated,
      rentFreeDiscount: freeDiscount,
      payableAmount: Math.max(0, netAfterFree - prepaidApplied),
      allocatedExpense: netAfterFree, // Accrual operating rent expense
      prepaidApplied,
      status: netAfterFree === 0 ? 'WAIVED' : 'SCHEDULED',
    });

    cursorMonth += 1;
    if (cursorMonth >= 12) {
      cursorMonth = 0;
      cursorYear += 1;
    }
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
  paymentCycle?: MasterLease['paymentCycle'];
  dueDay?: number;
  prepaidMonths?: number;
  depositPaidAmount: number;
  rentFreeDays?: number;
  renovationGraceDays?: number;
  escalationType?: MasterLease['escalationType'];
  escalationValue?: number;
  escalationCapPercent?: number;
  renovationAllowed?: boolean;
  subleaseAllowed?: boolean;
  activateImmediately?: boolean;
  notes?: string;
}

export function createMasterLease(
  state: UnifiedDatabaseState,
  input: CreateMasterLeaseInput,
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; lease: MasterLease } | { ok: false; error: string } {
  if (!hasPermission(actor, 'master_lease:manage') || !canAccessOrganization(actor, input.organizationId)) {
    return { ok: false, error: 'Bạn không có quyền tạo hợp đồng thuê đầu vào.' };
  }
  if (!input.startDate || !input.endDate || input.endDate <= input.startDate) {
    return { ok: false, error: 'Ngày kết thúc Master Lease phải sau ngày bắt đầu.' };
  }
  if (!Number.isFinite(input.monthlyRent) || input.monthlyRent <= 0) {
    return { ok: false, error: 'Giá thuê đầu vào phải lớn hơn 0.' };
  }
  if (input.scopes.length === 0) {
    return { ok: false, error: 'Cần xác định phạm vi tài sản thuê đầu vào.' };
  }

  // Prevent overlapping incompatible operating scopes!
  const activeStatuses: MasterLeaseStatus[] = ['SCHEDULED', 'ACTIVE', 'EXPIRING_SOON', 'RENEWAL_PENDING'];
  for (const existing of state.masterLeases || []) {
    if (!activeStatuses.includes(existing.status)) continue;
    if (!rangesOverlap(existing.startDate, existing.endDate, input.startDate, input.endDate)) continue;
    const conflict = input.scopes.some((ns) => existing.scopes.some((es) => doOperatingScopesConflict(ns, es)));
    if (conflict) {
      return {
        ok: false,
        error: `Phạm vi tài sản bị chồng lấn với Master Lease "${existing.contractCode}" (${existing.startDate} → ${existing.endDate}).`,
      };
    }
  }

  const leaseId = `ml-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const status: MasterLeaseStatus = input.activateImmediately ? 'ACTIVE' : 'DRAFT';
  const contractCode =
    input.contractCode?.trim() || `ML-${String((state.masterLeases || []).length + 1).padStart(4, '0')}`;

  const lease: MasterLease = {
    id: leaseId,
    contractCode,
    organizationId: input.organizationId,
    ownerId: input.ownerId,
    buildingId: input.buildingId,
    scopes: input.scopes,
    signedDate: input.signedDate || input.startDate,
    handoverDate: input.handoverDate || input.startDate,
    startDate: input.startDate,
    endDate: input.endDate,
    monthlyRent: Math.round(input.monthlyRent),
    paymentCycle: input.paymentCycle || 'MONTHLY',
    dueDay: input.dueDay || 5,
    prepaidMonths: Math.max(0, input.prepaidMonths || 0),
    depositPaidAmount: Math.max(0, Math.round(input.depositPaidAmount || 0)),
    depositPaidHeld: Math.max(0, Math.round(input.depositPaidAmount || 0)),
    rentFreeDays: Math.max(0, input.rentFreeDays || 0),
    renovationGraceDays: Math.max(0, input.renovationGraceDays || 0),
    escalationType: input.escalationType || 'NONE',
    escalationValue: input.escalationValue || 0,
    escalationCapPercent: input.escalationCapPercent,
    renovationAllowed: input.renovationAllowed ?? true,
    subleaseAllowed: input.subleaseAllowed ?? true,
    repairResponsibility: 'Cấu trúc: Chủ sở hữu; Vận hành & hao mòn: Đơn vị khai thác.',
    utilityResponsibility: 'Đơn vị khai thác thanh toán theo đồng hồ thực tế.',
    renewalTerms: 'Ưu tiên gia hạn trước 60 ngày.',
    terminationTerms: 'Báo trước 60 ngày bằng văn bản.',
    depositRefundTerms: 'Hoàn cọc trong 15 ngày sau bàn giao và đối soát.',
    status,
    version: 1,
    versions: [
      {
        version: 1,
        changedAt: nowIso,
        changedBy: actor.fullName,
        reason: 'Khởi tạo hợp đồng',
        monthlyRent: Math.round(input.monthlyRent),
        endDate: input.endDate,
        subleaseAllowed: input.subleaseAllowed ?? true,
      },
    ],
    notes: input.notes?.trim(),
    signedMode: 'DEMO_DRAFT',
    createdAt: nowIso,
    createdBy: actor.id,
    updatedAt: nowIso,
  };

  const schedules = generateMasterLeaseSchedule(lease);
  const nextSubAuths: SubleaseAuthorization[] = [...(state.subleaseAuthorizations || [])];
  if (lease.status === 'ACTIVE' && lease.subleaseAllowed) {
    const allowedRoomIds = lease.scopes.flatMap((s) => s.roomIds || []);
    nextSubAuths.unshift({
      id: `subauth-${lease.id}`,
      organizationId: lease.organizationId,
      masterLeaseId: lease.id,
      buildingId: lease.buildingId,
      allowedRoomIds,
      maxEndDate: lease.endDate,
      status: 'ACTIVE',
      grantedAt: nowIso,
    });
  }

  const nextDeposits = [...(state.operatorDeposits || [])];
  if (lease.status === 'ACTIVE' && lease.depositPaidAmount > 0) {
    nextDeposits.unshift({
      id: `odep-${lease.id}`,
      organizationId: lease.organizationId,
      masterLeaseId: lease.id,
      ownerId: lease.ownerId,
      buildingId: lease.buildingId,
      direction: 'DEPOSIT_PAID',
      type: 'PAID',
      amount: lease.depositPaidAmount,
      note: `Đặt cọc thuê đầu vào ${lease.contractCode} (tách riêng khỏi chi phí & doanh thu)`,
      createdAt: nowIso,
    });
  }

  return {
    ok: true,
    lease,
    nextState: {
      ...state,
      masterLeases: [lease, ...(state.masterLeases || [])],
      masterLeaseSchedules: [...schedules, ...(state.masterLeaseSchedules || [])],
      subleaseAuthorizations: nextSubAuths,
      operatorDeposits: nextDeposits,
      businessEvents:
        lease.status === 'ACTIVE'
          ? [
              {
                id: `evt-ml-${Date.now()}`,
                eventType: 'master_lease.activated',
                organizationId: lease.organizationId,
                entityType: 'MASTER_LEASE',
                entityId: lease.id,
                payloadSummary: `Kích hoạt Master Lease ${lease.contractCode} (${lease.monthlyRent.toLocaleString('vi-VN')} đ/tháng).`,
                createdAt: nowIso,
              },
              ...(state.businessEvents || []),
            ]
          : state.businessEvents || [],
      updatedAt: nowIso,
    },
  };
}

/**
 * Generates idempotent Accounts Payable (AP001) entries from scheduled Master Lease rent items.
 * Running this multiple times for the same period will NEVER create duplicate payables!
 */
export function generateMasterLeasePayablesForPeriod(
  state: UnifiedDatabaseState,
  periodLabel: string, // YYYY-MM
  nowIso: string = new Date().toISOString()
): { nextState: UnifiedDatabaseState; createdCount: number; skippedDuplicates: number } {
  const existingPayables = state.payables || [];
  const existingKeys = new Set(existingPayables.map((p) => p.idempotencyKey));
  const createdPayables: Payable[] = [];
  let skippedDuplicates = 0;

  const updatedSchedules = (state.masterLeaseSchedules || []).map((sch) => {
    if (sch.periodLabel !== periodLabel || sch.status === 'WAIVED' || sch.payableAmount <= 0) return sch;
    const lease = (state.masterLeases || []).find((l) => l.id === sch.masterLeaseId);
    if (!lease || !['ACTIVE', 'EXPIRING_SOON', 'RENEWAL_PENDING'].includes(lease.status)) return sch;

    const idempotencyKey = `ml-payable:${lease.id}:${periodLabel}`;
    if (existingKeys.has(idempotencyKey)) {
      skippedDuplicates += 1;
      return sch;
    }

    const owner = (state.propertyOwners || []).find((o) => o.id === lease.ownerId);
    const payableId = `pay-ml-${lease.id}-${periodLabel}`;
    const today = nowIso.slice(0, 10);
    const paymentStatus: Payable['paymentStatus'] =
      sch.dueDate < today ? 'OVERDUE' : sch.dueDate === today ? 'DUE_TODAY' : 'NOT_DUE';

    const payable: Payable = {
      id: payableId,
      payableCode: `AP-ML-${periodLabel.replace('-', '')}-${String(existingPayables.length + createdPayables.length + 1).padStart(3, '0')}`,
      organizationId: lease.organizationId,
      ownerId: lease.ownerId,
      buildingId: lease.buildingId,
      supplierName: owner?.displayName || 'Chủ sở hữu',
      categoryCode: 'AP001',
      referenceType: 'MASTER_LEASE',
      referenceId: lease.id,
      servicePeriod: periodLabel,
      issueDate: today,
      dueDate: sch.dueDate,
      originalAmount: sch.payableAmount,
      paidAmount: 0,
      outstandingAmount: sch.payableAmount,
      items: [{ id: `pi-${payableId}`, label: `Tiền thuê đầu vào ${lease.contractCode} kỳ ${periodLabel}`, amount: sch.payableAmount }],
      approvalStatus: 'APPROVED',
      paymentStatus,
      idempotencyKey,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    createdPayables.push(payable);
    existingKeys.add(idempotencyKey);
    return { ...sch, status: 'PAYABLE_GENERATED' as const, payableId };
  });

  return {
    nextState: {
      ...state,
      payables: [...createdPayables, ...existingPayables],
      masterLeaseSchedules: updatedSchedules,
      updatedAt: nowIso,
    },
    createdCount: createdPayables.length,
    skippedDuplicates,
  };
}

/**
 * Validates Sublease creation against active Master Lease, SubleaseAuthorization,
 * room scope, and maximum authorized date!
 */
export function validateSubleaseAuthorization(
  state: UnifiedDatabaseState,
  input: { organizationId: string; buildingId: string; roomId: string; startDate: string; endDate: string; masterLeaseId?: string }
): { ok: true; masterLease: MasterLease; authorization: SubleaseAuthorization } | { ok: false; error: string } {
  const candidates = (state.masterLeases || []).filter(
    (ml) =>
      ml.buildingId === input.buildingId &&
      ml.organizationId === input.organizationId &&
      (!input.masterLeaseId || ml.id === input.masterLeaseId) &&
      ['ACTIVE', 'EXPIRING_SOON', 'RENEWAL_PENDING'].includes(ml.status)
  );
  if (candidates.length === 0) {
    return { ok: false, error: 'Tòa nhà chưa có hợp đồng thuê đầu vào (Master Lease) đang hiệu lực để cho thuê lại.' };
  }
  const ml = candidates[0];
  if (!ml.subleaseAllowed) {
    return { ok: false, error: `Master Lease "${ml.contractCode}" không cho phép cho thuê lại.` };
  }
  const auth = (state.subleaseAuthorizations || []).find(
    (a) => a.masterLeaseId === ml.id && a.status === 'ACTIVE'
  );
  if (!auth) {
    return { ok: false, error: `Chưa có giấy ủy quyền cho thuê lại (SubleaseAuthorization) cho "${ml.contractCode}".` };
  }
  if (auth.allowedRoomIds.length > 0 && !auth.allowedRoomIds.includes(input.roomId)) {
    return { ok: false, error: 'Phòng này không nằm trong phạm vi phòng được phép cho thuê lại.' };
  }
  if (input.startDate < ml.startDate || input.endDate > auth.maxEndDate) {
    return {
      ok: false,
      error: `Thời hạn hợp đồng con (${input.startDate} → ${input.endDate}) vượt quá thời hạn được phép của Master Lease (${ml.startDate} → ${auth.maxEndDate}).`,
    };
  }
  return { ok: true, masterLease: ml, authorization: auth };
}

/**
 * Early termination of Master Lease NEVER deletes tenant contracts, locks doors, or cuts utilities!
 * Returns the exact list of affected active sublease contracts for structured handover.
 */
export function terminateMasterLeaseSafely(
  state: UnifiedDatabaseState,
  masterLeaseId: string,
  reason: string,
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; affectedContracts: Contract[] } | { ok: false; error: string } {
  const lease = (state.masterLeases || []).find((m) => m.id === masterLeaseId);
  if (!lease) return { ok: false, error: 'Không tìm thấy Master Lease.' };
  if (!hasPermission(actor, 'master_lease:manage') || !canAccessOrganization(actor, lease.organizationId)) {
    return { ok: false, error: 'Bạn không có quyền chấm dứt Master Lease này.' };
  }
  const affectedContracts = state.contracts.filter(
    (c) =>
      c.masterLeaseId === masterLeaseId &&
      ['ACTIVE', 'EXPIRING_SOON'].includes(c.status)
  );
  return {
    ok: true,
    affectedContracts,
    nextState: {
      ...state,
      masterLeases: (state.masterLeases || []).map((m) =>
        m.id === masterLeaseId
          ? {
              ...m,
              status: 'TERMINATED',
              notes: `${m.notes ? `${m.notes}\n` : ''}[Chấm dứt ${nowIso.slice(0, 10)}]: ${reason} (${affectedContracts.length} HĐ khách thuê cần bàn giao)`,
              updatedAt: nowIso,
            }
          : m
      ),
      subleaseAuthorizations: (state.subleaseAuthorizations || []).map((a) =>
        a.masterLeaseId === masterLeaseId ? { ...a, status: 'REVOKED' } : a
      ),
      // Mark affected tenant contracts for review without terminating or deleting them!
      contracts: state.contracts.map((c) =>
        c.masterLeaseId === masterLeaseId && ['ACTIVE', 'EXPIRING_SOON'].includes(c.status)
          ? { ...c, needsReview: true, updatedAt: nowIso }
          : c
      ),
      auditLogs: [
        {
          id: `aud-mlt-${Date.now()}`,
          organizationId: lease.organizationId,
          actorUserId: actor.id,
          actorName: actor.fullName,
          action: 'MASTER_LEASE_TERMINATED',
          entityType: 'MASTER_LEASE',
          entityId: masterLeaseId,
          summary: `Chấm dứt Master Lease ${lease.contractCode}. ${affectedContracts.length} hợp đồng khách thuê được giữ nguyên để bàn giao.`,
          createdAt: nowIso,
        },
        ...state.auditLogs,
      ],
      updatedAt: nowIso,
    },
  };
}
