import type {
  CommissionAllocation,
  CommissionPayment,
  CommissionPolicy,
  CommissionSnapshot,
  DemoUser,
  Payable,
  RentalDeal,
  UnifiedDatabaseState,
} from '../types/domain';
import { canAccessOrganization, hasPermission } from './authService';
import { authorizeEntityAction } from './permissionMatrixService';

export interface CommissionCalculationResult {
  eligibleBaseAmount: number;
  commissionRate: number;
  fixedAmount: number;
  bonusAmount: number;
  totalCommission: number;
}

/**
 * Pure Commission Policy Engine calculation.
 * Never includes deposits, electricity, water, parking, or service charges unless explicitly configured!
 */
export function calculateCommissionForPolicy(
  policy: CommissionPolicy,
  deal: Pick<RentalDeal, 'monthlyRent' | 'contractMonths' | 'vacancyDaysAtDeal'>,
  actualCollectedAmount?: number
): CommissionCalculationResult {
  const rent = Math.max(0, Math.round(deal.monthlyRent));
  const months = Math.max(1, deal.contractMonths);
  let baseAmount = rent;
  let rate = policy.percentage || 0;
  let fixedAmount = 0;
  let bonusAmount = Math.max(0, Math.round(policy.campaignBonus || 0));
  let total = 0;

  if (deal.contractMonths < policy.minContractMonths) {
    return { eligibleBaseAmount: baseAmount, commissionRate: 0, fixedAmount: 0, bonusAmount: 0, totalCommission: 0 };
  }

  switch (policy.commissionType) {
    case 'COM01_FIXED':
      baseAmount = rent;
      fixedAmount = Math.round(policy.fixedAmount);
      rate = 0;
      total = fixedAmount + bonusAmount;
      break;
    case 'COM02_PERCENT_FIRST_MONTH':
    case 'COM09_RENEWAL':
    case 'COM10_TEAM_SPLIT':
    case 'COM12_CAMPAIGN_BONUS':
      baseAmount = rent;
      total = Math.round((rent * rate) / 100) + Math.round(policy.fixedAmount || 0) + bonusAmount;
      break;
    case 'COM03_PERCENT_CONTRACT_VALUE':
      baseAmount = rent * months;
      total = Math.round((baseAmount * rate) / 100) + bonusAmount;
      break;
    case 'COM04_PERCENT_COLLECTION':
      baseAmount = Math.max(0, Math.round(actualCollectedAmount ?? rent));
      total = Math.round((baseAmount * rate) / 100) + bonusAmount;
      break;
    case 'COM05_TIERED':
    case 'COM08_VACANCY_DURATION_BONUS':
    case 'COM11_PERFORMANCE_BONUS': {
      baseAmount = rent;
      const metric = deal.vacancyDaysAtDeal;
      const matched = (policy.tiers || []).find(
        (t) => metric >= t.minValue && (t.maxValue === undefined || metric <= t.maxValue)
      );
      if (matched) {
        rate = matched.percentage;
        bonusAmount += Math.round(matched.fixedBonus || 0);
      }
      total = Math.round((rent * rate) / 100) + bonusAmount;
      break;
    }
    case 'COM06_DURATION_BASED':
      baseAmount = rent;
      rate = months >= 12 ? policy.percentage : Math.round(policy.percentage * 0.5 * 100) / 100;
      total = Math.round((rent * rate) / 100) + bonusAmount;
      break;
    case 'COM07_OCCUPANCY_BONUS':
      baseAmount = rent;
      fixedAmount = Math.round(policy.fixedAmount);
      total = Math.round((rent * rate) / 100) + fixedAmount + bonusAmount;
      break;
  }

  if (policy.minimumAmount !== undefined && policy.minimumAmount > 0 && total > 0) {
    total = Math.max(total, Math.round(policy.minimumAmount));
  }
  if (policy.maximumAmount !== undefined && policy.maximumAmount > 0) {
    total = Math.min(total, Math.round(policy.maximumAmount));
  }

  return {
    eligibleBaseAmount: baseAmount,
    commissionRate: rate,
    fixedAmount,
    bonusAmount,
    totalCommission: Math.max(0, Math.round(total)),
  };
}

/**
 * Exact zero-drift commission split calculator.
 * Validates total split percentages equal exactly 100%.
 */
export function calculateCommissionSplit(
  totalCommission: number,
  splits: Array<{
    recipientType: CommissionAllocation['recipientType'];
    recipientId: string;
    recipientName: string;
    percentage: number;
  }>
): { ok: true; allocations: CommissionAllocation[] } | { ok: false; error: string } {
  if (splits.length === 0) return { ok: false, error: 'Chưa cấu hình đối tượng nhận hoa hồng.' };
  const totalPct = Math.round(splits.reduce((s, x) => s + x.percentage, 0) * 100) / 100;
  if (Math.abs(totalPct - 100) > 0.01) {
    return { ok: false, error: `Tổng tỷ lệ chia hoa hồng phải bằng đúng 100% (hiện tại: ${totalPct}%).` };
  }
  const cleanTotal = Math.max(0, Math.round(totalCommission));
  let allocated = 0;
  const allocations: CommissionAllocation[] = splits.map((s, idx) => {
    const isLast = idx === splits.length - 1;
    const amount = isLast ? cleanTotal - allocated : Math.round((cleanTotal * s.percentage) / 100);
    allocated += amount;
    return {
      id: `ca-${idx + 1}`,
      recipientType: s.recipientType,
      recipientId: s.recipientId,
      recipientName: s.recipientName,
      percentage: s.percentage,
      amount,
    };
  });
  return { ok: true, allocations };
}

/**
 * Vacancy Cost Comparison helper for Host decisions (never guarantees a broker will fill the room).
 */
export function compareVacancyCostVsCommission(
  monthlyRent: number,
  vacancyDays: number,
  commissionPercentOfFirstMonth: number
): {
  opportunityCost: number;
  commissionAmount: number;
  netAdvantageVsWaiting: number;
  disclaimer: string;
} {
  const opportunityCost = Math.round((monthlyRent * Math.max(0, vacancyDays)) / 30);
  const commissionAmount = Math.round((monthlyRent * Math.max(0, commissionPercentOfFirstMonth)) / 100);
  return {
    opportunityCost,
    commissionAmount,
    netAdvantageVsWaiting: opportunityCost - commissionAmount,
    disclaimer: 'Ước tính kinh tế tham khảo — không cam kết chắc chắn môi giới sẽ lấp đầy phòng.',
  };
}

export function createCommissionSnapshot(
  state: UnifiedDatabaseState,
  input: {
    dealId: string;
    policyId: string;
    actualCollectedAmount?: number;
    splits?: Array<{
      recipientType: CommissionAllocation['recipientType'];
      recipientId: string;
      recipientName: string;
      percentage: number;
    }>;
  },
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; snapshot: CommissionSnapshot } | { ok: false; error: string } {
  const deal = (state.deals || []).find((d) => d.id === input.dealId);
  if (!deal) return { ok: false, error: 'Không tìm thấy giao dịch.' };
  if (!deal.brokerId) return { ok: false, error: 'Giao dịch chưa gắn môi giới.' };
  const policy = (state.commissionPolicies || []).find((p) => p.id === input.policyId);
  if (!policy || !policy.active) return { ok: false, error: 'Chính sách hoa hồng không tồn tại hoặc đang tắt.' };

  const idempotencyKey = `comm:${deal.id}:${policy.id}`;
  const existing = (state.commissionSnapshots || []).find(
    (c) => c.idempotencyKey === idempotencyKey && c.status !== 'CANCELLED' && c.status !== 'REVERSED'
  );
  if (existing) {
    return { ok: false, error: `Giao dịch ${deal.dealCode} đã có bản ghi hoa hồng (${existing.commissionCode}).` };
  }

  const broker = (state.brokerProfiles || []).find((b) => b.id === deal.brokerId);
  const calc = calculateCommissionForPolicy(policy, deal, input.actualCollectedAmount);

  const defaultSplits = input.splits || [
    {
      recipientType: 'BROKER' as const,
      recipientId: deal.brokerId,
      recipientName: broker?.displayName || deal.brokerId,
      percentage: 100,
    },
  ];
  const splitRes = calculateCommissionSplit(calc.totalCommission, defaultSplits);
  if (!splitRes.ok) return { ok: false, error: splitRes.error };

  const qualified =
    (!policy.requireSignedContract || Boolean(deal.contractId) || deal.status === 'CONTRACT_SIGNED' || deal.status === 'WON') &&
    (!policy.requireFirstMonthPaid || deal.firstMonthPaid);

  const snapshot: CommissionSnapshot = {
    id: `com-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    commissionCode: `COM-${String((state.commissionSnapshots || []).length + 1).padStart(4, '0')}`,
    organizationId: deal.organizationId,
    dealId: deal.id,
    contractId: deal.contractId,
    leadId: deal.leadId,
    listingId: deal.listingId,
    buildingId: deal.buildingId,
    roomId: deal.roomId,
    brokerId: deal.brokerId,
    agencyId: deal.agencyId,
    policyId: policy.id,
    policyVersion: policy.version,
    policyName: policy.name,
    commissionType: policy.commissionType,
    eligibleBaseAmount: calc.eligibleBaseAmount,
    commissionRate: calc.commissionRate,
    fixedAmount: calc.fixedAmount,
    bonusAmount: calc.bonusAmount,
    totalCommission: calc.totalCommission,
    paidAmount: 0,
    outstandingAmount: calc.totalCommission,
    allocations: splitRes.allocations,
    status: qualified ? 'QUALIFIED' : 'PENDING',
    idempotencyKey,
    isFrozen: true, // Always frozen at snapshot time so future policy changes never alter historical payout!
    snapshotDate: nowIso,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    ok: true,
    snapshot,
    nextState: {
      ...state,
      commissionSnapshots: [snapshot, ...(state.commissionSnapshots || [])],
      businessEvents: [
        {
          id: `evt-com-${Date.now()}`,
          eventType: 'commission.qualified',
          organizationId: snapshot.organizationId,
          entityType: 'COMMISSION',
          entityId: snapshot.id,
          payloadSummary: `Tính hoa hồng ${snapshot.commissionCode}: ${snapshot.totalCommission.toLocaleString('vi-VN')} đ (${snapshot.status}).`,
          createdAt: nowIso,
        },
        ...(state.businessEvents || []),
      ],
      updatedAt: nowIso,
    },
  };
}

/**
 * Approves a commission and creates an idempotent Accounts Payable (AP016) record.
 * Strictly blocks brokers from self-approving their own commission!
 */
export function approveCommission(
  state: UnifiedDatabaseState,
  commissionId: string,
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; payable: Payable } | { ok: false; error: string } {
  const com = (state.commissionSnapshots || []).find((c) => c.id === commissionId);
  if (!com) return { ok: false, error: 'Không tìm thấy khoản hoa hồng.' };
  const broker = (state.brokerProfiles || []).find((b) => b.id === com.brokerId);
  if (broker?.userId === actor.id || actor.brokerId === com.brokerId) {
    return { ok: false, error: 'Môi giới không được tự phê duyệt hoa hồng của chính mình.' };
  }
  const perm = authorizeEntityAction(
    { userId: actor.id, role: actor.role, organizationIds: actor.organizationIds || [] },
    'APPROVE',
    {
      entityType: 'COMMISSION_STATEMENT',
      ownerUserId: broker?.userId,
      organizationId: com.organizationId,
    }
  );
  if (!perm.allowed) {
    return {
      ok: false,
      error:
        perm.reasonCode === 'DENIED_SELF_APPROVAL'
          ? 'Môi giới không được tự phê duyệt hoa hồng của chính mình.'
          : 'Bạn không có quyền phê duyệt hoa hồng này.',
    };
  }
  if (!hasPermission(actor, 'commission:approve') || !canAccessOrganization(actor, com.organizationId)) {
    return { ok: false, error: 'Bạn không có quyền phê duyệt hoa hồng này.' };
  }
  if (['APPROVED', 'PAYABLE', 'PARTIALLY_PAID', 'PAID', 'REVERSED', 'CANCELLED'].includes(com.status)) {
    return { ok: false, error: `Khoản hoa hồng đang ở trạng thái ${com.status}, không thể duyệt lại.` };
  }

  const payableKey = `ap-comm:${com.id}`;
  const existingPayable = (state.payables || []).find((p) => p.idempotencyKey === payableKey);
  if (existingPayable) {
    return { ok: false, error: 'Khoản phải trả cho hoa hồng này đã được tạo trước đó.' };
  }

  const today = nowIso.slice(0, 10);
  const dueDate = new Date(new Date(nowIso).getTime() + 7 * 86_400_000).toISOString().slice(0, 10);
  const payable: Payable = {
    id: `pay-com-${com.id}`,
    payableCode: `AP-COM-${today.replace(/-/g, '').slice(0, 6)}-${String((state.payables || []).length + 1).padStart(3, '0')}`,
    organizationId: com.organizationId,
    buildingId: com.buildingId,
    roomId: com.roomId,
    supplierName: broker?.displayName || 'Đối tác môi giới',
    categoryCode: 'AP016',
    referenceType: 'COMMISSION',
    referenceId: com.id,
    servicePeriod: today.slice(0, 7),
    issueDate: today,
    dueDate,
    originalAmount: com.totalCommission,
    paidAmount: 0,
    outstandingAmount: com.totalCommission,
    items: [{ id: `pi-com-${com.id}`, label: `Hoa hồng môi giới ${com.commissionCode}`, amount: com.totalCommission }],
    approvalStatus: 'APPROVED',
    paymentStatus: 'DUE_SOON',
    idempotencyKey: payableKey,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    ok: true,
    payable,
    nextState: {
      ...state,
      commissionSnapshots: (state.commissionSnapshots || []).map((c) =>
        c.id === com.id
          ? {
              ...c,
              status: 'PAYABLE',
              payableId: payable.id,
              approvedBy: actor.id,
              approvedAt: nowIso,
              updatedAt: nowIso,
            }
          : c
      ),
      payables: [payable, ...(state.payables || [])],
      businessEvents: [
        {
          id: `evt-coma-${Date.now()}`,
          eventType: 'commission.approved',
          organizationId: com.organizationId,
          entityType: 'COMMISSION',
          entityId: com.id,
          payloadSummary: `Duyệt hoa hồng ${com.commissionCode} và sinh công nợ phải trả ${payable.payableCode}.`,
          createdAt: nowIso,
        },
        ...(state.businessEvents || []),
      ],
      updatedAt: nowIso,
    },
  };
}

export function payCommission(
  state: UnifiedDatabaseState,
  input: { commissionId: string; amount: number; idempotencyKey: string; note?: string },
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; payment: CommissionPayment; duplicate?: boolean } | { ok: false; error: string } {
  const com = (state.commissionSnapshots || []).find((c) => c.id === input.commissionId);
  if (!com) return { ok: false, error: 'Không tìm thấy khoản hoa hồng.' };
  if (!hasPermission(actor, 'commission:pay') || !canAccessOrganization(actor, com.organizationId)) {
    return { ok: false, error: 'Bạn không có quyền chi trả hoa hồng này.' };
  }
  const dup = (state.commissionPayments || []).find((p) => p.idempotencyKey === input.idempotencyKey);
  if (dup) {
    return { ok: true, nextState: state, payment: dup, duplicate: true };
  }
  if (!['APPROVED', 'PAYABLE', 'PARTIALLY_PAID'].includes(com.status)) {
    return { ok: false, error: `Không thể chi trả khi hoa hồng ở trạng thái ${com.status}.` };
  }
  const amount = Math.round(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'Số tiền chi trả phải lớn hơn 0.' };
  }
  if (amount > com.outstandingAmount) {
    return {
      ok: false,
      error: `Không được chi trả vượt số tiền còn lại (${com.outstandingAmount.toLocaleString('vi-VN')} đ).`,
    };
  }

  const payment: CommissionPayment = {
    id: `cpay-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    organizationId: com.organizationId,
    commissionId: com.id,
    amount,
    method: 'BANK_TRANSFER_DEMO',
    referenceCode: `PC-COM-${Date.now().toString().slice(-6)}`,
    idempotencyKey: input.idempotencyKey,
    recordedBy: actor.id,
    note: input.note || 'Chi trả hoa hồng môi giới (Demo)',
    createdAt: nowIso,
  };

  const nextPaid = com.paidAmount + amount;
  const nextOut = com.totalCommission - nextPaid;
  const nextStatus = nextOut === 0 ? 'PAID' : 'PARTIALLY_PAID';

  return {
    ok: true,
    payment,
    nextState: {
      ...state,
      commissionPayments: [payment, ...(state.commissionPayments || [])],
      commissionSnapshots: (state.commissionSnapshots || []).map((c) =>
        c.id === com.id
          ? { ...c, paidAmount: nextPaid, outstandingAmount: nextOut, status: nextStatus, updatedAt: nowIso }
          : c
      ),
      payables: (state.payables || []).map((p) => {
        if (p.id !== com.payableId) return p;
        const pPaid = p.paidAmount + amount;
        const pOut = Math.max(0, p.originalAmount - pPaid);
        return {
          ...p,
          paidAmount: pPaid,
          outstandingAmount: pOut,
          paymentStatus: pOut === 0 ? 'PAID' : 'PARTIALLY_PAID',
          updatedAt: nowIso,
        };
      }),
      updatedAt: nowIso,
    },
  };
}

export function reverseCommission(
  state: UnifiedDatabaseState,
  commissionId: string,
  reason: string,
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const com = (state.commissionSnapshots || []).find((c) => c.id === commissionId);
  if (!com) return { ok: false, error: 'Không tìm thấy khoản hoa hồng.' };
  if (!hasPermission(actor, 'commission:approve') || !canAccessOrganization(actor, com.organizationId)) {
    return { ok: false, error: 'Bạn không có quyền hoàn/đảo bút toán hoa hồng.' };
  }
  if (com.status === 'REVERSED') return { ok: false, error: 'Hoa hồng này đã được đảo bút toán trước đó.' };

  const reversalEntries: CommissionPayment[] =
    com.paidAmount > 0
      ? [
          {
            id: `crev-${Date.now()}`,
            organizationId: com.organizationId,
            commissionId: com.id,
            amount: -com.paidAmount,
            method: 'REVERSAL',
            referenceCode: `REV-${com.commissionCode}`,
            idempotencyKey: `rev:${com.id}`,
            recordedBy: actor.id,
            note: `Đảo bút toán / thu hồi hoa hồng: ${reason}`,
            createdAt: nowIso,
          },
        ]
      : [];

  return {
    ok: true,
    nextState: {
      ...state,
      commissionPayments: [...reversalEntries, ...(state.commissionPayments || [])],
      commissionSnapshots: (state.commissionSnapshots || []).map((c) =>
        c.id === com.id
          ? { ...c, status: 'REVERSED', reversedReason: reason, outstandingAmount: 0, updatedAt: nowIso }
          : c
      ),
      updatedAt: nowIso,
    },
  };
}
