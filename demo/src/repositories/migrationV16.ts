import type { UnifiedDatabaseState } from '../types/domain';
import { migrateLegacyTourPlansToItineraries } from '../services/tourService';
import { getDataMode } from '../config/runtimeConfig';

export const V16_SCHEMA_VERSION = 6;

export interface V16MigrationResult {
  nextState: UnifiedDatabaseState;
  migrated: boolean;
  warnings: string[];
}

/**
 * Idempotent, non-destructive migration V1.5 -> V1.6.
 * - Preserves ALL V1.0–V1.5 data.
 * - Migrates legacy `tourPlans` into unified `tourItineraries` without losing private notes.
 * - Initializes V1.6 collections cleanly.
 */
export function migrateStateToV16(
  state: UnifiedDatabaseState,
  nowIso: string = new Date().toISOString()
): V16MigrationResult {
  const fromVersion = state.schemaVersion || 1;
  const alreadyV16 =
    fromVersion >= V16_SCHEMA_VERSION &&
    Array.isArray(state.passportShareAuditLogs) &&
    Array.isArray(state.pipelineTransitionLogs) &&
    Array.isArray(state.analyticsEvents) &&
    Array.isArray(state.follows);

  const warnings: string[] = [];
  const { itineraries, migratedCount } = migrateLegacyTourPlansToItineraries(state, nowIso);
  if (migratedCount > 0) {
    warnings.push(`Migrated ${migratedCount} legacy tourPlan(s) into unified tourItineraries.`);
  }

  const history = [...(state.migrationHistory || [])];
  if (!alreadyV16) {
    history.push({
      fromVersion,
      toVersion: V16_SCHEMA_VERSION,
      migratedAt: nowIso,
      summary:
        'Nâng cấp schema V1.6.0: hợp nhất Tour Planner, thêm audit log Rental Passport, Pipeline logs, Analytics events thực tế, Follows và Notification preferences.',
      warnings,
    });
  }

  return {
    migrated: !alreadyV16,
    warnings,
    nextState: {
      ...state,
      schemaVersion: Math.max(fromVersion, V16_SCHEMA_VERSION),
      dataMode: state.dataMode || getDataMode(),
      migrationHistory: history,
      tourItineraries: itineraries,
      passportShareAuditLogs: state.passportShareAuditLogs || [],
      pipelineTransitionLogs: state.pipelineTransitionLogs || [],
      analyticsEvents: state.analyticsEvents || [],
      follows: state.follows || [],
      notificationPreferences: state.notificationPreferences || [],
      viewedListingIds: state.viewedListingIds || [],
      updatedAt: alreadyV16 ? state.updatedAt : nowIso,
    },
  };
}
