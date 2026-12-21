import type {
  DemoUser,
  PipelineStage,
  PipelineTransitionLog,
  RentalPipelineRecord,
  UnifiedDatabaseState,
} from '../types/domain';

const STAGE_ORDER: Record<PipelineStage, number> = {
  INQUIRY: 1,
  VIEWING_REQUESTED: 2,
  VIEWING_CONFIRMED: 3,
  VIEWING_COMPLETED: 4,
  OFFER_SUBMITTED: 5,
  NEGOTIATING: 6,
  TERMS_AGREED: 7,
  PASSPORT_SHARED: 8,
  MOVE_IN_PREPARATION: 9,
  COMPLETED: 10,
  CANCELLED: 90,
  LOST: 91,
};

/**
 * Single source of truth Rental Pipeline derived dynamically from existing domain entities
 * (Conversation, Appointment, RentalOffer, PassportShareGrant, MoveInChecklist).
 *
 * - Never creates stale duplicate entity copies.
 * - Never locks rooms automatically on inquiry/viewing/offer.
 * - Never marks TERMS_AGREED as a legal contract (`isLegalContractCreated: false`).
 */
export function buildRentalPipelines(
  state: UnifiedDatabaseState,
  actor?: DemoUser
): RentalPipelineRecord[] {
  const map = new Map<string, RentalPipelineRecord>();
  const isAdmin = actor && (actor.role === 'admin' || actor.role === 'super_admin');

  const upsert = (
    listingId: string,
    roomId: string | undefined,
    renterUserId: string,
    stage: PipelineStage,
    updatedAt: string,
    refs: Partial<RentalPipelineRecord>
  ) => {
    const listing = state.listings.find((l) => l.id === listingId);
    if (!listing) return;
    const effectiveRoomId =
      roomId || state.listingUnits.find((lu) => lu.listingId === listingId)?.roomId || '';
    const room = effectiveRoomId ? state.rooms.find((r) => r.id === effectiveRoomId) : undefined;
    const hostUserId = listing.landlordUserId;

    if (
      actor &&
      !isAdmin &&
      actor.id !== renterUserId &&
      actor.id !== hostUserId &&
      !actor.organizationIds.includes(listing.organizationId)
    ) {
      return;
    }

    const key = `${renterUserId}::${listingId}::${effectiveRoomId}`;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        key,
        listingId,
        listingTitle: listing.title,
        roomId: effectiveRoomId,
        roomCode: room?.code || effectiveRoomId,
        renterUserId,
        hostUserId,
        organizationId: listing.organizationId,
        currentStage: stage,
        isLegalContractCreated: false,
        updatedAt,
        ...refs,
      });
      return;
    }

    const nextStage =
      STAGE_ORDER[stage] < 90 && STAGE_ORDER[existing.currentStage] < 90
        ? STAGE_ORDER[stage] >= STAGE_ORDER[existing.currentStage]
          ? stage
          : existing.currentStage
        : updatedAt >= existing.updatedAt
          ? stage
          : existing.currentStage;

    map.set(key, {
      ...existing,
      ...refs,
      currentStage: nextStage,
      isLegalContractCreated: false,
      updatedAt: updatedAt > existing.updatedAt ? updatedAt : existing.updatedAt,
    });
  };

  for (const conv of state.conversations || []) {
    if (!conv.listingId) continue;
    const lst = state.listings.find((l) => l.id === conv.listingId);
    if (!lst) continue;
    const renterId = conv.participantUserIds.find((id) => id !== lst.landlordUserId);
    if (!renterId) continue;
    upsert(conv.listingId, conv.roomId, renterId, 'INQUIRY', conv.lastMessageAt, {
      conversationId: conv.id,
    });
  }

  for (const apt of state.appointments || []) {
    if (!apt.seekerUserId) continue;
    let stage: PipelineStage = 'VIEWING_REQUESTED';
    if (apt.status === 'CONFIRMED') stage = 'VIEWING_CONFIRMED';
    else if (apt.status === 'COMPLETED') stage = 'VIEWING_COMPLETED';
    else if (apt.status === 'CANCELLED' || apt.status === 'DECLINED') stage = 'CANCELLED';
    upsert(apt.listingId, apt.roomId, apt.seekerUserId, stage, apt.updatedAt, {
      appointmentId: apt.id,
    });
  }

  for (const off of state.rentalOffers || []) {
    let stage: PipelineStage = 'OFFER_SUBMITTED';
    if (off.status === 'COUNTERED') stage = 'NEGOTIATING';
    else if (off.status === 'ACCEPTED') stage = 'TERMS_AGREED';
    else if (off.status === 'REJECTED' || off.status === 'EXPIRED') stage = 'LOST';
    else if (off.status === 'WITHDRAWN') stage = 'CANCELLED';
    upsert(off.listingId, off.roomId, off.renterUserId, stage, off.updatedAt, {
      offerId: off.id,
    });
  }

  for (const grant of state.passportShareGrants || []) {
    if (!grant.listingId || grant.status !== 'ACTIVE') continue;
    upsert(grant.listingId, grant.roomId, grant.ownerUserId, 'PASSPORT_SHARED', grant.createdAt, {
      passportGrantId: grant.id,
    });
  }

  for (const cl of state.moveInChecklists || []) {
    if (!cl.listingId) continue;
    const allDone = cl.tasks.length > 0 && cl.tasks.every((t) => t.done);
    upsert(cl.listingId, cl.roomId, cl.userId, allDone ? 'COMPLETED' : 'MOVE_IN_PREPARATION', cl.updatedAt, {
      checklistId: cl.id,
    });
  }

  return Array.from(map.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function appendPipelineTransitionLog(
  state: UnifiedDatabaseState,
  entry: Omit<PipelineTransitionLog, 'id' | 'changedAt'>,
  nowIso: string = new Date().toISOString()
): UnifiedDatabaseState {
  const log: PipelineTransitionLog = {
    ...entry,
    id: `pipe-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    changedAt: nowIso,
  };
  return {
    ...state,
    pipelineTransitionLogs: [log, ...(state.pipelineTransitionLogs || [])],
  };
}
