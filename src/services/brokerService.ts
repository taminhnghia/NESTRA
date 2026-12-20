import type {
  BrokerProfile,
  DemoUser,
  Lead,
  LeadDispute,
  LeadProtection,
  LeadStatus,
  PropertyBuilding,
  RentalDeal,
  Room,
  UnifiedDatabaseState,
  ViewingResult,
  CheckInMethod,
} from '../types/domain';
import { hasRole } from './authService';

function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function maskPhoneNumber(phone: string): string {
  const digits = normalizePhone(phone);
  if (digits.length < 7) return '***';
  return `${digits.slice(0, 3)}****${digits.slice(-3)}`;
}

export function buildReferralUrl(path: string, brokerCode: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  const sep = clean.includes('?') ? '&' : '?';
  return `${clean}${sep}ref=${encodeURIComponent(brokerCode)}`;
}

export function resolveBrokerProfileForUser(
  state: UnifiedDatabaseState,
  user: DemoUser | null
): BrokerProfile | null {
  if (!user) return null;
  return (
    (state.brokerProfiles || []).find((b) => b.userId === user.id || (user.brokerId && b.id === user.brokerId)) ||
    null
  );
}

/**
 * Broker Inventory strict scoping:
 * Brokers ONLY see rooms explicitly assigned to them or their agency!
 * Never reveals owner financial agreements, master lease rent, or operator margin.
 */
export function getAuthorizedBrokerRooms(
  state: UnifiedDatabaseState,
  broker: BrokerProfile
): Array<{ room: Room; building: PropertyBuilding; policyId?: string }> {
  const assignments = (state.brokerAssignments || []).filter(
    (a) =>
      a.active &&
      a.organizationId === broker.organizationId &&
      (a.brokerId === broker.id || (broker.agencyId && a.agencyId === broker.agencyId))
  );
  const result: Array<{ room: Room; building: PropertyBuilding; policyId?: string }> = [];
  const seenRoomIds = new Set<string>();

  for (const asg of assignments) {
    const bld = state.buildings.find((b) => b.id === asg.buildingId);
    if (!bld) continue;
    const rooms = state.rooms.filter(
      (r) =>
        r.buildingId === asg.buildingId &&
        (!asg.roomIds || asg.roomIds.length === 0 || asg.roomIds.includes(r.id))
    );
    for (const room of rooms) {
      if (seenRoomIds.has(room.id)) continue;
      seenRoomIds.add(room.id);
      result.push({ room, building: bld, policyId: asg.commissionPolicyId });
    }
  }
  return result;
}

export interface RegisterLeadInput {
  organizationId: string;
  fullName: string;
  phone: string;
  email?: string;
  source: Lead['source'];
  brokerId?: string;
  referralCode?: string;
  preferredCity: string;
  preferredDistrict?: string;
  maxRentBudget: number;
  maxTotalBudget?: number;
  occupants?: number;
  moveInDate?: string;
  category?: string;
  requiredNotes?: string;
  protectionDays?: number;
  buildingId?: string;
  roomId?: string;
}

/**
 * Registers a lead with active duplicate protection:
 * - Never silently overwrites an existing broker's protected lead!
 * - Never exposes full phone/PII of rival broker's lead when warning of conflict.
 */
export function registerLeadWithProtection(
  state: UnifiedDatabaseState,
  input: RegisterLeadInput,
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
):
  | { ok: true; nextState: UnifiedDatabaseState; lead: Lead; protection?: LeadProtection }
  | { ok: false; error: string; duplicateDetected?: boolean; existingLeadId?: string; maskedPhoneHint?: string } {
  const cleanPhone = normalizePhone(input.phone);
  if (!input.fullName.trim() || cleanPhone.length < 9) {
    return { ok: false, error: 'Vui lòng nhập họ tên khách hàng và số điện thoại hợp lệ.' };
  }

  // Check active protected duplicate in same org
  const existing = (state.leads || []).find(
    (l) =>
      l.organizationId === input.organizationId &&
      normalizePhone(l.phone) === cleanPhone &&
      l.status !== 'LOST' &&
      l.status !== 'ARCHIVED'
  );
  if (existing) {
    const activeProt = (state.leadProtections || []).find(
      (p) =>
        p.leadId === existing.id &&
        p.status === 'PROTECTED' &&
        p.protectionEnd >= nowIso.slice(0, 10)
    );
    if (activeProt && (!input.brokerId || activeProt.brokerId !== input.brokerId)) {
      return {
        ok: false,
        duplicateDetected: true,
        existingLeadId: existing.id,
        maskedPhoneHint: maskPhoneNumber(existing.phone),
        error: `Khách hàng có khả năng trùng (${maskPhoneNumber(existing.phone)}) đang được bảo lưu bởi môi giới khác đến ${activeProt.protectionEnd}. Bạn có thể gửi yêu cầu xác minh tại Trung tâm Tranh chấp.`,
      };
    }
    return {
      ok: false,
      duplicateDetected: true,
      existingLeadId: existing.id,
      maskedPhoneHint: maskPhoneNumber(existing.phone),
      error: `Khách hàng (${maskPhoneNumber(existing.phone)}) đã tồn tại trong CRM.`,
    };
  }

  const protectionDays = Math.max(0, input.protectionDays ?? 7);
  const startStr = nowIso.slice(0, 10);
  const endDate = new Date(new Date(nowIso).getTime() + protectionDays * 86_400_000)
    .toISOString()
    .slice(0, 10);

  const leadId = `lead-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const lead: Lead = {
    id: leadId,
    leadCode: `LD-${String((state.leads || []).length + 1).padStart(4, '0')}`,
    organizationId: input.organizationId,
    fullName: input.fullName.trim(),
    phone: input.phone.trim(),
    email: input.email?.trim(),
    source: input.source,
    brokerId: input.brokerId,
    referralCode: input.referralCode,
    assignedStaffUserId: actor.id,
    preferredCity: input.preferredCity || 'TP. Hồ Chí Minh',
    preferredDistrict: input.preferredDistrict,
    maxRentBudget: Math.max(0, Math.round(input.maxRentBudget || 0)),
    maxTotalBudget: input.maxTotalBudget ? Math.round(input.maxTotalBudget) : undefined,
    occupants: Math.max(1, input.occupants || 1),
    moveInDate: input.moveInDate,
    category: input.category,
    requiredNotes: input.requiredNotes,
    matchedListingIds: [],
    status: 'NEW',
    protectionDays,
    protectionEnd: input.brokerId ? endDate : undefined,
    consentDemo: true,
    activities: [
      {
        id: `act-${Date.now()}`,
        at: nowIso,
        actorName: actor.fullName,
        summary: `Đăng ký khách hàng mới (${input.source}).`,
      },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  let protection: LeadProtection | undefined;
  if (input.brokerId && protectionDays > 0) {
    protection = {
      id: `lprot-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      leadId: lead.id,
      organizationId: input.organizationId,
      brokerId: input.brokerId,
      buildingId: input.buildingId,
      roomId: input.roomId,
      attributionSource: input.referralCode ? 'REFERRAL_LINK' : 'FIRST_VALID_REGISTRATION',
      protectionStart: startStr,
      protectionEnd: endDate,
      status: 'PROTECTED',
      evidenceNote: `Ghi nhận bởi ${actor.fullName} lúc ${nowIso}.`,
    };
  }

  return {
    ok: true,
    lead,
    protection,
    nextState: {
      ...state,
      leads: [lead, ...(state.leads || [])],
      leadProtections: protection ? [protection, ...(state.leadProtections || [])] : state.leadProtections || [],
      businessEvents: [
        {
          id: `evt-lead-${Date.now()}`,
          eventType: 'lead.registered',
          organizationId: lead.organizationId,
          entityType: 'LEAD',
          entityId: lead.id,
          payloadSummary: `Đăng ký khách hàng ${lead.leadCode}${input.brokerId ? ` (bảo lưu đến ${endDate})` : ''}.`,
          createdAt: nowIso,
        },
        ...(state.businessEvents || []),
      ],
      updatedAt: nowIso,
    },
  };
}

export function expireOutdatedLeadProtections(
  state: UnifiedDatabaseState,
  nowIso: string = new Date().toISOString()
): { nextState: UnifiedDatabaseState; expiredCount: number } {
  const today = nowIso.slice(0, 10);
  let expiredCount = 0;
  const nextProts = (state.leadProtections || []).map((p) => {
    if (p.status === 'PROTECTED' && p.protectionEnd < today) {
      expiredCount += 1;
      return { ...p, status: 'EXPIRED' as const };
    }
    return p;
  });
  return {
    nextState: { ...state, leadProtections: nextProts, updatedAt: nowIso },
    expiredCount,
  };
}

export function updateLeadStatus(
  state: UnifiedDatabaseState,
  leadId: string,
  status: LeadStatus,
  actor: DemoUser,
  note?: string,
  nowIso: string = new Date().toISOString()
): UnifiedDatabaseState {
  return {
    ...state,
    leads: (state.leads || []).map((l) =>
      l.id === leadId
        ? {
            ...l,
            status,
            lostReason: status === 'LOST' ? note || l.lostReason : l.lostReason,
            activities: [
              {
                id: `act-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                at: nowIso,
                actorName: actor.fullName,
                summary: `Chuyển trạng thái sang ${status}${note ? `: ${note}` : ''}.`,
              },
              ...l.activities,
            ],
            updatedAt: nowIso,
          }
        : l
    ),
    updatedAt: nowIso,
  };
}

export function openLeadDispute(
  state: UnifiedDatabaseState,
  input: { leadId: string; claimingBrokerId: string; reason: string; evidenceNote: string },
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; dispute: LeadDispute } | { ok: false; error: string } {
  const lead = (state.leads || []).find((l) => l.id === input.leadId);
  if (!lead) return { ok: false, error: 'Không tìm thấy hồ sơ khách hàng.' };
  const dispute: LeadDispute = {
    id: `disp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    organizationId: lead.organizationId,
    leadId: lead.id,
    maskedPhoneHint: maskPhoneNumber(lead.phone),
    currentBrokerId: lead.brokerId || 'direct',
    claimingBrokerId: input.claimingBrokerId,
    reason: input.reason.trim(),
    evidenceNote: input.evidenceNote.trim(),
    status: 'OPEN',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  return {
    ok: true,
    dispute,
    nextState: {
      ...state,
      leadDisputes: [dispute, ...(state.leadDisputes || [])],
      leadProtections: (state.leadProtections || []).map((p) =>
        p.leadId === lead.id && p.status === 'PROTECTED' ? { ...p, status: 'DISPUTED' } : p
      ),
      leads: (state.leads || []).map((l) =>
        l.id === lead.id
          ? {
              ...l,
              activities: [
                {
                  id: `act-d-${Date.now()}`,
                  at: nowIso,
                  actorName: actor.fullName,
                  summary: `Mở tranh chấp nguồn khách (${dispute.id}). Giữ nguyên lịch sử bảo lưu.`,
                },
                ...l.activities,
              ],
            }
          : l
      ),
      updatedAt: nowIso,
    },
  };
}

export function resolveLeadDispute(
  state: UnifiedDatabaseState,
  disputeId: string,
  decision: 'KEEP_CURRENT' | 'TRANSFER_TO_CLAIMANT' | 'REJECT',
  resolutionNote: string,
  actor: DemoUser,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  if (!hasRole(actor, ['rental_operator', 'landlord', 'property_manager', 'org_admin', 'admin', 'super_admin'])) {
    return { ok: false, error: 'Chỉ quản lý mới có quyền xử lý tranh chấp nguồn khách.' };
  }
  const dispute = (state.leadDisputes || []).find((d) => d.id === disputeId);
  if (!dispute) return { ok: false, error: 'Không tìm thấy tranh chấp.' };

  const nextStatus = decision === 'REJECT' ? 'REJECTED' : 'RESOLVED';
  const nextProts = (state.leadProtections || []).map((p) => {
    if (p.leadId !== dispute.leadId) return p;
    if (decision === 'TRANSFER_TO_CLAIMANT') {
      return { ...p, status: 'TRANSFERRED' as const, evidenceNote: `${p.evidenceNote} | Đã chuyển giao: ${resolutionNote}` };
    }
    return { ...p, status: 'PROTECTED' as const };
  });

  const nextLeads = (state.leads || []).map((l) => {
    if (l.id !== dispute.leadId) return l;
    return {
      ...l,
      brokerId: decision === 'TRANSFER_TO_CLAIMANT' ? dispute.claimingBrokerId : l.brokerId,
      activities: [
        {
          id: `act-dr-${Date.now()}`,
          at: nowIso,
          actorName: actor.fullName,
          summary: `Xử lý tranh chấp ${disputeId}: ${decision} — ${resolutionNote}`,
        },
        ...l.activities,
      ],
      updatedAt: nowIso,
    };
  });

  return {
    ok: true,
    nextState: {
      ...state,
      leadDisputes: (state.leadDisputes || []).map((d) =>
        d.id === disputeId
          ? { ...d, status: nextStatus, resolutionNote, resolvedBy: actor.id, updatedAt: nowIso }
          : d
      ),
      leadProtections: nextProts,
      leads: nextLeads,
      updatedAt: nowIso,
    },
  };
}

export function checkInBrokerViewing(
  state: UnifiedDatabaseState,
  appointmentId: string,
  method: CheckInMethod,
  result: ViewingResult,
  feedback: string,
  nowIso: string = new Date().toISOString()
): UnifiedDatabaseState {
  return {
    ...state,
    appointments: state.appointments.map((a) =>
      a.id === appointmentId
        ? {
            ...a,
            checkInMethod: method,
            actualArrivalAt: a.actualArrivalAt || nowIso,
            actualCompletedAt: nowIso,
            viewingResult: result,
            customerFeedback: feedback,
            updatedAt: nowIso,
          }
        : a
    ),
    updatedAt: nowIso,
  };
}

export function createRentalDeal(
  state: UnifiedDatabaseState,
  input: {
    organizationId: string;
    leadId: string;
    brokerId?: string;
    buildingId: string;
    roomId: string;
    listingId?: string;
    appointmentId?: string;
    contractId?: string;
    monthlyRent: number;
    contractMonths: number;
    vacancyDaysAtDeal?: number;
  },
  nowIso: string = new Date().toISOString()
): { nextState: UnifiedDatabaseState; deal: RentalDeal } {
  const broker = input.brokerId
    ? (state.brokerProfiles || []).find((b) => b.id === input.brokerId)
    : undefined;
  const deal: RentalDeal = {
    id: `deal-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    dealCode: `DL-${String((state.deals || []).length + 1).padStart(4, '0')}`,
    organizationId: input.organizationId,
    leadId: input.leadId,
    brokerId: input.brokerId,
    agencyId: broker?.agencyId,
    buildingId: input.buildingId,
    roomId: input.roomId,
    listingId: input.listingId,
    appointmentId: input.appointmentId,
    contractId: input.contractId,
    monthlyRent: Math.round(input.monthlyRent),
    contractMonths: Math.max(1, input.contractMonths),
    firstMonthPaid: false,
    depositPaid: false,
    vacancyDaysAtDeal: Math.max(0, input.vacancyDaysAtDeal ?? 0),
    status: input.contractId ? 'CONTRACT_SIGNED' : 'OPEN',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  return {
    deal,
    nextState: {
      ...state,
      deals: [deal, ...(state.deals || [])],
      updatedAt: nowIso,
    },
  };
}
