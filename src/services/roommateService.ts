import type {
  DemoUser,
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

export function sendRoommateInvite(
  state: UnifiedDatabaseState,
  user: DemoUser,
  profileId: string,
  message: string,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; invite: RoommateInvite } | { ok: false; error: string } {
  const profile = (state.roommateProfiles || []).find((p) => p.id === profileId);
  if (!profile) return { ok: false, error: 'Không tìm thấy hồ sơ ở ghép.' };
  if (profile.userId === user.id) return { ok: false, error: 'Bạn không thể gửi lời mời tới chính mình.' };
  if (profile.blockedByUserIds.includes(user.id)) {
    return { ok: false, error: 'Bạn đã chặn hồ sơ này.' };
  }
  const invites = state.roommateInvites || [];
  if (invites.some((i) => i.profileId === profileId && i.fromUserId === user.id && i.status === 'PENDING')) {
    return { ok: false, error: 'Bạn đã gửi lời mời đang chờ phản hồi tới hồ sơ này.' };
  }

  const invite: RoommateInvite = {
    id: `rmi-${Date.now()}`,
    profileId,
    fromUserId: user.id,
    fromName: user.fullName,
    toUserId: profile.userId,
    message: message.trim() || 'Mình thấy thói quen sinh hoạt khá hợp, rất mong được trao đổi thêm.',
    status: 'PENDING',
    createdAt: nowIso,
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
  status: 'ACCEPTED' | 'REJECTED'
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const invites = state.roommateInvites || [];
  const inv = invites.find((i) => i.id === inviteId);
  if (!inv) return { ok: false, error: 'Không tìm thấy lời mời.' };
  if (inv.toUserId !== user.id && user.role !== 'admin' && user.role !== 'super_admin') {
    return { ok: false, error: 'Chỉ người nhận lời mời mới có thể phản hồi.' };
  }
  return {
    ok: true,
    nextState: {
      ...state,
      roommateInvites: invites.map((i) => (i.id === inviteId ? { ...i, status } : i)),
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
 * Simple transparent equal-split shared bill calculator for roommates.
 */
export function splitRoommateBills(
  totalRent: number,
  utilitiesTotal: number,
  internetFee: number,
  parkingTotal: number,
  members: number
) {
  const count = Math.max(1, Math.floor(members || 1));
  const grandTotal = Math.max(0, totalRent) + Math.max(0, utilitiesTotal) + Math.max(0, internetFee) + Math.max(0, parkingTotal);
  return {
    grandTotal,
    perPerson: Math.round(grandTotal / count),
    rentPerPerson: Math.round(Math.max(0, totalRent) / count),
    utilitiesPerPerson: Math.round((Math.max(0, utilitiesTotal) + Math.max(0, internetFee) + Math.max(0, parkingTotal)) / count),
  };
}
