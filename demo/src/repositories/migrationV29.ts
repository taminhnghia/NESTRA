import type {
  BetaFeedbackRecord,
  CorporateHousingRequest,
  FlexibleRentalOption,
  OwnerStorefrontConfig,
  RentalSearchGroup,
  SmartWishlistEntry,
  SupportTicketRecord,
  UnifiedDatabaseState,
  UniversalFavoriteItem,
} from '../types/domain';

export const V29_SCHEMA_VERSION = 8;

function buildDefaultFlexibleOptions(state: UnifiedDatabaseState): FlexibleRentalOption[] {
  const options: FlexibleRentalOption[] = [];
  for (const room of state.rooms.slice(0, 12)) {
    const base = room.baseRent;
    options.push(
      {
        id: `flex-${room.id}-1_3m`,
        roomId: room.id,
        termType: 'SHORT_1_3M',
        labelVi: 'Ngắn hạn 1–3 tháng',
        labelEn: 'Short-term 1–3 months',
        minMonths: 1,
        maxMonths: 3,
        monthlyRent: Math.round(base * 1.1),
        depositAmount: base,
        advanceMonths: 1,
        discountPercent: 0,
        cancellationPolicyVi: 'Báo trước 15 ngày (mẫu minh họa).',
        cancellationPolicyEn: '15-day notice required (demo sample).',
        active: true,
      },
      {
        id: `flex-${room.id}-6_12m`,
        roomId: room.id,
        termType: 'LONG_6_12M',
        labelVi: 'Dài hạn 6–12 tháng',
        labelEn: 'Long-term 6–12 months',
        minMonths: 6,
        maxMonths: 12,
        monthlyRent: base,
        depositAmount: room.depositAmount,
        advanceMonths: 1,
        discountPercent: 0,
        cancellationPolicyVi: 'Báo trước 30 ngày (mẫu minh họa).',
        cancellationPolicyEn: '30-day notice required (demo sample).',
        active: true,
      },
      {
        id: `flex-${room.id}-sem`,
        roomId: room.id,
        termType: 'SEMESTER',
        labelVi: 'Theo học kỳ (5 tháng)',
        labelEn: 'Semester term (5 months)',
        minMonths: 5,
        maxMonths: 5,
        monthlyRent: Math.round(base * 0.98),
        depositAmount: room.depositAmount,
        advanceMonths: 1,
        discountPercent: 2,
        cancellationPolicyVi: 'Giữ phòng theo học kỳ, báo trước 30 ngày (mẫu).',
        cancellationPolicyEn: 'Semester-aligned stay, 30-day notice (demo).',
        active: true,
      },
      {
        id: `flex-${room.id}-12plus`,
        roomId: room.id,
        termType: 'YEARLY_PLUS',
        labelVi: 'Trên 12 tháng (ưu đãi 5%)',
        labelEn: '12+ months (5% off)',
        minMonths: 12,
        maxMonths: 24,
        monthlyRent: Math.round(base * 0.95),
        depositAmount: room.depositAmount,
        advanceMonths: 1,
        discountPercent: 5,
        cancellationPolicyVi: 'Ưu đãi cam kết dài hạn, báo trước 45 ngày (mẫu).',
        cancellationPolicyEn: 'Long-stay discount, 45-day notice (demo).',
        active: true,
      }
    );
  }
  return options;
}

function buildDefaultGroups(state: UnifiedDatabaseState, nowIso: string): RentalSearchGroup[] {
  const sampleListings = state.listings.filter((l) => l.status === 'PUBLISHED').slice(0, 2);
  const candidateSelections = sampleListings
    .map((l) => {
      const lu = state.listingUnits.find((u) => u.listingId === l.id);
      if (!lu) return null;
      return {
        listingId: l.id,
        roomId: lu.roomId,
        addedByMemberId: 'gm-1',
        addedAt: nowIso,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  return [
    {
      id: 'grp-demo-1',
      name: 'Nhóm bạn tìm nhà Quận Bình Thạnh / Thủ Đức',
      purpose: 'FRIENDS',
      inviteCode: 'NESTRA-GRP1',
      ownerUserId: 'usr-seeker-1',
      city: 'TP. Hồ Chí Minh',
      targetMoveInDate: nowIso.slice(0, 10),
      members: [
        {
          id: 'gm-1',
          userId: 'usr-seeker-1',
          name: 'Minh Anh',
          role: 'OWNER',
          vehicles: 1,
          preference: {
            maxBudgetPerPerson: 2600000,
            preferredDistricts: ['Bình Thạnh', 'Thủ Đức'],
            maxCommuteMinutes: 25,
            requireCooking: true,
            workOrSchoolLabel: 'ĐH Bách Khoa / Quận 1',
          },
          joinedAt: nowIso,
        },
        {
          id: 'gm-2',
          name: 'Hoàng Nam',
          role: 'MEMBER',
          vehicles: 1,
          preference: {
            maxBudgetPerPerson: 2500000,
            preferredDistricts: ['Bình Thạnh'],
            maxCommuteMinutes: 20,
            requireCooking: true,
            workOrSchoolLabel: 'Phú Nhuận',
          },
          joinedAt: nowIso,
        },
        {
          id: 'gm-3',
          name: 'Thu Hà',
          role: 'MEMBER',
          vehicles: 1,
          preference: {
            maxBudgetPerPerson: 2700000,
            preferredDistricts: ['Bình Thạnh', 'Gò Vấp'],
            maxCommuteMinutes: 30,
            requirePrivateBathroom: true,
            workOrSchoolLabel: 'ĐH Ngoại Thương',
          },
          joinedAt: nowIso,
        },
        {
          id: 'gm-4',
          name: 'Đức Khôi',
          role: 'MEMBER',
          vehicles: 0,
          preference: {
            maxBudgetPerPerson: 2400000,
            preferredDistricts: ['Bình Thạnh', 'Thủ Đức'],
            maxCommuteMinutes: 30,
            workOrSchoolLabel: 'Quận 3 (đi xe buýt)',
          },
          joinedAt: nowIso,
        },
      ],
      candidateSelections,
      votes: candidateSelections[0]
        ? [
            {
              memberId: 'gm-1',
              listingId: candidateSelections[0].listingId,
              roomId: candidateSelections[0].roomId,
              choice: 'FAVORITE',
              note: 'Gần trạm xe buýt và có bếp rộng.',
              votedAt: nowIso,
            },
            {
              memberId: 'gm-2',
              listingId: candidateSelections[0].listingId,
              roomId: candidateSelections[0].roomId,
              choice: 'CONSIDER',
              note: 'Cần kiểm tra chỗ để xe máy giờ cao điểm.',
              votedAt: nowIso,
            },
          ]
        : [],
      comments: [
        {
          id: 'gc-1',
          memberId: 'gm-1',
          memberName: 'Minh Anh',
          text: 'Dữ liệu nhóm mẫu để thử bình chọn và chia tiền phòng 4 người.',
          createdAt: nowIso,
        },
      ],
      expensePlan: {
        splitParkingSeparately: true,
        rent: 8000000,
        electricity: 800000,
        water: 400000,
        internet: 200000,
        parkingPerVehicle: 150000,
        otherShared: 0,
      },
      status: 'ACTIVE',
      createdAt: nowIso,
      updatedAt: nowIso,
      isDemo: true,
    },
  ];
}

function buildDefaultCorporateRequests(nowIso: string): CorporateHousingRequest[] {
  return [
    {
      id: 'corp-demo-1',
      requesterUserId: 'usr-seeker-1',
      companyName: 'Công ty Công nghệ Sao Việt (Demo)',
      contactName: 'Trần Minh Quân',
      contactPhoneMasked: '090****888',
      city: 'TP. Hồ Chí Minh',
      district: 'TP. Thủ Đức',
      roomsNeeded: 6,
      peopleCount: 12,
      budgetPerRoomMax: 4500000,
      totalMonthlyBudgetMax: 27000000,
      startDate: nowIso.slice(0, 10),
      leaseTermMonths: 6,
      requirements: ['Máy lạnh', 'Wi-Fi', 'Bãi giữ xe', 'Hóa đơn dịch vụ rõ ràng'],
      note: 'Yêu cầu mẫu minh họa cho luồng nhà ở doanh nghiệp / đội ngũ dự án.',
      status: 'OPEN',
      quotes: [],
      createdAt: nowIso,
      updatedAt: nowIso,
      isDemo: true,
    },
  ];
}

function migrateLegacyFavorites(state: UnifiedDatabaseState, nowIso: string): UniversalFavoriteItem[] {
  const existing = state.universalFavorites || [];
  if (existing.length > 0) return existing;

  const migrated: UniversalFavoriteItem[] = [];
  const seenKeys = new Set<string>();

  for (const listingId of state.savedListingIds || []) {
    const listing = state.listings.find((l) => l.id === listingId);
    if (!listing) continue;
    const key = `LISTING_FAVORITE:${listingId}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    const primaryUnit = state.listingUnits.find((u) => u.listingId === listingId && u.isPrimary)
      || state.listingUnits.find((u) => u.listingId === listingId);
    const room = primaryUnit ? state.rooms.find((r) => r.id === primaryUnit.roomId) : undefined;
    migrated.push({
      id: `ufav-mig-${listingId}`,
      userId: 'usr-seeker-1',
      favoriteType: 'LISTING_FAVORITE',
      targetId: listingId,
      listingId,
      buildingId: listing.buildingId,
      roomId: room?.id,
      label: listing.title,
      note: '',
      priority: 'MEDIUM',
      savedPrice: room?.baseRent,
      savedStatus: room?.status,
      addedAt: nowIso,
      updatedAt: nowIso,
    });
  }
  return migrated;
}

/**
 * Idempotent migration V2.2 (schema v7) -> V2.9 Beta (schema v8).
 * Strictly preserves all V1.0–V2.2 records and never duplicates seeded records on re-run.
 */
export function migrateStateToV29(state: UnifiedDatabaseState): UnifiedDatabaseState {
  const nowIso = new Date().toISOString();
  const alreadyAtV29 = (state.schemaVersion || 1) >= V29_SCHEMA_VERSION;
  const hasSeededCollections =
    Array.isArray(state.rentalSearchGroups) &&
    Array.isArray(state.flexibleRentalPlans) &&
    Array.isArray(state.universalFavorites);

  if (alreadyAtV29 && hasSeededCollections) {
    return state;
  }

  const prevVersion = state.schemaVersion || 7;
  const nextMigrationHistory = [
    ...(state.migrationHistory || []),
    {
      fromVersion: prevVersion,
      toVersion: V29_SCHEMA_VERSION,
      migratedAt: nowIso,
      summary:
        'Upgraded UnifiedDatabaseState to V2.9.0-beta (Universal Favorites, Flexible Rental Plans, Availability Calendar, Corporate Requests, NESTRA Group, Smart Wishlist, Support Tickets, Beta Feedback).',
      warnings: [],
    },
  ];

  const universalFavorites = migrateLegacyFavorites(state, nowIso);
  const flexibleRentalPlans =
    state.flexibleRentalPlans && state.flexibleRentalPlans.length > 0
      ? state.flexibleRentalPlans
      : buildDefaultFlexibleOptions(state);
  const rentalSearchGroups =
    state.rentalSearchGroups && state.rentalSearchGroups.length > 0
      ? state.rentalSearchGroups
      : buildDefaultGroups(state, nowIso);
  const corporateInquiries =
    state.corporateInquiries && state.corporateInquiries.length > 0
      ? state.corporateInquiries
      : buildDefaultCorporateRequests(nowIso);
  const ownerStorefronts: OwnerStorefrontConfig[] = state.ownerStorefronts || [];
  const smartWishlistEntries: SmartWishlistEntry[] = state.smartWishlistEntries || [];
  const supportTickets: SupportTicketRecord[] = state.supportTickets || [];
  const betaFeedbacks: BetaFeedbackRecord[] = state.betaFeedbacks || [];

  return {
    ...state,
    schemaVersion: V29_SCHEMA_VERSION,
    updatedAt: nowIso,
    migrationHistory: nextMigrationHistory,
    universalFavorites,
    flexibleRentalPlans,
    rentalSearchGroups,
    corporateInquiries,
    ownerStorefronts,
    smartWishlistEntries,
    supportTickets,
    betaFeedbacks,
  };
}
