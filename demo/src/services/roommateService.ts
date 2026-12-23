import type {
  BillSplitInput,
  BillSplitMemberAllocation,
  BillSplitResult,
  DemoUser,
  RoommateConnection,
  RoommateInvite,
  RoommateLifestyle,
  RoommatePostType,
  RoommateProfile,
  UnifiedDatabaseState,
} from '../types/domain';

export interface CreateRoommateProfileInput {
  type: RoommatePostType;
  city: string;
  district: string;
  budgetPerPerson: number;
  moveInDate: string;
  occupationLabel: string;
  bio: string;
  linkedListingId?: string;
  roomCountShare?: number;
  lifestyle: RoommateLifestyle;
  hideContactUntilAccepted?: boolean;
}

export function createRoommateProfile(
  state: UnifiedDatabaseState,
  user: DemoUser,
  input: CreateRoommateProfileInput,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; profile: RoommateProfile } | { ok: false; error: string } {
  if (!input.city.trim() || input.budgetPerPerson < 300_000) {
    return { ok: false, error: 'Vui lòng chọn khu vực và ngân sách mỗi người hợp lệ.' };
  }
  const profile: RoommateProfile = {
    id: `rmp-${Date.now()}`,
    userId: user.id,
    displayName: user.fullName,
    type: input.type,
    city: input.city.trim(),
    district: input.district.trim() || 'Trung tâm',
    budgetPerPerson: Math.round(input.budgetPerPerson),
    moveInDate: input.moveInDate || nowIso.slice(0, 10),
    occupationLabel: input.occupationLabel.trim() || 'Người đi làm / Sinh viên',
    bio: input.bio.trim(),
    linkedListingId: input.linkedListingId || undefined,
    roomCountShare: input.roomCountShare || 2,
    lifestyle: input.lifestyle,
    hideContactUntilAccepted: input.hideContactUntilAccepted !== false,
    savedByUserIds: [],
    blockedByUserIds: [],
    reportedCount: 0,
    active: true,
    createdAt: nowIso,
    isDemo: false,
  };
  return {
    ok: true,
    profile,
    nextState: {
      ...state,
      roommateProfiles: [profile, ...(state.roommateProfiles || [])],
      updatedAt: nowIso,
    },
  };
}

export function toggleRoommateProfileActive(
  state: UnifiedDatabaseState,
  user: DemoUser,
  profileId: string
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const profile = (state.roommateProfiles || []).find((p) => p.id === profileId);
  if (!profile) return { ok: false, error: 'Không tìm thấy hồ sơ.' };
  if (profile.userId !== user.id && user.role !== 'admin' && user.role !== 'super_admin') {
    return { ok: false, error: 'Bạn chỉ có thể tạm ẩn hoặc mở lại hồ sơ của chính mình.' };
  }
  return {
    ok: true,
    nextState: {
      ...state,
      roommateProfiles: (state.roommateProfiles || []).map((p) =>
        p.id === profileId ? { ...p, active: !p.active } : p
      ),
    },
  };
}

function isPairBlocked(state: UnifiedDatabaseState, userA: string, userB: string): boolean {
  const profiles = state.roommateProfiles || [];
  const aBlockedB = profiles.some((p) => p.userId === userB && p.blockedByUserIds.includes(userA));
  const bBlockedA = profiles.some((p) => p.userId === userA && p.blockedByUserIds.includes(userB));
  return aBlockedB || bBlockedA;
}

export function sendRoommateInvite(
  state: UnifiedDatabaseState,
  user: DemoUser,
  profileId: string,
  message: string,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; invite: RoommateInvite } | { ok: false; error: string } {
  const profile = (state.roommateProfiles || []).find((p) => p.id === profileId);
  if (!profile) return { ok: false, error: 'Không tìm thấy hồ sơ ở ghép.' };
  if (!profile.active) return { ok: false, error: 'Hồ sơ này đang tạm ẩn.' };
  if (profile.userId === user.id) return { ok: false, error: 'Bạn không thể gửi lời mời tới chính mình.' };
  if (profile.blockedByUserIds.includes(user.id)) {
    return { ok: false, error: 'Bạn đã chặn hồ sơ này.' };
  }
  // Reverse-block guard: if target user blocked sender, prevent invite
  if (isPairBlocked(state, user.id, profile.userId)) {
    return { ok: false, error: 'Không thể gửi lời mời do một trong hai tài khoản đã chặn nhau.' };
  }
  const invites = state.roommateInvites || [];
  if (invites.some((i) => i.profileId === profileId && i.fromUserId === user.id && i.status === 'PENDING')) {
    return { ok: false, error: 'Bạn đã gửi lời mời đang chờ phản hồi tới hồ sơ này.' };
  }

  const invite: RoommateInvite = {
    id: `rmi-${Date.now()}-${Math.floor(Math.random() * 100)}`,
    profileId,
    fromUserId: user.id,
    fromName: user.fullName,
    toUserId: profile.userId,
    message: message.trim() || 'Mình thấy thói quen sinh hoạt khá hợp, rất mong được trao đổi thêm.',
    status: 'PENDING',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    ok: true,
    invite,
    nextState: {
      ...state,
      roommateInvites: [invite, ...invites],
      updatedAt: nowIso,
    },
  };
}

export function respondRoommateInvite(
  state: UnifiedDatabaseState,
  user: DemoUser,
  inviteId: string,
  status: 'ACCEPTED' | 'REJECTED',
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; connection?: RoommateConnection } | { ok: false; error: string } {
  const invites = state.roommateInvites || [];
  const inv = invites.find((i) => i.id === inviteId);
  if (!inv) return { ok: false, error: 'Không tìm thấy lời mời.' };
  if (inv.toUserId !== user.id && user.role !== 'admin' && user.role !== 'super_admin') {
    return { ok: false, error: 'Chỉ người nhận lời mời mới có thể phản hồi.' };
  }
  if (inv.status !== 'PENDING') {
    return { ok: false, error: 'Lời mời này đã được xử lý trước đó.' };
  }

  let connection: RoommateConnection | undefined;
  const nextConnections = [...(state.roommateConnections || [])];
  if (status === 'ACCEPTED') {
    const profile = (state.roommateProfiles || []).find((p) => p.id === inv.profileId);
    const alreadyConnected = nextConnections.some(
      (c) =>
        c.status === 'ACTIVE' &&
        c.userIds.includes(inv.fromUserId) &&
        c.userIds.includes(inv.toUserId)
    );
    if (!alreadyConnected) {
      connection = {
        id: `rmc-${Date.now()}-${Math.floor(Math.random() * 100)}`,
        profileId: inv.profileId,
        userIds: [inv.fromUserId, inv.toUserId],
        userNames: {
          [inv.fromUserId]: inv.fromName,
          [inv.toUserId]: user.fullName,
        },
        sharedCity: profile?.city || '',
        sharedDistrict: profile?.district || '',
        status: 'ACTIVE',
        createdAt: nowIso,
      };
      nextConnections.unshift(connection);
    }
  }

  return {
    ok: true,
    connection,
    nextState: {
      ...state,
      roommateInvites: invites.map((i) => (i.id === inviteId ? { ...i, status, updatedAt: nowIso } : i)),
      roommateConnections: nextConnections,
      updatedAt: nowIso,
    },
  };
}

export function withdrawRoommateInvite(
  state: UnifiedDatabaseState,
  user: DemoUser,
  inviteId: string,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const invites = state.roommateInvites || [];
  const inv = invites.find((i) => i.id === inviteId);
  if (!inv) return { ok: false, error: 'Không tìm thấy lời mời.' };
  if (inv.fromUserId !== user.id && user.role !== 'admin' && user.role !== 'super_admin') {
    return { ok: false, error: 'Bạn chỉ có thể thu hồi lời mời do mình gửi.' };
  }
  if (inv.status !== 'PENDING') {
    return { ok: false, error: 'Chỉ có thể thu hồi lời mời đang chờ phản hồi.' };
  }
  return {
    ok: true,
    nextState: {
      ...state,
      roommateInvites: invites.map((i) =>
        i.id === inviteId ? { ...i, status: 'WITHDRAWN', updatedAt: nowIso } : i
      ),
      updatedAt: nowIso,
    },
  };
}

export function cancelRoommateConnection(
  state: UnifiedDatabaseState,
  user: DemoUser,
  connectionId: string,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const list = state.roommateConnections || [];
  const conn = list.find((c) => c.id === connectionId);
  if (!conn) return { ok: false, error: 'Không tìm thấy kết nối.' };
  if (!conn.userIds.includes(user.id) && user.role !== 'admin' && user.role !== 'super_admin') {
    return { ok: false, error: 'Bạn không thuộc kết nối này.' };
  }
  return {
    ok: true,
    nextState: {
      ...state,
      roommateConnections: list.map((c) =>
        c.id === connectionId ? { ...c, status: 'CANCELLED', cancelledAt: nowIso } : c
      ),
      updatedAt: nowIso,
    },
  };
}

export function toggleSaveRoommateProfile(
  state: UnifiedDatabaseState,
  userId: string,
  profileId: string
): UnifiedDatabaseState {
  return {
    ...state,
    roommateProfiles: (state.roommateProfiles || []).map((p) => {
      if (p.id !== profileId) return p;
      const saved = p.savedByUserIds.includes(userId)
        ? p.savedByUserIds.filter((id) => id !== userId)
        : [...p.savedByUserIds, userId];
      return { ...p, savedByUserIds: saved };
    }),
  };
}

export function blockRoommateProfile(
  state: UnifiedDatabaseState,
  userId: string,
  profileId: string
): UnifiedDatabaseState {
  return {
    ...state,
    roommateProfiles: (state.roommateProfiles || []).map((p) =>
      p.id === profileId && !p.blockedByUserIds.includes(userId)
        ? { ...p, blockedByUserIds: [...p.blockedByUserIds, userId] }
        : p
    ),
  };
}

export function unblockRoommateProfile(
  state: UnifiedDatabaseState,
  userId: string,
  profileId: string
): UnifiedDatabaseState {
  return {
    ...state,
    roommateProfiles: (state.roommateProfiles || []).map((p) =>
      p.id === profileId
        ? { ...p, blockedByUserIds: p.blockedByUserIds.filter((id) => id !== userId) }
        : p
    ),
  };
}

export function reportRoommateProfile(
  state: UnifiedDatabaseState,
  profileId: string
): UnifiedDatabaseState {
  return {
    ...state,
    roommateProfiles: (state.roommateProfiles || []).map((p) =>
      p.id === profileId ? { ...p, reportedCount: p.reportedCount + 1 } : p
    ),
  };
}

/**
 * Legacy simple equal-split shared bill calculator (kept for backward compatibility).
 */
export function splitRoommateBills(
  totalRent: number,
  utilitiesTotal: number,
  internetFee: number,
  parkingTotal: number,
  members: number
) {
  const count = Math.max(1, Math.floor(members || 1));
  const grandTotal =
    Math.max(0, totalRent) +
    Math.max(0, utilitiesTotal) +
    Math.max(0, internetFee) +
    Math.max(0, parkingTotal);
  return {
    grandTotal,
    perPerson: Math.round(grandTotal / count),
    rentPerPerson: Math.round(Math.max(0, totalRent) / count),
    utilitiesPerPerson: Math.round(
      (Math.max(0, utilitiesTotal) + Math.max(0, internetFee) + Math.max(0, parkingTotal)) / count
    ),
  };
}

/**
 * Exact VND integer allocation across weights so sum(result) === total ALWAYS.
 */
function allocateExactVnd(total: number, weights: number[]): number[] {
  const cleanTotal = Math.round(Math.max(0, total));
  if (weights.length === 0) return [];
  const sumW = weights.reduce((s, w) => s + Math.max(0, w), 0);
  const safeWeights = sumW > 0 ? weights.map((w) => Math.max(0, w)) : weights.map(() => 1);
  const safeSum = safeWeights.reduce((s, w) => s + w, 0);

  const raw = safeWeights.map((w) => (cleanTotal * w) / safeSum);
  const floors = raw.map((v) => Math.floor(v));
  let remainder = cleanTotal - floors.reduce((s, v) => s + v, 0);

  const indexed = raw
    .map((v, idx) => ({ idx, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < remainder; i++) {
    floors[indexed[i % indexed.length].idx] += 1;
  }
  return floors;
}

/**
 * V1.5 5-mode shared bill calculator:
 * EQUAL | BY_AREA | BY_DAYS | CUSTOM_RATIO | ITEMIZED
 * Guarantees exact VND sum: sum(allocations.totalShare) === grandTotal.
 */
export function calculateBillSplitV15(input: BillSplitInput): BillSplitResult {
  const members = input.members.length > 0 ? input.members : [{ id: 'm1', name: 'Member 1' }];
  const sharedRent = Math.round(Math.max(0, input.totalRent));
  const sharedUtilities = Math.round(
    Math.max(0, input.electricityTotal) +
      Math.max(0, input.waterTotal) +
      Math.max(0, input.internetFee) +
      Math.max(0, input.parkingTotal) +
      Math.max(0, input.otherSharedTotal)
  );
  const personalTotals = members.map((m) => Math.round(Math.max(0, m.personalItemsTotal || 0)));
  const personalTotal = personalTotals.reduce((s, v) => s + v, 0);
  const grandTotal = sharedRent + sharedUtilities + personalTotal;

  let rentWeights: number[] = [];
  let utilWeights: number[] = [];
  let labels: string[] = [];

  if (input.mode === 'BY_AREA') {
    rentWeights = members.map((m) => Math.max(1, m.areaSqm || 15));
    utilWeights = members.map(() => 1);
    const totalArea = rentWeights.reduce((s, v) => s + v, 0);
    labels = rentWeights.map((w) => `${w}m² (${((w / totalArea) * 100).toFixed(1)}%)`);
  } else if (input.mode === 'BY_DAYS') {
    rentWeights = members.map((m) => Math.max(0, m.stayDays ?? 30));
    utilWeights = rentWeights;
    const totalDays = rentWeights.reduce((s, v) => s + v, 0) || 1;
    labels = rentWeights.map((w) => `${w} ngày (${((w / totalDays) * 100).toFixed(1)}%)`);
  } else if (input.mode === 'CUSTOM_RATIO') {
    rentWeights = members.map((m) => Math.max(0, m.customRatio ?? 1));
    utilWeights = rentWeights;
    const totalR = rentWeights.reduce((s, v) => s + v, 0) || 1;
    labels = rentWeights.map((w) => `${((w / totalR) * 100).toFixed(1)}%`);
  } else if (input.mode === 'ITEMIZED') {
    rentWeights = members.map((m) => Math.max(0, m.customRatio ?? 1));
    utilWeights = members.map(() => 1);
    labels = members.map((_, i) => `Cơ bản + riêng ${personalTotals[i].toLocaleString('vi-VN')} đ`);
  } else {
    // EQUAL
    rentWeights = members.map(() => 1);
    utilWeights = members.map(() => 1);
    labels = members.map(() => `${(100 / members.length).toFixed(1)}%`);
  }

  const rentShares = allocateExactVnd(sharedRent, rentWeights);
  const utilShares = allocateExactVnd(sharedUtilities, utilWeights);

  const allocations: BillSplitMemberAllocation[] = members.map((m, idx) => ({
    memberId: m.id,
    name: m.name,
    weightLabel: labels[idx],
    rentShare: rentShares[idx],
    utilitiesShare: utilShares[idx],
    personalItemsShare: personalTotals[idx],
    totalShare: rentShares[idx] + utilShares[idx] + personalTotals[idx],
  }));

  const sumAllocated = allocations.reduce((s, a) => s + a.totalShare, 0);
  const roundingDeltaAdjusted = grandTotal - sumAllocated;

  return {
    mode: input.mode,
    grandTotal,
    sharedRent,
    sharedUtilities,
    personalTotal,
    allocations,
    roundingDeltaAdjusted,
    isExactSum: sumAllocated === grandTotal,
  };
}
