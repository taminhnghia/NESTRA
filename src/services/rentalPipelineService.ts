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

// ==================================================
// UNIVERSAL RENTAL JOURNEY (V3.2 — BATCH 07)
// Links search -> save -> compare -> request -> chat -> viewing -> tour -> offer -> passport -> move-in.
// Never silently picks the first room when roomId is missing.
// Never turns an accepted offer into a legal contract.
// ==================================================
export interface UniversalRentalJourney {
  journeyId: string;
  userId: string;
  workspaceId: string;
  listingId: string;
  propertyId: string;
  unitId?: string;
  roomId?: string;
  bedId?: string;
  currentStage: PipelineStage;
  isLegalContractCreated: false;
  relatedEntityIds: {
    conversationIds: string[];
    appointmentIds: string[];
    tourIds: string[];
    offerIds: string[];
    passportGrantIds: string[];
    checklistIds: string[];
    serviceRequestIds: string[];
  };
  createdAt: string;
  updatedAt: string;
}

export function buildUniversalRentalJourneys(
  state: UnifiedDatabaseState,
  actor: DemoUser,
  workspaceId = 'default'
): UniversalRentalJourney[] {
  const pipelines = buildRentalPipelines(state, actor);
  const tours = (state.tourItineraries || []).filter((t) => t.userId === actor.id);
  const serviceReqs = (state.livingServiceRequests || []).filter((s) => s.userId === actor.id);

  return pipelines.map((p) => {
    const lst = state.listings.find((l) => l.id === p.listingId);
    const bld = lst ? state.buildings.find((b) => b.id === lst.buildingId) : undefined;
    const exactUnit = p.roomId
      ? state.listingUnits.find((lu) => lu.listingId === p.listingId && lu.roomId === p.roomId)
      : undefined;
    const relatedTourIds = tours
      .filter((t) => t.stops.some((s) => s.listingId === p.listingId && (!p.roomId || s.roomId === p.roomId)))
      .map((t) => t.id);
    const relatedServiceIds = serviceReqs
      .filter((s) => !bld || (s.city === bld.city && (!s.district || s.district === bld.district)))
      .map((s) => s.id);

    return {
      journeyId: `jrn::${p.renterUserId}::${p.listingId}::${p.roomId || 'UNSELECTED'}`,
      userId: p.renterUserId,
      workspaceId,
      listingId: p.listingId,
      propertyId: lst?.buildingId || p.listingId,
      unitId: exactUnit?.id,
      roomId: p.roomId || undefined,
      currentStage: p.currentStage,
      isLegalContractCreated: false,
      relatedEntityIds: {
        conversationIds: p.conversationId ? [p.conversationId] : [],
        appointmentIds: p.appointmentId ? [p.appointmentId] : [],
        tourIds: relatedTourIds,
        offerIds: p.offerId ? [p.offerId] : [],
        passportGrantIds: p.passportGrantId ? [p.passportGrantId] : [],
        checklistIds: p.checklistId ? [p.checklistId] : [],
        serviceRequestIds: relatedServiceIds,
      },
      createdAt: p.updatedAt,
      updatedAt: p.updatedAt,
    };
  });
}

// ==================================================
// RENTAL JOURNEY 3.0 (V3.3 — BATCH 10)
// 12 canonical stages: DISCOVER -> MOVE_OUT
// Adds archive support and occupancy/move-in/lease preference metadata.
// ==================================================
export const JOURNEY_3_STAGES = [
  'DISCOVER',
  'SHORTLIST',
  'COMPARE',
  'INQUIRE',
  'VIEWING',
  'OFFER',
  'NEGOTIATION',
  'TERMS_AGREED',
  'PASSPORT_SHARED',
  'MOVE_IN_PREP',
  'LIVING',
  'MOVE_OUT',
] as const;

export type Journey3Stage = (typeof JOURNEY_3_STAGES)[number];

const PIPELINE_TO_JOURNEY3: Record<PipelineStage, Journey3Stage> = {
  INQUIRY: 'INQUIRE',
  VIEWING_REQUESTED: 'VIEWING',
  VIEWING_CONFIRMED: 'VIEWING',
  VIEWING_COMPLETED: 'VIEWING',
  OFFER_SUBMITTED: 'OFFER',
  NEGOTIATING: 'NEGOTIATION',
  TERMS_AGREED: 'TERMS_AGREED',
  PASSPORT_SHARED: 'PASSPORT_SHARED',
  MOVE_IN_PREPARATION: 'MOVE_IN_PREP',
  COMPLETED: 'LIVING',
  CANCELLED: 'MOVE_OUT',
  LOST: 'MOVE_OUT',
};

export interface RentalJourney3Record extends UniversalRentalJourney {
  journey3Stage: Journey3Stage;
  archived: boolean;
  occupancyPreference?: number;
  preferredMoveInDate?: string;
  preferredLeaseMonths?: number;
}

export function buildRentalJourneysV3(
  state: UnifiedDatabaseState,
  actor: DemoUser,
  options: { workspaceId?: string; includeArchived?: boolean } = {}
): RentalJourney3Record[] {
  const workspaceId = options.workspaceId || 'default';
  const base = buildUniversalRentalJourneys(state, actor, workspaceId);
  const offersById = new Map((state.rentalOffers || []).map((o) => [o.id, o]));

  return base
    .map((j) => {
      const offerId = j.relatedEntityIds.offerIds[0];
      const offer = offerId ? offersById.get(offerId) : undefined;
      const archived = j.currentStage === 'CANCELLED' || j.currentStage === 'LOST';
      return {
        ...j,
        journey3Stage: PIPELINE_TO_JOURNEY3[j.currentStage] || 'DISCOVER',
        archived,
        occupancyPreference: offer?.occupants,
        preferredMoveInDate: offer?.moveInDate,
        preferredLeaseMonths: offer?.leaseTermMonths,
      };
    })
    .filter((j) => options.includeArchived || !j.archived);
}

