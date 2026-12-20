import type { AutoSearchAlert, RentalListing, ViewingAppointment } from '../types/rental';
import type { BrandOverrides, DemoDatabaseState } from '../types/saas';
import type { MigrationReport, UnifiedDatabaseState } from '../types/domain';
import { SCHEMA_VERSION } from '../data/seed/nestraSeed';
import { toSlug } from '../utils/slug';

/**
 * Legacy localStorage keys preserved strictly for backward-compatible migration.
 * Never delete these keys automatically — keep them intact for safety/rollback.
 */
export const LEGACY_STORAGE_KEYS = {
  savedIds: 'tromoi_saved_ids_v1',
  userListings: 'tromoi_user_listings_v1',
  alerts: 'tromoi_alerts_v1',
  appointments: 'tromoi_appointments_v1',
  demoDb: 'nestra_demo_db_v1',
  brandOverrides: 'nestra_brand_overrides_v1',
  compareIds: 'nestra_compare_ids_v1',
  verifyOverrides: 'nestra_verify_overrides_v1',
} as const;

export interface KeyValueReader {
  getItem(key: string): string | null;
}

function safeParse<T>(raw: string | null, key: string, errors: string[]): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    errors.push(`Không thể đọc dữ liệu JSON từ key cũ "${key}" (giữ nguyên key gốc).`);
    return null;
  }
}

/**
 * Idempotent, non-destructive migrator from V1.0 localStorage keys into the V1.1 unified state.
 * Safe to call repeatedly — deduplicates by IDs and never removes original keys.
 */
export function migrateLegacyStorageIntoState(
  baseState: UnifiedDatabaseState,
  storage: KeyValueReader
): { nextState: UnifiedDatabaseState; report: MigrationReport; hasChanges: boolean } {
  const sourceKeysFound: string[] = [];
  const errors: string[] = [];
  let skippedDuplicates = 0;
  const migratedCounts: Record<string, number> = {
    savedIds: 0,
    compareIds: 0,
    userListings: 0,
    alerts: 0,
    appointments: 0,
    verifyOverrides: 0,
    brandOverrides: 0,
    featureFlags: 0,
  };

  let nextState: UnifiedDatabaseState = {
    ...baseState,
    savedListingIds: [...baseState.savedListingIds],
    compareListingIds: [...baseState.compareListingIds],
    listings: [...baseState.listings],
    listingUnits: [...baseState.listingUnits],
    rooms: [...baseState.rooms],
    alerts: [...baseState.alerts],
    appointments: [...baseState.appointments],
    verifications: [...baseState.verifications],
    auditLogs: [...baseState.auditLogs],
  };

  const readKey = <T,>(k: keyof typeof LEGACY_STORAGE_KEYS): T | null => {
    const storageKey = LEGACY_STORAGE_KEYS[k];
    const raw = storage.getItem(storageKey);
    if (raw !== null) {
      sourceKeysFound.push(storageKey);
    }
    return safeParse<T>(raw, storageKey, errors);
  };

  // 1. Saved IDs
  const legacySaved = readKey<string[]>('savedIds');
  if (Array.isArray(legacySaved)) {
    for (const id of legacySaved) {
      if (typeof id !== 'string') continue;
      if (!nextState.savedListingIds.includes(id)) {
        nextState.savedListingIds.push(id);
        migratedCounts.savedIds += 1;
      } else {
        skippedDuplicates += 1;
      }
    }
  }

  // 2. Compare IDs
  const legacyCompare = readKey<string[]>('compareIds');
  if (Array.isArray(legacyCompare)) {
    for (const id of legacyCompare) {
      if (typeof id !== 'string') continue;
      if (!nextState.compareListingIds.includes(id) && nextState.compareListingIds.length < 5) {
        nextState.compareListingIds.push(id);
        migratedCounts.compareIds += 1;
      } else {
        skippedDuplicates += 1;
      }
    }
  }

  // 3. Brand overrides
  const legacyBrand = readKey<Partial<BrandOverrides>>('brandOverrides');
  if (legacyBrand && typeof legacyBrand === 'object' && typeof legacyBrand.name === 'string') {
    nextState.brandSettings = {
      name: legacyBrand.name.trim() || nextState.brandSettings.name,
      taglineVi: legacyBrand.taglineVi || nextState.brandSettings.taglineVi,
      taglineEn: legacyBrand.taglineEn || nextState.brandSettings.taglineEn,
      supportEmail: legacyBrand.supportEmail || nextState.brandSettings.supportEmail,
      hotline: legacyBrand.hotline || nextState.brandSettings.hotline,
    };
    migratedCounts.brandOverrides = 1;
  }

  // 4. Verify overrides
  const legacyVerify = readKey<Record<string, boolean>>('verifyOverrides');
  if (legacyVerify && typeof legacyVerify === 'object') {
    nextState.listings = nextState.listings.map((l) => {
      if (Object.prototype.hasOwnProperty.call(legacyVerify, l.id)) {
        migratedCounts.verifyOverrides += 1;
        return { ...l, verified: Boolean(legacyVerify[l.id]) };
      }
      return l;
    });
  }

  // 5. User-posted listings -> create unified Room + Listing + ListingUnit
  const legacyUserListings = readKey<RentalListing[]>('userListings');
  if (Array.isArray(legacyUserListings)) {
    const defaultBuilding = nextState.buildings[0];
    for (const item of legacyUserListings) {
      if (!item || typeof item.id !== 'string') continue;
      if (nextState.listings.some((l) => l.id === item.id)) {
        skippedDuplicates += 1;
        continue;
      }
      const roomId = `rm-mig-${item.id}`;
      if (!nextState.rooms.some((r) => r.id === roomId)) {
        nextState.rooms.unshift({
          id: roomId,
          organizationId: defaultBuilding.organizationId,
          buildingId: defaultBuilding.id,
          floorId: `fl-${defaultBuilding.id}-1`,
          floor: 1,
          code: `U.${item.id.slice(-3).toUpperCase()}`,
          category: item.category,
          area: Number(item.area) || 25,
          maxOccupants: Number(item.maxOccupants) || 2,
          baseRent: Number(item.price) || 3500000,
          depositAmount: Number(item.deposit) || Number(item.price) || 3500000,
          status: 'AVAILABLE',
          lastConfirmedAt: new Date().toISOString(),
          electricityRate: 3500,
          electricityMode: 'PER_KWH',
          waterRate: 100000,
          waterMode: 'PER_PERSON',
          internetFee: 0,
          internetMode: 'INCLUDED',
          parkingFee: 0,
          parkingMode: 'UNKNOWN',
          garbageFee: 0,
          managementFee: 0,
          amenities: Array.isArray(item.amenities) ? item.amenities : [],
          prevElectricityReading: 0,
          currElectricityReading: 0,
          prevWaterReading: 0,
          currWaterReading: 0,
          updatedAt: new Date().toISOString(),
        });
      }
      nextState.listings.unshift({
        id: item.id,
        slug: `${toSlug(item.title || item.id)}-${item.id}`,
        organizationId: defaultBuilding.organizationId,
        buildingId: defaultBuilding.id,
        landlordUserId: 'usr-landlord-1',
        title: item.title || 'Phòng cho thuê',
        category: item.category,
        images: Array.isArray(item.images) && item.images.length > 0 ? item.images : [defaultBuilding.coverImage],
        hasVideoReview: Boolean(item.hasVideoReview),
        videoDuration: item.videoDuration,
        videoChapters: item.videoChapters,
        description: item.description || '',
        landlordName: item.landlordName || 'Chủ nhà',
        landlordPhone: item.landlordPhone || '',
        landlordRole: item.landlordRole || 'Chủ nhà đăng tin',
        landlordResponseRate: item.landlordResponseRate || 'Đã di chuyển từ V1.0',
        postedAt: new Date().toISOString(),
        verified: Boolean(item.verified),
        status: 'PUBLISHED',
        isUserPosted: true,
      });
      nextState.listingUnits.push({
        id: `lu-${item.id}`,
        listingId: item.id,
        roomId,
        isPrimary: true,
      });
      migratedCounts.userListings += 1;
    }
  }

  // 6. Auto-search alerts
  const legacyAlerts = readKey<AutoSearchAlert[]>('alerts');
  if (Array.isArray(legacyAlerts)) {
    for (const al of legacyAlerts) {
      if (!al || typeof al.id !== 'string') continue;
      if (nextState.alerts.some((existing) => existing.id === al.id)) {
        skippedDuplicates += 1;
        continue;
      }
      nextState.alerts.push(al);
      migratedCounts.alerts += 1;
    }
  }

  // 7. Appointments
  const legacyApts = readKey<ViewingAppointment[]>('appointments');
  if (Array.isArray(legacyApts)) {
    for (const apt of legacyApts) {
      if (!apt || typeof apt.id !== 'string') continue;
      if (nextState.appointments.some((existing) => existing.id === apt.id)) {
        skippedDuplicates += 1;
        continue;
      }
      const linkedListing = nextState.listings.find((l) => l.id === apt.listingId);
      const linkedUnit = nextState.listingUnits.find((lu) => lu.listingId === apt.listingId);
      nextState.appointments.push({
        id: apt.id,
        organizationId: linkedListing?.organizationId || nextState.organizations[0].id,
        listingId: apt.listingId,
        roomId: linkedUnit?.roomId || nextState.rooms[0].id,
        buildingId: linkedListing?.buildingId || nextState.buildings[0].id,
        listingTitle: apt.listingTitle || linkedListing?.title || 'Phòng cho thuê',
        visitorName: apt.visitorName || 'Khách xem phòng',
        visitorPhone: apt.visitorPhone || '',
        date: apt.date,
        timeSlot: apt.timeSlot,
        note: apt.note || '',
        status: 'PENDING',
        createdAt: apt.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      migratedCounts.appointments += 1;
    }
  }

  // 8. Legacy demoDb featureFlags (we preserve feature flag choices safely)
  const legacyDemoDb = readKey<Partial<DemoDatabaseState>>('demoDb');
  if (legacyDemoDb && legacyDemoDb.featureFlags) {
    nextState.featureFlags = {
      ...nextState.featureFlags,
      ...legacyDemoDb.featureFlags,
    };
    migratedCounts.featureFlags = 1;
  }

  const totalMigrated = Object.values(migratedCounts).reduce((s, n) => s + n, 0);
  const report: MigrationReport = {
    schemaVersion: SCHEMA_VERSION,
    migratedAt: new Date().toISOString(),
    sourceKeysFound,
    migratedCounts,
    skippedDuplicates,
    errors,
  };

  if (sourceKeysFound.length > 0) {
    nextState.migrationReport = report;
    nextState.auditLogs.unshift({
      id: `aud-mig-${Date.now()}`,
      actorUserId: 'usr-super',
      actorName: 'Hệ thống migration',
      action: 'LEGACY_MIGRATION_COMPLETED',
      entityType: 'SYSTEM',
      entityId: `schema-v${SCHEMA_VERSION}`,
      summary: `Đã kiểm tra ${sourceKeysFound.length} key cũ, di chuyển ${totalMigrated} bản ghi, bỏ qua ${skippedDuplicates} trùng lặp, lỗi: ${errors.length}.`,
      createdAt: report.migratedAt,
    });
  }

  return {
    nextState,
    report,
    hasChanges: totalMigrated > 0 || errors.length > 0,
  };
}
