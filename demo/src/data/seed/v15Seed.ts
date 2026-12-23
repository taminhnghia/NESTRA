import type {
  ChatMessage,
  Conversation,
  LivingServiceQuote,
  LivingServiceRequest,
  LivingServiceWorkflowStatus,
  MoveInChecklist,
  MoveInTask,
  RentalOffer,
  RentalOfferStatus,
  RentalPassport,
  RoommateConnection,
  RoommateInvite,
  TourItinerary,
  UnifiedDatabaseState,
} from '../../types/domain';
import { LIVING_SERVICE_CATEGORIES } from '../../types/v14';
import { MOVE_IN_GROUP_META } from '../../types/v15';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildDefaultMoveInTasks(moveInDate: string): MoveInTask[] {
  const baseDate = new Date(moveInDate || Date.now());
  const addDays = (d: number) =>
    new Date(baseDate.getTime() + d * 86_400_000).toISOString().slice(0, 10);

  return MOVE_IN_GROUP_META.map((g, idx) => ({
    id: `mit-${g.key}`,
    group: g.key,
    titleVi: g.vi,
    titleEn: g.en,
    done: idx < 2,
    dueDate: addDays(idx < 5 ? -1 : idx < 9 ? 0 : 3),
    note: '',
    linkedServiceCategory: g.linkedServiceCategory,
  }));
}

/**
 * Deterministic V1.5.0 seed generator (idempotent).
 * Produces:
 * - 25 conversations & 100 chat messages
 * - 15 rental offers (10 with counter-offer rounds)
 * - 8 tour itineraries
 * - 20 roommate invites & 10 roommate connections
 * - 20 living service requests & 10 quotes
 * - 10 move-in checklists
 * - Default rental passport for demo renter
 */
export function hydrateV15DemoData(state: UnifiedDatabaseState): UnifiedDatabaseState {
  const hasV15 =
    (state.conversations || []).some((c) => c.id.startsWith('v15-conv-')) &&
    (state.chatMessages || []).some((m) => m.id.startsWith('v15-msg-')) &&
    (state.rentalOffers || []).some((o) => o.id.startsWith('v15-off-')) &&
    (state.tourItineraries || []).some((t) => t.id.startsWith('v15-tour-')) &&
    (state.moveInChecklists || []).some((m) => m.id.startsWith('v15-mic-'));

  if (hasV15) return state;

  const rng = mulberry32(20261221);
  const nowMs = Date.UTC(2026, 11, 21, 9, 0, 0);
  const isoAgo = (hours: number) => new Date(nowMs - hours * 3_600_000).toISOString();
  const futureDate = (days: number) => new Date(nowMs + days * 86_400_000).toISOString().slice(0, 10);

  const listings = state.listings.filter((l) => l.status === 'PUBLISHED');
  const getListing = (idx: number) => listings[idx % Math.max(1, listings.length)];
  const getRoomForListing = (listingId: string | undefined) => {
    if (!listingId) return state.rooms[0];
    const lu = state.listingUnits.find((u) => u.listingId === listingId);
    return (lu ? state.rooms.find((r) => r.id === lu.roomId) : undefined) || state.rooms[0];
  };
  const getBuilding = (buildingId: string | undefined) =>
    state.buildings.find((b) => b.id === buildingId) || state.buildings[0];

  const seekerPool = ['usr-seeker-1', 'usr-tenant-1', 'usr-tenant-2', 'usr-tenant-empty'];
  const hostPool = ['usr-landlord-1', 'usr-landlord-2', 'usr-landlord-3', 'usr-pm-1'];
  const nameOf = (id: string) => state.users.find((u) => u.id === id)?.fullName || id;
  const roleOf = (id: string) => state.users.find((u) => u.id === id)?.role || 'tenant';

  // 1. 25 conversations + 100 chat messages (4 per conversation)
  const conversations: Conversation[] = [...(state.conversations || [])];
  const chatMessages: ChatMessage[] = [...(state.chatMessages || [])];
  const sampleMsgs = [
    ['Phòng này còn trống không ạ?', 'Dạ còn trống nhé, bạn có muốn hẹn lịch xem phòng không?', 'Điện nước tính theo giá nào vậy ạ?', 'Dạ điện 3.500đ/kWh, nước 100.000đ/người/tháng. Đã công khai trên tin đăng.'],
    ['Cho mình hỏi tổng chi phí thực tế gồm gửi xe khoảng bao nhiêu?', 'Tổng ước tính khoảng giá thuê + điện nước + gửi xe 120k/tháng nhé.', 'Có cho nuôi mèo nhỏ không?', 'Chủ nhà đồng ý thú cưng nhỏ, cam kết giữ vệ sinh và không gây ồn.'],
    ['Chiều nay 17h mình ghé xem phòng được không?', 'Được ạ, mình giữ khung 17:00 – 17:30 cho bạn xem thực tế.', 'Cần mang theo giấy tờ gì không?', 'Bạn chỉ cần đến đúng hẹn, chưa cần đặt cọc khi chưa ký hợp đồng.'],
    ['Nếu ký 12 tháng có ưu đãi giá thuê không ạ?', 'Bạn có thể gửi đề nghị giá chính thức ngay trên mục NESTRA Offer để mình phản hồi.', 'Mình sẽ gửi đề nghị ngay hôm nay, cảm ơn bạn.', 'Rất vui được hỗ trợ bạn!'],
  ];

  if (!conversations.some((c) => c.id.startsWith('v15-conv-'))) {
    for (let i = 0; i < 25; i++) {
      const convId = `v15-conv-${i + 1}`;
      const lst = getListing(i);
      const rm = getRoomForListing(lst?.id);
      const seekerId = seekerPool[i % seekerPool.length];
      const hostId = lst?.landlordUserId || hostPool[i % hostPool.length];
      const pair = sampleMsgs[i % sampleMsgs.length];
      const baseHours = (25 - i) * 3;
      const lastText = pair[3];
      const lastAt = isoAgo(baseHours);

      conversations.push({
        id: convId,
        listingId: lst?.id,
        roomId: rm?.id,
        subject: lst ? `${lst.title}` : `Trao đổi thuê phòng Demo #${i + 1}`,
        participantUserIds: [seekerId, hostId],
        participantNames: { [seekerId]: nameOf(seekerId), [hostId]: nameOf(hostId) },
        participantRoles: { [seekerId]: roleOf(seekerId), [hostId]: roleOf(hostId) },
        unreadByUserId: { [seekerId]: i % 5 === 0 ? 1 : 0, [hostId]: i % 4 === 0 ? 1 : 0 },
        archivedByUserIds: i >= 22 ? [seekerId] : [],
        blockedByUserIds: [],
        reportedCount: 0,
        lastMessageText: lastText,
        lastMessageAt: lastAt,
        createdAt: isoAgo(baseHours + 4),
        updatedAt: lastAt,
        isDemo: true,
      });

      for (let m = 0; m < 4; m++) {
        const sender = m % 2 === 0 ? seekerId : hostId;
        const createdAt = isoAgo(baseHours + (3 - m));
        chatMessages.push({
          id: `v15-msg-${i * 4 + m + 1}`,
          conversationId: convId,
          senderUserId: sender,
          senderName: nameOf(sender),
          senderRole: roleOf(sender),
          text: pair[m],
          card:
            m === 0 && lst && rm
              ? {
                  kind: 'LISTING',
                  entityId: lst.id,
                  title: lst.title,
                  subtitle: `${rm.code} • ${rm.area}m²`,
                  priceLabel: `${rm.baseRent.toLocaleString('vi-VN')} đ/tháng`,
                }
              : undefined,
          readByUserIds: [sender],
          createdAt,
          isDemo: true,
        });
      }
    }
  }

  // 2. 15 rental offers (first 10 have counter-offer rounds)
  const rentalOffers: RentalOffer[] = [...(state.rentalOffers || [])];
  if (!rentalOffers.some((o) => o.id.startsWith('v15-off-'))) {
    const statuses: RentalOfferStatus[] = [
      'COUNTERED',
      'COUNTERED',
      'ACCEPTED',
      'SUBMITTED',
      'REJECTED',
      'COUNTERED',
      'WITHDRAWN',
      'EXPIRED',
      'COUNTERED',
      'SUBMITTED',
      'ACCEPTED',
      'SUBMITTED',
      'DRAFT',
      'SUBMITTED',
      'REJECTED',
    ];
    for (let i = 0; i < 15; i++) {
      const lst = getListing(i + 2);
      const rm = getRoomForListing(lst?.id);
      if (!lst || !rm) continue;
      const renterId = seekerPool[i % seekerPool.length];
      const hostId = lst.landlordUserId || hostPool[i % hostPool.length];
      const listedRent = rm.baseRent;
      const discount = 100_000 + Math.floor(rng() * 4) * 100_000;
      const offeredRent = Math.max(1_000_000, listedRent - discount);
      const hasCounter = i < 10;
      const counterRent = offeredRent + Math.round((listedRent - offeredRent) / 2 / 50_000) * 50_000;
      const status = statuses[i];
      const createdAt = isoAgo((20 - i) * 5);

      const revisions: import('../../types/v15').OfferRevision[] = [
        {
          version: 1,
          actorUserId: renterId,
          actorName: nameOf(renterId),
          actorSide: 'RENTER',
          offeredRent,
          depositAmount: rm.depositAmount,
          leaseTermMonths: i % 2 === 0 ? 12 : 6,
          moveInDate: futureDate(7 + (i % 15)),
          note: `Mong muốn thuê dài hạn ${i % 2 === 0 ? 12 : 6} tháng, giữ gìn phòng cẩn thận.`,
          createdAt,
        },
      ];
      if (hasCounter) {
        revisions.push({
          version: 2,
          actorUserId: hostId,
          actorName: nameOf(hostId),
          actorSide: 'HOST',
          offeredRent: counterRent,
          depositAmount: rm.depositAmount,
          leaseTermMonths: 12,
          moveInDate: futureDate(7 + (i % 15)),
          note: `Đề xuất mức ${counterRent.toLocaleString('vi-VN')} đ/tháng nếu ký 12 tháng.`,
          createdAt: isoAgo((20 - i) * 5 - 2),
        });
      }

      rentalOffers.push({
        id: `v15-off-${i + 1}`,
        listingId: lst.id,
        roomId: rm.id,
        listingTitle: lst.title,
        roomCode: rm.code,
        organizationId: lst.organizationId,
        renterUserId: renterId,
        renterName: nameOf(renterId),
        hostUserId: hostId,
        hostName: nameOf(hostId),
        listedRent,
        listedDeposit: rm.depositAmount,
        offeredRent: hasCounter ? counterRent : offeredRent,
        depositAmount: rm.depositAmount,
        leaseTermMonths: hasCounter ? 12 : i % 2 === 0 ? 12 : 6,
        moveInDate: futureDate(7 + (i % 15)),
        occupants: (i % 2) + 1,
        estimatedMonthlyTotal: (hasCounter ? counterRent : offeredRent) + 550_000,
        status,
        revisions,
        note: revisions[revisions.length - 1].note,
        expiresAt: status === 'EXPIRED' ? isoAgo(24) : new Date(nowMs + 7 * 86_400_000).toISOString(),
        acceptedAt: status === 'ACCEPTED' ? isoAgo(6) : undefined,
        conversationId: `v15-conv-${(i % 25) + 1}`,
        createdAt,
        updatedAt: isoAgo((20 - i) * 5 - 2),
        isDemo: true,
      });
    }
  }

  // 3. 8 tour itineraries
  const tourItineraries: TourItinerary[] = [...(state.tourItineraries || [])];
  if (!tourItineraries.some((t) => t.id.startsWith('v15-tour-'))) {
    const startTimes = ['09:00', '14:00', '10:00', '15:30'];
    for (let i = 0; i < 8; i++) {
      const userId = seekerPool[i % seekerPool.length];
      const stopCount = 2 + (i % 3);
      const stops = [];
      let totalKm = 0;
      let totalTravelMin = 0;
      let cursorMinutes = i % 2 === 0 ? 9 * 60 : 14 * 60;
      const fmtTime = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

      for (let s = 0; s < stopCount; s++) {
        const lst = getListing(i * 3 + s);
        const rm = getRoomForListing(lst?.id);
        const bld = getBuilding(lst?.buildingId);
        if (!lst || !rm) continue;
        const travelKm = s === 0 ? 0 : Number((1.2 + rng() * 3.5).toFixed(1));
        const travelMin = s === 0 ? 0 : Math.round((travelKm / 22) * 60 + 5);
        totalKm += travelKm;
        totalTravelMin += travelMin;
        cursorMinutes += travelMin;
        const arr = fmtTime(cursorMinutes);
        cursorMinutes += 30;
        const dep = fmtTime(cursorMinutes);
        cursorMinutes += 15;
        stops.push({
          id: `v15-stop-${i + 1}-${s + 1}`,
          order: s + 1,
          listingId: lst.id,
          roomId: rm.id,
          listingTitle: lst.title,
          roomCode: rm.code,
          district: bld?.district || 'Quận 10',
          address: bld?.address || '',
          latitude: bld?.latitude,
          longitude: bld?.longitude,
          hostUserId: lst.landlordUserId,
          hostConfirmedStatus: s === 0 ? ('CONFIRMED' as const) : ('PENDING' as const),
          arrivalTime: arr,
          departureTime: dep,
          viewingMinutes: 30,
          bufferMinutes: 15,
          travelFromPrevKm: s === 0 ? undefined : travelKm,
          travelFromPrevMinutes: s === 0 ? undefined : travelMin,
          privateNote: s === 0 ? 'Kiểm tra áp lực nước và ánh sáng ban công.' : '',
        });
      }

      tourItineraries.push({
        id: `v15-tour-${i + 1}`,
        userId,
        title: `Hành trình xem phòng #${i + 1} (${stops[0]?.district || 'TP.HCM'})`,
        tourDate: futureDate(1 + (i % 7)),
        startTime: startTimes[i % startTimes.length],
        endTime: '18:00',
        travelMode: i % 3 === 0 ? 'CAR' : 'MOTORBIKE',
        defaultViewingMinutes: 30,
        defaultBufferMinutes: 15,
        stops,
        totalDistanceKm: Number(totalKm.toFixed(1)),
        totalTravelMinutes: totalTravelMin,
        isHeuristicEstimate: true,
        warnings: [],
        status: i === 0 ? 'ACTIVE' : 'DRAFT',
        createdAt: isoAgo(12 + i * 2),
        updatedAt: isoAgo(i + 1),
        isDemo: true,
      });
    }
  }

  // 4. 20 roommate invites & 10 roommate connections
  const roommateInvites: RoommateInvite[] = [...(state.roommateInvites || [])];
  const roommateConnections: RoommateConnection[] = [...(state.roommateConnections || [])];
  const rmProfiles = state.roommateProfiles || [];
  if (!roommateInvites.some((r) => r.id.startsWith('v15-rmi-')) && rmProfiles.length > 0) {
    for (let i = 0; i < 20; i++) {
      const profile = rmProfiles[i % rmProfiles.length];
      const fromId = seekerPool[i % seekerPool.length];
      const toId = profile.userId !== fromId ? profile.userId : seekerPool[(i + 1) % seekerPool.length];
      const status = i < 10 ? 'ACCEPTED' : i < 16 ? 'PENDING' : i < 18 ? 'REJECTED' : 'WITHDRAWN';
      roommateInvites.push({
        id: `v15-rmi-${i + 1}`,
        profileId: profile.id,
        fromUserId: fromId,
        fromName: nameOf(fromId),
        toUserId: toId,
        message: 'Mình thấy ngân sách và giờ giấc sinh hoạt khá khớp, kết nối trao đổi nhé!',
        status,
        createdAt: isoAgo((22 - i) * 3),
        updatedAt: isoAgo((22 - i) * 2),
        isDemo: true,
      });

      if (i < 10) {
        roommateConnections.push({
          id: `v15-rmc-${i + 1}`,
          profileId: profile.id,
          userIds: [fromId, toId],
          userNames: { [fromId]: nameOf(fromId), [toId]: nameOf(toId) },
          sharedCity: profile.city,
          sharedDistrict: profile.district,
          status: 'ACTIVE',
          conversationId: `v15-conv-${(i % 25) + 1}`,
          createdAt: isoAgo((12 - i) * 3),
          isDemo: true,
        });
      }
    }
  }

  // 5. 20 living service requests + 10 quotes
  const livingServiceRequests: LivingServiceRequest[] = [...(state.livingServiceRequests || [])];
  const livingServiceQuotes: LivingServiceQuote[] = [...(state.livingServiceQuotes || [])];
  const providers = state.livingServiceProviders || [];
  if (!livingServiceRequests.some((r) => r.id.startsWith('v15-srq-'))) {
    const svcStatuses: LivingServiceWorkflowStatus[] = [
      'QUOTED',
      'QUOTED',
      'ACCEPTED',
      'SCHEDULED',
      'IN_PROGRESS',
      'COMPLETED',
      'REQUESTED',
      'RECEIVED',
      'CANCELLED',
      'DISPUTED',
    ];
    for (let i = 0; i < 20; i++) {
      const cat = LIVING_SERVICE_CATEGORIES[i % LIVING_SERVICE_CATEGORIES.length];
      const provider = providers[i % Math.max(1, providers.length)];
      const reqId = `v15-srq-${i + 1}`;
      const userId = seekerPool[i % seekerPool.length];
      const status = svcStatuses[i % svcStatuses.length];
      const quoteId = i < 10 ? `v15-sq-${i + 1}` : undefined;
      const createdAt = isoAgo((24 - i) * 4);

      livingServiceRequests.push({
        id: reqId,
        userId,
        providerId: provider?.id,
        category: cat.key,
        city: provider?.cities[0] || 'TP. Hồ Chí Minh',
        district: provider?.districts[0] || 'Quận 10',
        preferredDate: futureDate(2 + (i % 10)),
        preferredSlot: i % 2 === 0 ? '09:00 – 11:00' : '14:00 – 16:00',
        contactName: nameOf(userId),
        contactPhone: `0900***${String(100 + i).slice(-3)}`,
        note: `Yêu cầu mẫu ${cat.vi} (Demo #${i + 1})`,
        status,
        acceptedQuoteId: ['ACCEPTED', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED'].includes(status) ? quoteId : undefined,
        scheduledDate: ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED'].includes(status) ? futureDate(3) : undefined,
        scheduledSlot: ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED'].includes(status) ? '09:00 – 11:00' : undefined,
        completedAt: status === 'COMPLETED' ? isoAgo(2) : undefined,
        statusHistory: [
          { status: 'REQUESTED', actorUserId: userId, actorName: nameOf(userId), changedAt: createdAt },
          ...(status !== 'REQUESTED'
            ? [{ status, actorUserId: provider?.id || 'usr-admin', actorName: provider?.name || 'Provider Demo', changedAt: isoAgo((24 - i) * 4 - 2) }]
            : []),
        ],
        createdAt,
        updatedAt: isoAgo((24 - i) * 4 - 2),
        isDemo: true,
      });

      if (i < 10 && provider) {
        livingServiceQuotes.push({
          id: quoteId!,
          requestId: reqId,
          providerId: provider.id,
          providerName: provider.name,
          quotedPrice: provider.referencePriceMin + Math.round(((provider.referencePriceMax - provider.referencePriceMin) * 0.45) / 10_000) * 10_000,
          currency: 'VND',
          estimatedDurationLabel: '2–3 giờ',
          includedItems: 'Nhân công, dụng cụ tiêu chuẩn và kiểm tra hoàn tất',
          excludedItems: 'Vật tư thay thế phát sinh ngoài danh mục',
          validUntil: new Date(nowMs + 7 * 86_400_000).toISOString(),
          createdAt: isoAgo((24 - i) * 4 - 1),
          status: ['ACCEPTED', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED'].includes(status) ? 'ACCEPTED' : 'PENDING',
        });
      }
    }
  }

  // 6. 10 move-in checklists
  const moveInChecklists: MoveInChecklist[] = [...(state.moveInChecklists || [])];
  if (!moveInChecklists.some((c) => c.id.startsWith('v15-mic-'))) {
    for (let i = 0; i < 10; i++) {
      const lst = getListing(i);
      const rm = getRoomForListing(lst?.id);
      const userId = seekerPool[i % seekerPool.length];
      const moveInDate = futureDate(5 + i * 2);
      moveInChecklists.push({
        id: `v15-mic-${i + 1}`,
        userId,
        title: lst ? `Chuẩn bị nhận phòng — ${rm?.code || ''}` : `Checklist chuyển nhà #${i + 1}`,
        listingId: lst?.id,
        roomId: rm?.id,
        moveInDate,
        tasks: buildDefaultMoveInTasks(moveInDate),
        createdAt: isoAgo(10 + i),
        updatedAt: isoAgo(i),
        isDemo: true,
      });
    }
  }

  // 7. Default Rental Passport for primary demo seeker
  const rentalPassports: RentalPassport[] = [...(state.rentalPassports || [])];
  if (!rentalPassports.some((p) => p.userId === 'usr-seeker-1')) {
    rentalPassports.push({
      id: 'v15-pass-seeker-1',
      userId: 'usr-seeker-1',
      displayName: nameOf('usr-seeker-1'),
      occupation: 'Sinh viên / Nhân viên văn phòng (Demo)',
      occupants: 2,
      expectedMoveIn: futureDate(14),
      preferredTermMonths: 12,
      budgetMin: 4_000_000,
      budgetMax: 6_500_000,
      hasPets: true,
      petNote: '1 mèo nhà đã tiêm phòng, giữ vệ sinh',
      lifestyleNote: 'Yên tĩnh sau 22:30, không hút thuốc, thích nấu ăn gọn gàng.',
      contactPhoneMasked: '090***101',
      defaultVisibleFields: ['displayName', 'occupation', 'occupants', 'expectedMoveIn', 'preferredTermMonths', 'budgetRange', 'hasPets'],
      updatedAt: isoAgo(2),
    });
  }

  return {
    ...state,
    conversations,
    chatMessages,
    rentalOffers,
    tourItineraries,
    roommateInvites,
    roommateConnections,
    livingServiceRequests,
    livingServiceQuotes,
    moveInChecklists,
    rentalPassports,
    passportShareGrants: state.passportShareGrants || [],
    commuteSavedPlaces: state.commuteSavedPlaces || [],
    livingServiceReviews: state.livingServiceReviews || [],
    livingServiceDisputes: state.livingServiceDisputes || [],
    seedVersion: '1.5.0',
  };
}
