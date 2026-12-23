import { BRAND } from '../config/brand';
import type { DemoUser, UnifiedDatabaseState } from '../types/domain';
import { SCHEMA_VERSION } from './seed/nestraSeed';
import { DEFAULT_LANDMARKS } from '../services/locationService';
import { DEFAULT_RENTAL_COLLECTIONS } from '../services/collectionService';
import {
  DEFAULT_AVAILABILITY_POLICY,
  DEFAULT_BOOKING_POLICY,
  DEFAULT_COST_DEFAULTS,
  DEFAULT_HOMEPAGE_CONFIG,
  DEFAULT_SEO_CONFIG,
} from '../services/homepageConfigService';
import { DEFAULT_SEARCH_SYNONYMS } from '../services/searchService';

export const OFFICIAL_EMPTY_SEED_MARKER = 'OFFICIAL_ZERO_DATA';

/**
 * Non-authenticated read-only visitor placeholder used in OFFICIAL mode
 * when db.users is empty (0 demo accounts) and no real Supabase session is active.
 * Holds lowest-privilege 'guest' role ONLY — never stored in db.users,
 * never switchable, and grants zero write/admin/owner/host permissions.
 */
export const GUEST_VISITOR_USER: DemoUser = {
  id: 'guest',
  fullName: 'Khách tham quan',
  email: '',
  phone: '',
  role: 'guest',
  organizationIds: [],
  avatarInitials: 'KH',
  description: 'Khách truy cập chưa đăng nhập',
};

/**
 * Reference email for the primary platform super_admin bootstrap.
 * NOTE: Privilege escalation NEVER happens in client-side code.
 * Run supabase/migrations/017_official_super_admin_bootstrap.sql AFTER
 * signing in once with verified taminhnghia.com@gmail.com via Supabase Auth.
 */
export const PRIMARY_SUPER_ADMIN_EMAIL = 'taminhnghia.com@gmail.com' as const;

/**
 * Creates a clean ZERO-data state for NESTRA OFFICIAL (/).
 * - 0 demo users / login accounts
 * - 0 organizations, buildings, rooms, listings, contracts, invoices, payments, tickets
 * - ENABLE_DEMO_MODE = false
 * - Static non-personal UI taxonomy/policy defaults retained so pages render cleanly
 */
export function createEmptyOfficialDatabase(): UnifiedDatabaseState {
  const nowIso = new Date().toISOString();
  return {
    schemaVersion: SCHEMA_VERSION,
    seedVersion: OFFICIAL_EMPTY_SEED_MARKER,
    updatedAt: nowIso,
    organizations: [],
    users: [],
    buildings: [],
    floors: [],
    rooms: [],
    beds: [],
    listings: [],
    listingUnits: [],
    tenantProfiles: [],
    occupancies: [],
    contracts: [],
    viewingSlots: [],
    appointments: [],
    reservations: [],
    invoices: [],
    payments: [],
    paymentAllocations: [],
    depositLedger: [],
    meters: [],
    meterReadings: [],
    tickets: [],
    notifications: [],
    verifications: [],
    roomStatusHistory: [],
    auditLogs: [],
    alerts: [],
    savedListingIds: [],
    compareListingIds: [],
    featureFlags: {
      ENABLE_AI: true,
      ENABLE_MAPS: true,
      ENABLE_PAYMENTS: false,
      ENABLE_VIDEO: true,
      ENABLE_ROOMMATE: true,
      ENABLE_SERVICES: true,
      ENABLE_DEMO_MODE: false,
    },
    brandSettings: {
      name: BRAND.name,
      taglineVi: BRAND.taglineVi,
      taglineEn: BRAND.taglineEn,
      supportEmail: BRAND.supportEmail,
      hotline: BRAND.hotline,
    },
    landmarks: DEFAULT_LANDMARKS,
    rentalCollections: DEFAULT_RENTAL_COLLECTIONS,
    userCollections: [],
    tourPlans: [],
    reviews: [],
    qaItems: [],
    listingReports: [],
    homepageConfig: DEFAULT_HOMEPAGE_CONFIG,
    searchSynonyms: DEFAULT_SEARCH_SYNONYMS,
    bookingPolicy: DEFAULT_BOOKING_POLICY,
    availabilityPolicy: DEFAULT_AVAILABILITY_POLICY,
    costDefaults: DEFAULT_COST_DEFAULTS,
    seoConfig: DEFAULT_SEO_CONFIG,
    recentSearches: [],
    propertyOwners: [],
    ownershipRecords: [],
    propertyDocuments: [],
    masterLeases: [],
    masterLeaseSchedules: [],
    subleaseAuthorizations: [],
    managementAgreements: [],
    revenueShareAgreements: [],
    ownerSettlements: [],
    brokerAgencies: [],
    brokerTeams: [],
    brokerProfiles: [],
    brokerAssignments: [],
  };
}
