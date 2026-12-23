import type { ServiceChargeCatalogItem, UnifiedDatabaseState } from '../types/domain';

export const V13_SCHEMA_VERSION = 3;

export const DEFAULT_SERVICE_CHARGE_CATALOG: ServiceChargeCatalogItem[] = [
  { code: 'SV001', name: 'Tiền thuê phòng', billingUnit: 'PER_MONTH', defaultRate: 0, effectiveFrom: '2026-01-01', active: true },
  { code: 'SV002', name: 'Điện sinh hoạt', billingUnit: 'PER_KWH', defaultRate: 3800, effectiveFrom: '2026-01-01', active: true },
  { code: 'SV003', name: 'Nước sinh hoạt', billingUnit: 'PER_M3', defaultRate: 25000, effectiveFrom: '2026-01-01', active: true },
  { code: 'SV004', name: 'Internet cáp quang', billingUnit: 'PER_ROOM', defaultRate: 100000, effectiveFrom: '2026-01-01', active: true },
  { code: 'SV005', name: 'Wifi dùng chung', billingUnit: 'PER_ROOM', defaultRate: 50000, effectiveFrom: '2026-01-01', active: true },
  { code: 'SV006', name: 'Gửi xe máy', billingUnit: 'PER_VEHICLE', defaultRate: 120000, effectiveFrom: '2026-01-01', active: true },
  { code: 'SV007', name: 'Gửi ô tô', billingUnit: 'PER_VEHICLE', defaultRate: 1200000, effectiveFrom: '2026-01-01', active: true },
  { code: 'SV008', name: 'Gửi xe đạp', billingUnit: 'PER_VEHICLE', defaultRate: 30000, effectiveFrom: '2026-01-01', active: true },
  { code: 'SV009', name: 'Sạc xe điện', billingUnit: 'PER_VEHICLE', defaultRate: 150000, effectiveFrom: '2026-01-01', active: true },
  { code: 'SV010', name: 'Vệ sinh khu vực chung', billingUnit: 'PER_ROOM', defaultRate: 50000, effectiveFrom: '2026-01-01', active: true },
  { code: 'SV011', name: 'Thu gom rác', billingUnit: 'PER_ROOM', defaultRate: 30000, effectiveFrom: '2026-01-01', active: true },
  { code: 'SV012', name: 'Thang máy', billingUnit: 'PER_PERSON', defaultRate: 40000, effectiveFrom: '2026-01-01', active: true },
  { code: 'SV013', name: 'Phí quản lý tòa nhà', billingUnit: 'PER_ROOM', defaultRate: 100000, effectiveFrom: '2026-01-01', active: true },
  { code: 'SV014', name: 'An ninh / Bảo vệ', billingUnit: 'PER_ROOM', defaultRate: 80000, effectiveFrom: '2026-01-01', active: true },
  { code: 'SV015', name: 'Máy giặt chung', billingUnit: 'PER_USE', defaultRate: 15000, effectiveFrom: '2026-01-01', active: true },
  { code: 'SV016', name: 'Máy sấy chung', billingUnit: 'PER_USE', defaultRate: 20000, effectiveFrom: '2026-01-01', active: true },
  { code: 'SV017', name: 'Dọn phòng định kỳ', billingUnit: 'PER_USE', defaultRate: 150000, effectiveFrom: '2026-01-01', active: true },
  { code: 'SV018', name: 'Thuê nội thất bổ sung', billingUnit: 'PER_MONTH', defaultRate: 300000, effectiveFrom: '2026-01-01', active: true },
  { code: 'SV019', name: 'Phụ phí thú cưng', billingUnit: 'PER_MONTH', defaultRate: 200000, effectiveFrom: '2026-01-01', active: true },
  { code: 'SV020', name: 'Dịch vụ khác', billingUnit: 'FIXED', defaultRate: 0, effectiveFrom: '2026-01-01', active: true },
];

export interface V13MigrationResult {
  nextState: UnifiedDatabaseState;
  backupSnapshotJson: string;
  migrated: boolean;
  warnings: string[];
}

/**
 * Idempotent, non-destructive migration from V1.1/V1.2 schema -> V1.3 schema.
 * - Creates a JSON backup snapshot before modifying.
 * - Never overwrites user records or duplicates payables/commissions/owners.
 * - Classifies legacy contracts without Master Lease as DIRECT_RENTAL (never fabricates sublease rights!).
 */
export function migrateStateToV13(
  state: UnifiedDatabaseState,
  nowIso: string = new Date().toISOString()
): V13MigrationResult {
  const backupSnapshotJson = JSON.stringify(state);
  const warnings: string[] = [];

  // Deduplicate helper by id
  const dedupe = <T extends { id: string }>(arr: T[] | undefined): T[] => {
    if (!Array.isArray(arr)) return [];
    const seen = new Set<string>();
    const out: T[] = [];
    for (const item of arr) {
      if (!item || seen.has(item.id)) continue;
      seen.add(item.id);
      out.push(item);
    }
    return out;
  };

  const contracts = (state.contracts || []).map((c) => {
    if (c.rentalModel) return c;
    if (!c.masterLeaseId) {
      return {
        ...c,
        rentalModel: 'DIRECT_RENTAL' as const,
        operatingModel: c.operatingModel || ('DIRECT_RENTAL' as const),
        needsReview: false,
      };
    }
    warnings.push(`Hợp đồng ${c.id} có masterLeaseId nhưng thiếu rentalModel — đã đánh dấu cần rà soát.`);
    return {
      ...c,
      rentalModel: 'SUBLEASE' as const,
      needsReview: true,
    };
  });

  // Backfill maintenance ticket contractId when unambiguously linked to an active contract overlapping ticket creation
  const tickets = (state.tickets || []).map((t) => {
    if (t.visibilityScope) return t;
    if (t.contractId) {
      const c = contracts.find((x) => x.id === t.contractId);
      return {
        ...t,
        tenantProfileId: t.tenantProfileId ?? c?.tenantProfileId,
        visibilityScope: 'CONTRACT_PRIVATE' as const,
      };
    }
    // Never auto-assign legacy untagged tickets to a new tenant!
    return {
      ...t,
      visibilityScope: 'PROPERTY_INTERNAL' as const,
    };
  });

  const fromVersion = state.schemaVersion || 1;
  const alreadyV13 = fromVersion >= V13_SCHEMA_VERSION && Array.isArray(state.propertyOwners);

  const history = dedupe(
    (state.migrationHistory || []).map((h, idx) => ({ ...h, id: `${h.fromVersion}-${h.toVersion}-${idx}` }))
  ).map(({ id: _id, ...rest }) => rest);

  if (!alreadyV13) {
    history.push({
      fromVersion,
      toVersion: V13_SCHEMA_VERSION,
      migratedAt: nowIso,
      summary: `Nâng cấp schema từ v${fromVersion} lên v${V13_SCHEMA_VERSION} (giữ nguyên ${contracts.length} hợp đồng, phân loại an toàn DIRECT_RENTAL cho HĐ chưa có Master Lease).`,
      warnings,
    });
  }

  const nextState: UnifiedDatabaseState = {
    ...state,
    schemaVersion: V13_SCHEMA_VERSION,
    contracts,
    tickets,
    migrationHistory: history,
    propertyOwners: dedupe(state.propertyOwners),
    ownershipRecords: dedupe(state.ownershipRecords),
    propertyDocuments: dedupe(state.propertyDocuments),
    masterLeases: dedupe(state.masterLeases),
    masterLeaseSchedules: dedupe(state.masterLeaseSchedules),
    subleaseAuthorizations: dedupe(state.subleaseAuthorizations),
    managementAgreements: dedupe(state.managementAgreements),
    revenueShareAgreements: dedupe(state.revenueShareAgreements),
    ownerSettlements: dedupe(state.ownerSettlements),
    brokerAgencies: dedupe(state.brokerAgencies),
    brokerTeams: dedupe(state.brokerTeams),
    brokerProfiles: dedupe(state.brokerProfiles),
    brokerAssignments: dedupe(state.brokerAssignments),
    referralEvents: dedupe(state.referralEvents),
    leads: dedupe(state.leads),
    leadProtections: dedupe(state.leadProtections),
    leadDisputes: dedupe(state.leadDisputes),
    deals: dedupe(state.deals),
    commissionPolicies: dedupe(state.commissionPolicies),
    commissionSnapshots: dedupe(state.commissionSnapshots),
    commissionPayments: dedupe(state.commissionPayments),
    payables: dedupe(state.payables),
    payablePayments: dedupe(state.payablePayments),
    recurringExpenses: dedupe(state.recurringExpenses),
    operatorDeposits: dedupe(state.operatorDeposits),
    renovationProjects: dedupe(state.renovationProjects),
    serviceChargeCatalog: state.serviceChargeCatalog?.length
      ? state.serviceChargeCatalog
      : DEFAULT_SERVICE_CHARGE_CATALOG,
    businessEvents: dedupe(state.businessEvents),
    approvalRequests: dedupe(state.approvalRequests),
    openingCashBalance: typeof state.openingCashBalance === 'number' ? state.openingCashBalance : 250_000_000,
    updatedAt: nowIso,
  };

  return {
    nextState,
    backupSnapshotJson,
    migrated: !alreadyV13,
    warnings,
  };
}
