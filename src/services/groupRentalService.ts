import type {
  CorporateHousingRequest,
  CorporateRoomQuote,
  GroupExpensePlan,
  GroupMember,
  GroupVoteChoice,
  RentalSearchGroup,
  UnifiedDatabaseState,
} from '../types/domain';
import { calculateBillSplitV15 } from './roommateService';

// ==================================================
// GROUP COST SPLITTER (Reuses V1.5 calculateBillSplitV15)
// ==================================================
export interface GroupCostSplitMemberResult {
  memberId: string;
  name: string;
  vehicles: number;
  baseCommonShare: number;
  parkingShare: number;
  totalShare: number;
}

export interface GroupCostSplitResult {
  grandTotal: number;
  sharedPoolWithoutParking: number;
  totalParkingFee: number;
  totalVehicles: number;
  splitParkingSeparately: boolean;
  allocations: GroupCostSplitMemberResult[];
  isExactSum: boolean;
}

/**
 * Splits group monthly rent + utilities + optional per-vehicle parking.
 * Reuses calculateBillSplitV15 for exact VND rounding without floating-point drift.
 */
export function calculateGroupCostSplit(
  members: Array<{ id: string; name: string; vehicles: number }>,
  plan: GroupExpensePlan
): GroupCostSplitResult {
  const safeMembers =
    members.length > 0 ? members : [{ id: 'gm-1', name: 'Thành viên 1', vehicles: 0 }];
  const totalVehicles = safeMembers.reduce((s, m) => s + Math.max(0, Math.round(m.vehicles || 0)), 0);
  const parkingPerVehicle = Math.max(0, Math.round(plan.parkingPerVehicle || 0));
  const totalParkingFee = totalVehicles * parkingPerVehicle;
  const sharedPoolWithoutParking =
    Math.max(0, Math.round(plan.rent)) +
    Math.max(0, Math.round(plan.electricity)) +
    Math.max(0, Math.round(plan.water)) +
    Math.max(0, Math.round(plan.internet)) +
    Math.max(0, Math.round(plan.otherShared));
  const grandTotal = sharedPoolWithoutParking + totalParkingFee;

  if (!plan.splitParkingSeparately) {
    const v15 = calculateBillSplitV15({
      mode: 'EQUAL',
      totalRent: plan.rent,
      electricityTotal: plan.electricity,
      waterTotal: plan.water,
      internetFee: plan.internet,
      parkingTotal: totalParkingFee,
      otherSharedTotal: plan.otherShared,
      members: safeMembers.map((m) => ({ id: m.id, name: m.name })),
    });
    return {
      grandTotal: v15.grandTotal,
      sharedPoolWithoutParking,
      totalParkingFee,
      totalVehicles,
      splitParkingSeparately: false,
      allocations: v15.allocations.map((a, idx) => ({
        memberId: a.memberId,
        name: a.name,
        vehicles: Math.max(0, Math.round(safeMembers[idx]?.vehicles || 0)),
        baseCommonShare: a.totalShare,
        parkingShare: 0,
        totalShare: a.totalShare,
      })),
      isExactSum: v15.isExactSum,
    };
  }

  // Separate parking mode: reuse V1.5 for shared pool + personalItemsTotal for parking per member
  const v15 = calculateBillSplitV15({
    mode: 'EQUAL',
    totalRent: plan.rent,
    electricityTotal: plan.electricity,
    waterTotal: plan.water,
    internetFee: plan.internet,
    parkingTotal: 0,
    otherSharedTotal: plan.otherShared,
    members: safeMembers.map((m) => ({
      id: m.id,
      name: m.name,
      personalItemsTotal: Math.max(0, Math.round(m.vehicles || 0)) * parkingPerVehicle,
    })),
  });

  return {
    grandTotal: v15.grandTotal,
    sharedPoolWithoutParking,
    totalParkingFee,
    totalVehicles,
    splitParkingSeparately: true,
    allocations: v15.allocations.map((a, idx) => ({
      memberId: a.memberId,
      name: a.name,
      vehicles: Math.max(0, Math.round(safeMembers[idx]?.vehicles || 0)),
      baseCommonShare: a.rentShare + a.utilitiesShare,
      parkingShare: a.personalItemsShare,
      totalShare: a.totalShare,
    })),
    isExactSum: v15.isExactSum,
  };
}

// ==================================================
// GROUP MANAGEMENT & VOTING (Never auto-books)
// ==================================================
export function createRentalSearchGroup(
  state: UnifiedDatabaseState,
  ownerUserId: string,
  input: {
    name: string;
    purpose: RentalSearchGroup['purpose'];
    city: string;
    targetMoveInDate: string;
    ownerName: string;
    maxBudgetPerPerson: number;
    vehicles?: number;
  },
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; group: RentalSearchGroup } | { ok: false; error: string } {
  const cleanName = input.name.trim();
  if (!cleanName) return { ok: false, error: 'Vui lòng nhập tên nhóm tìm nhà.' };
  const group: RentalSearchGroup = {
    id: `grp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: cleanName,
    purpose: input.purpose,
    inviteCode: `N-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
    ownerUserId,
    city: input.city || 'TP. Hồ Chí Minh',
    targetMoveInDate: input.targetMoveInDate || nowIso.slice(0, 10),
    members: [
      {
        id: `gm-${Date.now()}`,
        userId: ownerUserId,
        name: input.ownerName.trim() || 'Trưởng nhóm',
        role: 'OWNER',
        vehicles: Math.max(0, input.vehicles ?? 1),
        preference: {
          maxBudgetPerPerson: Math.max(0, input.maxBudgetPerPerson),
          preferredDistricts: [],
          maxCommuteMinutes: 30,
        },
        joinedAt: nowIso,
      },
    ],
    candidateSelections: [],
    votes: [],
    comments: [],
    expensePlan: {
      splitParkingSeparately: true,
      rent: Math.max(0, input.maxBudgetPerPerson) * 2,
      electricity: 500000,
      water: 200000,
      internet: 200000,
      parkingPerVehicle: 150000,
      otherShared: 0,
    },
    status: 'ACTIVE',
    createdAt: nowIso,
    updatedAt: nowIso,
    isDemo: true,
  };
  return {
    ok: true,
    group,
    nextState: {
      ...state,
      rentalSearchGroups: [group, ...(state.rentalSearchGroups || [])],
      updatedAt: nowIso,
    },
  };
}

export function isGroupOwner(group: RentalSearchGroup, userId: string): boolean {
  return group.ownerUserId === userId;
}

export function isGroupMember(group: RentalSearchGroup, userId: string): boolean {
  return group.ownerUserId === userId || group.members.some((m) => m.userId === userId);
}

export function addMemberToGroup(
  state: UnifiedDatabaseState,
  groupId: string,
  member: Omit<GroupMember, 'id' | 'joinedAt' | 'role'>,
  nowIso: string = new Date().toISOString(),
  actorUserId?: string
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const group = (state.rentalSearchGroups || []).find((g) => g.id === groupId);
  if (!group) return { ok: false, error: 'Không tìm thấy nhóm.' };
  if (actorUserId && !isGroupMember(group, actorUserId)) {
    return { ok: false, error: 'Bạn không có quyền thêm thành viên vào nhóm này.' };
  }
  const cleanName = member.name.trim();
  if (!cleanName) return { ok: false, error: 'Vui lòng nhập tên thành viên.' };
  const newMember: GroupMember = {
    ...member,
    id: `gm-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: cleanName,
    role: 'MEMBER',
    vehicles: Math.max(0, Math.round(member.vehicles || 0)),
    joinedAt: nowIso,
  };
  return {
    ok: true,
    nextState: {
      ...state,
      rentalSearchGroups: (state.rentalSearchGroups || []).map((g) =>
        g.id === groupId
          ? { ...g, members: [...g.members, newMember], updatedAt: nowIso }
          : g
      ),
      updatedAt: nowIso,
    },
  };
}

/**
 * Removes a member from a group (owner can remove others; member can leave themselves).
 * Removes their active votes while preserving group comments & history.
 * Never auto-books or mutates rental transactions.
 */
export function removeMemberFromGroup(
  state: UnifiedDatabaseState,
  groupId: string,
  targetMemberId: string,
  actorUserId: string,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const group = (state.rentalSearchGroups || []).find((g) => g.id === groupId);
  if (!group) return { ok: false, error: 'Không tìm thấy nhóm.' };
  const target = group.members.find((m) => m.id === targetMemberId);
  if (!target) return { ok: false, error: 'Không tìm thấy thành viên.' };
  const canRemove = isGroupOwner(group, actorUserId) || (target.userId && target.userId === actorUserId);
  if (!canRemove) {
    return { ok: false, error: 'Bạn không có quyền xóa thành viên này khỏi nhóm.' };
  }
  if (target.role === 'OWNER' && group.members.length > 1) {
    return { ok: false, error: 'Trưởng nhóm không thể rời khi còn thành viên khác chưa chuyển quyền.' };
  }

  const nextMembers = group.members.filter((m) => m.id !== targetMemberId);
  const nextVotes = group.votes.filter((v) => v.memberId !== targetMemberId);
  return {
    ok: true,
    nextState: {
      ...state,
      rentalSearchGroups: (state.rentalSearchGroups || []).map((g) =>
        g.id === groupId
          ? { ...g, members: nextMembers, votes: nextVotes, updatedAt: nowIso }
          : g
      ),
      updatedAt: nowIso,
    },
  };
}

export function updateGroupExpensePlan(
  state: UnifiedDatabaseState,
  groupId: string,
  actorUserId: string,
  expensePlan: GroupExpensePlan,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const group = (state.rentalSearchGroups || []).find((g) => g.id === groupId);
  if (!group) return { ok: false, error: 'Không tìm thấy nhóm.' };
  if (!isGroupMember(group, actorUserId)) {
    return { ok: false, error: 'Chỉ thành viên nhóm mới có quyền cập nhật bảng chia tiền.' };
  }
  return {
    ok: true,
    nextState: {
      ...state,
      rentalSearchGroups: (state.rentalSearchGroups || []).map((g) =>
        g.id === groupId ? { ...g, expensePlan, updatedAt: nowIso } : g
      ),
      updatedAt: nowIso,
    },
  };
}

export function addGroupComment(
  state: UnifiedDatabaseState,
  groupId: string,
  actorUserId: string,
  text: string,
  listingId?: string,
  roomId?: string,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const group = (state.rentalSearchGroups || []).find((g) => g.id === groupId);
  if (!group) return { ok: false, error: 'Không tìm thấy nhóm.' };
  const member = group.members.find((m) => m.userId === actorUserId);
  if (!member) {
    return { ok: false, error: 'Chỉ thành viên trong nhóm mới có thể bình luận.' };
  }
  const cleanText = text.trim();
  if (!cleanText) return { ok: false, error: 'Nội dung bình luận không được để trống.' };
  return {
    ok: true,
    nextState: {
      ...state,
      rentalSearchGroups: (state.rentalSearchGroups || []).map((g) =>
        g.id === groupId
          ? {
              ...g,
              comments: [
                ...g.comments,
                {
                  id: `gc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                  memberId: member.id,
                  memberName: member.name,
                  listingId,
                  roomId,
                  text: cleanText,
                  createdAt: nowIso,
                },
              ],
              updatedAt: nowIso,
            }
          : g
      ),
      updatedAt: nowIso,
    },
  };
}

/**
 * Records a member's vote on a candidate room.
 * IMPORTANT: Voting NEVER automatically books a viewing or reserves a room.
 */
export function castGroupVote(
  state: UnifiedDatabaseState,
  groupId: string,
  memberId: string,
  listingId: string,
  roomId: string,
  choice: GroupVoteChoice,
  note?: string,
  nowIso: string = new Date().toISOString(),
  actorUserId?: string
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const group = (state.rentalSearchGroups || []).find((g) => g.id === groupId);
  if (!group) return { ok: false, error: 'Không tìm thấy nhóm.' };
  const targetMember = group.members.find((m) => m.id === memberId);
  if (!targetMember) {
    return { ok: false, error: 'Thành viên không thuộc nhóm này.' };
  }
  if (actorUserId && targetMember.userId && targetMember.userId !== actorUserId) {
    return { ok: false, error: 'Không thể bình chọn thay cho thành viên khác.' };
  }
  const filtered = group.votes.filter(
    (v) => !(v.memberId === memberId && v.listingId === listingId && v.roomId === roomId)
  );
  const nextVotes = [
    ...filtered,
    { memberId, listingId, roomId, choice, note: note?.trim(), votedAt: nowIso },
  ];
  return {
    ok: true,
    nextState: {
      ...state,
      rentalSearchGroups: (state.rentalSearchGroups || []).map((g) =>
        g.id === groupId ? { ...g, votes: nextVotes, updatedAt: nowIso } : g
      ),
      updatedAt: nowIso,
    },
  };
}

export function detectGroupConflicts(group: RentalSearchGroup): {
  totalBudget: number;
  minBudgetPerPerson: number;
  maxBudgetPerPerson: number;
  hasBudgetGap: boolean;
  districtOverlap: string[];
  conflictNotes: string[];
} {
  const budgets = group.members.map((m) => m.preference.maxBudgetPerPerson).filter((b) => b > 0);
  const totalBudget = budgets.reduce((s, b) => s + b, 0);
  const minBudgetPerPerson = budgets.length > 0 ? Math.min(...budgets) : 0;
  const maxBudgetPerPerson = budgets.length > 0 ? Math.max(...budgets) : 0;
  const hasBudgetGap = minBudgetPerPerson > 0 && maxBudgetPerPerson - minBudgetPerPerson >= 1000000;

  const districtSets = group.members
    .map((m) => m.preference.preferredDistricts.map((d) => d.trim()).filter(Boolean))
    .filter((arr) => arr.length > 0);
  const districtOverlap =
    districtSets.length > 0
      ? districtSets.reduce((acc, arr) => acc.filter((d) => arr.includes(d)))
      : [];

  const conflictNotes: string[] = [];
  if (hasBudgetGap) {
    conflictNotes.push(
      `Chênh lệch ngân sách giữa thành viên từ ${minBudgetPerPerson.toLocaleString('vi-VN')}đ đến ${maxBudgetPerPerson.toLocaleString('vi-VN')}đ/người.`
    );
  }
  if (districtSets.length >= 2 && districtOverlap.length === 0) {
    conflictNotes.push('Các thành viên chưa có quận/khu vực ưu tiên trùng nhau.');
  }
  if (group.members.some((m) => m.preference.requirePetFriendly) && group.members.length >= 2) {
    conflictNotes.push('Có thành viên cần phòng nuôi thú cưng — hãy xác nhận trước với cả nhóm.');
  }

  return {
    totalBudget,
    minBudgetPerPerson,
    maxBudgetPerPerson,
    hasBudgetGap,
    districtOverlap,
    conflictNotes,
  };
}

// ==================================================
// CORPORATE MULTI-ROOM HOUSING REQUEST & QUOTES
// ==================================================
export function createCorporateHousingRequest(
  state: UnifiedDatabaseState,
  requesterUserId: string,
  input: Omit<CorporateHousingRequest, 'id' | 'requesterUserId' | 'status' | 'quotes' | 'createdAt' | 'updatedAt' | 'isDemo'>,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; request: CorporateHousingRequest } | { ok: false; error: string } {
  if (!input.companyName.trim()) {
    return { ok: false, error: 'Vui lòng nhập tên công ty / đơn vị.' };
  }
  if (input.roomsNeeded <= 0 || input.peopleCount <= 0) {
    return { ok: false, error: 'Số phòng và số nhân sự phải lớn hơn 0.' };
  }
  if (input.budgetPerRoomMax <= 0) {
    return { ok: false, error: 'Vui lòng nhập ngân sách tối đa mỗi phòng.' };
  }

  const request: CorporateHousingRequest = {
    ...input,
    id: `corp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    requesterUserId,
    companyName: input.companyName.trim(),
    contactName: input.contactName.trim(),
    totalMonthlyBudgetMax: Math.max(
      input.totalMonthlyBudgetMax || 0,
      input.roomsNeeded * input.budgetPerRoomMax
    ),
    status: 'OPEN',
    quotes: [],
    createdAt: nowIso,
    updatedAt: nowIso,
    isDemo: true,
  };
  return {
    ok: true,
    request,
    nextState: {
      ...state,
      corporateInquiries: [request, ...(state.corporateInquiries || [])],
      updatedAt: nowIso,
    },
  };
}

export function validateCorporateQuote(
  request: CorporateHousingRequest,
  quote: Pick<CorporateRoomQuote, 'roomsOffered' | 'bedsOffered' | 'monthlyRatePerRoom'>
): { ok: true; totalMonthlyEstimate: number; warnings: string[] } | { ok: false; error: string } {
  if (quote.roomsOffered <= 0) {
    return { ok: false, error: 'Số phòng chào giá phải lớn hơn 0.' };
  }
  if (quote.monthlyRatePerRoom <= 0) {
    return { ok: false, error: 'Đơn giá phòng/tháng phải lớn hơn 0.' };
  }
  const totalMonthlyEstimate = quote.roomsOffered * quote.monthlyRatePerRoom;
  const warnings: string[] = [];
  if (quote.roomsOffered < request.roomsNeeded) {
    warnings.push(`Chào giá đáp ứng ${quote.roomsOffered}/${request.roomsNeeded} phòng yêu cầu (có thể ghép nhiều tòa nhà).`);
  }
  if (quote.bedsOffered < request.peopleCount) {
    warnings.push(`Sức chứa ${quote.bedsOffered}/${request.peopleCount} nhân sự.`);
  }
  if (quote.monthlyRatePerRoom > request.budgetPerRoomMax) {
    warnings.push('Đơn giá mỗi phòng vượt ngân sách mục tiêu của doanh nghiệp.');
  }
  if (totalMonthlyEstimate > request.totalMonthlyBudgetMax) {
    warnings.push('Tổng chi phí tháng vượt ngân sách tối đa dự kiến.');
  }
  return { ok: true, totalMonthlyEstimate, warnings };
}
