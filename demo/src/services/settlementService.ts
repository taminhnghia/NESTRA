import type {
  DemoUser,
  ManagementAgreement,
  OwnerSettlement,
  RevenueShareAgreement,
  UnifiedDatabaseState,
} from '../types/domain';
import { canAccessOrganization, hasPermission } from './authService';

/**
 * Calculates management fee across all supported fee models.
 * Returns integer VND.
 */
export function calculateManagementFee(
  agreement: ManagementAgreement,
  metrics: {
    grossRevenue: number;
    actualCollection: number;
    totalRooms: number;
    occupiedRooms: number;
  }
): number {
  let fee = 0;
  switch (agreement.feeType) {
    case 'FIXED_MONTHLY':
      fee = agreement.feeFixedMonthly;
      break;
    case 'PERCENT_REVENUE':
      fee = Math.round((metrics.grossRevenue * agreement.feePercentage) / 100);
      break;
    case 'PERCENT_COLLECTED':
      fee = Math.round((metrics.actualCollection * agreement.feePercentage) / 100);
      break;
    case 'PER_ROOM':
      fee = metrics.totalRooms * agreement.feePerRoom;
      break;
    case 'PER_OCCUPIED_ROOM':
      fee = metrics.occupiedRooms * agreement.feePerRoom;
      break;
    case 'HYBRID':
      fee =
        agreement.feeFixedMonthly +
        Math.round((metrics.actualCollection * agreement.feePercentage) / 100);
      break;
  }
  if (agreement.minimumFee > 0) fee = Math.max(fee, agreement.minimumFee);
  if (
    agreement.occupancyBonusThreshold &&
    agreement.occupancyBonusAmount &&
    metrics.totalRooms > 0 &&
    (metrics.occupiedRooms / metrics.totalRooms) * 100 >= agreement.occupancyBonusThreshold
  ) {
    fee += agreement.occupancyBonusAmount;
  }
  return Math.round(Math.max(0, fee));
}

/**
 * Calculates Revenue Sharing allocation strictly excluding refundable deposits.
 * Validates ownerSharePercent + operatorSharePercent === 100.
 */
export function calculateRevenueShareAllocation(
  agreement: RevenueShareAgreement,
  input: {
    eligibleRevenue: number;
    eligibleExpenses: number;
    depositsExcluded: number;
  }
): {
  ok: true;
  distributableBase: number;
  managementFeeAmount: number;
  ownerAmount: number;
  operatorAmount: number;
} | { ok: false; error: string } {
  const sum = Math.round((agreement.ownerSharePercent + agreement.operatorSharePercent) * 100) / 100;
  if (Math.abs(sum - 100) > 0.01) {
    return {
      ok: false,
      error: `Tổng tỷ lệ chia sẻ phải bằng 100% (hiện tại: ${sum}%).`,
    };
  }
  const cleanRevenue = Math.max(0, Math.round(input.eligibleRevenue));
  const cleanExpenses = Math.max(0, Math.round(input.eligibleExpenses));
  const managementFeeAmount = agreement.managementFeePercent
    ? Math.round((cleanRevenue * agreement.managementFeePercent) / 100)
    : 0;
  const distributableBase =
    agreement.revenueBasis === 'NET_OPERATING_RESULT'
      ? cleanRevenue - cleanExpenses - managementFeeAmount
      : cleanRevenue - managementFeeAmount;

  let ownerAmount = 0;
  let operatorAmount = 0;
  if (distributableBase < 0 && agreement.negativePeriodRule === 'OPERATOR_ABSORBS') {
    ownerAmount = Math.max(0, agreement.minimumGuaranteeMonthly);
    operatorAmount = distributableBase - ownerAmount;
  } else {
    ownerAmount = Math.round((distributableBase * agreement.ownerSharePercent) / 100);
    operatorAmount = distributableBase - ownerAmount; // exact zero-rounding-drift split
    if (agreement.minimumGuaranteeMonthly > 0 && ownerAmount < agreement.minimumGuaranteeMonthly) {
      const topUp = agreement.minimumGuaranteeMonthly - ownerAmount;
      ownerAmount += topUp;
      operatorAmount -= topUp;
    }
  }

  return {
    ok: true,
    distributableBase,
    managementFeeAmount,
    ownerAmount,
    operatorAmount,
  };
}

export function createRevenueShareSettlement(
  state: UnifiedDatabaseState,
  agreementId: string,
  period: string,
  figures: { eligibleRevenue: number; eligibleExpenses: number; depositsExcluded: number },
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; settlement: OwnerSettlement } | { ok: false; error: string } {
  const agreement = (state.revenueShareAgreements || []).find((a) => a.id === agreementId);
  if (!agreement) return { ok: false, error: 'Không tìm thấy thỏa thuận chia sẻ doanh thu.' };
  if (!canAccessOrganization(actor, agreement.organizationId)) {
    return { ok: false, error: 'Bạn không có quyền lập đối soát cho tổ chức này.' };
  }
  const existing = (state.ownerSettlements || []).find(
    (s) => s.agreementId === agreementId && s.period === period && s.isFrozen
  );
  if (existing) {
    return { ok: false, error: `Kỳ ${period} đã được duyệt và đóng băng (${existing.settlementCode}).` };
  }
  const calc = calculateRevenueShareAllocation(agreement, figures);
  if (!calc.ok) return { ok: false, error: calc.error };

  const settlement: OwnerSettlement = {
    id: `oset-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    settlementCode: `SET-${period.replace('-', '')}-${String((state.ownerSettlements || []).length + 1).padStart(3, '0')}`,
    organizationId: agreement.organizationId,
    ownerId: agreement.ownerId,
    buildingId: agreement.buildingId,
    model: 'REVENUE_SHARING',
    agreementId: agreement.id,
    period,
    eligibleRevenue: Math.round(figures.eligibleRevenue),
    eligibleExpenses: Math.round(figures.eligibleExpenses),
    depositsExcluded: Math.round(figures.depositsExcluded),
    distributableBase: calc.distributableBase,
    ownerAmount: calc.ownerAmount,
    operatorAmount: calc.operatorAmount,
    managementFeeAmount: calc.managementFeeAmount,
    status: 'PENDING_APPROVAL',
    isFrozen: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    ok: true,
    settlement,
    nextState: {
      ...state,
      ownerSettlements: [settlement, ...(state.ownerSettlements || [])],
      updatedAt: nowIso,
    },
  };
}

export function approveOwnerSettlement(
  state: UnifiedDatabaseState,
  settlementId: string,
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const target = (state.ownerSettlements || []).find((s) => s.id === settlementId);
  if (!target) return { ok: false, error: 'Không tìm thấy kỳ đối soát.' };
  if (target.isFrozen) return { ok: false, error: 'Kỳ đối soát đã được đóng băng trước đó.' };
  if (!hasPermission(actor, 'payables:approve') || !canAccessOrganization(actor, target.organizationId)) {
    return { ok: false, error: 'Bạn không có quyền phê duyệt đối soát chủ sở hữu.' };
  }

  return {
    ok: true,
    nextState: {
      ...state,
      ownerSettlements: (state.ownerSettlements || []).map((s) =>
        s.id === settlementId
          ? {
              ...s,
              status: 'APPROVED',
              isFrozen: true,
              approvedBy: actor.id,
              approvedAt: nowIso,
              updatedAt: nowIso,
            }
          : s
      ),
      businessEvents: [
        {
          id: `evt-set-${Date.now()}`,
          eventType: 'settlement.approved',
          organizationId: target.organizationId,
          entityType: 'OWNER_SETTLEMENT',
          entityId: settlementId,
          payloadSummary: `Duyệt đối soát ${target.settlementCode} (chủ sở hữu: ${target.ownerAmount.toLocaleString('vi-VN')} đ).`,
          createdAt: nowIso,
        },
        ...(state.businessEvents || []),
      ],
      updatedAt: nowIso,
    },
  };
}
