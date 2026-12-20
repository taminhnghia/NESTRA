import type {
  DemoUser,
  Payable,
  PayableCategoryCode,
  PayablePayment,
  RecurringExpense,
  RenovationProject,
  UnifiedDatabaseState,
} from '../types/domain';
import { canAccessOrganization, hasPermission } from './authService';

export const PAYABLE_CATEGORY_LABELS: Record<PayableCategoryCode, string> = {
  AP001: 'Tiền thuê bất động sản',
  AP002: 'Điện tổng',
  AP003: 'Nước tổng',
  AP004: 'Internet',
  AP005: 'Truyền hình',
  AP006: 'Thu gom rác',
  AP007: 'Phí quản lý',
  AP008: 'Bảo trì thang máy',
  AP009: 'Bảo trì máy lạnh',
  AP010: 'An toàn tòa nhà',
  AP011: 'Camera',
  AP012: 'Khóa thông minh',
  AP013: 'Lương nhân viên',
  AP014: 'Bảo vệ',
  AP015: 'Vệ sinh',
  AP016: 'Hoa hồng môi giới',
  AP017: 'Nhà cung cấp hàng hóa',
  AP018: 'Lãi vay',
  AP019: 'Bảo hiểm',
  AP020: 'Phần mềm',
  AP021: 'Marketing',
  AP022: 'Cải tạo',
  AP023: 'Nội thất',
  AP024: 'Chi phí khác',
};

/** Clamps a dueDay (1..31) safely to the last valid calendar day of the given month (e.g., Feb 28/29, Apr 30). */
export function resolveClampedDueDate(year: number, monthOneBased: number, dueDay: number): string {
  const daysInMonth = new Date(Date.UTC(year, monthOneBased, 0)).getUTCDate();
  const clampedDay = Math.max(1, Math.min(dueDay, daysInMonth));
  return `${year}-${String(monthOneBased).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export function createPayable(
  state: UnifiedDatabaseState,
  input: {
    organizationId: string;
    ownerId?: string;
    buildingId?: string;
    roomId?: string;
    supplierName: string;
    categoryCode: PayableCategoryCode;
    servicePeriod: string;
    dueDate: string;
    amount: number;
    notes?: string;
    idempotencyKey?: string;
  },
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; payable: Payable } | { ok: false; error: string } {
  if (!hasPermission(actor, 'payables:manage') || !canAccessOrganization(actor, input.organizationId)) {
    return { ok: false, error: 'Bạn không có quyền tạo khoản phải trả.' };
  }
  const amount = Math.round(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'Số tiền phải trả phải lớn hơn 0.' };
  }
  const key = input.idempotencyKey || `manual-ap-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  if ((state.payables || []).some((p) => p.idempotencyKey === key)) {
    return { ok: false, error: 'Khoản phải trả trùng khóa idempotency đã tồn tại.' };
  }
  const today = nowIso.slice(0, 10);
  const paymentStatus: Payable['paymentStatus'] =
    input.dueDate < today ? 'OVERDUE' : input.dueDate === today ? 'DUE_TODAY' : 'NOT_DUE';

  const payable: Payable = {
    id: `pay-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    payableCode: `AP-${input.servicePeriod.replace('-', '')}-${String((state.payables || []).length + 1).padStart(3, '0')}`,
    organizationId: input.organizationId,
    ownerId: input.ownerId,
    buildingId: input.buildingId,
    roomId: input.roomId,
    supplierName: input.supplierName.trim(),
    categoryCode: input.categoryCode,
    referenceType: 'MANUAL',
    servicePeriod: input.servicePeriod,
    issueDate: today,
    dueDate: input.dueDate,
    originalAmount: amount,
    paidAmount: 0,
    outstandingAmount: amount,
    items: [{ id: `pi-${Date.now()}`, label: PAYABLE_CATEGORY_LABELS[input.categoryCode], amount }],
    assignedAccountantId: actor.id,
    approvalStatus: 'APPROVED',
    paymentStatus,
    idempotencyKey: key,
    notes: input.notes?.trim(),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    ok: true,
    payable,
    nextState: {
      ...state,
      payables: [payable, ...(state.payables || [])],
      updatedAt: nowIso,
    },
  };
}

export function payPayable(
  state: UnifiedDatabaseState,
  input: { payableId: string; amount: number; idempotencyKey: string; note?: string },
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; payment: PayablePayment; duplicate?: boolean } | { ok: false; error: string } {
  const payable = (state.payables || []).find((p) => p.id === input.payableId);
  if (!payable) return { ok: false, error: 'Không tìm thấy khoản phải trả.' };
  if (!hasPermission(actor, 'payables:manage') || !canAccessOrganization(actor, payable.organizationId)) {
    return { ok: false, error: 'Bạn không có quyền thanh toán khoản phải trả này.' };
  }
  const dup = (state.payablePayments || []).find((pp) => pp.idempotencyKey === input.idempotencyKey);
  if (dup) return { ok: true, nextState: state, payment: dup, duplicate: true };
  if (payable.paymentStatus === 'CANCELLED') {
    return { ok: false, error: 'Không thể thanh toán khoản phải trả đã hủy.' };
  }
  const amount = Math.round(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'Số tiền thanh toán phải lớn hơn 0.' };
  }
  if (amount > payable.outstandingAmount) {
    return {
      ok: false,
      error: `Số tiền vượt công nợ còn lại (${payable.outstandingAmount.toLocaleString('vi-VN')} đ).`,
    };
  }

  const payment: PayablePayment = {
    id: `ppay-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    organizationId: payable.organizationId,
    payableId: payable.id,
    amount,
    method: 'BANK_TRANSFER_DEMO',
    referenceCode: `PC-AP-${Date.now().toString().slice(-6)}`,
    idempotencyKey: input.idempotencyKey,
    recordedBy: actor.id,
    note: input.note || 'Thanh toán công nợ phải trả (Demo)',
    createdAt: nowIso,
  };

  const nextPaid = payable.paidAmount + amount;
  const nextOut = payable.originalAmount - nextPaid;
  const nextStatus: Payable['paymentStatus'] = nextOut === 0 ? 'PAID' : 'PARTIALLY_PAID';

  return {
    ok: true,
    payment,
    nextState: {
      ...state,
      payablePayments: [payment, ...(state.payablePayments || [])],
      payables: (state.payables || []).map((p) =>
        p.id === payable.id
          ? { ...p, paidAmount: nextPaid, outstandingAmount: nextOut, paymentStatus: nextStatus, updatedAt: nowIso }
          : p
      ),
      updatedAt: nowIso,
    },
  };
}

/**
 * Generates idempotent recurring expense payables for YYYY-MM.
 * Safely clamps dueDay (e.g., 31 -> Feb 28/29, Apr 30).
 */
export function generateRecurringPayablesForPeriod(
  state: UnifiedDatabaseState,
  periodLabel: string, // YYYY-MM
  nowIso: string = new Date().toISOString()
): { nextState: UnifiedDatabaseState; createdCount: number; skippedDuplicates: number } {
  const [yStr, mStr] = periodLabel.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return { nextState: state, createdCount: 0, skippedDuplicates: 0 };
  }

  const existing = state.payables || [];
  const existingKeys = new Set(existing.map((p) => p.idempotencyKey));
  const created: Payable[] = [];
  let skippedDuplicates = 0;
  const today = nowIso.slice(0, 10);

  const nextRules: RecurringExpense[] = (state.recurringExpenses || []).map((rule) => {
    if (!rule.active) return rule;
    if (rule.startDate > `${periodLabel}-31`) return rule;
    if (rule.endDate && rule.endDate < `${periodLabel}-01`) return rule;

    const key = `rec:${rule.id}:${periodLabel}`;
    if (existingKeys.has(key)) {
      skippedDuplicates += 1;
      return rule;
    }

    const dueDate = resolveClampedDueDate(year, month, rule.dueDay);
    const paymentStatus: Payable['paymentStatus'] =
      dueDate < today ? 'OVERDUE' : dueDate === today ? 'DUE_TODAY' : 'NOT_DUE';
    const payableId = `pay-rec-${rule.id}-${periodLabel}`;
    created.push({
      id: payableId,
      payableCode: `AP-REC-${periodLabel.replace('-', '')}-${String(existing.length + created.length + 1).padStart(3, '0')}`,
      organizationId: rule.organizationId,
      ownerId: rule.ownerId,
      buildingId: rule.buildingId,
      supplierName: rule.supplierName,
      categoryCode: rule.categoryCode,
      referenceType: 'RECURRING_EXPENSE',
      referenceId: rule.id,
      servicePeriod: periodLabel,
      issueDate: today,
      dueDate,
      originalAmount: Math.round(rule.estimatedAmount),
      paidAmount: 0,
      outstandingAmount: Math.round(rule.estimatedAmount),
      items: [{ id: `pi-${payableId}`, label: rule.title, amount: Math.round(rule.estimatedAmount) }],
      assignedAccountantId: rule.assignedAccountantId,
      approvalStatus: 'APPROVED',
      paymentStatus,
      idempotencyKey: key,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    existingKeys.add(key);
    return { ...rule, lastGeneratedPeriod: periodLabel, updatedAt: nowIso };
  });

  return {
    nextState: {
      ...state,
      payables: [...created, ...existing],
      recurringExpenses: nextRules,
      updatedAt: nowIso,
    },
    createdCount: created.length,
    skippedDuplicates,
  };
}

/**
 * Strictly separates DEPOSIT_PAID (to owner) and DEPOSIT_RECEIVED (from tenant).
 * Never merges either into operating revenue or expenses!
 */
export function computeDepositSummary(state: UnifiedDatabaseState, organizationId?: string) {
  const paidEntries = (state.operatorDeposits || []).filter(
    (d) => !organizationId || d.organizationId === organizationId
  );
  const receivedEntries = state.depositLedger.filter(
    (d) => !organizationId || d.organizationId === organizationId
  );
  const depositsPaid = paidEntries.reduce((s, d) => {
    if (d.type === 'PAID') return s + d.amount;
    if (d.type === 'REFUND_RECEIVED' || d.type === 'DEDUCTED') return s - Math.abs(d.amount);
    return s + d.amount;
  }, 0);
  const depositsReceived = receivedEntries.reduce((s, d) => s + d.amount, 0);
  return {
    depositsPaid: Math.max(0, Math.round(depositsPaid)),
    depositsReceived: Math.max(0, Math.round(depositsReceived)),
    netDepositFloat: Math.round(depositsReceived - depositsPaid),
  };
}

/**
 * Property Profitability Engine:
 * - Strictly excludes refundable deposits from revenue!
 * - Strictly separates CAPEX (AP022/AP023/RenovationProject) from operating expenses!
 * - Break-even handles zero denominator cleanly (returns null instead of Infinity/NaN).
 */
export interface PropertyProfitabilityReport {
  buildingId: string;
  buildingName: string;
  totalRooms: number;
  occupiedRooms: number;
  occupancyRate: number;
  averageRentalRate: number;
  operatingRevenue: number;
  collectedRevenue: number;
  operatingExpense: number;
  capexSeparate: number;
  depositsExcluded: number;
  operatingResult: number;
  operatingMarginPercent: number | null;
  revpar: number;
  vacancyOpportunityCost: number; // NEVER added into operatingExpense!
  breakEvenOccupancyPercent: number | null;
  roiPercent: number | null;
  paybackMonths: number | null;
  isLossMaking: boolean;
}

export function computePropertyProfitability(
  state: UnifiedDatabaseState,
  buildingId: string
): PropertyProfitabilityReport | null {
  const bld = state.buildings.find((b) => b.id === buildingId);
  if (!bld) return null;
  const rooms = state.rooms.filter((r) => r.buildingId === buildingId);
  const roomIds = new Set(rooms.map((r) => r.id));
  const totalRooms = rooms.length;
  const occupiedRooms = rooms.filter((r) => r.status === 'OCCUPIED').length;
  const vacantRooms = rooms.filter((r) => r.status === 'AVAILABLE').length;
  const occupancyRate = totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 1000) / 10 : 0;
  const averageRentalRate =
    totalRooms > 0 ? Math.round(rooms.reduce((s, r) => s + r.baseRent, 0) / totalRooms) : 0;

  // Operating Revenue from non-deposit invoices of this building's rooms
  const bldInvoices = state.invoices.filter((inv) => roomIds.has(inv.roomId));
  const operatingRevenue = bldInvoices.reduce((s, inv) => s + inv.totalAmount, 0);
  const collectedRevenue = bldInvoices.reduce((s, inv) => s + inv.paidAmount, 0);

  // Exclude refundable tenant deposits completely
  const depositsExcluded = state.depositLedger
    .filter((d) => roomIds.has(d.roomId) && d.type === 'COLLECTED')
    .reduce((s, d) => s + Math.abs(d.amount), 0);

  // Operating Expenses vs CAPEX strictly separated (AP022/AP023 are CAPEX!)
  const bldPayables = (state.payables || []).filter(
    (p) => p.buildingId === buildingId && p.paymentStatus !== 'CANCELLED'
  );
  const isCapexCategory = (code: PayableCategoryCode) => code === 'AP022' || code === 'AP023';
  const operatingExpense = bldPayables
    .filter((p) => !isCapexCategory(p.categoryCode))
    .reduce((s, p) => s + p.originalAmount, 0);
  const capexFromPayables = bldPayables
    .filter((p) => isCapexCategory(p.categoryCode))
    .reduce((s, p) => s + p.originalAmount, 0);
  const capexFromProjects = (state.renovationProjects || [])
    .filter((rp) => rp.buildingId === buildingId)
    .reduce((s, rp) => s + rp.actualCost, 0);
  const capexSeparate = capexFromPayables + capexFromProjects;

  const operatingResult = operatingRevenue - operatingExpense;
  const operatingMarginPercent =
    operatingRevenue > 0 ? Math.round((operatingResult / operatingRevenue) * 1000) / 10 : null;
  const revpar = totalRooms > 0 ? Math.round(operatingRevenue / totalRooms) : 0;
  const vacancyOpportunityCost = Math.round(vacantRooms * averageRentalRate);

  const potentialMonthlyRevenue = rooms.reduce((s, r) => s + r.baseRent, 0);
  const breakEvenOccupancyPercent =
    potentialMonthlyRevenue > 0
      ? Math.round((operatingExpense / potentialMonthlyRevenue) * 1000) / 10
      : null;

  const roiPercent =
    capexSeparate > 0 ? Math.round(((operatingResult * 12) / capexSeparate) * 1000) / 10 : null;
  const paybackMonths =
    capexSeparate > 0 && operatingResult > 0 ? Math.round((capexSeparate / operatingResult) * 10) / 10 : null;

  return {
    buildingId,
    buildingName: bld.name,
    totalRooms,
    occupiedRooms,
    occupancyRate,
    averageRentalRate,
    operatingRevenue,
    collectedRevenue,
    operatingExpense,
    capexSeparate,
    depositsExcluded,
    operatingResult,
    operatingMarginPercent,
    revpar,
    vacancyOpportunityCost,
    breakEvenOccupancyPercent,
    roiPercent,
    paybackMonths,
    isLossMaking: operatingResult < 0,
  };
}

/**
 * Pure break-even helper safely handling zero denominator.
 */
export function computeBreakEvenOccupancy(fixedAndOperatingCost: number, potentialRevenue: number): number | null {
  if (!Number.isFinite(potentialRevenue) || potentialRevenue <= 0) return null;
  return Math.round((Math.max(0, fixedAndOperatingCost) / potentialRevenue) * 1000) / 10;
}

export interface CashFlowScenarioResult {
  scenario: 'CONSERVATIVE' | 'BASE' | 'OPTIMISTIC';
  horizonDays: number;
  openingCash: number;
  expectedInflows: number;
  expectedOutflows: number;
  projectedClosingCash: number;
  hasNegativeCashAlert: boolean;
}

export function forecastCashFlow(
  state: UnifiedDatabaseState,
  horizonDays: number,
  scenario: CashFlowScenarioResult['scenario'] = 'BASE',
  options?: { organizationId?: string; openingCash?: number }
): CashFlowScenarioResult {
  const orgId = options?.organizationId;
  const openingCash = options?.openingCash ?? state.openingCashBalance ?? 250_000_000;
  const months = Math.max(0.25, horizonDays / 30);

  const multIn = scenario === 'CONSERVATIVE' ? 0.85 : scenario === 'OPTIMISTIC' ? 1.12 : 1.0;
  const multOut = scenario === 'CONSERVATIVE' ? 1.1 : scenario === 'OPTIMISTIC' ? 0.95 : 1.0;

  const activeContracts = state.contracts.filter(
    (c) => (!orgId || c.organizationId === orgId) && ['ACTIVE', 'EXPIRING_SOON'].includes(c.status)
  );
  const monthlyRentIn = activeContracts.reduce((s, c) => s + c.monthlyRent, 0);
  const openReceivables = state.invoices
    .filter((i) => (!orgId || i.organizationId === orgId) && i.status !== 'PAID')
    .reduce((s, i) => s + Math.max(0, i.totalAmount - i.paidAmount), 0);

  const expectedInflows = Math.round((openReceivables + monthlyRentIn * Math.max(0, months - 0.5)) * multIn);

  const openPayables = (state.payables || [])
    .filter((p) => (!orgId || p.organizationId === orgId) && p.paymentStatus !== 'PAID' && p.paymentStatus !== 'CANCELLED')
    .reduce((s, p) => s + p.outstandingAmount, 0);
  const monthlyRecurring = (state.recurringExpenses || [])
    .filter((r) => (!orgId || r.organizationId === orgId) && r.active)
    .reduce((s, r) => s + r.estimatedAmount, 0);
  const monthlyMasterLease = (state.masterLeases || [])
    .filter((m) => (!orgId || m.organizationId === orgId) && ['ACTIVE', 'EXPIRING_SOON'].includes(m.status))
    .reduce((s, m) => s + m.monthlyRent, 0);

  const expectedOutflows = Math.round(
    (openPayables + (monthlyRecurring + monthlyMasterLease) * Math.max(0, months - 0.5)) * multOut
  );

  const projectedClosingCash = openingCash + expectedInflows - expectedOutflows;
  return {
    scenario,
    horizonDays,
    openingCash,
    expectedInflows,
    expectedOutflows,
    projectedClosingCash,
    hasNegativeCashAlert: projectedClosingCash < 0,
  };
}

export function getCapexPaybackWarning(
  project: RenovationProject,
  remainingLeaseMonths: number | undefined
): string | null {
  if (!remainingLeaseMonths || project.expectedMonthlyUplift <= 0) return null;
  const paybackMonths = project.actualCost / project.expectedMonthlyUplift;
  if (paybackMonths > remainingLeaseMonths) {
    return `Thời gian hoàn vốn dự kiến (${paybackMonths.toFixed(1)} tháng) dài hơn thời hạn khai thác còn lại (${remainingLeaseMonths} tháng).`;
  }
  return null;
}
