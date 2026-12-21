import type { LivingServiceWorkflowStatus, RentalProposalStatus, UnifiedDatabaseState } from '../types/domain';

export const V15_SCHEMA_VERSION = 5;

function mapLegacyServiceStatus(status: string): LivingServiceWorkflowStatus {
  switch (status) {
    case 'SUBMITTED':
      return 'REQUESTED';
    case 'CONTACTED':
      return 'RECEIVED';
    case 'SCHEDULED':
      return 'SCHEDULED';
    case 'CANCELLED':
      return 'CANCELLED';
    case 'REQUESTED':
    case 'RECEIVED':
    case 'QUOTED':
    case 'ACCEPTED':
    case 'IN_PROGRESS':
    case 'COMPLETED':
    case 'DISPUTED':
      return status;
    default:
      return 'REQUESTED';
  }
}

function dedupe<T extends { id: string }>(arr: T[] | undefined): T[] {
  if (!Array.isArray(arr)) return [];
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of arr) {
    if (!item || typeof item.id !== 'string' || seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

export interface V15MigrationResult {
  nextState: UnifiedDatabaseState;
  migrated: boolean;
  warnings: string[];
}

/**
 * Idempotent, non-destructive migration V1.4 -> V1.5.
 * Never removes V1.0-V1.4 records; normalizes proposal statusHistory and living service workflow status.
 */
export function migrateStateToV15(
  state: UnifiedDatabaseState,
  nowIso: string = new Date().toISOString()
): V15MigrationResult {
  const fromVersion = state.schemaVersion || 1;
  const alreadyV15 =
    fromVersion >= V15_SCHEMA_VERSION &&
    Array.isArray(state.conversations) &&
    Array.isArray(state.rentalOffers) &&
    Array.isArray(state.tourItineraries) &&
    Array.isArray(state.moveInChecklists);

  const warnings: string[] = [];

  const rentalRequests = (state.rentalRequests || []).map((req) => ({
    ...req,
    proposals: (req.proposals || []).map((p) => {
      const normalizedStatus = (p.status || 'PENDING') as RentalProposalStatus;
      const room = p.roomId ? state.rooms.find((r) => r.id === p.roomId) : undefined;
      return {
        ...p,
        roomCode: p.roomCode || room?.code,
        buildingId: p.buildingId || room?.buildingId,
        status: normalizedStatus,
        statusHistory:
          p.statusHistory && p.statusHistory.length > 0
            ? p.statusHistory
            : [
                {
                  status: normalizedStatus,
                  actorUserId: p.senderUserId,
                  actorName: p.senderName,
                  note: 'Migrated from V1.4',
                  changedAt: p.createdAt || nowIso,
                },
              ],
        expiresAt: p.expiresAt || new Date(new Date(p.createdAt || nowIso).getTime() + 14 * 86_400_000).toISOString(),
        updatedAt: p.updatedAt || p.createdAt || nowIso,
      };
    }),
  }));

  const livingServiceRequests = (state.livingServiceRequests || []).map((r) => {
    const mapped = mapLegacyServiceStatus(r.status);
    if (mapped !== r.status) {
      warnings.push(`Living service request ${r.id}: migrated status ${r.status} -> ${mapped}`);
    }
    return {
      ...r,
      status: mapped,
      statusHistory:
        r.statusHistory && r.statusHistory.length > 0
          ? r.statusHistory
          : [
              {
                status: mapped,
                actorUserId: r.userId,
                actorName: r.contactName || 'Customer',
                changedAt: r.createdAt || nowIso,
              },
            ],
      updatedAt: r.updatedAt || r.createdAt || nowIso,
    };
  });

  const history = dedupe(
    (state.migrationHistory || []).map((h, idx) => ({ ...h, id: `${h.fromVersion}-${h.toVersion}-${idx}` }))
  ).map(({ id: _id, ...rest }) => rest);

  if (!alreadyV15) {
    history.push({
      fromVersion,
      toVersion: V15_SCHEMA_VERSION,
      migratedAt: nowIso,
      summary: `Nâng cấp schema V1.5.0: giữ nguyên toàn bộ dữ liệu cũ, bổ sung Chat, Offer, Tour V1.5, Roommate Connections, Service Quotes, Passport và Move-In Checklist.`,
      warnings,
    });
  }

  return {
    migrated: !alreadyV15,
    warnings,
    nextState: {
      ...state,
      schemaVersion: Math.max(fromVersion, V15_SCHEMA_VERSION),
      migrationHistory: history,
      rentalRequests,
      livingServiceRequests,
      conversations: dedupe(state.conversations),
      chatMessages: dedupe(state.chatMessages),
      rentalOffers: dedupe(state.rentalOffers),
      tourItineraries: dedupe(state.tourItineraries),
      roommateConnections: dedupe(state.roommateConnections),
      livingServiceQuotes: dedupe(state.livingServiceQuotes),
      livingServiceReviews: dedupe(state.livingServiceReviews),
      livingServiceDisputes: dedupe(state.livingServiceDisputes),
      commuteSavedPlaces: dedupe(state.commuteSavedPlaces),
      rentalPassports: dedupe(state.rentalPassports),
      passportShareGrants: dedupe(state.passportShareGrants),
      moveInChecklists: dedupe(state.moveInChecklists),
      updatedAt: nowIso,
    },
  };
}
