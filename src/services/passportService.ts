import type {
  DemoUser,
  PassportFieldKey,
  PassportShareGrant,
  RentalPassport,
  UnifiedDatabaseState,
} from '../types/domain';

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

export function createPassportShareGrant(
  state: UnifiedDatabaseState,
  user: DemoUser,
  input: {
    recipientUserId: string;
    recipientName: string;
    sharedFields: PassportFieldKey[];
    listingId?: string;
    conversationId?: string;
    expiresInDays?: number;
  },
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; grant: PassportShareGrant } | { ok: false; error: string } {
  const passport = (state.rentalPassports || []).find((p) => p.userId === user.id);
  if (!passport) {
    return { ok: false, error: 'Bạn cần lưu hồ sơ thuê (Rental Passport) trước khi chia sẻ.' };
  }
  if (input.sharedFields.length === 0) {
    return { ok: false, error: 'Vui lòng chọn ít nhất 1 trường thông tin để chia sẻ.' };
  }

  const grant: PassportShareGrant = {
    id: `psg-${Date.now()}-${Math.floor(Math.random() * 100)}`,
    passportId: passport.id,
    ownerUserId: user.id,
    recipientUserId: input.recipientUserId,
    recipientName: input.recipientName,
    listingId: input.listingId,
    conversationId: input.conversationId,
    sharedFields: Array.from(new Set(input.sharedFields)),
    status: 'ACTIVE',
    expiresAt: new Date(
      new Date(nowIso).getTime() + (input.expiresInDays || 14) * 86_400_000
    ).toISOString(),
    createdAt: nowIso,
  };

  return {
    ok: true,
    grant,
    nextState: {
      ...state,
      passportShareGrants: [grant, ...(state.passportShareGrants || [])],
      updatedAt: nowIso,
    },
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
  return {
    ok: true,
    nextState: {
      ...state,
      passportShareGrants: (state.passportShareGrants || []).map((g) =>
        g.id === grantId ? { ...g, status: 'REVOKED', revokedAt: nowIso } : g
      ),
      updatedAt: nowIso,
    },
  };
}
