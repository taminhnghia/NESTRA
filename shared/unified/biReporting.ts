import { getTable, resolvePeriodVN, type UnifiedMemoryStore } from './types';

export interface UnifiedBIReport {
  organizationId: string;
  period: string;
  totalRooms: number;
  occupiedRooms: number;
  vacantRooms: number;
  occupancyRatePercent: number;
  cashCollectionsVnd: number;
  recognizedRentRevenueVnd: number;
  receivablesVnd: number;
  overdueBalancesVnd: number;
  operatingExpensesVnd: number;
  netOperatingIncomeVnd: number;
  depositLiabilityHeldVnd: number;
  ownerLiabilitiesVnd: number;
  brokerCommissionLiabilitiesVnd: number;
  miniMartSalesVnd: number;
}

/**
 * Reconciled BI KPIs strictly excluding refundable deposits from revenue & NOI.
 */
export function computeUnifiedBIReport(
  store: UnifiedMemoryStore,
  organizationId: string,
  period: string = resolvePeriodVN()
): UnifiedBIReport {
  const rooms = getTable(store, 'rooms').filter((r) => r.organization_id === organizationId && !r.deleted_at);
  const occupiedRooms = rooms.filter((r) => r.occupancy_status === 'OCCUPIED').length;
  const vacantRooms = rooms.filter((r) => r.occupancy_status === 'AVAILABLE' || r.occupancy_status === 'AVAILABLE_SOON').length;
  const totalRooms = rooms.length;

  const payments = getTable(store, 'payments').filter(
    (p) => p.organization_id === organizationId && p.status === 'POSTED' && p.period === period
  );
  const cashCollectionsVnd = payments.reduce((sum, p) => sum + Number(p.amount_vnd || 0), 0);

  const invoices = getTable(store, 'invoices').filter((i) => i.organization_id === organizationId);
  const recognizedRentRevenueVnd = invoices
    .filter((i) => i.period === period)
    .reduce((sum, i) => sum + Number(i.total_vnd || 0) - Number(i.discount_vnd || 0), 0);

  const receivablesVnd = invoices
    .filter((i) => i.status === 'ISSUED' || i.status === 'PARTIALLY_PAID' || i.status === 'OVERDUE')
    .reduce((sum, i) => sum + Math.max(0, Number(i.total_vnd || 0) - Number(i.paid_vnd || 0)), 0);

  const overdueBalancesVnd = invoices
    .filter((i) => i.status === 'OVERDUE')
    .reduce((sum, i) => sum + Math.max(0, Number(i.total_vnd || 0) - Number(i.paid_vnd || 0)), 0);

  const operatingExpensesVnd = getTable(store, 'maintenance_tickets')
    .filter((t) => t.organization_id === organizationId)
    .reduce((sum, t) => sum + Number(t.cost_vnd || 0), 0);

  // Refundable deposits are strictly tracked as liabilities, NEVER added to revenue/NOI.
  const depositLiabilityHeldVnd = getTable(store, 'contracts')
    .filter((c) => c.organization_id === organizationId && c.status === 'ACTIVE')
    .reduce((sum, c) => sum + Number(c.deposit_vnd || 0), 0);

  const ownerLiabilitiesVnd = getTable(store, 'owner_settlements')
    .filter((s) => s.organization_id === organizationId && s.status !== 'PAID')
    .reduce((sum, s) => sum + Number(s.net_payable_vnd || 0), 0);

  const brokerCommissionLiabilitiesVnd = getTable(store, 'broker_commissions')
    .filter((b) => b.organization_id === organizationId && b.status !== 'PAID')
    .reduce((sum, b) => sum + Number(b.amount_vnd || 0), 0);

  const miniMartSalesVnd = getTable(store, 'minimart_orders')
    .filter((o) => o.organization_id === organizationId && o.status === 'FULFILLED')
    .reduce((sum, o) => sum + Number(o.total_vnd || 0), 0);

  return {
    organizationId,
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
    ownerLiabilitiesVnd,
    brokerCommissionLiabilitiesVnd,
    miniMartSalesVnd,
  };
}
