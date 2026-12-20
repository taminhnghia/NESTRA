import type {
  Contract,
  DemoUser,
  Invoice,
  MaintenanceTicket,
  MeterReading,
  Occupancy,
  Room,
  TenantProfile,
  UnifiedDatabaseState,
} from '../types/domain';

export interface TenantPortalScope {
  tenantProfile: TenantProfile | null;
  activeOccupancies: Occupancy[];
  contracts: Contract[];
  selectedContract: Contract | null;
  room: Room | null;
  invoices: Invoice[];
  tickets: MaintenanceTicket[];
  meterReadings: MeterReading[];
}

/**
 * Strictly derives tenant portal data from:
 * currentUser -> tenantProfile -> activeOccupancy -> contract -> room
 * Never falls back to hardcoded "P.302" or db.contracts[0].
 */
export function resolveTenantPortalScope(
  state: UnifiedDatabaseState,
  user: DemoUser | null,
  preferredContractId?: string
): TenantPortalScope {
  if (!user) {
    return {
      tenantProfile: null,
      activeOccupancies: [],
      contracts: [],
      selectedContract: null,
      room: null,
      invoices: [],
      tickets: [],
      meterReadings: [],
    };
  }

  const tenantProfile = state.tenantProfiles.find((tp) => tp.userId === user.id) || null;
  if (!tenantProfile) {
    return {
      tenantProfile: null,
      activeOccupancies: [],
      contracts: [],
      selectedContract: null,
      room: null,
      invoices: [],
      tickets: [],
      meterReadings: [],
    };
  }

  const activeOccupancies = state.occupancies.filter(
    (occ) => occ.tenantProfileId === tenantProfile.id && occ.status === 'ACTIVE'
  );
  const activeContractIds = new Set(activeOccupancies.map((o) => o.contractId));
  const contracts = state.contracts.filter(
    (c) => c.tenantProfileId === tenantProfile.id || activeContractIds.has(c.id)
  );

  const selectedContract =
    (preferredContractId ? contracts.find((c) => c.id === preferredContractId) : undefined) ||
    contracts.find((c) => c.status === 'ACTIVE' || c.status === 'EXPIRING_SOON') ||
    contracts[0] ||
    null;

  if (!selectedContract) {
    return {
      tenantProfile,
      activeOccupancies,
      contracts: [],
      selectedContract: null,
      room: null,
      invoices: [],
      tickets: [],
      meterReadings: [],
    };
  }

  const room = state.rooms.find((r) => r.id === selectedContract.roomId) || null;
  const selectedOccupancyIds = new Set(
    state.occupancies
      .filter(
        (o) =>
          o.contractId === selectedContract.id &&
          o.tenantProfileId === tenantProfile.id &&
          o.organizationId === selectedContract.organizationId
      )
      .map((o) => o.id)
  );

  const invoices = state.invoices
    .filter(
      (inv) =>
        inv.organizationId === selectedContract.organizationId &&
        inv.contractId === selectedContract.id &&
        inv.tenantProfileId === selectedContract.tenantProfileId
    )
    .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));

  // P0.01 — Strict tenant isolation: never filter solely by roomId!
  const tickets = state.tickets
    .filter((t) => {
      if (t.organizationId !== selectedContract.organizationId) return false;
      const scope = t.visibilityScope;
      // Management/owner-only property tickets are never exposed to tenants
      if (scope === 'PROPERTY_INTERNAL') return false;
      // Building-wide public incident notices for the same building
      if (scope === 'BUILDING_PUBLIC' && room) {
        const tRoom = state.rooms.find((r) => r.id === t.roomId);
        return tRoom?.buildingId === room.buildingId;
      }
      // Room-wide non-private notice within same occupancy/contract
      if (scope === 'ROOM_NOTICE' && t.roomId === selectedContract.roomId) {
        if (t.contractId) return t.contractId === selectedContract.id;
        return t.createdAt >= selectedContract.startDate;
      }
      // Explicitly scoped by contractId (preferred)
      if (t.contractId) {
        return t.contractId === selectedContract.id;
      }
      // Explicitly scoped by occupancyId
      if (t.occupancyId && selectedOccupancyIds.has(t.occupancyId)) {
        return true;
      }
      // Explicitly scoped by tenantProfileId
      if (t.tenantProfileId) {
        return t.tenantProfileId === tenantProfile.id;
      }
      // Explicitly scoped by reporterUserId matching this tenant user
      if (t.reporterUserId && t.reporterUserId === user.id) {
        return t.roomId === selectedContract.roomId;
      }
      // Legacy tickets missing contractId/tenantProfileId/occupancyId/reporterUserId:
      // Hide from tenant by default to prevent exposing previous tenant's private data.
      return false;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  // Scope meter readings to same org and contract period (never expose pre-contract readings with previous tenant details)
  const meterReadings = state.meterReadings
    .filter((mr) => {
      if (mr.organizationId !== selectedContract.organizationId) return false;
      if (mr.roomId !== selectedContract.roomId) return false;
      if (mr.contractId) return mr.contractId === selectedContract.id;
      const readingDate = mr.recordedAt.slice(0, 10);
      return readingDate >= selectedContract.startDate && readingDate <= selectedContract.endDate;
    })
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));

  return {
    tenantProfile,
    activeOccupancies,
    contracts,
    selectedContract,
    room,
    invoices,
    tickets,
    meterReadings,
  };
}

/**
 * Lets a newly registered tenant account link itself to an existing contract via invite code.
 */
export function claimContractByInviteCode(
  state: UnifiedDatabaseState,
  user: DemoUser,
  rawCode: string,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; contract: Contract } | { ok: false; error: string } {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { ok: false, error: 'Vui lòng nhập mã mời hợp đồng.' };
  }
  const contract = state.contracts.find((c) => c.inviteCode.toUpperCase() === code);
  if (!contract) {
    return { ok: false, error: `Không tìm thấy hợp đồng với mã mời "${code}".` };
  }
  if (contract.status === 'TERMINATED' || contract.status === 'EXPIRED') {
    return { ok: false, error: 'Hợp đồng này đã kết thúc, không thể liên kết.' };
  }

  const existingProfile = state.tenantProfiles.find((tp) => tp.id === contract.tenantProfileId);
  if (!existingProfile) {
    return { ok: false, error: 'Không tìm thấy hồ sơ người thuê của hợp đồng.' };
  }
  if (existingProfile.userId && existingProfile.userId !== user.id) {
    return { ok: false, error: 'Hợp đồng này đã được liên kết với một tài khoản khác.' };
  }

  return {
    ok: true,
    contract,
    nextState: {
      ...state,
      tenantProfiles: state.tenantProfiles.map((tp) =>
        tp.id === existingProfile.id ? { ...tp, userId: user.id } : tp
      ),
      users: state.users.map((u) =>
        u.id === user.id && !u.organizationIds.includes(contract.organizationId)
          ? { ...u, organizationIds: [...u.organizationIds, contract.organizationId] }
          : u
      ),
      auditLogs: [
        {
          id: `aud-inv-${Date.now()}`,
          organizationId: contract.organizationId,
          actorUserId: user.id,
          actorName: user.fullName,
          action: 'TENANT_INVITE_CLAIMED',
          entityType: 'CONTRACT',
          entityId: contract.id,
          summary: `${user.fullName} liên kết vào hợp đồng phòng ${contract.roomCode} bằng mã mời ${code}.`,
          createdAt: nowIso,
        },
        ...state.auditLogs,
      ],
      updatedAt: nowIso,
    },
  };
}
