import type {
  Contract,
  DemoUser,
  DepositLedgerEntry,
  Occupancy,
  TenantProfile,
  UnifiedDatabaseState,
} from '../types/domain';
import { addNotification } from './notificationService';

function rangesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  return startA <= endB && startB <= endA;
}

export interface CreateContractInput {
  roomId: string;
  tenantName: string;
  tenantPhone: string;
  tenantEmail?: string;
  monthlyRent: number;
  depositAmount: number;
  startDate: string;
  endDate: string;
  note?: string;
}

export function createAndActivateContract(
  state: UnifiedDatabaseState,
  input: CreateContractInput,
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; contract: Contract } | { ok: false; error: string } {
  const room = state.rooms.find((r) => r.id === input.roomId);
  if (!room) return { ok: false, error: 'Không tìm thấy phòng.' };
  const bld = state.buildings.find((b) => b.id === room.buildingId);
  if (!bld) return { ok: false, error: 'Không tìm thấy tòa nhà.' };

  if (!input.tenantName.trim() || !input.tenantPhone.trim()) {
    return { ok: false, error: 'Vui lòng nhập tên và số điện thoại người thuê.' };
  }
  if (!input.startDate || !input.endDate || input.endDate <= input.startDate) {
    return { ok: false, error: 'Ngày kết thúc hợp đồng phải sau ngày bắt đầu.' };
  }
  if (!Number.isFinite(input.monthlyRent) || input.monthlyRent < 300_000) {
    return { ok: false, error: 'Giá thuê hợp đồng không hợp lệ.' };
  }

  // Prevent overlapping active contracts on the same room
  const conflicting = state.contracts.find(
    (c) =>
      c.roomId === room.id &&
      (c.status === 'ACTIVE' || c.status === 'EXPIRING_SOON') &&
      rangesOverlap(c.startDate, c.endDate, input.startDate, input.endDate)
  );
  if (conflicting) {
    return {
      ok: false,
      error: `Phòng ${room.code} đã có hợp đồng hiệu lực (${conflicting.startDate} → ${conflicting.endDate}) bị trùng thời gian với hợp đồng mới.`,
    };
  }

  const ts = Date.now();
  const tenantProfile: TenantProfile = {
    id: `ten-${ts}`,
    fullName: input.tenantName.trim(),
    phone: input.tenantPhone.trim(),
    email: input.tenantEmail?.trim() || `${ts}@tenant.nestra.demo`,
    idNumberMasked: '07909****000',
    createdAt: nowIso,
  };

  const contractId = `ctr-${ts}`;
  const cleanDeposit = Math.max(0, Math.round(input.depositAmount || 0));
  const contract: Contract = {
    id: contractId,
    organizationId: room.organizationId,
    buildingId: bld.id,
    roomId: room.id,
    tenantProfileId: tenantProfile.id,
    roomCode: room.code,
    buildingName: bld.name,
    tenantName: tenantProfile.fullName,
    tenantPhone: tenantProfile.phone,
    monthlyRent: Math.round(input.monthlyRent),
    depositRequired: cleanDeposit,
    depositHeld: cleanDeposit,
    startDate: input.startDate,
    endDate: input.endDate,
    status: 'ACTIVE',
    inviteCode: `NESTRA-${room.code.replace(/[^A-Z0-9]/g, '')}-${String(ts).slice(-4)}`,
    note: input.note?.trim(),
    signedMode: 'DEMO_DRAFT',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const occupancy: Occupancy = {
    id: `occ-${ts}`,
    organizationId: room.organizationId,
    roomId: room.id,
    tenantProfileId: tenantProfile.id,
    contractId,
    moveInDate: input.startDate,
    status: 'ACTIVE',
    createdAt: nowIso,
  };

  const depositEntry: DepositLedgerEntry = {
    id: `dep-${ts}`,
    organizationId: room.organizationId,
    contractId,
    roomId: room.id,
    tenantProfileId: tenantProfile.id,
    type: 'COLLECTED',
    amount: cleanDeposit,
    note: `Nhận tiền cọc hợp đồng ${room.code} (tách riêng khỏi doanh thu)`,
    createdAt: nowIso,
  };

  let nextState: UnifiedDatabaseState = {
    ...state,
    tenantProfiles: [tenantProfile, ...state.tenantProfiles],
    contracts: [contract, ...state.contracts],
    occupancies: [occupancy, ...state.occupancies],
    depositLedger: cleanDeposit > 0 ? [depositEntry, ...state.depositLedger] : state.depositLedger,
    rooms: state.rooms.map((r) =>
      r.id === room.id ? { ...r, status: 'OCCUPIED', updatedAt: nowIso } : r
    ),
    roomStatusHistory: [
      {
        id: `rsh-${ts}`,
        roomId: room.id,
        organizationId: room.organizationId,
        fromStatus: room.status,
        toStatus: 'OCCUPIED',
        reason: `Kích hoạt hợp đồng cho ${tenantProfile.fullName}`,
        changedByUserId: actor.id,
        changedAt: nowIso,
      },
      ...state.roomStatusHistory,
    ],
    auditLogs: [
      {
        id: `aud-ctr-${ts}`,
        organizationId: room.organizationId,
        actorUserId: actor.id,
        actorName: actor.fullName,
        action: 'CONTRACT_ACTIVATED',
        entityType: 'CONTRACT',
        entityId: contractId,
        summary: `Kích hoạt hợp đồng phòng ${room.code} cho ${tenantProfile.fullName} (Mã mời: ${contract.inviteCode}).`,
        createdAt: nowIso,
      },
      ...state.auditLogs,
    ],
    updatedAt: nowIso,
  };

  nextState = addNotification(
    nextState,
    {
      recipientUserId: actor.id,
      organizationId: room.organizationId,
      title: `Hợp đồng phòng ${room.code} đã kích hoạt`,
      message: `Mã mời cư dân: ${contract.inviteCode}. Phòng đã tự động chuyển sang Đang thuê.`,
      type: 'CONTRACT',
      linkPath: '/host',
    },
    nowIso
  );

  return { ok: true, nextState, contract };
}

export function renewContract(
  state: UnifiedDatabaseState,
  contractId: string,
  newEndDate: string,
  newMonthlyRent: number | undefined,
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const target = state.contracts.find((c) => c.id === contractId);
  if (!target) return { ok: false, error: 'Không tìm thấy hợp đồng.' };
  if (newEndDate <= target.endDate) {
    return { ok: false, error: 'Ngày kết thúc gia hạn phải lớn hơn ngày kết thúc hiện tại.' };
  }

  const nextRent =
    newMonthlyRent !== undefined && Number.isFinite(newMonthlyRent) && newMonthlyRent >= 300_000
      ? Math.round(newMonthlyRent)
      : target.monthlyRent;

  return {
    ok: true,
    nextState: {
      ...state,
      contracts: state.contracts.map((c) =>
        c.id === contractId
          ? { ...c, endDate: newEndDate, monthlyRent: nextRent, status: 'ACTIVE', updatedAt: nowIso }
          : c
      ),
      auditLogs: [
        {
          id: `aud-ren-${Date.now()}`,
          organizationId: target.organizationId,
          actorUserId: actor.id,
          actorName: actor.fullName,
          action: 'CONTRACT_RENEWED',
          entityType: 'CONTRACT',
          entityId: contractId,
          summary: `Gia hạn hợp đồng phòng ${target.roomCode} đến ${newEndDate}.`,
          createdAt: nowIso,
        },
        ...state.auditLogs,
      ],
      updatedAt: nowIso,
    },
  };
}

export function terminateAndSettleContract(
  state: UnifiedDatabaseState,
  contractId: string,
  deductionAmount: number,
  reason: string,
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; refundedAmount: number } | { ok: false; error: string } {
  const target = state.contracts.find((c) => c.id === contractId);
  if (!target) return { ok: false, error: 'Không tìm thấy hợp đồng.' };
  if (target.status === 'TERMINATED') {
    return { ok: false, error: 'Hợp đồng này đã được thanh lý trước đó.' };
  }

  const safeDeduction = Math.max(0, Math.min(target.depositHeld, Math.round(deductionAmount || 0)));
  const refundedAmount = Math.max(0, target.depositHeld - safeDeduction);
  const ts = Date.now();
  const newDepositEntries: DepositLedgerEntry[] = [];

  if (safeDeduction > 0) {
    newDepositEntries.push({
      id: `dep-ded-${ts}`,
      organizationId: target.organizationId,
      contractId: target.id,
      roomId: target.roomId,
      tenantProfileId: target.tenantProfileId,
      type: 'DEDUCTION',
      amount: -safeDeduction,
      note: `Khấu trừ khi thanh lý phòng ${target.roomCode}: ${reason || 'Chi phí hoàn trả'}`,
      createdAt: nowIso,
    });
  }
  if (refundedAmount > 0) {
    newDepositEntries.push({
      id: `dep-ref-${ts}`,
      organizationId: target.organizationId,
      contractId: target.id,
      roomId: target.roomId,
      tenantProfileId: target.tenantProfileId,
      type: 'REFUNDED',
      amount: -refundedAmount,
      note: `Hoàn cọc cho ${target.tenantName} (Demo)`,
      createdAt: nowIso,
    });
  }

  const moveOutDate = nowIso.split('T')[0];

  return {
    ok: true,
    refundedAmount,
    nextState: {
      ...state,
      contracts: state.contracts.map((c) =>
        c.id === contractId
          ? { ...c, status: 'TERMINATED', depositHeld: 0, updatedAt: nowIso }
          : c
      ),
      occupancies: state.occupancies.map((o) =>
        o.contractId === contractId ? { ...o, status: 'ENDED', moveOutDate } : o
      ),
      depositLedger: [...newDepositEntries, ...state.depositLedger],
      rooms: state.rooms.map((r) =>
        r.id === target.roomId
          ? { ...r, status: 'AVAILABLE', lastConfirmedAt: nowIso, updatedAt: nowIso }
          : r
      ),
      roomStatusHistory: [
        {
          id: `rsh-term-${ts}`,
          roomId: target.roomId,
          organizationId: target.organizationId,
          fromStatus: 'OCCUPIED',
          toStatus: 'AVAILABLE',
          reason: `Thanh lý hợp đồng ${target.roomCode} (${target.tenantName})`,
          changedByUserId: actor.id,
          changedAt: nowIso,
        },
        ...state.roomStatusHistory,
      ],
      auditLogs: [
        {
          id: `aud-term-${ts}`,
          organizationId: target.organizationId,
          actorUserId: actor.id,
          actorName: actor.fullName,
          action: 'CONTRACT_TERMINATED',
          entityType: 'CONTRACT',
          entityId: contractId,
          summary: `Thanh lý hợp đồng ${target.roomCode}. Khấu trừ cọc: ${safeDeduction.toLocaleString('vi-VN')} đ, hoàn trả: ${refundedAmount.toLocaleString('vi-VN')} đ.`,
          createdAt: nowIso,
        },
        ...state.auditLogs,
      ],
      updatedAt: nowIso,
    },
  };
}
