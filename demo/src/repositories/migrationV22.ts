import type { UnifiedDatabaseState } from '../types/domain';
import { buildSeedV22Data } from '../data/seed/v22Seed';

export const V22_SCHEMA_VERSION = 7;

/**
 * Idempotent migration V1.6 (schema v6) -> V2.2 (schema v7).
 * Strictly preserves all V1.0–V1.6 records and seeds missing V2.2 collections once.
 */
export function migrateStateToV22(state: UnifiedDatabaseState): UnifiedDatabaseState {
  const nowIso = new Date().toISOString();
  const seed = buildSeedV22Data(nowIso);

  const alreadyAtV22 = (state.schemaVersion || 1) >= V22_SCHEMA_VERSION;
  const hasAnySeed =
    (state.operatorProfiles && state.operatorProfiles.length > 0) ||
    (state.subscriptionPlans && state.subscriptionPlans.length > 0);

  if (alreadyAtV22 && hasAnySeed) {
    return state;
  }

  const prevVersion = state.schemaVersion || 6;
  const nextMigrationHistory = [
    ...(state.migrationHistory || []),
    {
      fromVersion: prevVersion,
      toVersion: V22_SCHEMA_VERSION,
      migratedAt: nowIso,
      summary:
        'Upgraded UnifiedDatabaseState to V2.2.0 (Partners, Distribution Grants, Monetization Sandbox, Multi-Journey, Smart Alerts, NESTRA Pro Mock Sync, Moderation Cases, Master Data).',
      warnings: [],
    },
  ];

  return {
    ...state,
    schemaVersion: V22_SCHEMA_VERSION,
    updatedAt: nowIso,
    migrationHistory: nextMigrationHistory,
    userProfiles: state.userProfiles && state.userProfiles.length > 0 ? state.userProfiles : seed.userProfiles,
    workspaceInvitations:
      state.workspaceInvitations && state.workspaceInvitations.length > 0
        ? state.workspaceInvitations
        : seed.workspaceInvitations,
    operatorProfiles:
      state.operatorProfiles && state.operatorProfiles.length > 0 ? state.operatorProfiles : seed.operatorProfiles,
    distributionGrants:
      state.distributionGrants && state.distributionGrants.length > 0
        ? state.distributionGrants
        : seed.distributionGrants,
    partnerApplications:
      state.partnerApplications && state.partnerApplications.length > 0
        ? state.partnerApplications
        : seed.partnerApplications,
    subscriptionPlans:
      state.subscriptionPlans && state.subscriptionPlans.length > 0
        ? state.subscriptionPlans
        : seed.subscriptionPlans,
    userSubscriptions:
      state.userSubscriptions && state.userSubscriptions.length > 0
        ? state.userSubscriptions
        : seed.userSubscriptions,
    listingPromotions:
      state.listingPromotions && state.listingPromotions.length > 0
        ? state.listingPromotions
        : seed.listingPromotions,
    commercialOrders:
      state.commercialOrders && state.commercialOrders.length > 0
        ? state.commercialOrders
        : seed.commercialOrders,
    paymentAttempts: state.paymentAttempts || seed.paymentAttempts,
    paymentTransactions: state.paymentTransactions || seed.paymentTransactions,
    refundRequests: state.refundRequests || seed.refundRequests,
    creditLedger: state.creditLedger && state.creditLedger.length > 0 ? state.creditLedger : seed.creditLedger,
    affiliatePartners:
      state.affiliatePartners && state.affiliatePartners.length > 0
        ? state.affiliatePartners
        : seed.affiliatePartners,
    affiliateReferrals:
      state.affiliateReferrals && state.affiliateReferrals.length > 0
        ? state.affiliateReferrals
        : seed.affiliateReferrals,
    rentalJourneys:
      state.rentalJourneys && state.rentalJourneys.length > 0 ? state.rentalJourneys : seed.rentalJourneys,
    smartAlertRules:
      state.smartAlertRules && state.smartAlertRules.length > 0 ? state.smartAlertRules : seed.smartAlertRules,
    partnerServiceOfferings:
      state.partnerServiceOfferings && state.partnerServiceOfferings.length > 0
        ? state.partnerServiceOfferings
        : seed.partnerServiceOfferings,
    nestraProMappings:
      state.nestraProMappings && state.nestraProMappings.length > 0
        ? state.nestraProMappings
        : seed.nestraProMappings,
    nestraProSyncLogs:
      state.nestraProSyncLogs && state.nestraProSyncLogs.length > 0
        ? state.nestraProSyncLogs
        : seed.nestraProSyncLogs,
    nestraProRetryQueue: state.nestraProRetryQueue || seed.nestraProRetryQueue,
    nestraProConflicts:
      state.nestraProConflicts && state.nestraProConflicts.length > 0
        ? state.nestraProConflicts
        : seed.nestraProConflicts,
    nestraProReferralLeads: state.nestraProReferralLeads || seed.nestraProReferralLeads,
    moderationCases:
      state.moderationCases && state.moderationCases.length > 0 ? state.moderationCases : seed.moderationCases,
    masterDataEntries:
      state.masterDataEntries && state.masterDataEntries.length > 0
        ? state.masterDataEntries
        : seed.masterDataEntries,
  };
}
