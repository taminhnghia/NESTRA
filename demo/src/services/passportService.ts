import type {
  DemoUser,
  PassportFieldKey,
  PassportShareAuditEntry,
  PassportShareGrant,
  RentalPassport,
  UnifiedDatabaseState,
} from '../types/domain';
import { addNotification } from './notificationService';

export interface PassportRecipientCandidate {
  userId: string;
  fullName: string;
  roleLabel: string;
  organizationName?: string;
  source: 'LISTING' | 'CONVERSATION' | 'PROPOSAL' | 'OFFER' | 'DIRECTORY';
  listingId?: string;
  roomId?: string;
  conversationId?: string;
  proposalId?: string;
}

export function upsertRentalPassport(
  state: UnifiedDatabaseState,
  user: DemoUser,
  input: Omit<RentalPassport, 'id' | 'userId' | 'updatedAt'>,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; passport: RentalPassport } {
  const existing = (state.rentalPassports || []).find((p) => p.userId === user.id);
  const passport: RentalPassport = {
    id: existing?.id || `pass-${user.id}`,
    userId: user.id,
    displayName: input.displayName.trim() || user.fullName,
    occupation: input.occupation.trim(),
    occupants: Math.max(1, Math.min(10, Math.round(input.occupants || 1))),
    expectedMoveIn: input.expectedMoveIn || nowIso.slice(0, 10),
    preferredTermMonths: Math.max(1, Math.round(input.preferredTermMonths || 12)),
    budgetMin: Math.max(0, Math.round(input.budgetMin)),
    budgetMax: Math.max(0, Math.round(input.budgetMax)),
    hasPets: Boolean(input.hasPets),
    petNote: input.petNote?.trim() || undefined,
    lifestyleNote: input.lifestyleNote.trim(),
    contactPhoneMasked: input.contactPhoneMasked.trim(),
    defaultVisibleFields: Array.from(new Set(input.defaultVisibleFields)),
    updatedAt: nowIso,
  };

  const list = state.rentalPassports || [];
  const nextList = existing
    ? list.map((p) => (p.id === existing.id ? passport : p))
    : [passport, ...list];

  return {
    ok: true,
    passport,
    nextState: {
      ...state,
      rentalPassports: nextList,
      updatedAt: nowIso,
    },
  };
}

/**
 * Returns ONLY the explicitly shared fields of a passport (strict selective privacy).
 * Never computes credit score or human ranking.
 */
export function projectSharedPassportFields(
  passport: RentalPassport,
  allowedFields: PassportFieldKey[]
): Partial<Record<PassportFieldKey, string | number | boolean>> {
  const out: Partial<Record<PassportFieldKey, string | number | boolean>> = {};
  for (const key of allowedFields) {
    switch (key) {
      case 'displayName':
        out.displayName = passport.displayName;
        break;
      case 'occupation':
        out.occupation = passport.occupation;
        break;
      case 'occupants':
        out.occupants = passport.occupants;
        break;
      case 'expectedMoveIn':
        out.expectedMoveIn = passport.expectedMoveIn;
        break;
      case 'preferredTermMonths':
        out.preferredTermMonths = passport.preferredTermMonths;
        break;
      case 'budgetRange':
        out.budgetRange = `${passport.budgetMin.toLocaleString('vi-VN')} – ${passport.budgetMax.toLocaleString('vi-VN')} đ`;
        break;
      case 'hasPets':
        out.hasPets = passport.hasPets ? passport.petNote || 'Có thú cưng' : 'Không có thú cưng';
        break;
      case 'lifestyleNote':
        out.lifestyleNote = passport.lifestyleNote;
        break;
      case 'contactPhoneMasked':
        out.contactPhoneMasked = passport.contactPhoneMasked;
        break;
    }
  }
  return out;
}

/**
 * Resolves explicit eligible recipients (hosts/brokers/operators) so the UI NEVER
 * auto-picks `db.users.find(...) || db.users[0]`.
 */
export function getEligiblePassportRecipients(
  state: UnifiedDatabaseState,
  user: DemoUser,
  context?: { listingId?: string; roomId?: string; conversationId?: string; proposalId?: string }
): PassportRecipientCandidate[] {
  const out: PassportRecipientCandidate[] = [];
  const seen = new Set<string>();

  const pushUser = (
    userId: string,
    source: PassportRecipientCandidate['source'],
    extra?: Partial<PassportRecipientCandidate>
  ) => {
    if (!userId || userId === user.id) return; // Never suggest self-share
    const target = state.users.find((u) => u.id === userId);
    if (!target) return;
    const key = `${userId}:${extra?.listingId || ''}`;
    if (seen.has(key)) return;
    seen.add(key);
    const orgId = target.organizationIds?.[0];
    const org = orgId ? state.organizations.find((o) => o.id === orgId) : undefined;
    out.push({
      userId: target.id,
      fullName: target.fullName,
      roleLabel: target.role,
      organizationName: org?.name,
      source,
      listingId: extra?.listingId,
      roomId: extra?.roomId,
      conversationId: extra?.conversationId,
      proposalId: extra?.proposalId,
    });
  };

  if (context?.listingId) {
    const lst = state.listings.find((l) => l.id === context.listingId);
    if (lst) pushUser(lst.landlordUserId, 'LISTING', { listingId: lst.id, roomId: context.roomId });
  }
  if (context?.conversationId) {
    const conv = (state.conversations || []).find((c) => c.id === context.conversationId);
    if (conv) {
      for (const pid of conv.participantUserIds) {
        if (pid !== user.id) pushUser(pid, 'CONVERSATION', { conversationId: conv.id, listingId: conv.listingId, roomId: conv.roomId });
      }
    }
  }
  if (context?.proposalId) {
    for (const req of state.rentalRequests || []) {
      const prop = req.proposals.find((p) => p.id === context.proposalId);
      if (prop) {
        pushUser(prop.senderUserId, 'PROPOSAL', { proposalId: prop.id, listingId: prop.listingId, roomId: prop.roomId });
        break;
      }
    }
  }

  for (const conv of state.conversations || []) {
    if (!conv.participantUserIds.includes(user.id)) continue;
    for (const pid of conv.participantUserIds) {
      if (pid !== user.id) pushUser(pid, 'CONVERSATION', { conversationId: conv.id, listingId: conv.listingId, roomId: conv.roomId });
    }
  }
  for (const off of state.rentalOffers || []) {
    if (off.renterUserId === user.id) {
      pushUser(off.hostUserId, 'OFFER', { listingId: off.listingId, roomId: off.roomId });
    }
  }
  for (const u of state.users) {
    if (
      u.id !== user.id &&
      ['landlord', 'rental_operator', 'property_manager', 'building_manager', 'broker', 'agency_owner', 'org_admin'].includes(u.role)
    ) {
      pushUser(u.id, 'DIRECTORY');
    }
  }

  return out;
}

export function createPassportShareGrant(
  state: UnifiedDatabaseState,
  user: DemoUser,
  input: {
    recipientUserId: string;
    recipientName: string;
    sharedFields: PassportFieldKey[];
    listingId?: string;
    roomId?: string;
    conversationId?: string;
    proposalId?: string;
    purpose?: string;
    expiresInDays?: number;
    confirmedExplicitly?: boolean;
  },
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; grant: PassportShareGrant } | { ok: false; error: string } {
  const passport = (state.rentalPassports || []).find((p) => p.userId === user.id);
  if (!passport) {
    return { ok: false, error: 'Bạn cần lưu hồ sơ thuê (Rental Passport) trước khi chia sẻ.' };
  }
  if (!input.recipientUserId || !input.recipientUserId.trim()) {
    return { ok: false, error: 'Vui lòng chọn rõ người nhận hồ sơ thuê.' };
  }
  if (input.recipientUserId === user.id) {
    return { ok: false, error: 'Không thể tự chia sẻ hồ sơ thuê cho chính tài khoản của bạn.' };
  }
  if (input.sharedFields.length === 0) {
    return { ok: false, error: 'Vui lòng chọn ít nhất 1 trường thông tin để chia sẻ.' };
  }

  const recipientUser = state.users.find((u) => u.id === input.recipientUserId);
  const recipientOrg = recipientUser?.organizationIds?.[0]
    ? state.organizations.find((o) => o.id === recipientUser.organizationIds[0])
    : undefined;

  const expiresInDays = Math.max(1, Math.min(90, Math.round(input.expiresInDays || 14)));
  const grant: PassportShareGrant = {
    id: `psg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    passportId: passport.id,
    ownerUserId: user.id,
    recipientUserId: input.recipientUserId,
    recipientName: recipientUser?.fullName || input.recipientName,
    recipientRoleLabel: recipientUser?.role,
    recipientOrgName: recipientOrg?.name,
    listingId: input.listingId,
    roomId: input.roomId,
    conversationId: input.conversationId,
    proposalId: input.proposalId,
    purpose: input.purpose?.trim() || undefined,
    confirmedAt: input.confirmedExplicitly ? nowIso : undefined,
    viewCount: 0,
    sharedFields: Array.from(new Set(input.sharedFields)),
    status: 'ACTIVE',
    expiresAt: new Date(new Date(nowIso).getTime() + expiresInDays * 86_400_000).toISOString(),
    createdAt: nowIso,
  };

  const auditEntry: PassportShareAuditEntry = {
    id: `paud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    grantId: grant.id,
    passportId: passport.id,
    ownerUserId: user.id,
    recipientUserId: grant.recipientUserId,
    recipientName: grant.recipientName,
    recipientRoleLabel: grant.recipientRoleLabel,
    recipientOrgName: grant.recipientOrgName,
    action: 'CREATED',
    actorUserId: user.id,
    actorName: user.fullName,
    note: input.purpose?.trim() || `Chia sẻ ${grant.sharedFields.length} trường trong ${expiresInDays} ngày.`,
    createdAt: nowIso,
  };

  let nextState: UnifiedDatabaseState = {
    ...state,
    passportShareGrants: [grant, ...(state.passportShareGrants || [])],
    passportShareAuditLogs: [auditEntry, ...(state.passportShareAuditLogs || [])],
    updatedAt: nowIso,
  };

  if (recipientUser) {
    nextState = addNotification(
      nextState,
      {
        recipientUserId: recipientUser.id,
        organizationId: recipientOrg?.id,
        title: `${user.fullName} đã chia sẻ Hồ sơ thuê`,
        message: `Đã cấp quyền xem ${grant.sharedFields.length} trường trong ${expiresInDays} ngày${input.listingId ? ' (gắn tin đăng)' : ''}.`,
        type: 'SYSTEM',
        groupKey: 'PASSPORT',
        dedupeKey: `passport-share-${grant.id}`,
        linkPath: '/ho-so-thue',
      },
      nowIso
    );
  }

  return { ok: true, grant, nextState };
}

export function canViewPassportGrant(
  grant: PassportShareGrant,
  viewer: DemoUser,
  nowIso: string = new Date().toISOString()
): { allowed: boolean; reason?: string } {
  if (viewer.id === grant.ownerUserId) return { allowed: true };
  if (grant.status === 'REVOKED') {
    return { allowed: false, reason: 'Lượt chia sẻ hồ sơ đã bị thu hồi.' };
  }
  if (grant.status === 'EXPIRED' || new Date(grant.expiresAt).getTime() < new Date(nowIso).getTime()) {
    return { allowed: false, reason: 'Lượt chia sẻ hồ sơ đã hết hạn.' };
  }
  if (viewer.id === grant.recipientUserId) return { allowed: true };
  return { allowed: false, reason: 'Bạn không phải người được cấp quyền xem hồ sơ này.' };
}

export function getProjectedPassportForViewer(
  state: UnifiedDatabaseState,
  grantId: string,
  viewer: DemoUser,
  nowIso: string = new Date().toISOString()
):
  | { ok: true; grant: PassportShareGrant; projected: Partial<Record<PassportFieldKey, string | number | boolean>> }
  | { ok: false; error: string } {
  const grant = (state.passportShareGrants || []).find((g) => g.id === grantId);
  if (!grant) return { ok: false, error: 'Không tìm thấy lượt chia sẻ hồ sơ.' };
  const access = canViewPassportGrant(grant, viewer, nowIso);
  if (!access.allowed) return { ok: false, error: access.reason || 'Không có quyền truy cập.' };
  const passport = (state.rentalPassports || []).find((p) => p.id === grant.passportId);
  if (!passport) return { ok: false, error: 'Không tìm thấy dữ liệu hồ sơ gốc.' };
  return {
    ok: true,
    grant,
    projected: projectSharedPassportFields(passport, grant.sharedFields),
  };
}

export function recordPassportGrantViewed(
  state: UnifiedDatabaseState,
  grantId: string,
  viewer: DemoUser,
  nowIso: string = new Date().toISOString()
): UnifiedDatabaseState {
  const grant = (state.passportShareGrants || []).find((g) => g.id === grantId);
  if (!grant || viewer.id !== grant.recipientUserId) return state;
  if (!canViewPassportGrant(grant, viewer, nowIso).allowed) return state;

  const auditEntry: PassportShareAuditEntry = {
    id: `paud-view-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    grantId: grant.id,
    passportId: grant.passportId,
    ownerUserId: grant.ownerUserId,
    recipientUserId: grant.recipientUserId,
    recipientName: grant.recipientName,
    action: 'VIEWED',
    actorUserId: viewer.id,
    actorName: viewer.fullName,
    createdAt: nowIso,
  };

  return {
    ...state,
    passportShareGrants: (state.passportShareGrants || []).map((g) =>
      g.id === grantId ? { ...g, viewCount: (g.viewCount || 0) + 1, lastViewedAt: nowIso } : g
    ),
    passportShareAuditLogs: [auditEntry, ...(state.passportShareAuditLogs || [])],
  };
}

export function revokePassportShareGrant(
  state: UnifiedDatabaseState,
  user: DemoUser,
  grantId: string,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const grant = (state.passportShareGrants || []).find((g) => g.id === grantId);
  if (!grant) return { ok: false, error: 'Không tìm thấy quyền chia sẻ.' };
  if (grant.ownerUserId !== user.id && user.role !== 'admin' && user.role !== 'super_admin') {
    return { ok: false, error: 'Chỉ chủ hồ sơ mới có thể thu hồi quyền chia sẻ.' };
  }
  const auditEntry: PassportShareAuditEntry = {
    id: `paud-rev-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    grantId: grant.id,
    passportId: grant.passportId,
    ownerUserId: grant.ownerUserId,
    recipientUserId: grant.recipientUserId,
    recipientName: grant.recipientName,
    action: 'REVOKED',
    actorUserId: user.id,
    actorName: user.fullName,
    note: 'Chủ hồ sơ đã thu hồi quyền xem.',
    createdAt: nowIso,
  };
  return {
    ok: true,
    nextState: {
      ...state,
      passportShareGrants: (state.passportShareGrants || []).map((g) =>
        g.id === grantId ? { ...g, status: 'REVOKED', revokedAt: nowIso } : g
      ),
      passportShareAuditLogs: [auditEntry, ...(state.passportShareAuditLogs || [])],
      updatedAt: nowIso,
    },
  };
}
