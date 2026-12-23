import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createSeedDatabase } from '../data/seed/nestraSeed';
import { createEmptyOfficialDatabase, GUEST_VISITOR_USER } from '../data/emptyOfficialDatabase';
import {
  bootDemoRepository,
  resetDemoRepository,
  safeImportBackupJson,
  validateBackupPayload,
} from '../repositories/demoRepository';
import {
  loadCurrentUserId,
  loadPersistedRevision,
  loadPersistedState,
  saveCurrentUserId,
  savePersistedStateWithRevision,
  UI_PREF_CURRENT_USER_KEY,
  withSharedDbLock,
  type StorageBackend,
} from '../repositories/storageRepository';
import {
  checkIdempotencyRecord,
  computeOperationFingerprint,
  recordMutationJournalEntry,
} from '../services/mutationJournalService';
import type { AutoSearchAlert } from '../types/rental';
import type { BrandOverrides, FeatureFlags, RoomStatus, TicketStatus } from '../types/saas';
import type {
  ActiveWorkspace,
  AppointmentStatus,
  AvailabilityPolicy,
  BookingPolicy,
  ChecklistStatus,
  DemoUser,
  HomepageSectionConfig,
  Landmark,
  MaintenanceTicket,
  MarketplaceListingView,
  PaymentMethod,
  RentalCollection,
  ReviewRatings,
  SeoConfig,
  TourPlan,
  UnifiedDatabaseState,
  UserCollection,
  UserCostProfile,
} from '../types/domain';
import { buildMarketplaceListings, createUnifiedListing, deleteUnifiedListing, toggleListingVerification, type CreateUnifiedListingInput } from '../services/listingService';
import { confirmRoomsBulk, updateRoomStatusSafe } from '../services/availabilityService';
import { createRoom, updateRoomPricing, type CreateRoomInput } from '../services/propertyService';
import { createAppointment, transitionAppointmentStatus, type CreateAppointmentInput } from '../services/bookingService';
import { createAndActivateContract, renewContract, terminateAndSettleContract, type CreateContractInput } from '../services/contractService';
import { recordMeterReadings, type RecordMeterReadingInput } from '../services/utilityService';
import { generateInvoicesForPeriod } from '../services/invoiceService';
import { recordInvoicePayment, refundPayment, type RecordPaymentInput } from '../services/paymentService';
import { createMaintenanceTicket, updateMaintenanceTicketStatus } from '../services/maintenanceService';
import { markAllNotificationsReadForUser, markNotificationRead } from '../services/notificationService';
import { claimContractByInviteCode } from '../services/tenantService';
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
import {
  addOrUpdateItemInCollection,
  createUserCollection,
  deleteUserCollection,
  ensureDefaultUserCollections,
  getUserCollections,
  moveItemBetweenCollections,
  removeItemFromCollection,
  renameUserCollection,
} from '../services/favoritesService';
import {
  addOwnerResponseToReview,
  createVerifiedReview,
  moderateReview,
  reportReview,
} from '../services/reviewService';
import {
  createDefaultTourChecklist,
  suggestStraightLineTourOrder,
} from '../services/tourPlannerService';
import { getVietnamDateString } from '../utils/vietnamTime';
import { BRAND } from '../config/brand';
import { isDemoModeAllowed } from '../config/runtimeConfig';
import { migrateStateToV13 } from '../repositories/migrationV13';
import { migrateStateToV15 } from '../repositories/migrationV15';
import { migrateStateToV16 } from '../repositories/migrationV16';
import { addStopToTourItinerary } from '../services/tourService';
import { findOrCreateListingConversation } from '../services/chatService';
import { recordListingAnalyticsEvent } from '../services/analyticsService';
import { getAvailableWorkspacesForUser, resolveActiveWorkspace, switchWorkspaceSafe } from '../services/workspaceService';

export interface ToastNotice {
  id: number;
  message: string;
  tone: 'success' | 'info';
}

export type MutationLifecycleStatus =
  | 'VALIDATING'
  | 'QUEUED'
  | 'PERSISTING'
  | 'PERSISTED'
  | 'SESSION_ONLY'
  | 'FAILED'
  | 'CONFLICT'
  | 'REJECTED'
  | 'COMMITTED_LOCAL_QUEUED';

export interface MutationResult {
  ok: boolean;
  mutationId: string;
  actorUserId: string;
  workspaceId: string;
  expectedRevision?: number;
  resultRevision?: number;
  createdAt: string;
  status: MutationLifecycleStatus;
  errorCode?: 'LOCKED' | 'STALE_REVISION' | 'STORAGE_ERROR' | 'VALIDATION_ERROR' | 'CONFLICT' | 'UNAUTHORIZED';
  message?: string;
  revision?: number;
  /** True ONLY after durable storage write (IndexedDB/localStorage) completes successfully. */
  persisted: boolean;
  /** Explicit separation: business rules accepted the change (may still be SESSION_ONLY if storage failed). */
  businessAccepted?: boolean;
  /** Explicit separation: durable storage commit succeeded. */
  durablePersisted?: boolean;
  warnings?: string[];
}

function hydrateV12Defaults(state: UnifiedDatabaseState): UnifiedDatabaseState {
  const demoAllowed = isDemoModeAllowed();
  const seed = demoAllowed ? createSeedDatabase() : null;
  const buildings = seed
    ? state.buildings.map((b) => {
        if (typeof b.latitude === 'number' && typeof b.longitude === 'number') return b;
        const match = seed.buildings.find((sb) => sb.id === b.id);
        return match
          ? {
              ...b,
              latitude: match.latitude,
              longitude: match.longitude,
              coordinatesVerified: match.coordinatesVerified,
              coordinatesSource: match.coordinatesSource,
            }
          : b;
      })
    : state.buildings;
  const v12 = {
    ...state,
    buildings,
    landmarks: state.landmarks?.length ? state.landmarks : DEFAULT_LANDMARKS,
    rentalCollections: state.rentalCollections?.length ? state.rentalCollections : DEFAULT_RENTAL_COLLECTIONS,
    userCollections: state.userCollections || [],
    tourPlans: state.tourPlans || [],
    reviews: state.reviews || [],
    qaItems: state.qaItems || [],
    listingReports: state.listingReports || [],
    homepageConfig: state.homepageConfig?.length ? state.homepageConfig : DEFAULT_HOMEPAGE_CONFIG,
    searchSynonyms: state.searchSynonyms || DEFAULT_SEARCH_SYNONYMS,
    bookingPolicy: state.bookingPolicy || DEFAULT_BOOKING_POLICY,
    availabilityPolicy: state.availabilityPolicy || DEFAULT_AVAILABILITY_POLICY,
    costDefaults: state.costDefaults || DEFAULT_COST_DEFAULTS,
    seoConfig: state.seoConfig || DEFAULT_SEO_CONFIG,
    recentSearches: state.recentSearches || [],
  };
  if (!demoAllowed) return v12;
  const { nextState: migrated } = migrateStateToV13(v12);
  return migrated;
}

async function hydrateV13Async(state: UnifiedDatabaseState): Promise<UnifiedDatabaseState> {
  const base = hydrateV12Defaults(state);
  if (!isDemoModeAllowed()) {
    return base;
  }
  const [v13Mod, v14Mod, v15Mod, v22MigMod, v29MigMod] = await Promise.all([
    import('../data/seed/v13Seed'),
    import('../data/seed/v14Seed'),
    import('../data/seed/v15Seed'),
    import('../repositories/migrationV22'),
    import('../repositories/migrationV29'),
  ]);
  const withV13 = v13Mod.hydrateV13DemoData(base);
  const withV14 = v14Mod.hydrateV14DemoData(withV13);
  const { nextState: migratedV15 } = migrateStateToV15(withV14);
  const withV15 = v15Mod.hydrateV15DemoData(migratedV15);
  const withV16 = migrateStateToV16(withV15).nextState;
  const withV22 = v22MigMod.migrateStateToV22(withV16);
  return v29MigMod.migrateStateToV29(withV22);
}

export type AppLoadState = 'INITIALIZING' | 'LOADING' | 'READY' | 'EMPTY' | 'ERROR';

interface AppStoreContextValue {
  ready: boolean;
  loadState: AppLoadState;
  loadError: string | null;
  retryBootstrap: () => void;
  storageBackend: StorageBackend;
  db: UnifiedDatabaseState;
  currentUser: DemoUser;
  marketplaceListings: MarketplaceListingView[];
  allListingsIncludingStale: MarketplaceListingView[];
  landmarks: Landmark[];
  rentalCollections: RentalCollection[];
  homepageConfig: HomepageSectionConfig[];
  searchSynonyms: Record<string, string[]>;
  costProfile: UserCostProfile;
  setCostProfile: (profile: UserCostProfile) => void;
  userCollections: UserCollection[];
  currentUserTourPlan: TourPlan;
  toast: ToastNotice | null;
  dismissToast: () => void;
  showToast: (message: string, tone?: 'success' | 'info') => void;
  switchDemoUser: (userId: string) => void;
  toggleSaveListing: (listingId: string) => void;
  toggleCompareListing: (listingId: string) => void;
  clearCompareListings: () => void;
  recordRecentSearch: (keyword: string) => void;
  createListing: (input: CreateUnifiedListingInput) => { ok: boolean; error?: string };
  deleteListing: (listingId: string) => void;
  toggleVerify: (listingId: string) => void;
  createAlert: (data: Omit<AutoSearchAlert, 'id' | 'createdAt' | 'active'>) => void;
  toggleAlert: (id: string) => void;
  deleteAlert: (id: string) => void;
  bookViewing: (input: CreateAppointmentInput) => { ok: boolean; error?: string; warning?: string };
  updateAppointmentStatus: (id: string, status: AppointmentStatus, hostNote?: string, newDate?: string, newTimeSlot?: string) => { ok: boolean; error?: string };
  addRoom: (input: CreateRoomInput) => { ok: boolean; error?: string };
  updateRoomPrice: (roomId: string, baseRent: number, deposit?: number) => { ok: boolean; error?: string };
  updateRoomStatus: (roomId: string, status: RoomStatus) => { ok: boolean; error?: string };
  confirmRooms: (roomIds: string[]) => void;
  activateContract: (input: CreateContractInput) => { ok: boolean; error?: string; inviteCode?: string };
  renewContractById: (contractId: string, newEndDate: string, newRent?: number) => { ok: boolean; error?: string };
  terminateContract: (contractId: string, deduction: number, reason: string) => { ok: boolean; error?: string };
  recordMeters: (input: RecordMeterReadingInput) => { ok: boolean; error?: string };
  generateInvoices: (period: string, organizationId: string | 'all') => void;
  recordPayment: (input: RecordPaymentInput) => { ok: boolean; error?: string };
  refundPaymentById: (paymentId: string, reason: string) => { ok: boolean; error?: string };
  createTicket: (roomId: string, title: string, category: MaintenanceTicket['category'], priority: MaintenanceTicket['priority'], description: string, contractId?: string) => { ok: boolean; error?: string };
  updateTicketStatus: (ticketId: string, status: TicketStatus) => void;
  claimInviteCode: (code: string) => { ok: boolean; error?: string };
  readNotification: (id: string) => void;
  readAllNotifications: () => void;
  // Favorites V2
  createCollection: (name: string) => { ok: boolean; error?: string };
  renameCollection: (collectionId: string, name: string) => { ok: boolean; error?: string };
  deleteCollection: (collectionId: string) => { ok: boolean; error?: string };
  saveListingToCollection: (collectionId: string, listingId: string, note?: string) => void;
  moveListingCollection: (listingId: string, fromId: string, toId: string) => void;
  removeListingFromCollection: (collectionId: string, listingId: string) => void;
  // Tour Planner
  addTourStop: (listingId: string, roomId: string, date?: string, timeSlot?: string) => void;
  removeTourStop: (listingId: string) => void;
  updateTourStop: (listingId: string, patch: { scheduledDate?: string; timeSlot?: string; durationMinutes?: number; note?: string }) => void;
  optimizeTourOrderByDistance: () => void;
  setTourChecklistStatus: (itemId: string, status: ChecklistStatus) => void;
  // Reviews, Q&A & Reports
  submitVerifiedReview: (input: { listingId: string; roomId: string; ratings: ReviewRatings; comment: string }) => { ok: boolean; error?: string };
  replyToReview: (reviewId: string, text: string) => { ok: boolean; error?: string };
  reportReviewById: (reviewId: string) => void;
  moderateReviewById: (reviewId: string, status: 'PUBLISHED' | 'HIDDEN', note: string) => { ok: boolean; error?: string };
  askQuestion: (listingId: string, question: string) => { ok: boolean; error?: string };
  answerQuestion: (qaId: string, answer: string) => { ok: boolean; error?: string };
  reportListing: (listingId: string, reason: string, detail: string) => { ok: boolean; error?: string };
  // Admin V1.2 config
  toggleFeatureFlag: (flag: keyof FeatureFlags) => void;
  saveBrandSettings: (next: BrandOverrides) => void;
  resetBrandSettings: () => void;
  saveHomepageConfig: (sections: HomepageSectionConfig[]) => void;
  saveRentalCollection: (col: RentalCollection) => void;
  deleteRentalCollection: (id: string) => void;
  saveSearchSynonyms: (synonyms: Record<string, string[]>) => void;
  saveBookingPolicy: (policy: BookingPolicy) => void;
  saveAvailabilityPolicy: (policy: AvailabilityPolicy) => void;
  saveCostDefaults: (defaults: UserCostProfile) => void;
  saveSeoConfig: (config: SeoConfig) => void;
  exportBackupJson: () => void;
  importBackupJson: (jsonText: string) => Promise<{ ok: boolean; error?: string; warnings?: string[] }>;
  resetDemoData: () => Promise<void>;
  // V1.3 controlled state mutator for modular ERP services (V3.2 returns full lifecycle MutationResult)
  commitDbState: (
    nextState: UnifiedDatabaseState,
    toastMessage?: string,
    options?: {
      expectedRevision?: number;
      mutationId?: string;
      operationType?: string;
      targetEntityId?: string;
      requestPayload?: unknown;
    }
  ) => MutationResult;
  // Durable mutation helper: computes nextState inside shared DB lock when given a function,
  // resolves PERSISTED only after atomic state+revision write succeeds, or SESSION_ONLY on RAM fallback.
  commitDbStateDurable: (
    nextStateOrUpdater:
      | UnifiedDatabaseState
      | ((latestState: UnifiedDatabaseState) => UnifiedDatabaseState | null),
    toastMessage?: string,
    options?: {
      expectedRevision?: number;
      mutationId?: string;
      operationType?: string;
      targetEntityId?: string;
      requestPayload?: unknown;
    }
  ) => Promise<MutationResult>;
  runDbTransaction: (input: {
    operationType: string;
    mutationId?: string;
    actorUserId?: string;
    workspaceId?: string;
    targetEntityId?: string;
    expectedRevision?: number;
    normalizedPayload?: unknown;
    toastMessage?: string;
    updater: (latestState: UnifiedDatabaseState) => UnifiedDatabaseState | null;
  }) => Promise<MutationResult>;
  lastMutation: MutationResult | null;
  // V1.6 Universal Workspace, Follow, Chat reuse, and Analytics
  activeWorkspace: ActiveWorkspace;
  availableWorkspaces: ActiveWorkspace[];
  switchWorkspace: (workspaceId: string) => { ok: boolean; error?: string };
  toggleFollow: (targetType: 'OWNER' | 'BROKER' | 'BUILDING', targetSlug: string, targetName: string) => void;
  startListingChat: (listingId: string, roomId?: string, priceLabel?: string) => string | null;
  recordListingViewed: (listingId: string, roomId?: string) => void;
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<UnifiedDatabaseState>(() =>
    isDemoModeAllowed() ? hydrateV12Defaults(createSeedDatabase()) : createEmptyOfficialDatabase()
  );
  const [ready, setReady] = useState(false);
  const [loadState, setLoadState] = useState<AppLoadState>('INITIALIZING');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [bootAttempt, setBootAttempt] = useState(0);
  const [storageBackend, setStorageBackend] = useState<StorageBackend>('indexeddb');
  const [currentUserId, setCurrentUserId] = useState<string>(() =>
    isDemoModeAllowed() ? loadCurrentUserId('usr-seeker-1') : ''
  );
  const [costProfile, setCostProfile] = useState<UserCostProfile>(DEFAULT_COST_DEFAULTS);
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>('');
  const toastTimerRef = useRef<number | null>(null);
  const bootIdRef = useRef(0);
  const importLockRef = useRef(false);
  const dbRevisionRef = useRef(0);
  const dbLatestRef = useRef<UnifiedDatabaseState>(db);
  const processedMutationIdsRef = useRef<Set<string>>(new Set());
  const [lastMutation, setLastMutation] = useState<MutationResult | null>(null);
  useEffect(() => {
    dbLatestRef.current = db;
  }, [db]);

  const showToast = useCallback((message: string, tone: 'success' | 'info' = 'success') => {
    setToast({ id: Date.now(), message, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3800);
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  const retryBootstrap = useCallback(() => {
    setLoadError(null);
    setReady(false);
    setLoadState('LOADING');
    setBootAttempt((n) => n + 1);
  }, []);

  // Boot & migrate from IndexedDB / legacy localStorage + lazy-hydrate V1.3–V2.2 seeds once per attempt
  useEffect(() => {
    const attemptId = ++bootIdRef.current;
    setLoadState('LOADING');
    setLoadError(null);

    bootDemoRepository()
      .then(async ({ state, backend }) => {
        if (attemptId !== bootIdRef.current) return;
        const hydrated = await hydrateV13Async(state);
        if (attemptId !== bootIdRef.current) return;
        setDb(hydrated);
        dbRevisionRef.current += 1;
        if (hydrated.costDefaults) setCostProfile(hydrated.costDefaults);
        setStorageBackend(backend);
        setReady(true);
        setLoadState(hydrated.listings.length === 0 ? 'EMPTY' : 'READY');
      })
      .catch((err: unknown) => {
        if (attemptId !== bootIdRef.current) return;
        const msg = err instanceof Error ? err.message : 'Không thể khởi tạo dữ liệu cục bộ.';
        setLoadError(msg);
        setLoadState('ERROR');
      });
  }, [bootAttempt]);

  const syncDbRevDom = useCallback((rev: number, persistedRev?: number) => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.dataset.dbRev = String(rev);
    if (typeof persistedRev === 'number') {
      const current = Number(root.dataset.dbPersistedRev || '0');
      root.dataset.dbPersistedRev = String(Math.max(current, persistedRev));
    }
  }, []);

  const persistStateNow = useCallback((nextState: UnifiedDatabaseState) => {
    const rev = ++dbRevisionRef.current;
    dbLatestRef.current = nextState;
    syncDbRevDom(rev);
    withSharedDbLock(async () => {
      if (importLockRef.current) return;
      const durableRev = await loadPersistedRevision();
      if (durableRev > rev || dbRevisionRef.current > rev) {
        syncDbRevDom(dbRevisionRef.current, durableRev);
        return;
      }
      const backend = await savePersistedStateWithRevision(
        { ...nextState, updatedAt: new Date().toISOString() },
        rev
      );
      setStorageBackend(backend);
      syncDbRevDom(dbRevisionRef.current, rev);
    }).catch(() => {
      // Non-fatal fallback; UI keeps state and background/pagehide retries persist.
    });
  }, [syncDbRevDom]);

  // Persist changes asynchronously after hydration under the SHARED database lock
  useEffect(() => {
    if (!ready) return;
    const scheduledRevision = dbRevisionRef.current;
    const scheduledState = db;
    syncDbRevDom(scheduledRevision);
    const flush = () => {
      withSharedDbLock(async () => {
        if (importLockRef.current) return;
        const durableRev = await loadPersistedRevision();
        // Never overwrite a newer revision committed by another tab or durable transaction
        if (durableRev > scheduledRevision || dbRevisionRef.current > scheduledRevision) {
          syncDbRevDom(dbRevisionRef.current, durableRev);
          return;
        }
        const backend = await savePersistedStateWithRevision(
          { ...scheduledState, updatedAt: new Date().toISOString() },
          scheduledRevision
        );
        setStorageBackend(backend);
        syncDbRevDom(dbRevisionRef.current, scheduledRevision);
      }).catch(() => {
        // Ignore transient background persistence failure; durable writes report explicitly.
      });
    };
    const timer = window.setTimeout(flush, 180);
    window.addEventListener('pagehide', flush);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pagehide', flush);
    };
  }, [db, ready, syncDbRevDom]);

  // Cross-tab awareness: sync demo user identity via the canonical storage key
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onStorage = (e: StorageEvent) => {
      if (e.key === UI_PREF_CURRENT_USER_KEY && e.newValue && e.newValue !== currentUserId) {
        const exists = db.users.some((u) => u.id === e.newValue);
        if (exists) {
          setCurrentUserId(e.newValue);
          setActiveWorkspaceId('');
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [currentUserId, db.users]);

  const currentUser = useMemo<DemoUser>(
    () =>
      db.users.find((u) => u.id === currentUserId) ||
      (isDemoModeAllowed() ? db.users[0] : undefined) ||
      GUEST_VISITOR_USER,
    [db.users, currentUserId]
  );

  // Deterministic DOM readiness signals for diagnostics and E2E synchronization
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.dataset.appReady = ready ? 'true' : 'false';
    root.dataset.loadState = loadState;
    root.dataset.currentUser = currentUser.id;
    root.dataset.currentRole = currentUser.role;
    root.dataset.savedCount = String(db.savedListingIds.length);
    root.dataset.compareCount = String(db.compareListingIds.length);
    root.dataset.dbRev = String(dbRevisionRef.current);
  }, [ready, loadState, currentUser.id, currentUser.role, db.savedListingIds.length, db.compareListingIds.length]);

  const marketplaceListings = useMemo(
    () => buildMarketplaceListings(db, { includeHiddenStale: false }),
    [db]
  );

  const allListingsIncludingStale = useMemo(
    () => buildMarketplaceListings(db, { includeHiddenStale: true }),
    [db]
  );

  const landmarks = useMemo(() => db.landmarks || DEFAULT_LANDMARKS, [db.landmarks]);
  const rentalCollections = useMemo(
    () => (db.rentalCollections || DEFAULT_RENTAL_COLLECTIONS).sort((a, b) => a.displayOrder - b.displayOrder),
    [db.rentalCollections]
  );
  const homepageConfig = useMemo(
    () => (db.homepageConfig || DEFAULT_HOMEPAGE_CONFIG).sort((a, b) => a.order - b.order),
    [db.homepageConfig]
  );
  const searchSynonyms = useMemo(() => db.searchSynonyms || DEFAULT_SEARCH_SYNONYMS, [db.searchSynonyms]);

  const userCollections = useMemo(() => {
    const existing = getUserCollections(db, currentUser.id);
    if (existing.length > 0) return existing;
    return ensureDefaultUserCollections(db, currentUser.id).filter((c) => c.userId === currentUser.id);
  }, [db, currentUser.id]);

  const currentUserTourPlan = useMemo<TourPlan>(() => {
    const found = (db.tourPlans || []).find((p) => p.userId === currentUser.id);
    if (found) return found;
    return {
      id: `tour-${currentUser.id}`,
      userId: currentUser.id,
      title: 'Kế hoạch xem phòng của tôi',
      stops: [],
      checklist: createDefaultTourChecklist(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }, [db.tourPlans, currentUser.id]);

  const switchDemoUser = useCallback(
    (userId: string) => {
      if (!isDemoModeAllowed()) {
        showToast('Không thể chuyển tài khoản Demo trên môi trường OFFICIAL.', 'info');
        return;
      }
      const target = db.users.find((u) => u.id === userId);
      if (!target) return;
      setCurrentUserId(target.id);
      setActiveWorkspaceId(''); // Reset workspace-private selection cleanly on identity switch
      saveCurrentUserId(target.id);
      showToast(`Đã chuyển sang tài khoản Demo: ${target.fullName}.`, 'info');
    },
    [db.users, showToast]
  );

  const availableWorkspaces = useMemo(
    () => getAvailableWorkspacesForUser(currentUser, db, true),
    [currentUser, db]
  );

  const activeWorkspace = useMemo(
    () => resolveActiveWorkspace(currentUser, activeWorkspaceId || undefined, db, true),
    [currentUser, activeWorkspaceId, db]
  );

  const switchWorkspace = useCallback(
    (workspaceId: string) => {
      const res = switchWorkspaceSafe(currentUser, workspaceId, db, true);
      if (!res.ok) {
        showToast(res.error, 'info');
        return res;
      }
      setActiveWorkspaceId(res.workspace.id);
      showToast(`Đã chuyển không gian làm việc: ${res.workspace.labelVi}.`, 'info');
      return { ok: true };
    },
    [currentUser, db, showToast]
  );

  const toggleSaveListing = useCallback(
    (listingId: string) => {
      setDb((prev) => {
        const exists = prev.savedListingIds.includes(listingId);
        showToast(
          exists ? 'Đã bỏ lưu tin khỏi yêu thích.' : 'Đã lưu tin vào danh sách yêu thích.',
          exists ? 'info' : 'success'
        );
        const savedListingIds = exists
          ? prev.savedListingIds.filter((id) => id !== listingId)
          : [listingId, ...prev.savedListingIds];

        // Mirror into user's default collection
        const allCols = ensureDefaultUserCollections(prev, currentUser.id);
        const defaultCol = allCols.find((c) => c.userId === currentUser.id && c.isDefault);
        let nextCols = allCols;
        if (defaultCol) {
          if (exists) {
            nextCols = allCols.map((c) =>
              c.id === defaultCol.id ? { ...c, items: c.items.filter((i) => i.listingId !== listingId) } : c
            );
          } else {
            const lu = prev.listingUnits.find((x) => x.listingId === listingId);
            const r = lu ? prev.rooms.find((x) => x.id === lu.roomId) : undefined;
            nextCols = allCols.map((c) =>
              c.id === defaultCol.id && !c.items.some((i) => i.listingId === listingId)
                ? {
                    ...c,
                    items: [
                      {
                        listingId,
                        note: '',
                        addedAt: new Date().toISOString(),
                        savedPrice: r?.baseRent || 0,
                        savedStatus: r?.status || 'AVAILABLE',
                      },
                      ...c.items,
                    ],
                  }
                : c
            );
          }
        }
        const nextState = { ...prev, savedListingIds, userCollections: nextCols };
        persistStateNow(nextState);
        return nextState;
      });
    },
    [currentUser.id, showToast, persistStateNow]
  );

  const toggleCompareListing = useCallback(
    (listingId: string) => {
      setDb((prev) => {
        if (prev.compareListingIds.includes(listingId)) {
          const nextState = { ...prev, compareListingIds: prev.compareListingIds.filter((id) => id !== listingId) };
          persistStateNow(nextState);
          return nextState;
        }
        if (prev.compareListingIds.length >= 4) {
          showToast('Chỉ hỗ trợ so sánh tối đa 4 phòng cùng lúc.', 'info');
          return prev;
        }
        showToast(`Đã thêm vào danh sách so sánh (${prev.compareListingIds.length + 1}/4).`);
        const nextState = { ...prev, compareListingIds: [...prev.compareListingIds, listingId] };
        persistStateNow(nextState);
        return nextState;
      });
    },
    [showToast, persistStateNow]
  );

  const clearCompareListings = useCallback(() => {
    setDb((prev) => {
      const nextState = { ...prev, compareListingIds: [] };
      persistStateNow(nextState);
      return nextState;
    });
  }, [persistStateNow]);

  const recordRecentSearch = useCallback((keyword: string) => {
    const clean = keyword.trim();
    if (clean.length < 2) return;
    setDb((prev) => ({
      ...prev,
      recentSearches: [clean, ...(prev.recentSearches || []).filter((k) => k.toLowerCase() !== clean.toLowerCase())].slice(0, 8),
    }));
  }, []);

  const createListing = useCallback(
    (input: CreateUnifiedListingInput) => {
      const res = createUnifiedListing(db, input, currentUser);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast('Đăng tin thành công! Phòng đã được đồng bộ vào hệ thống.');
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const deleteListing = useCallback(
    (listingId: string) => {
      setDb((prev) => deleteUnifiedListing(prev, listingId));
      showToast('Đã xóa tin đăng của bạn.', 'info');
    },
    [showToast]
  );

  const toggleVerify = useCallback(
    (listingId: string) => {
      const target = db.listings.find((l) => l.id === listingId);
      setDb((prev) => toggleListingVerification(prev, listingId, currentUser));
      if (target) {
        showToast(!target.verified ? 'Đã cấp nhãn NESTRA Verify.' : 'Đã thu hồi nhãn xác thực.', 'info');
      }
    },
    [db.listings, currentUser, showToast]
  );

  const createAlert = useCallback(
    (data: Omit<AutoSearchAlert, 'id' | 'createdAt' | 'active'>) => {
      const alert: AutoSearchAlert = {
        ...data,
        id: `alert-${Date.now()}`,
        createdAt: new Date().toISOString(),
        active: true,
      };
      setDb((prev) => ({ ...prev, alerts: [alert, ...prev.alerts] }));
      showToast('Đã kích hoạt tìm trọ tự động theo tiêu chí của bạn.');
    },
    [showToast]
  );

  const toggleAlert = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) => (a.id === id ? { ...a, active: !a.active } : a)),
    }));
  }, []);

  const deleteAlert = useCallback(
    (id: string) => {
      setDb((prev) => ({ ...prev, alerts: prev.alerts.filter((a) => a.id !== id) }));
      showToast('Đã xóa tiêu chí tìm trọ tự động.', 'info');
    },
    [showToast]
  );

  const bookViewing = useCallback(
    (input: CreateAppointmentInput) => {
      const res = createAppointment(db, {
        ...input,
        seekerUserId: input.seekerUserId ?? (currentUser.role === 'seeker' || currentUser.role === 'tenant' ? currentUser.id : undefined),
      });
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast(
        res.warning
          ? `Đã đặt lịch xem (${input.date} ${input.timeSlot}). Lưu ý: ${res.warning}`
          : `Đã đặt lịch xem phòng ngày ${input.date} (${input.timeSlot}).`
      );
      return { ok: true, warning: res.warning };
    },
    [db, currentUser, showToast]
  );

  const updateAppointmentStatus = useCallback(
    (id: string, status: AppointmentStatus, hostNote?: string, newDate?: string, newTimeSlot?: string) => {
      const res = transitionAppointmentStatus(db, id, status, currentUser, { hostNote, newDate, newTimeSlot });
      if (!res.ok) {
        showToast(res.error, 'info');
        return { ok: false, error: res.error };
      }
      setDb(res.nextState);
      showToast('Đã cập nhật trạng thái lịch xem phòng.');
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const addRoom = useCallback(
    (input: CreateRoomInput) => {
      const res = createRoom(db, input, currentUser);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast(`Đã thêm phòng ${res.room.code}.`);
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const updateRoomPrice = useCallback(
    (roomId: string, baseRent: number, deposit?: number) => {
      const res = updateRoomPricing(db, roomId, baseRent, deposit, currentUser);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast('Đã cập nhật giá phòng và đồng bộ sang tin đăng.');
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const updateRoomStatus = useCallback(
    (roomId: string, status: RoomStatus) => {
      const res = updateRoomStatusSafe(db, roomId, status, currentUser);
      if (!res.ok) {
        showToast(res.error, 'info');
        return { ok: false, error: res.error };
      }
      setDb(res.nextState);
      showToast('Đã cập nhật trạng thái phòng.');
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const confirmRooms = useCallback(
    (roomIds: string[]) => {
      const res = confirmRoomsBulk(db, roomIds, currentUser);
      setDb(res.nextState);
      if (res.confirmedCount > 0) {
        showToast(`Đã xác nhận còn trống ${res.confirmedCount} phòng (đã cập nhật thứ hạng hiển thị).`);
      } else {
        showToast('Không có phòng trống hợp lệ để xác nhận.', 'info');
      }
    },
    [db, currentUser, showToast]
  );

  const activateContract = useCallback(
    (input: CreateContractInput) => {
      const res = createAndActivateContract(db, input, currentUser);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast(`Đã kích hoạt hợp đồng phòng ${res.contract.roomCode}. Mã mời cư dân: ${res.contract.inviteCode}`);
      return { ok: true, inviteCode: res.contract.inviteCode };
    },
    [db, currentUser, showToast]
  );

  const renewContractById = useCallback(
    (contractId: string, newEndDate: string, newRent?: number) => {
      const res = renewContract(db, contractId, newEndDate, newRent, currentUser);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast(`Đã gia hạn hợp đồng đến ${newEndDate}.`);
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const terminateContract = useCallback(
    (contractId: string, deduction: number, reason: string) => {
      const res = terminateAndSettleContract(db, contractId, deduction, reason, currentUser);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast(`Đã thanh lý hợp đồng. Tiền cọc hoàn trả: ${res.refundedAmount.toLocaleString('vi-VN')} đ (Demo).`);
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const recordMeters = useCallback(
    (input: RecordMeterReadingInput) => {
      const res = recordMeterReadings(db, input, currentUser);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast(`Đã ghi chỉ số điện nước kỳ ${input.period}.`);
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const generateInvoices = useCallback(
    (period: string, organizationId: string | 'all') => {
      const res = generateInvoicesForPeriod(db, period, organizationId, currentUser);
      setDb(res.nextState);
      showToast(
        res.createdCount > 0
          ? `Đã phát hành ${res.createdCount} hóa đơn kỳ ${period} (bỏ qua ${res.skippedDuplicates} trùng).`
          : `Tất cả hợp đồng kỳ ${period} đã có hóa đơn (bỏ qua ${res.skippedDuplicates} trùng).`,
        res.createdCount > 0 ? 'success' : 'info'
      );
    },
    [db, currentUser, showToast]
  );

  const recordPayment = useCallback(
    (input: RecordPaymentInput) => {
      const res = recordInvoicePayment(db, { ...input, method: (input.method || 'QR_DEMO') as PaymentMethod }, currentUser);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast(
        res.duplicate
          ? 'Giao dịch trùng mã idempotency — đã giữ nguyên bản ghi trước đó.'
          : `Đã ghi nhận thanh toán ${res.payment.amount.toLocaleString('vi-VN')} đ (${res.payment.referenceCode}).`
      );
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const refundPaymentById = useCallback(
    (paymentId: string, reason: string) => {
      const res = refundPayment(db, paymentId, reason, currentUser);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast('Đã ghi nhận hoàn tiền giao dịch (Demo).', 'info');
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const createTicket = useCallback(
    (roomId: string, title: string, category: MaintenanceTicket['category'], priority: MaintenanceTicket['priority'], description: string, contractId?: string) => {
      const res = createMaintenanceTicket(db, { roomId, title, category, priority, description, contractId }, currentUser);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast('Đã gửi yêu cầu bảo trì tới chủ nhà.');
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const updateTicketStatus = useCallback(
    (ticketId: string, status: TicketStatus) => {
      setDb((prev) => updateMaintenanceTicketStatus(prev, ticketId, status, currentUser));
      showToast('Đã cập nhật trạng thái bảo trì.');
    },
    [currentUser, showToast]
  );

  const claimInviteCode = useCallback(
    (code: string) => {
      const res = claimContractByInviteCode(db, currentUser, code);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast(`Đã liên kết thành công vào phòng ${res.contract.roomCode}.`);
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const readNotification = useCallback((id: string) => {
    setDb((prev) => markNotificationRead(prev, id));
  }, []);

  const readAllNotifications = useCallback(() => {
    setDb((prev) => markAllNotificationsReadForUser(prev, currentUser));
  }, [currentUser]);

  // Favorites V2
  const createCollection = useCallback(
    (name: string) => {
      const res = createUserCollection(db, currentUser.id, name);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast(`Đã tạo danh sách "${name}".`);
      return { ok: true };
    },
    [db, currentUser.id, showToast]
  );

  const renameCollection = useCallback(
    (collectionId: string, name: string) => {
      const res = renameUserCollection(db, currentUser.id, collectionId, name);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast('Đã đổi tên danh sách.');
      return { ok: true };
    },
    [db, currentUser.id, showToast]
  );

  const deleteCollection = useCallback(
    (collectionId: string) => {
      const res = deleteUserCollection(db, currentUser.id, collectionId);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast('Đã xóa danh sách.', 'info');
      return { ok: true };
    },
    [db, currentUser.id, showToast]
  );

  const saveListingToCollection = useCallback(
    (collectionId: string, listingId: string, note = '') => {
      const listing = allListingsIncludingStale.find((l) => l.id === listingId);
      if (!listing) return;
      setDb((prev) => addOrUpdateItemInCollection(prev, currentUser.id, collectionId, listing, note));
      showToast('Đã cập nhật phòng trong danh sách.');
    },
    [allListingsIncludingStale, currentUser.id, showToast]
  );

  const moveListingCollection = useCallback(
    (listingId: string, fromId: string, toId: string) => {
      setDb((prev) => moveItemBetweenCollections(prev, currentUser.id, listingId, fromId, toId));
      showToast('Đã di chuyển phòng sang danh sách mới.');
    },
    [currentUser.id, showToast]
  );

  const removeListingFromCollection = useCallback(
    (collectionId: string, listingId: string) => {
      setDb((prev) => {
        const nextState = removeItemFromCollection(prev, currentUser.id, collectionId, listingId);
        persistStateNow(nextState);
        return nextState;
      });
      showToast('Đã bỏ phòng khỏi danh sách.', 'info');
    },
    [currentUser.id, showToast, persistStateNow]
  );

  // Tour Planner
  const upsertTourPlan = useCallback(
    (updater: (plan: TourPlan) => TourPlan) => {
      setDb((prev) => {
        const list = prev.tourPlans || [];
        const existing = list.find((p) => p.userId === currentUser.id) || {
          id: `tour-${currentUser.id}`,
          userId: currentUser.id,
          title: 'Kế hoạch xem phòng của tôi',
          stops: [],
          checklist: createDefaultTourChecklist(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        const updated = updater(existing);
        const exists = list.some((p) => p.id === existing.id);
        return {
          ...prev,
          tourPlans: exists ? list.map((p) => (p.id === existing.id ? updated : p)) : [updated, ...list],
        };
      });
    },
    [currentUser.id]
  );

  const addTourStop = useCallback(
    (listingId: string, roomId: string, date?: string, timeSlot = '09:00 – 10:30') => {
      const defaultDate = date || (() => {
        const d = new Date(Date.now() + 86_400_000).toISOString();
        return getVietnamDateString(d);
      })();
      // Keep legacy tourPlans synchronized AND write into unified V1.6 tourItineraries
      setDb((prev) => {
        const unified = addStopToTourItinerary(prev, currentUser, { listingId, roomId, tourDate: defaultDate });
        if (!unified.ok) {
          showToast(unified.error, 'info');
          return prev;
        }
        if (unified.duplicated) {
          showToast('Phòng này đã có trong hành trình xem phòng.', 'info');
          return prev;
        }
        showToast('Đã thêm vào Hành trình xem phòng (chưa gửi xác nhận tới chủ nhà).');
        const existingPlans = unified.nextState.tourPlans || [];
        const plan = existingPlans.find((p) => p.userId === currentUser.id);
        const nextPlans = plan
          ? existingPlans.map((p) =>
              p.id !== plan.id || p.stops.some((s) => s.listingId === listingId && s.roomId === roomId)
                ? p
                : {
                    ...p,
                    stops: [
                      ...p.stops,
                      {
                        listingId,
                        roomId,
                        order: p.stops.length + 1,
                        scheduledDate: defaultDate,
                        timeSlot,
                        durationMinutes: 45,
                        note: '',
                      },
                    ],
                    updatedAt: new Date().toISOString(),
                  }
            )
          : existingPlans;
        return { ...unified.nextState, tourPlans: nextPlans };
      });
    },
    [currentUser, showToast]
  );

  const removeTourStop = useCallback(
    (listingId: string) => {
      upsertTourPlan((plan) => ({
        ...plan,
        stops: plan.stops.filter((s) => s.listingId !== listingId).map((s, i) => ({ ...s, order: i + 1 })),
        updatedAt: new Date().toISOString(),
      }));
    },
    [upsertTourPlan]
  );

  const updateTourStop = useCallback(
    (listingId: string, patch: { scheduledDate?: string; timeSlot?: string; durationMinutes?: number; note?: string }) => {
      upsertTourPlan((plan) => ({
        ...plan,
        stops: plan.stops.map((s) => (s.listingId === listingId ? { ...s, ...patch } : s)),
        updatedAt: new Date().toISOString(),
      }));
    },
    [upsertTourPlan]
  );

  const optimizeTourOrderByDistance = useCallback(() => {
    upsertTourPlan((plan) => ({
      ...plan,
      stops: suggestStraightLineTourOrder(plan.stops, allListingsIncludingStale),
      updatedAt: new Date().toISOString(),
    }));
    showToast('Đã gợi ý thứ tự theo khoảng cách đường chim bay (chưa dùng routing thực tế).', 'info');
  }, [upsertTourPlan, allListingsIncludingStale, showToast]);

  const setTourChecklistStatus = useCallback(
    (itemId: string, status: ChecklistStatus) => {
      upsertTourPlan((plan) => ({
        ...plan,
        checklist: plan.checklist.map((c) => (c.id === itemId ? { ...c, status } : c)),
        updatedAt: new Date().toISOString(),
      }));
    },
    [upsertTourPlan]
  );

  // Reviews, Q&A & Reports
  const submitVerifiedReview = useCallback(
    (input: { listingId: string; roomId: string; ratings: ReviewRatings; comment: string }) => {
      const res = createVerifiedReview(db, currentUser, input);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast('Đã đăng đánh giá xác thực!');
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const replyToReview = useCallback(
    (reviewId: string, text: string) => {
      const res = addOwnerResponseToReview(db, reviewId, currentUser, text);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast('Đã gửi phản hồi đánh giá.');
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const reportReviewById = useCallback(
    (reviewId: string) => {
      setDb((prev) => reportReview(prev, reviewId));
      showToast('Đã gửi báo cáo đánh giá để Admin kiểm duyệt.', 'info');
    },
    [showToast]
  );

  const moderateReviewById = useCallback(
    (reviewId: string, status: 'PUBLISHED' | 'HIDDEN', note: string) => {
      const res = moderateReview(db, reviewId, currentUser, status, note);
      if (!res.ok) return { ok: false, error: res.error };
      setDb(res.nextState);
      showToast('Đã cập nhật trạng thái kiểm duyệt đánh giá.');
      return { ok: true };
    },
    [db, currentUser, showToast]
  );

  const askQuestion = useCallback(
    (listingId: string, question: string) => {
      const clean = question.trim();
      if (clean.length < 5) return { ok: false, error: 'Câu hỏi tối thiểu 5 ký tự.' };
      setDb((prev) => ({
        ...prev,
        qaItems: [
          {
            id: `qa-${Date.now()}`,
            listingId,
            authorUserId: currentUser.id,
            authorName: currentUser.fullName,
            question: clean,
            createdAt: new Date().toISOString(),
          },
          ...(prev.qaItems || []),
        ],
      }));
      showToast('Đã gửi câu hỏi tới chủ nhà.');
      return { ok: true };
    },
    [currentUser, showToast]
  );

  const answerQuestion = useCallback(
    (qaId: string, answer: string) => {
      const clean = answer.trim();
      if (!clean) return { ok: false, error: 'Vui lòng nhập câu trả lời.' };
      setDb((prev) => ({
        ...prev,
        qaItems: (prev.qaItems || []).map((q) =>
          q.id === qaId
            ? { ...q, answer: clean, answeredByName: currentUser.fullName, answeredAt: new Date().toISOString() }
            : q
        ),
      }));
      showToast('Đã đăng câu trả lời.');
      return { ok: true };
    },
    [currentUser, showToast]
  );

  const reportListing = useCallback(
    (listingId: string, reason: string, detail: string) => {
      if (!reason.trim()) return { ok: false, error: 'Vui lòng chọn lý do báo cáo.' };
      setDb((prev) => ({
        ...prev,
        listingReports: [
          {
            id: `rep-${Date.now()}`,
            listingId,
            reporterUserId: currentUser.id,
            reason,
            detail: detail.trim(),
            status: 'OPEN',
            createdAt: new Date().toISOString(),
          },
          ...(prev.listingReports || []),
        ],
      }));
      showToast('Đã gửi báo cáo tin đăng tới đội kiểm duyệt NESTRA.', 'info');
      return { ok: true };
    },
    [currentUser.id, showToast]
  );

  // Admin V1.2 configs
  const toggleFeatureFlag = useCallback((flag: keyof FeatureFlags) => {
    setDb((prev) => ({
      ...prev,
      featureFlags: { ...prev.featureFlags, [flag]: !prev.featureFlags[flag] },
    }));
  }, []);

  const saveBrandSettings = useCallback(
    (next: BrandOverrides) => {
      setDb((prev) => ({ ...prev, brandSettings: next }));
      showToast('Đã cập nhật cấu hình thương hiệu.');
    },
    [showToast]
  );

  const resetBrandSettings = useCallback(() => {
    setDb((prev) => ({
      ...prev,
      brandSettings: {
        name: BRAND.name,
        taglineVi: BRAND.taglineVi,
        taglineEn: BRAND.taglineEn,
        supportEmail: BRAND.supportEmail,
        hotline: BRAND.hotline,
      },
    }));
    showToast('Đã khôi phục thương hiệu NESTRA mặc định.', 'info');
  }, [showToast]);

  const saveHomepageConfig = useCallback(
    (sections: HomepageSectionConfig[]) => {
      setDb((prev) => ({ ...prev, homepageConfig: sections }));
      showToast('Đã cập nhật cấu hình trang chủ.');
    },
    [showToast]
  );

  const saveRentalCollection = useCallback(
    (col: RentalCollection) => {
      setDb((prev) => {
        const list = prev.rentalCollections || DEFAULT_RENTAL_COLLECTIONS;
        const exists = list.some((c) => c.id === col.id);
        return {
          ...prev,
          rentalCollections: exists ? list.map((c) => (c.id === col.id ? col : c)) : [...list, col],
        };
      });
      showToast('Đã lưu bộ sưu tập.');
    },
    [showToast]
  );

  const deleteRentalCollection = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        rentalCollections: (prev.rentalCollections || []).filter((c) => c.id !== id),
      }));
      showToast('Đã xóa bộ sưu tập.', 'info');
    },
    [showToast]
  );

  const saveSearchSynonyms = useCallback(
    (synonyms: Record<string, string[]>) => {
      setDb((prev) => ({ ...prev, searchSynonyms: synonyms }));
      showToast('Đã cập nhật từ điển đồng nghĩa tìm kiếm.');
    },
    [showToast]
  );

  const saveBookingPolicy = useCallback(
    (policy: BookingPolicy) => {
      setDb((prev) => ({ ...prev, bookingPolicy: policy }));
      showToast('Đã cập nhật chính sách đặt lịch.');
    },
    [showToast]
  );

  const saveAvailabilityPolicy = useCallback(
    (policy: AvailabilityPolicy) => {
      setDb((prev) => ({ ...prev, availabilityPolicy: policy }));
      showToast('Đã cập nhật chính sách độ tươi tin đăng.');
    },
    [showToast]
  );

  const saveCostDefaults = useCallback(
    (defaults: UserCostProfile) => {
      setDb((prev) => ({ ...prev, costDefaults: defaults }));
      setCostProfile(defaults);
      showToast('Đã cập nhật thông số mặc định tính chi phí thực tế.');
    },
    [showToast]
  );

  const saveSeoConfig = useCallback(
    (config: SeoConfig) => {
      setDb((prev) => ({ ...prev, seoConfig: config }));
      showToast('Đã cập nhật cấu hình SEO.');
    },
    [showToast]
  );

  const exportBackupJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nestra-v${BRAND.version}-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã xuất bản sao lưu JSON đầy đủ.');
  }, [db, showToast]);

  const importBackupJson = useCallback(
    async (jsonText: string): Promise<{ ok: boolean; error?: string; warnings?: string[] }> => {
      if (importLockRef.current) {
        return { ok: false, error: 'Đang xử lý khôi phục hoặc đặt lại dữ liệu. Vui lòng đợi.' };
      }
      if (!jsonText || !jsonText.trim()) {
        return { ok: false, error: 'Tệp JSON trống. Vui lòng kiểm tra lại.' };
      }
      let parsed: unknown;
      try {
        parsed = JSON.parse(jsonText);
      } catch {
        return { ok: false, error: 'Không thể đọc tệp JSON. Vui lòng kiểm tra định dạng.' };
      }
      const validated = validateBackupPayload(parsed);
      if (!validated.ok) {
        return { ok: false, error: validated.error };
      }

      importLockRef.current = true;
      try {
        return await withSharedDbLock(async () => {
          const snapshot = dbLatestRef.current;
          const result = await safeImportBackupJson(jsonText, snapshot, hydrateV13Async);
          if (result.ok && result.state) {
            const durableRev = await loadPersistedRevision();
            const nextRev = Math.max(dbRevisionRef.current, durableRev) + 1;
            const backend = await savePersistedStateWithRevision(
              { ...result.state, updatedAt: new Date().toISOString() },
              nextRev
            );
            setStorageBackend(backend);
            if (backend === 'memory') {
              const warnMsg = 'Chỉ khôi phục tạm trên RAM (trình duyệt chặn lưu bền vững).';
              showToast(warnMsg, 'info');
              return { ok: true, warnings: [...(result.warnings || []), warnMsg] };
            }
            dbRevisionRef.current = nextRev;
            dbLatestRef.current = result.state;
            setDb(result.state);
            showToast('Đã khôi phục và lưu dữ liệu từ bản sao lưu JSON.');
            return { ok: true, warnings: result.warnings };
          }
          const errMsg = result.error || 'Khôi phục bản sao lưu thất bại.';
          showToast(errMsg, 'info');
          return { ok: false, error: errMsg, warnings: result.warnings };
        });
      } catch {
        const errMsg = 'Lỗi bất ngờ khi khôi phục dữ liệu. Dữ liệu cũ đã được giữ nguyên.';
        showToast(errMsg, 'info');
        return { ok: false, error: errMsg };
      } finally {
        importLockRef.current = false;
      }
    },
    [showToast]
  );

  const resetDemoData = useCallback(async () => {
    if (!isDemoModeAllowed()) {
      showToast('Chức năng đặt lại dữ liệu Demo bị khóa trên môi trường OFFICIAL.', 'info');
      return;
    }
    if (importLockRef.current) {
      showToast('Đang xử lý tác vụ dữ liệu khác, vui lòng thử lại.', 'info');
      return;
    }
    importLockRef.current = true;
    try {
      await withSharedDbLock(async () => {
        const durableRev = await loadPersistedRevision();
        const nextRev = Math.max(dbRevisionRef.current, durableRev) + 1;
        const fresh = await resetDemoRepository();
        const hydrated = await hydrateV13Async(fresh);
        const backend = await savePersistedStateWithRevision(
          { ...hydrated, updatedAt: new Date().toISOString() },
          nextRev
        );
        setStorageBackend(backend);
        dbRevisionRef.current = nextRev;
        dbLatestRef.current = hydrated;
        setDb(hydrated);
        if (backend === 'memory') {
          showToast('Đã đặt lại dữ liệu tạm trên RAM (không thể lưu bền vững).', 'info');
        } else {
          showToast('Đã khôi phục toàn bộ dữ liệu Demo về trạng thái mặc định.', 'info');
        }
      });
    } finally {
      importLockRef.current = false;
    }
  }, [showToast]);

  const commitDbState = useCallback(
    (
      nextState: UnifiedDatabaseState,
      toastMessage?: string,
      options?: {
        expectedRevision?: number;
        mutationId?: string;
        operationType?: string;
        targetEntityId?: string;
        requestPayload?: unknown;
      }
    ): MutationResult => {
      const mutationId = options?.mutationId?.trim() || `mut-${Date.now()}-${Math.floor(Math.random() * 10_000)}`;
      const createdAt = new Date().toISOString();
      const actorId = currentUserId || 'anon';
      const wsId = activeWorkspaceId || 'default';
      const opType = options?.operationType?.trim() || 'COMMIT_QUEUED';
      const baseMeta = {
        mutationId,
        actorUserId: actorId,
        workspaceId: wsId,
        expectedRevision: options?.expectedRevision,
        createdAt,
      };
      let payloadFp: string;
      try {
        // Operation-scoped fingerprint: NEVER hashes the whole DB state!
        payloadFp = computeOperationFingerprint({
          operationType: opType,
          targetEntityId: options?.targetEntityId,
          payload: options?.requestPayload !== undefined ? options.requestPayload : { label: toastMessage || '' },
          actorUserId: actorId,
          workspaceId: wsId,
        });
      } catch {
        const badRes: MutationResult = {
          ...baseMeta,
          ok: false,
          status: 'REJECTED',
          errorCode: 'VALIDATION_ERROR',
          message: 'Cấu trúc payload giao dịch không được hỗ trợ (kiểu không hợp lệ hoặc vượt độ sâu).',
          revision: dbRevisionRef.current,
          resultRevision: dbRevisionRef.current,
          persisted: false,
        };
        setLastMutation(badRes);
        return badRes;
      }

      if (options?.mutationId) {
        const idemp = checkIdempotencyRecord({
          actorUserId: actorId,
          workspaceId: wsId,
          mutationId,
          operationType: opType,
          payloadFingerprint: payloadFp,
        });
        if (idemp.outcome === 'REPLAY_COMMITTED') {
          const replayRes: MutationResult = {
            ...baseMeta,
            ok: true,
            status: idemp.entry.status === 'PERSISTED' ? 'PERSISTED' : 'QUEUED',
            revision: idemp.entry.resultRevision,
            resultRevision: idemp.entry.resultRevision,
            persisted: idemp.entry.status === 'PERSISTED',
            warnings: ['Trả về kết quả nhất quán từ Mutation Journal (idempotent replay).'],
          };
          setLastMutation(replayRes);
          return replayRes;
        }
        if (idemp.outcome === 'IN_PROGRESS') {
          const pendingRes: MutationResult = {
            ...baseMeta,
            ok: false,
            status: 'CONFLICT',
            errorCode: 'LOCKED',
            message: 'Giao dịch cùng mã mutationId đang được xử lý.',
            revision: dbRevisionRef.current,
            resultRevision: dbRevisionRef.current,
            persisted: false,
          };
          setLastMutation(pendingRes);
          return pendingRes;
        }
        if (idemp.outcome === 'CONFLICT') {
          const conflictRes: MutationResult = {
            ...baseMeta,
            ok: false,
            status: 'CONFLICT',
            errorCode: 'CONFLICT',
            message: idemp.message,
            revision: dbRevisionRef.current,
            resultRevision: dbRevisionRef.current,
            persisted: false,
          };
          setLastMutation(conflictRes);
          return conflictRes;
        }
        // RETRYABLE_FAILURE & EXPIRED explicitly proceed to re-execute!
      }

      if (importLockRef.current) {
        const message = 'Đang khôi phục hoặc đặt lại dữ liệu. Vui lòng thử lại sau giây lát.';
        showToast(message, 'info');
        const res: MutationResult = {
          ...baseMeta,
          ok: false,
          status: 'REJECTED',
          errorCode: 'LOCKED',
          message,
          revision: dbRevisionRef.current,
          resultRevision: dbRevisionRef.current,
          persisted: false,
        };
        setLastMutation(res);
        return res;
      }
      if (
        typeof options?.expectedRevision === 'number' &&
        options.expectedRevision !== dbRevisionRef.current
      ) {
        const message = 'Dữ liệu đã thay đổi ở thao tác khác. Vui lòng tải lại trước khi lưu.';
        showToast(message, 'info');
        const res: MutationResult = {
          ...baseMeta,
          ok: false,
          status: 'CONFLICT',
          errorCode: 'STALE_REVISION',
          message,
          revision: dbRevisionRef.current,
          resultRevision: dbRevisionRef.current,
          persisted: false,
        };
        setLastMutation(res);
        return res;
      }
      if (!nextState || typeof nextState !== 'object' || !Array.isArray(nextState.listings)) {
        const message = 'Trạng thái dữ liệu không hợp lệ, đã hủy ghi để bảo vệ dữ liệu cũ.';
        showToast(message, 'info');
        const res: MutationResult = {
          ...baseMeta,
          ok: false,
          status: 'REJECTED',
          errorCode: 'VALIDATION_ERROR',
          message,
          revision: dbRevisionRef.current,
          resultRevision: dbRevisionRef.current,
          persisted: false,
        };
        setLastMutation(res);
        return res;
      }
      dbRevisionRef.current += 1;
      const nextRevision = dbRevisionRef.current;
      processedMutationIdsRef.current.add(mutationId);
      if (processedMutationIdsRef.current.size > 500) {
        const first = processedMutationIdsRef.current.values().next().value;
        if (first) processedMutationIdsRef.current.delete(first);
      }
      const jRes = recordMutationJournalEntry({
        mutationId,
        actorUserId: actorId,
        workspaceId: wsId,
        operationType: opType,
        targetEntityId: options?.targetEntityId,
        payloadFingerprint: payloadFp,
        resultRevision: nextRevision,
        status: 'COMMITTED',
        createdAt,
        updatedAt: createdAt,
      });
      dbLatestRef.current = nextState;
      setDb(nextState);
      if (toastMessage) showToast(toastMessage);
      const warnings = ['Thay đổi đã xếp hàng lưu cục bộ (QUEUED); dùng commitDbStateDurable để đợi PERSISTED.'];
      if (jRes.storage === 'SESSION_ONLY') {
        warnings.push('Cảnh báo: Mutation Journal chỉ lưu tạm trên RAM (không durable).');
      }
      const res: MutationResult = {
        ...baseMeta,
        ok: true,
        status: 'QUEUED',
        revision: nextRevision,
        resultRevision: nextRevision,
        persisted: false, // Honest: actual durable write executes via debounced persistDemoState effect
        warnings,
      };
      setLastMutation(res);
      return res;
    },
    [showToast, currentUserId, activeWorkspaceId]
  );

  const commitDbStateDurable = useCallback(
    async (
      nextStateOrUpdater:
        | UnifiedDatabaseState
        | ((latestState: UnifiedDatabaseState) => UnifiedDatabaseState | null),
      toastMessage?: string,
      options?: {
        expectedRevision?: number;
        mutationId?: string;
        operationType?: string;
        targetEntityId?: string;
        requestPayload?: unknown;
      }
    ): Promise<MutationResult> => {
      const mutationId = options?.mutationId?.trim() || `mutd-${Date.now()}-${Math.floor(Math.random() * 10_000)}`;
      const createdAt = new Date().toISOString();
      const actorId = currentUserId || 'anon';
      const wsId = activeWorkspaceId || 'default';
      const opType = options?.operationType?.trim() || 'COMMIT_DURABLE';
      const baseMeta = {
        mutationId,
        actorUserId: actorId,
        workspaceId: wsId,
        expectedRevision: options?.expectedRevision,
        createdAt,
      };
      let payloadFp: string;
      try {
        payloadFp = computeOperationFingerprint({
          operationType: opType,
          targetEntityId: options?.targetEntityId,
          payload: options?.requestPayload !== undefined ? options.requestPayload : { label: toastMessage || '' },
          actorUserId: actorId,
          workspaceId: wsId,
        });
      } catch {
        const badRes: MutationResult = {
          ...baseMeta,
          ok: false,
          status: 'REJECTED',
          errorCode: 'VALIDATION_ERROR',
          message: 'Cấu trúc payload giao dịch không được hỗ trợ.',
          revision: dbRevisionRef.current,
          resultRevision: dbRevisionRef.current,
          persisted: false,
          businessAccepted: false,
          durablePersisted: false,
        };
        setLastMutation(badRes);
        return badRes;
      }

      const runCriticalSection = async (): Promise<MutationResult> => {
        // 1–2. Read latest durable revision & state INSIDE the shared database lock
        const durableRevision = await loadPersistedRevision();
        let latestState = dbLatestRef.current;
        if (durableRevision > dbRevisionRef.current) {
          const persisted = await loadPersistedState<UnifiedDatabaseState>();
          if (persisted.data && Array.isArray(persisted.data.listings)) {
            latestState = persisted.data;
            dbLatestRef.current = persisted.data;
            dbRevisionRef.current = durableRevision;
          }
        }
        const effectiveRevision = Math.max(dbRevisionRef.current, durableRevision);

        // 3. Revalidate actor & workspace presence
        if (!actorId.trim() || !wsId.trim()) {
          const authRes: MutationResult = {
            ...baseMeta,
            ok: false,
            status: 'REJECTED',
            errorCode: 'UNAUTHORIZED',
            message: 'Thiếu thông tin người dùng hoặc không gian làm việc.',
            revision: effectiveRevision,
            resultRevision: effectiveRevision,
            persisted: false,
            businessAccepted: false,
            durablePersisted: false,
          };
          setLastMutation(authRes);
          return authRes;
        }

        // 4. Idempotency check
        if (options?.mutationId) {
          const idemp = checkIdempotencyRecord({
            actorUserId: actorId,
            workspaceId: wsId,
            mutationId,
            operationType: opType,
            payloadFingerprint: payloadFp,
          });
          if (idemp.outcome === 'REPLAY_COMMITTED') {
            const isDurable = idemp.entry.status === 'PERSISTED';
            const replayRes: MutationResult = {
              ...baseMeta,
              ok: true,
              status: isDurable ? 'PERSISTED' : 'COMMITTED_LOCAL_QUEUED',
              revision: idemp.entry.resultRevision,
              resultRevision: idemp.entry.resultRevision,
              persisted: isDurable,
              businessAccepted: true,
              durablePersisted: isDurable,
              warnings: ['Trả về kết quả nhất quán từ Mutation Journal (idempotent replay).'],
            };
            setLastMutation(replayRes);
            return replayRes;
          }
          if (idemp.outcome === 'IN_PROGRESS') {
            const pendingRes: MutationResult = {
              ...baseMeta,
              ok: false,
              status: 'CONFLICT',
              errorCode: 'LOCKED',
              message: 'Giao dịch bền vững cùng mã mutationId đang được xử lý.',
              revision: effectiveRevision,
              resultRevision: effectiveRevision,
              persisted: false,
              businessAccepted: false,
              durablePersisted: false,
            };
            setLastMutation(pendingRes);
            return pendingRes;
          }
          if (idemp.outcome === 'CONFLICT') {
            const conflictRes: MutationResult = {
              ...baseMeta,
              ok: false,
              status: 'CONFLICT',
              errorCode: 'CONFLICT',
              message: idemp.message,
              revision: effectiveRevision,
              resultRevision: effectiveRevision,
              persisted: false,
              businessAccepted: false,
              durablePersisted: false,
            };
            setLastMutation(conflictRes);
            return conflictRes;
          }
        }

        if (importLockRef.current) {
          const res: MutationResult = {
            ...baseMeta,
            ok: false,
            status: 'REJECTED',
            errorCode: 'LOCKED',
            message: 'Hệ thống đang khóa ghi để khôi phục dữ liệu.',
            revision: effectiveRevision,
            resultRevision: effectiveRevision,
            persisted: false,
            businessAccepted: false,
            durablePersisted: false,
          };
          setLastMutation(res);
          return res;
        }
        if (
          typeof options?.expectedRevision === 'number' &&
          options.expectedRevision !== effectiveRevision
        ) {
          const res: MutationResult = {
            ...baseMeta,
            ok: false,
            status: 'CONFLICT',
            errorCode: 'STALE_REVISION',
            message: 'Phiên bản dữ liệu đã thay đổi; vui lòng tải lại trước khi lưu.',
            revision: effectiveRevision,
            resultRevision: effectiveRevision,
            persisted: false,
            businessAccepted: false,
            durablePersisted: false,
          };
          setLastMutation(res);
          return res;
        }

        // 5–6. Compute next state from latest snapshot when updater is supplied
        const nextState =
          typeof nextStateOrUpdater === 'function' ? nextStateOrUpdater(latestState) : nextStateOrUpdater;
        if (!nextState || typeof nextState !== 'object' || !Array.isArray(nextState.listings)) {
          const res: MutationResult = {
            ...baseMeta,
            ok: false,
            status: 'REJECTED',
            errorCode: 'VALIDATION_ERROR',
            message: 'Trạng thái dữ liệu không hợp lệ, đã hủy ghi.',
            revision: effectiveRevision,
            resultRevision: effectiveRevision,
            persisted: false,
            businessAccepted: false,
            durablePersisted: false,
          };
          setLastMutation(res);
          return res;
        }

        const prevSnapshot = latestState;
        const prevRevision = effectiveRevision;
        const nextRevision = prevRevision + 1;

        setLastMutation({
          ...baseMeta,
          ok: true,
          status: 'PERSISTING',
          revision: nextRevision,
          resultRevision: nextRevision,
          persisted: false,
          businessAccepted: true,
          durablePersisted: false,
        });

        recordMutationJournalEntry({
          mutationId,
          actorUserId: actorId,
          workspaceId: wsId,
          operationType: opType,
          targetEntityId: options?.targetEntityId,
          payloadFingerprint: payloadFp,
          resultRevision: nextRevision,
          status: 'PENDING',
          createdAt,
          updatedAt: createdAt,
        });

        try {
          // 7. Persist state + revision atomically (single IndexedDB tx when available)
          const backend = await savePersistedStateWithRevision(
            { ...nextState, updatedAt: new Date().toISOString() },
            nextRevision
          );
          setStorageBackend(backend);

          if (backend === 'memory') {
            // 8. Unambiguous SESSION_ONLY outcome (NEVER falsely claims durable save!)
            recordMutationJournalEntry({
              mutationId,
              actorUserId: actorId,
              workspaceId: wsId,
              operationType: opType,
              targetEntityId: options?.targetEntityId,
              payloadFingerprint: payloadFp,
              resultRevision: nextRevision,
              status: 'FAILED',
              createdAt,
              updatedAt: new Date().toISOString(),
            });
            dbRevisionRef.current = nextRevision;
            dbLatestRef.current = nextState;
            setDb(nextState);
            const sessionOnlyRes: MutationResult = {
              ...baseMeta,
              ok: true,
              status: 'SESSION_ONLY',
              errorCode: 'STORAGE_ERROR',
              message: 'Chỉ lưu tạm trên bộ nhớ RAM (trình duyệt chặn IndexedDB/localStorage).',
              revision: nextRevision,
              resultRevision: nextRevision,
              persisted: false,
              businessAccepted: true,
              durablePersisted: false,
              warnings: ['Dữ liệu có thể mất khi tải lại trang. Vui lòng thử lại hoặc xuất bản sao lưu.'],
            };
            setLastMutation(sessionOnlyRes);
            showToast(sessionOnlyRes.message || 'Chỉ lưu tạm trong phiên hiện tại.', 'info');
            return sessionOnlyRes;
          }

          dbRevisionRef.current = nextRevision;
          processedMutationIdsRef.current.add(mutationId);
          if (processedMutationIdsRef.current.size > 500) {
            const first = processedMutationIdsRef.current.values().next().value;
            if (first) processedMutationIdsRef.current.delete(first);
          }
          const journalWrite = recordMutationJournalEntry({
            mutationId,
            actorUserId: actorId,
            workspaceId: wsId,
            operationType: opType,
            targetEntityId: options?.targetEntityId,
            payloadFingerprint: payloadFp,
            resultRevision: nextRevision,
            status: 'PERSISTED',
            createdAt,
            updatedAt: new Date().toISOString(),
          });
          // 9. Update React state
          dbLatestRef.current = nextState;
          setDb(nextState);
          if (toastMessage) showToast(toastMessage);
          const warnings =
            journalWrite.storage === 'SESSION_ONLY'
              ? ['Cảnh báo phục hồi: dữ liệu nghiệp vụ đã lưu nhưng Mutation Journal chỉ nằm trên RAM (cần flush lại khi storage rảnh).']
              : undefined;
          const persistedRes: MutationResult = {
            ...baseMeta,
            ok: true,
            status: 'PERSISTED',
            revision: nextRevision,
            resultRevision: nextRevision,
            persisted: true,
            businessAccepted: true,
            durablePersisted: true,
            ...(warnings ? { warnings } : {}),
          };
          setLastMutation(persistedRes);
          return persistedRes;
        } catch {
          recordMutationJournalEntry({
            mutationId,
            actorUserId: actorId,
            workspaceId: wsId,
            operationType: opType,
            targetEntityId: options?.targetEntityId,
            payloadFingerprint: payloadFp,
            resultRevision: prevRevision,
            status: 'FAILED',
            createdAt,
            updatedAt: new Date().toISOString(),
          });
          if (dbRevisionRef.current === prevRevision) {
            dbLatestRef.current = prevSnapshot;
            setDb(prevSnapshot);
          }
          const failRes: MutationResult = {
            ...baseMeta,
            ok: false,
            status: 'FAILED',
            errorCode: 'STORAGE_ERROR',
            message: 'Ghi dữ liệu cục bộ thất bại; đã bảo vệ phiên bản mới nhất.',
            revision: dbRevisionRef.current,
            resultRevision: dbRevisionRef.current,
            persisted: false,
            businessAccepted: false,
            durablePersisted: false,
          };
          setLastMutation(failRes);
          showToast(failRes.message || 'Lưu dữ liệu thất bại.', 'info');
          return failRes;
        }
      };

      return withSharedDbLock(runCriticalSection);
    },
    [showToast, currentUserId, activeWorkspaceId]
  );

  const runDbTransaction = useCallback(
    async (input: {
      operationType: string;
      mutationId?: string;
      actorUserId?: string;
      workspaceId?: string;
      targetEntityId?: string;
      expectedRevision?: number;
      normalizedPayload?: unknown;
      toastMessage?: string;
      updater: (latestState: UnifiedDatabaseState) => UnifiedDatabaseState | null;
    }): Promise<MutationResult> => {
      return commitDbStateDurable(input.updater, input.toastMessage, {
        expectedRevision: input.expectedRevision,
        mutationId: input.mutationId,
        operationType: input.operationType,
        targetEntityId: input.targetEntityId,
        requestPayload: input.normalizedPayload,
      });
    },
    [commitDbStateDurable]
  );

  const toggleFollow = useCallback(
    (targetType: 'OWNER' | 'BROKER' | 'BUILDING', targetSlug: string, targetName: string) => {
      setDb((prev) => {
        const list = prev.follows || [];
        const exists = list.some(
          (f) => f.userId === currentUser.id && f.targetType === targetType && f.targetSlug === targetSlug
        );
        if (exists) {
          showToast(`Đã bỏ theo dõi ${targetName}.`, 'info');
          return {
            ...prev,
            follows: list.filter(
              (f) => !(f.userId === currentUser.id && f.targetType === targetType && f.targetSlug === targetSlug)
            ),
          };
        }
        showToast(`Đã theo dõi ${targetName}.`);
        return {
          ...prev,
          follows: [
            {
              id: `fol-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              userId: currentUser.id,
              targetType,
              targetSlug,
              targetName,
              createdAt: new Date().toISOString(),
            },
            ...list,
          ],
        };
      });
    },
    [currentUser.id, showToast]
  );

  const startListingChat = useCallback(
    (listingId: string, roomId?: string, priceLabel?: string): string | null => {
      let createdConvId: string | null = null;
      const res = findOrCreateListingConversation(db, currentUser, { listingId, roomId, priceLabel });
      if (!res.ok) {
        showToast(res.error, 'info');
        return null;
      }
      createdConvId = res.conversation.id;
      const nextWithEvt = recordListingAnalyticsEvent(res.nextState, {
        eventType: 'CHAT_STARTED',
        listingId,
        roomId,
        actorUserId: currentUser.id,
      });
      setDb(nextWithEvt);
      if (res.reused) {
        showToast('Đã mở lại hội thoại sẵn có cho phòng này.', 'info');
      } else {
        showToast('Đã mở hội thoại mới kèm thẻ phòng & giá thuê.');
      }
      return createdConvId;
    },
    [db, currentUser, showToast]
  );

  const recordListingViewed = useCallback(
    (listingId: string, roomId?: string) => {
      setDb((prev) => {
        const viewed = prev.viewedListingIds || [];
        const nextViewed = [listingId, ...viewed.filter((id) => id !== listingId)].slice(0, 50);
        const withEvt = recordListingAnalyticsEvent(prev, {
          eventType: 'LISTING_VIEW',
          listingId,
          roomId,
          actorUserId: currentUser.id,
        });
        if (withEvt === prev && viewed[0] === listingId) return prev;
        return { ...withEvt, viewedListingIds: nextViewed };
      });
    },
    [currentUser.id]
  );

  return (
    <AppStoreContext.Provider
      value={{
        ready,
        loadState,
        loadError,
        retryBootstrap,
        storageBackend,
        db,
        currentUser,
        marketplaceListings,
        allListingsIncludingStale,
        landmarks,
        rentalCollections,
        homepageConfig,
        searchSynonyms,
        costProfile,
        setCostProfile,
        userCollections,
        currentUserTourPlan,
        toast,
        dismissToast,
        showToast,
        switchDemoUser,
        toggleSaveListing,
        toggleCompareListing,
        clearCompareListings,
        recordRecentSearch,
        createListing,
        deleteListing,
        toggleVerify,
        createAlert,
        toggleAlert,
        deleteAlert,
        bookViewing,
        updateAppointmentStatus,
        addRoom,
        updateRoomPrice,
        updateRoomStatus,
        confirmRooms,
        activateContract,
        renewContractById,
        terminateContract,
        recordMeters,
        generateInvoices,
        recordPayment,
        refundPaymentById,
        createTicket,
        updateTicketStatus,
        claimInviteCode,
        readNotification,
        readAllNotifications,
        createCollection,
        renameCollection,
        deleteCollection,
        saveListingToCollection,
        moveListingCollection,
        removeListingFromCollection,
        addTourStop,
        removeTourStop,
        updateTourStop,
        optimizeTourOrderByDistance,
        setTourChecklistStatus,
        submitVerifiedReview,
        replyToReview,
        reportReviewById,
        moderateReviewById,
        askQuestion,
        answerQuestion,
        reportListing,
        toggleFeatureFlag,
        saveBrandSettings,
        resetBrandSettings,
        saveHomepageConfig,
        saveRentalCollection,
        deleteRentalCollection,
        saveSearchSynonyms,
        saveBookingPolicy,
        saveAvailabilityPolicy,
        saveCostDefaults,
        saveSeoConfig,
        exportBackupJson,
        importBackupJson,
        resetDemoData,
        commitDbState,
        commitDbStateDurable,
        runDbTransaction,
        lastMutation,
        activeWorkspace,
        availableWorkspaces,
        switchWorkspace,
        toggleFollow,
        startListingChat,
        recordListingViewed,
      }}
    >
      {children}
    </AppStoreContext.Provider>
  );
}

export function useAppStore(): AppStoreContextValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error('useAppStore must be used inside AppStoreProvider');
  }
  return ctx;
}
