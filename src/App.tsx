import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SlidersHorizontal, RotateCcw, Phone, Mail, Map as MapIcon } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppStoreProvider, useAppStore } from './contexts/AppStoreContext';
import { AuthProvider } from './contexts/AuthContext';
import { LanguageProvider, useLanguage } from './contexts/LanguageContext';
import { RoleGuard } from './components/auth/Guards';
import { Header, type AppView } from './components/Header';
import { MobileBottomNav } from './components/MobileBottomNav';
import { HeroSearch } from './components/HeroSearch';
import { ListingCard } from './components/ListingCard';
import { HomeSections } from './components/HomeSections';
import { AutoFinderSection } from './components/AutoFinderSection';
import { NotFoundPage } from './components/NotFoundPage';
import { BrandLogo } from './components/BrandLogo';
import { ListingGridSkeleton, RouteLoadingSkeleton } from './components/MotionPrimitives';
import { Toast } from './components/Toast';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { BRAND } from './config/brand';
import { getPublicBuildMetadata, isDemoModeAllowed } from './config/runtimeConfig';
import type { GuideTopic } from './data/guideContent';
import type { AmenityKey, AutoSearchAlert, RentalCategory, RentalListing } from './types/rental';
import type { Landmark, MarketplaceListingView, SearchFilter, SearchSortOption } from './types/domain';
import { CATEGORY_LABELS } from './utils/format';
import { getAmenityLabel, getCityLabel } from './i18n/labels';
import {
  getLocalizedCollection,
  getLocalizedDistrict,
  getLocalizedLandmarkName,
  getLocalizedListingTitle,
} from './i18n/content';
import { parsePathname, resolveLegacyHash, type ParsedRoute } from './utils/router';
import {
  convertLegacyAlertToSearchFilter,
  executeMarketplaceSearch,
  parseSearchFilterFromParams,
  serializeSearchFilterToParams,
} from './services/searchService';
import { computeListingReviewSummary } from './services/reviewService';
import {
  loadNearbyLocationSession,
  saveNearbyLocationSession,
  stripSensitiveLocationParams,
} from './utils/locationSession';
import { applyPageSeoMeta } from './utils/seo';

const SmartMapPage = lazy(() => import('./components/maps/SmartMapPage'));
const PropertyDetailPage = lazy(() => import('./components/PropertyDetailPage').then((m) => ({ default: m.PropertyDetailPage })));
const GuideCenterPage = lazy(() => import('./components/GuideCenterPage').then((m) => ({ default: m.GuideCenterPage })));
const NestraAIPage = lazy(() => import('./components/NestraAIPage').then((m) => ({ default: m.NestraAIPage })));
const HostPortalPage = lazy(() => import('./components/HostPortalPage').then((m) => ({ default: m.HostPortalPage })));
const TenantPortalPage = lazy(() => import('./components/TenantPortalPage').then((m) => ({ default: m.TenantPortalPage })));
const AdminPortalPage = lazy(() => import('./components/AdminPortalPage').then((m) => ({ default: m.AdminPortalPage })));
const CompareModal = lazy(() => import('./components/CompareModal').then((m) => ({ default: m.CompareModal })));
const QuickBookingModal = lazy(() => import('./components/QuickBookingModal').then((m) => ({ default: m.QuickBookingModal })));
const RentalRequestsPage = lazy(() => import('./components/RentalRequestsPage').then((m) => ({ default: m.RentalRequestsPage })));
const RoommateMarketplacePage = lazy(() => import('./components/RoommateMarketplacePage').then((m) => ({ default: m.RoommateMarketplacePage })));
const LivingServicesPage = lazy(() => import('./components/LivingServicesPage').then((m) => ({ default: m.LivingServicesPage })));
const OwnerPortalPage = lazy(() => import('./components/OwnerPortalPage'));
const BrokerPortalPage = lazy(() => import('./components/BrokerPortalPage'));
const OperatorERPWorkbench = lazy(() => import('./components/OperatorERPWorkbench'));
const ChatCenterPage = lazy(() => import('./components/ChatCenterPage').then((m) => ({ default: m.ChatCenterPage })));
const OffersPage = lazy(() => import('./components/OffersPage').then((m) => ({ default: m.OffersPage })));
const TourPlannerV15Page = lazy(() => import('./components/TourPlannerV15Page').then((m) => ({ default: m.TourPlannerV15Page })));
const RentalPassportPage = lazy(() => import('./components/RentalPassportPage').then((m) => ({ default: m.RentalPassportPage })));
const MoveInChecklistPage = lazy(() => import('./components/MoveInChecklistPage').then((m) => ({ default: m.MoveInChecklistPage })));
const RentalJourneyPage = lazy(() => import('./components/RentalJourneyPage').then((m) => ({ default: m.RentalJourneyPage })));
const NeighborhoodExplorerPage = lazy(() => import('./components/NeighborhoodExplorerPage').then((m) => ({ default: m.NeighborhoodExplorerPage })));
const NotificationsCenterPage = lazy(() => import('./components/NotificationsCenterPage').then((m) => ({ default: m.NotificationsCenterPage })));
const BrokerProfilePage = lazy(() => import('./components/BrokerProfilePage').then((m) => ({ default: m.BrokerProfilePage })));
const OperatorProfilePage = lazy(() => import('./components/OperatorProfilePage'));
const BrokerAgencyProfilePage = lazy(() => import('./components/BrokerAgencyProfilePage'));
const ProviderWorkOrders = lazy(() => import('./components/ProviderWorkOrders'));
const PartnerCenterPage = lazy(() => import('./components/PartnerCenterPage'));
const DemoCenterModal = lazy(() => import('./components/DemoCenterModal').then((m) => ({ default: m.DemoCenterModal })));
const HousingHubPage = lazy(() => import('./components/HousingHubPage'));
const GroupRentalPage = lazy(() => import('./components/GroupRentalPage'));
const DecisionCenterPage = lazy(() => import('./components/DecisionCenterPage'));
const SupportCenterPage = lazy(() => import('./components/SupportCenterPage'));
const CollectionsPage = lazy(() => import('./components/CollectionsPage').then((m) => ({ default: m.CollectionsPage })));
const FavoritesPage = lazy(() => import('./components/FavoritesPage').then((m) => ({ default: m.FavoritesPage })));
const BookingsPage = lazy(() => import('./components/BookingsPage').then((m) => ({ default: m.BookingsPage })));
const BuildingProfilePage = lazy(() => import('./components/BuildingProfilePage').then((m) => ({ default: m.BuildingProfilePage })));
const LandlordProfilePage = lazy(() => import('./components/LandlordProfilePage').then((m) => ({ default: m.LandlordProfilePage })));
const PostListingModal = lazy(() => import('./components/PostListingModal').then((m) => ({ default: m.PostListingModal })));
const PaymentCenterPage = lazy(() => import('./components/PaymentCenterPage'));
const AuthCallbackPage = lazy(() => import('./components/AuthCallbackPage'));
const PublicAuthPage = lazy(() => import('./components/auth/PublicAuthPage'));
const OnboardingPage = lazy(() => import('./components/auth/OnboardingPage'));
const AccountCenterPage = lazy(() => import('./components/auth/AccountCenterPage'));

const RouteFallback = () => <RouteLoadingSkeleton />;

const QUICK_FILTER_AMENITIES: AmenityKey[] = [
  'gac-lung',
  'dieu-hoa',
  'gio-tu-do',
  'khong-chung-chu',
  'ban-cong',
  'thang-may',
  'full-noi-that',
  'may-giat',
];

const CATEGORY_TABS: RentalCategory[] = ['all', 'phong-tro', 'nha-nguyen-can', 'can-ho', 'o-ghep'];

const AREA_SLUGS: Record<string, string> = {
  'tp-ho-chi-minh': 'TP. Hồ Chí Minh',
  'ha-noi': 'Hà Nội',
  'da-nang': 'Đà Nẵng',
  'can-tho': 'Cần Thơ',
  'hai-phong': 'Hải Phòng',
  hue: 'Thừa Thiên Huế',
};

function cityToSlug(city: string): string {
  if (city.includes('Hồ Chí Minh')) return 'tp-ho-chi-minh';
  if (city.includes('Hà Nội')) return 'ha-noi';
  if (city.includes('Đà Nẵng')) return 'da-nang';
  if (city.includes('Cần Thơ')) return 'can-tho';
  if (city.includes('Hải Phòng')) return 'hai-phong';
  return 'hue';
}

function parseCompareIdsFromSearch(search: string): string[] {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const raw = params.get('ids');
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    )
  ).slice(0, 4);
}

function appViewFromRoute(route: ParsedRoute): AppView {
  switch (route.name) {
    case 'map':
      return 'map';
    case 'ai':
      return 'ai';
    case 'rental_requests':
      return 'rental_requests';
    case 'roommates':
      return 'roommates';
    case 'living_services':
      return 'living_services';
    case 'host':
    case 'host_sub':
      return 'host';
    case 'owner':
      return 'owner';
    case 'broker':
      return 'broker';
    case 'tenant':
      return 'tenant';
    case 'guide':
    case 'guide_detail':
      return 'guide';
    case 'admin':
      return 'admin';
    case 'bookings':
      return 'bookings';
    case 'tour_planner':
      return 'tour_planner';
    case 'saved':
      return 'saved';
    default:
      return 'home';
  }
}

function pathFromAppView(view: AppView): string {
  switch (view) {
    case 'map':
      return '/ban-do';
    case 'ai':
      return '/tim-bang-ai';
    case 'rental_requests':
      return '/yeu-cau-thue';
    case 'roommates':
      return '/o-ghep';
    case 'living_services':
      return '/dich-vu';
    case 'host':
      return '/host';
    case 'owner':
      return '/owner/dashboard';
    case 'broker':
      return '/broker/dashboard';
    case 'tenant':
      return '/tenant';
    case 'guide':
      return '/huong-dan';
    case 'admin':
      return '/admin';
    case 'bookings':
      return '/lich-xem';
    case 'tour_planner':
      return '/hanh-trinh-xem-phong';
    case 'saved':
      return '/da-luu';
    default:
      return '/';
  }
}

function parseLeadingPriceNumber(text: string): number {
  const cleaned = text.replace(/\./g, '').replace(',', '.');
  const match = cleaned.match(/\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : 3500;
}

function NestraShell() {
  const { lang, t } = useLanguage();
  const {
    db,
    loadState,
    loadError,
    retryBootstrap,
    marketplaceListings,
    allListingsIncludingStale,
    landmarks,
    rentalCollections,
    homepageConfig,
    searchSynonyms,
    costProfile,
    toast,
    dismissToast,
    showToast,
    toggleSaveListing,
    toggleCompareListing,
    clearCompareListings,
    recordRecentSearch,
    createListing,
    createAlert,
    toggleAlert,
    deleteAlert,
    bookViewing,
  } = useAppStore();

  const listingsRef = useRef<HTMLElement>(null);
  const [swUpdateWorker, setSwUpdateWorker] = useState<ServiceWorker | null>(null);
  const [swUpdating, setSwUpdating] = useState(false);
  const swReloadedRef = useRef(false);
  const swCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      swCleanupRef.current?.();
      swCleanupRef.current = null;
    };
  }, []);

  const handleApplySwUpdate = () => {
    if (!swUpdateWorker || swUpdating) return;
    if (!('serviceWorker' in navigator)) {
      setSwUpdateWorker(null);
      return;
    }

    // Check for unsaved visible form inputs before triggering reload
    const hasActiveInput = Boolean(
      document.querySelector('form textarea:not([value=""]), input[type="text"]:focus, textarea:focus')
    );
    if (hasActiveInput) {
      showToast(
        lang === 'en'
          ? 'Please finish or save your active input before updating.'
          : 'Vui lòng hoàn tất hoặc lưu nội dung đang nhập trước khi cập nhật.',
        'info'
      );
      return;
    }

    setSwUpdating(true);
    let timerId: number | undefined;
    const cleanup = () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      swCleanupRef.current = null;
    };
    const triggerReloadOnce = () => {
      if (swReloadedRef.current) return;
      swReloadedRef.current = true;
      cleanup();
      window.location.reload();
    };
    const onControllerChange = () => {
      triggerReloadOnce();
    };

    // Register listener BEFORE sending SKIP_WAITING
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    timerId = window.setTimeout(() => {
      // Recovery timeout if worker does not trigger controllerchange within 4s
      cleanup();
      setSwUpdating(false);
      setSwUpdateWorker(null);
      showToast(
        lang === 'en'
          ? 'Update staged. Please refresh manually when convenient.'
          : 'Phiên bản mới đã sẵn sàng. Vui lòng tải lại trang khi thuận tiện.',
        'info'
      );
    }, 4000);
    swCleanupRef.current = cleanup;

    try {
      swUpdateWorker.postMessage({ type: 'SKIP_WAITING' });
    } catch {
      cleanup();
      setSwUpdating(false);
      setSwUpdateWorker(null);
    }
  };

  const [route, setRoute] = useState<ParsedRoute>(() => {
    const legacyPath = resolveLegacyHash(window.location.hash);
    if (legacyPath) {
      window.history.replaceState(null, '', legacyPath);
      return parsePathname(legacyPath, window.location.search);
    }
    return parsePathname(window.location.pathname, window.location.search);
  });

  const [searchFilter, setSearchFilter] = useState<SearchFilter>(() => {
    const parsed = parseSearchFilterFromParams(window.location.search);
    const initialRoute = parsePathname(window.location.pathname, window.location.search);
    if (initialRoute.name === 'map' && parsed.radiusKm && (parsed.latitude === undefined || parsed.longitude === undefined)) {
      const saved = loadNearbyLocationSession();
      if (saved) {
        return {
          ...parsed,
          latitude: saved.latitude,
          longitude: saved.longitude,
          radiusKm: parsed.radiusKm || saved.radiusKm,
          sortBy: parsed.sortBy || 'distance-asc',
        };
      }
    }
    return parsed;
  });
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [myListingsOnly, setMyListingsOnly] = useState(false);
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [demoCenterOpen, setDemoCenterOpen] = useState(false);
  const [quickBookListing, setQuickBookListing] = useState<MarketplaceListingView | null>(null);
  const [compareModalOpen, setCompareModalOpen] = useState(() => {
    const initialRoute = parsePathname(window.location.pathname, window.location.search);
    return initialRoute.name === 'compare';
  });
  const [urlCompareIds, setUrlCompareIds] = useState<string[]>(() => {
    const initialRoute = parsePathname(window.location.pathname, window.location.search);
    return initialRoute.name === 'compare' ? parseCompareIdsFromSearch(window.location.search) : [];
  });

  // Controlled Service Worker lifecycle + single-shot ChunkLoadError recovery
  useEffect(() => {
    const handlePreloadError = (event: Event) => {
      const key = 'nestra_chunk_reload_once';
      if (window.sessionStorage.getItem(key)) return;
      event.preventDefault();
      window.sessionStorage.setItem(key, '1');
      window.location.reload();
    };
    window.addEventListener('vite:preloadError', handlePreloadError);

    if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
      const enableSw = (import.meta.env?.VITE_ENABLE_SW as string | undefined)?.toLowerCase() !== 'false';
      if (!enableSw) {
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => regs.forEach((r) => {
            if (r.scope.startsWith(window.location.origin)) r.unregister().catch(() => undefined);
          }))
          .catch(() => undefined);
      } else {
        navigator.serviceWorker
          .register('/sw.js')
          .then((reg) => {
            reg.addEventListener('updatefound', () => {
              const worker = reg.installing;
              if (!worker) return;
              worker.addEventListener('statechange', () => {
                if (worker.state === 'installed' && navigator.serviceWorker.controller) {
                  setSwUpdateWorker(worker);
                }
              });
            });
          })
          .catch(() => undefined);
      }
    }

    return () => window.removeEventListener('vite:preloadError', handlePreloadError);
  }, [lang, showToast]);

  // Browser back/forward & legacy hash support
  useEffect(() => {
    const handlePop = () => {
      const legacyPath = resolveLegacyHash(window.location.hash);
      if (legacyPath) {
        window.history.replaceState(null, '', legacyPath);
        setRoute(parsePathname(legacyPath, window.location.search));
        return;
      }
      const nextRoute = parsePathname(window.location.pathname, window.location.search);
      setRoute(nextRoute);
      if (nextRoute.name === 'compare') {
        const ids = parseCompareIdsFromSearch(window.location.search);
        setUrlCompareIds(ids);
        setCompareModalOpen(true);
      } else {
        setCompareModalOpen(false);
        setUrlCompareIds([]);
      }
      const nextFilter = parseSearchFilterFromParams(window.location.search);
      if (nextRoute.name === 'map' && nextFilter.radiusKm && (nextFilter.latitude === undefined || nextFilter.longitude === undefined)) {
        const saved = loadNearbyLocationSession();
        if (saved) {
          setSearchFilter({
            ...nextFilter,
            latitude: saved.latitude,
            longitude: saved.longitude,
            radiusKm: nextFilter.radiusKm || saved.radiusKm,
            sortBy: nextFilter.sortBy || 'distance-asc',
          });
          return;
        }
      }
      setSearchFilter(nextFilter);
    };
    window.addEventListener('popstate', handlePop);
    window.addEventListener('hashchange', handlePop);
    return () => {
      window.removeEventListener('popstate', handlePop);
      window.removeEventListener('hashchange', handlePop);
    };
  }, []);

  const navigatePath = useCallback((path: string, replace = false) => {
    const [rawPath, rawSearch = ''] = path.split('?');
    const cleanSearch = stripSensitiveLocationParams(rawSearch);
    const parsed = parsePathname(rawPath, cleanSearch);
    setRoute(parsed);
    const fullUrl = cleanSearch ? `${parsed.path}?${cleanSearch}` : parsed.path;
    if (replace) {
      window.history.replaceState(null, '', fullUrl);
    } else if (window.location.pathname + window.location.search !== fullUrl) {
      window.history.pushState(null, '', fullUrl);
    }
    if (parsed.name === 'compare') {
      const ids = parseCompareIdsFromSearch(cleanSearch);
      setUrlCompareIds(ids);
      setCompareModalOpen(true);
    } else {
      setCompareModalOpen(false);
      setUrlCompareIds([]);
    }
    if (cleanSearch && parsed.name !== 'compare') {
      const nextFilter = parseSearchFilterFromParams(cleanSearch);
      if (parsed.name === 'map' && nextFilter.radiusKm && (nextFilter.latitude === undefined || nextFilter.longitude === undefined)) {
        const saved = loadNearbyLocationSession();
        if (saved) {
          setSearchFilter({
            ...nextFilter,
            latitude: saved.latitude,
            longitude: saved.longitude,
            radiusKm: nextFilter.radiusKm || saved.radiusKm,
            sortBy: nextFilter.sortBy || 'distance-asc',
          });
        } else {
          setSearchFilter(nextFilter);
        }
      } else {
        setSearchFilter(nextFilter);
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateView = useCallback((view: AppView) => navigatePath(pathFromAppView(view)), [navigatePath]);

  const applySearchAndScroll = useCallback(
    (next: SearchFilter, scroll = true) => {
      setSearchFilter(next);
      setMyListingsOnly(false);
      if (next.keyword) recordRecentSearch(next.keyword);
      const qs = stripSensitiveLocationParams(serializeSearchFilterToParams(next));
      const targetUrl = qs ? `/tim-kiem?${qs}` : '/';
      if (route.name === 'map') {
        window.history.replaceState(null, '', qs ? `/ban-do?${qs}` : '/ban-do');
      } else {
        navigatePath(targetUrl, route.name === 'search');
        if (scroll) {
          window.setTimeout(() => listingsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
        }
      }
    },
    [navigatePath, recordRecentSearch, route.name]
  );

  const selectedListing = useMemo<MarketplaceListingView | null>(() => {
    if (route.name !== 'listing_detail' || !route.slug) return null;
    return allListingsIncludingStale.find((l) => l.slug === route.slug || l.id === route.slug) || null;
  }, [route, allListingsIncludingStale]);

  const selectedCollection = useMemo(() => {
    if (route.name !== 'collection_detail' || !route.slug) return undefined;
    return rentalCollections.find((c) => c.slug === route.slug);
  }, [route, rentalCollections]);

  const selectedLandmark = useMemo<Landmark | undefined>(() => {
    if (route.name !== 'university_detail' || !route.slug) return undefined;
    return landmarks.find((l) => l.id === route.slug);
  }, [route, landmarks]);

  // Dynamic route SEO meta
  useEffect(() => {
    const brandName = db.brandSettings.name || BRAND.name;
    if (selectedListing) {
      applyPageSeoMeta({
        title: `${getLocalizedListingTitle(selectedListing.id, selectedListing.title, lang)}`,
        description: `${getLocalizedDistrict(selectedListing.district, lang)}, ${getCityLabel(selectedListing.city, lang)} · ${selectedListing.area} m²`,
        canonicalPath: `/phong/${selectedListing.slug}`,
      });
    } else if (selectedCollection) {
      const colCopy = getLocalizedCollection(selectedCollection, lang);
      applyPageSeoMeta({
        title: colCopy.title,
        description: colCopy.description,
        canonicalPath: `/bo-suu-tap/${selectedCollection.slug}`,
      });
    } else if (route.name === 'map') {
      applyPageSeoMeta({
        title: lang === 'en' ? 'Smart Rental Map' : 'Bản đồ phòng trọ thông minh',
        canonicalPath: '/ban-do',
      });
    } else if (route.name === 'ai') {
      applyPageSeoMeta({
        title: lang === 'en' ? `${brandName} Smart Match` : `${brandName} — Gợi ý tìm phòng thông minh`,
        canonicalPath: '/tim-bang-ai',
      });
    } else {
      applyPageSeoMeta({
        title:
          lang === 'en'
            ? `${brandName} – ${BRAND.taglineEn}`
            : `${brandName} – ${BRAND.marketingHeadline}`,
        description:
          lang === 'en'
            ? 'Smart rental & living platform — compare true monthly costs, explore maps, and manage properties.'
            : BRAND.seoDescription,
        canonicalPath: '/',
      });
    }
  }, [route.name, selectedListing, selectedCollection, db.brandSettings.name, lang]);

  const openListing = useCallback(
    (item: MarketplaceListingView | RentalListing) => {
      const target = allListingsIncludingStale.find((l) => l.id === item.id);
      if (target) {
        navigatePath(`/phong/${encodeURIComponent(target.slug)}`);
      }
    },
    [allListingsIncludingStale, navigatePath]
  );

  const handleQuickBook = useCallback(
    (item: MarketplaceListingView | RentalListing) => {
      const target = allListingsIncludingStale.find((l) => l.id === item.id);
      if (target) {
        setQuickBookListing(target);
      } else if ('room' in item) {
        setQuickBookListing(item as MarketplaceListingView);
      }
    },
    [allListingsIncludingStale]
  );

  const handleResetFilters = () => {
    setSearchFilter({});
    setMyListingsOnly(false);
    if (route.name === 'search') navigatePath('/', true);
  };

  const handleQuickCitySelect = (cityName: string) => {
    applySearchAndScroll({ ...searchFilter, provinceId: cityName, landmarkId: undefined, bounds: undefined }, true);
  };

  const handleLocateNearby = () => {
    if (!navigator.geolocation) {
      showToast(
        lang === 'en'
          ? 'Your browser does not support geolocation. Open the Map to pick an area manually.'
          : 'Trình duyệt không hỗ trợ định vị. Hãy mở Bản đồ để chọn khu vực thủ công.',
        'info'
      );
      navigatePath('/ban-do');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // Persist raw GPS in sessionStorage only — NEVER leak into shareable URLs
        saveNearbyLocationSession(pos.coords.latitude, pos.coords.longitude, 5);
        setSearchFilter({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          radiusKm: 5,
          sortBy: 'distance-asc',
        });
        navigatePath('/ban-do?radius=5&sort=distance-asc');
      },
      () => {
        showToast(
          lang === 'en'
            ? 'Location permission denied. Please pick a neighborhood on the map.'
            : 'Không lấy được quyền định vị. Vui lòng chọn khu vực trên bản đồ.',
          'info'
        );
        navigatePath('/ban-do');
      },
      { timeout: 6000 }
    );
  };

  // FIX 05 — Use convertLegacyAlertToSearchFilter so lower-priced rooms are never dropped
  const handleApplyAlertFilter = (alert: AutoSearchAlert) => {
    const converted = convertLegacyAlertToSearchFilter(alert);
    applySearchAndScroll(converted, true);
  };

  const handleCreateListingFromModal = (item: RentalListing) => {
    const res = createListing({
      title: item.title,
      category: item.category,
      city: item.city,
      district: item.district,
      address: item.address,
      price: item.price,
      deposit: item.deposit,
      area: item.area,
      maxOccupants: item.maxOccupants,
      electricityRate: parseLeadingPriceNumber(item.electricityFee),
      waterRate: parseLeadingPriceNumber(item.waterFee),
      amenities: item.amenities,
      description: item.description,
      imageUrl: item.images[0],
      images: item.images,
      landlordName: item.landlordName,
      landlordPhone: item.landlordPhone,
    });
    if (res.ok) {
      handleResetFilters();
      navigatePath('/');
    } else {
      showToast(res.error || 'Không thể đăng tin.', 'info');
    }
  };

  const handleGuideAction = (action: NonNullable<GuideTopic['actionType']>) => {
    switch (action) {
      case 'home-search':
        navigatePath('/');
        window.setTimeout(() => listingsRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
        break;
      case 'auto-finder':
        navigatePath('/');
        window.setTimeout(() => document.getElementById('tim-tu-dong')?.scrollIntoView({ behavior: 'smooth' }), 80);
        break;
      case 'video-review':
        applySearchAndScroll({ videoOnly: true }, true);
        break;
      case 'post-listing':
        setPostModalOpen(true);
        break;
      case 'my-listings':
        setMyListingsOnly(true);
        navigatePath('/');
        break;
    }
  };

  // Run unified V1.2 search engine
  const searchBaseListings = useMemo(
    () => (myListingsOnly ? marketplaceListings.filter((l) => l.isUserPosted) : marketplaceListings),
    [marketplaceListings, myListingsOnly]
  );

  const searchOutput = useMemo(
    () =>
      executeMarketplaceSearch(
        searchBaseListings,
        { ...searchFilter, pageSize: 24 },
        { costProfile, landmarks, synonyms: searchSynonyms }
      ),
    [searchBaseListings, searchFilter, costProfile, landmarks, searchSynonyms]
  );

  const activeCompareIds = useMemo(() => {
    if (route.name === 'compare' && urlCompareIds.length > 0) return urlCompareIds;
    return db.compareListingIds;
  }, [route.name, urlCompareIds, db.compareListingIds]);

  const comparedListings = useMemo(
    () =>
      activeCompareIds
        .map((id) => {
          const listingMeta = db.listings.find((l) => l.id === id);
          if (listingMeta && listingMeta.status === 'HIDDEN') return undefined;
          return marketplaceListings.find((l) => l.id === id) || allListingsIncludingStale.find((l) => l.id === id);
        })
        .filter((item): item is MarketplaceListingView => Boolean(item)),
    [activeCompareIds, db.listings, marketplaceListings, allListingsIncludingStale]
  );

  const missingCompareIds = useMemo(
    () => activeCompareIds.filter((id) => !comparedListings.some((l) => l.id === id)),
    [activeCompareIds, comparedListings]
  );

  const openCompareRoute = useCallback(() => {
    const ids = activeCompareIds.slice(0, 4);
    const qs = ids.length ? `?ids=${encodeURIComponent(ids.join(','))}` : '';
    setUrlCompareIds(ids);
    setCompareModalOpen(true);
    window.history.pushState(null, '', `/so-sanh${qs}`);
    setRoute(parsePathname('/so-sanh', qs));
  }, [activeCompareIds]);

  const handleRemoveCompareItem = useCallback(
    (id: string) => {
      if (db.compareListingIds.includes(id)) {
        toggleCompareListing(id);
      }
      if (route.name === 'compare') {
        const nextIds = activeCompareIds.filter((x) => x !== id);
        setUrlCompareIds(nextIds);
        const qs = nextIds.length ? `?ids=${encodeURIComponent(nextIds.join(','))}` : '';
        window.history.replaceState(null, '', nextIds.length ? `/so-sanh${qs}` : '/');
        if (nextIds.length === 0) {
          setCompareModalOpen(false);
          setRoute(parsePathname('/', ''));
        }
      }
    },
    [activeCompareIds, db.compareListingIds, route.name, toggleCompareListing]
  );

  const handleCopyCompareShareLink = useCallback(() => {
    const ids = activeCompareIds.slice(0, 4);
    const url = `${window.location.origin}/so-sanh${ids.length ? `?ids=${encodeURIComponent(ids.join(','))}` : ''}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).catch(() => undefined);
    }
    showToast(
      lang === 'en' ? 'Comparison share link copied.' : 'Đã sao chép liên kết so sánh.',
      'success'
    );
  }, [activeCompareIds, lang, showToast]);

  const hasActiveFilters =
    Boolean(searchFilter.keyword) ||
    Boolean(searchFilter.categoryIds?.length) ||
    Boolean(searchFilter.provinceId) ||
    Boolean(searchFilter.landmarkId) ||
    Boolean(searchFilter.maxRent) ||
    Boolean(searchFilter.maxTotalMonthlyCost) ||
    Boolean(searchFilter.maxCostPerPerson) ||
    Boolean(searchFilter.verifiedOnly) ||
    Boolean(searchFilter.videoOnly) ||
    Boolean(searchFilter.availableOnly) ||
    Boolean(searchFilter.petAllowed) ||
    Boolean(searchFilter.balcony) ||
    Boolean(searchFilter.evCharging) ||
    Boolean(searchFilter.requiredAmenities?.length) ||
    Boolean(searchFilter.minArea) ||
    myListingsOnly;

  const toggleRequiredAmenity = (key: AmenityKey) => {
    const curr = searchFilter.requiredAmenities || [];
    const next = curr.includes(key) ? curr.filter((x) => x !== key) : [...curr, key];
    applySearchAndScroll({ ...searchFilter, requiredAmenities: next.length ? next : undefined }, false);
  };

  const brandName = db.brandSettings.name;
  const currentView = appViewFromRoute(route);
  const showMarketplaceFeed = route.name === 'home' || route.name === 'search' || route.name === 'compare';

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F6F2] pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
      <OfflineIndicator />

      <Header
        currentView={currentView}
        brandName={brandName}
        onNavigate={navigateView}
        onNavigatePath={navigatePath}
        onQuickCategory={(cat) => {
          if (cat === 'video') applySearchAndScroll({ videoOnly: true }, true);
          else applySearchAndScroll({ categoryIds: ['o-ghep'] }, true);
        }}
        onOpenPostModal={() => setPostModalOpen(true)}
        onResetHome={() => {
          handleResetFilters();
          navigatePath('/');
        }}
        onOpenDemoCenter={() => setDemoCenterOpen(true)}
      />

      {isDemoModeAllowed() && (
        <div className="bg-[#123D35] text-[#E4EEE9] text-center text-[10px] sm:text-[11px] font-medium px-2 sm:px-3 py-0.5 sm:py-1 leading-tight">
          {lang === 'en'
            ? 'Beta preview – Sample illustration data (no real transactions)'
            : 'Bản thử nghiệm – Dữ liệu minh họa (chưa phát sinh giao dịch thật)'}
        </div>
      )}

      <main className="flex-1">
        <div key={loadState === 'READY' ? route.path : loadState} className="nestra-route-enter">
        {loadState === 'ERROR' ? (
          <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
            <h2 className="text-lg font-bold text-[#123D35]">
              {lang === 'en' ? 'Unable to load local demo data' : 'Không thể tải dữ liệu thử nghiệm'}
            </h2>
            <p className="text-sm text-slate-600">{loadError}</p>
            <button
              type="button"
              onClick={retryBootstrap}
              className="px-5 py-2.5 rounded-xl bg-[#20A47B] text-white text-sm font-semibold hover:bg-[#167F5E] active:scale-95 transition cursor-pointer"
            >
              {lang === 'en' ? 'Try again' : 'Thử tải lại'}
            </button>
          </div>
        ) : loadState === 'INITIALIZING' || loadState === 'LOADING' ? (
          <ListingGridSkeleton count={8} />
        ) : route.name === 'map' ? (
          <Suspense fallback={<RouteLoadingSkeleton />}>
            <SmartMapPage
              listings={marketplaceListings}
              landmarks={landmarks}
              costProfile={costProfile}
              savedIds={db.savedListingIds}
              compareIds={db.compareListingIds}
              initialFilter={searchFilter}
              synonyms={searchSynonyms}
              onFilterChange={(next) => {
                setSearchFilter(next);
                const qs = serializeSearchFilterToParams(next);
                window.history.replaceState(null, '', qs ? `/ban-do?${qs}` : '/ban-do');
              }}
              onToggleSave={toggleSaveListing}
              onToggleCompare={toggleCompareListing}
              onSelectListing={openListing}
              onBookListing={handleQuickBook}
              onBackToList={() => navigatePath(hasActiveFilters ? `/tim-kiem?${serializeSearchFilterToParams(searchFilter)}` : '/')}
            />
          </Suspense>
        ) : route.name === 'listing_detail' && selectedListing ? (
          <Suspense fallback={<RouteFallback />}>
            <PropertyDetailPage
              listing={selectedListing}
              onBack={() => navigatePath('/')}
              onSelectListing={openListing}
              onOpenLandlord={(slug) => navigatePath(`/chu-nha/${encodeURIComponent(slug)}`)}
              onOpenBuilding={(slug) => navigatePath(`/toa-nha/${encodeURIComponent(slug)}`)}
              onOpenBroker={(slug) => navigatePath(`/moi-gioi/${encodeURIComponent(slug)}`)}
              onOpenTourPlanner={() => navigatePath('/hanh-trinh-xem-phong')}
              onNavigatePath={navigatePath}
            />
          </Suspense>
        ) : route.name === 'collection_detail' && selectedCollection ? (
          <Suspense fallback={<RouteFallback />}>
            <CollectionsPage
              mode="collection"
              title={getLocalizedCollection(selectedCollection, lang).title}
              description={getLocalizedCollection(selectedCollection, lang).description}
              collection={selectedCollection}
              listings={marketplaceListings}
              landmarks={landmarks}
              costProfile={costProfile}
              synonyms={searchSynonyms}
              savedIds={db.savedListingIds}
              compareIds={db.compareListingIds}
              onBack={() => navigatePath('/')}
              onSelectListing={openListing}
              onBookListing={handleQuickBook}
              onToggleSave={toggleSaveListing}
              onToggleCompare={toggleCompareListing}
              onOpenOnMap={() => {
                setSearchFilter(selectedCollection.filterDefinition);
                navigatePath('/ban-do');
              }}
            />
          </Suspense>
        ) : route.name === 'area_detail' && route.slug ? (
          <>
            <Suspense fallback={null}>
              <NeighborhoodExplorerPage areaSlug={route.slug} onNavigate={navigatePath} />
            </Suspense>
            <Suspense fallback={<RouteFallback />}>
              <CollectionsPage
                mode="area"
                title={
                  lang === 'en'
                    ? `Rentals in ${getCityLabel(AREA_SLUGS[route.slug] || route.slug, lang)}`
                    : `Phòng cho thuê tại ${AREA_SLUGS[route.slug] || route.slug}`
                }
                description={
                  lang === 'en'
                    ? 'Available and recently confirmed rental units in this area.'
                    : 'Danh sách phòng đang còn trống và mới được xác nhận tại khu vực này.'
                }
                areaName={AREA_SLUGS[route.slug] || route.slug}
                listings={marketplaceListings}
                landmarks={landmarks}
                costProfile={costProfile}
                synonyms={searchSynonyms}
                savedIds={db.savedListingIds}
                compareIds={db.compareListingIds}
                onBack={() => navigatePath('/')}
                onSelectListing={openListing}
                onBookListing={handleQuickBook}
                onToggleSave={toggleSaveListing}
                onToggleCompare={toggleCompareListing}
                onOpenOnMap={() => {
                  setSearchFilter({ provinceId: AREA_SLUGS[route.slug!] || route.slug });
                  navigatePath('/ban-do');
                }}
              />
            </Suspense>
          </>
        ) : route.name === 'university_detail' && selectedLandmark ? (
          <Suspense fallback={<RouteFallback />}>
            <CollectionsPage
              mode="university"
              title={
                lang === 'en'
                  ? `Rentals near ${getLocalizedLandmarkName(selectedLandmark, lang)}`
                  : `Tìm phòng quanh ${selectedLandmark.name}`
              }
              description={
                lang === 'en'
                  ? 'Sorted by straight-line distance from approximate demo landmark coordinates.'
                  : `${selectedLandmark.address} · Sắp xếp theo khoảng cách đường chim bay (tọa độ gần đúng).`
              }
              landmark={selectedLandmark}
              listings={marketplaceListings}
              landmarks={landmarks}
              costProfile={costProfile}
              synonyms={searchSynonyms}
              savedIds={db.savedListingIds}
              compareIds={db.compareListingIds}
              onBack={() => navigatePath('/')}
              onSelectListing={openListing}
              onBookListing={handleQuickBook}
              onToggleSave={toggleSaveListing}
              onToggleCompare={toggleCompareListing}
              onOpenOnMap={() => {
                setSearchFilter({ landmarkId: selectedLandmark.id, radiusKm: 4 });
                navigatePath('/ban-do');
              }}
            />
          </Suspense>
        ) : route.name === 'saved' ? (
          <Suspense fallback={<RouteFallback />}>
            <FavoritesPage onSelectListing={openListing} onOpenCompare={openCompareRoute} />
          </Suspense>
        ) : route.name === 'tour_planner' || route.name === 'tour_v15' ? (
          <Suspense fallback={<RouteFallback />}>
            <TourPlannerV15Page tourId={route.slug} isLegacyAlias={route.section === 'unified_alias'} />
          </Suspense>
        ) : route.name === 'rental_requests' ? (
          <Suspense fallback={<RouteFallback />}>
            <RentalRequestsPage
              onNavigate={navigatePath}
              onOpenListingById={(id) => {
                const target = allListingsIncludingStale.find((l) => l.id === id);
                if (target) openListing(target);
              }}
            />
          </Suspense>
        ) : route.name === 'roommates' ? (
          <Suspense fallback={<RouteFallback />}>
            <RoommateMarketplacePage
              initialTab={route.section as 'DISCOVER' | 'INVITES_RECEIVED' | 'CONNECTIONS' | undefined}
              onNavigate={navigatePath}
            />
          </Suspense>
        ) : route.name === 'living_services' ? (
          <Suspense fallback={<RouteFallback />}>
            <LivingServicesPage
              initialTab={route.section === 'MY_REQUESTS' ? 'MY_REQUESTS' : 'PROVIDERS'}
              providerSlug={route.slug}
            />
          </Suspense>
        ) : route.name === 'chat' ? (
          <Suspense fallback={<RouteFallback />}>
            <ChatCenterPage conversationId={route.slug} onNavigate={navigatePath} />
          </Suspense>
        ) : route.name === 'offers' ? (
          <Suspense fallback={<RouteFallback />}>
            <OffersPage
              offerId={route.slug}
              initialQuery={route.query}
              onOpenListingById={(id) => {
                const target = allListingsIncludingStale.find((l) => l.id === id);
                if (target) openListing(target);
              }}
            />
          </Suspense>
        ) : route.name === 'passport' ? (
          <Suspense fallback={<RouteFallback />}>
            <RentalPassportPage initialQuery={route.query} />
          </Suspense>
        ) : route.name === 'move_in' ? (
          <Suspense fallback={<RouteFallback />}>
            <MoveInChecklistPage onNavigate={navigatePath} />
          </Suspense>
        ) : route.name === 'journey' ? (
          <Suspense fallback={<RouteFallback />}>
            <RentalJourneyPage onNavigate={navigatePath} />
          </Suspense>
        ) : route.name === 'notifications' ? (
          <Suspense fallback={<RouteFallback />}>
            <NotificationsCenterPage onNavigate={navigatePath} />
          </Suspense>
        ) : route.name === 'guide' || route.name === 'guide_detail' ? (
          <Suspense fallback={<RouteFallback />}>
            <GuideCenterPage onBackHome={() => navigatePath('/')} onAction={handleGuideAction} />
          </Suspense>
        ) : route.name === 'ai' ? (
          <Suspense fallback={<RouteFallback />}>
            <NestraAIPage brandName={brandName} listings={marketplaceListings} onSelectListing={openListing} />
          </Suspense>
        ) : route.name === 'host' ? (
          <RoleGuard
            allowedRoles={[
              'landlord',
              'rental_operator',
              'property_manager',
              'building_manager',
              'org_admin',
              'accountant',
              'maintenance_staff',
              'admin',
              'super_admin',
            ]}
            onGoHome={() => navigatePath('/')}
          >
            <Suspense fallback={<RouteFallback />}>
              <HostPortalPage
                onOpenAdmin={() => navigatePath('/admin')}
                onOpenERP={(section) => navigatePath(`/host/${section || 'executive'}`)}
              />
            </Suspense>
          </RoleGuard>
        ) : route.name === 'host_sub' ? (
          <RoleGuard
            allowedRoles={[
              'rental_operator',
              'landlord',
              'property_manager',
              'building_manager',
              'accountant',
              'org_admin',
              'admin',
              'super_admin',
            ]}
            onGoHome={() => navigatePath('/')}
          >
            <Suspense fallback={<RouteFallback />}>
              <OperatorERPWorkbench initialSection={route.section || 'executive'} onNavigatePath={navigatePath} />
            </Suspense>
          </RoleGuard>
        ) : route.name === 'owner' ? (
          <RoleGuard allowedRoles={['property_owner', 'landlord', 'admin', 'super_admin']} onGoHome={() => navigatePath('/')}>
            <Suspense fallback={<RouteFallback />}>
              <OwnerPortalPage initialSection={route.section} onNavigatePath={navigatePath} />
            </Suspense>
          </RoleGuard>
        ) : route.name === 'broker' ? (
          <RoleGuard allowedRoles={['broker', 'agency_owner', 'admin', 'super_admin']} onGoHome={() => navigatePath('/')}>
            <Suspense fallback={<RouteFallback />}>
              <BrokerPortalPage initialSection={route.section} onNavigatePath={navigatePath} />
            </Suspense>
          </RoleGuard>
        ) : route.name === 'tenant' ? (
          <RoleGuard allowedRoles={['tenant', 'admin', 'super_admin']} onGoHome={() => navigatePath('/')}>
            <Suspense fallback={<RouteFallback />}>
              <TenantPortalPage onGoHome={() => navigatePath('/')} />
            </Suspense>
          </RoleGuard>
        ) : route.name === 'admin' ? (
          <RoleGuard allowedRoles={['admin', 'super_admin']} onGoHome={() => navigatePath('/')}>
            <Suspense fallback={<RouteFallback />}>
              <AdminPortalPage />
            </Suspense>
          </RoleGuard>
        ) : route.name === 'bookings' ? (
          <Suspense fallback={<RouteFallback />}>
            <BookingsPage
              onOpenListingBySlug={(slug) => navigatePath(`/phong/${encodeURIComponent(slug)}`)}
              onOpenTourPlanner={() => navigatePath('/hanh-trinh-xem-phong')}
            />
          </Suspense>
        ) : route.name === 'building_detail' && route.slug ? (
          <Suspense fallback={<RouteFallback />}>
            <BuildingProfilePage
              slug={route.slug}
              onBack={() => navigatePath('/')}
              onSelectListing={openListing}
              onNavigate={navigatePath}
            />
          </Suspense>
        ) : route.name === 'landlord_profile' && route.slug ? (
          <Suspense fallback={<RouteFallback />}>
            <LandlordProfilePage
              slug={route.slug}
              onBack={() => navigatePath('/')}
              onSelectListing={openListing}
              onNavigate={navigatePath}
            />
          </Suspense>
        ) : route.name === 'broker_profile' && route.slug ? (
          <Suspense fallback={<RouteFallback />}>
            <BrokerProfilePage
              slug={route.slug}
              onBack={() => navigatePath('/')}
              onSelectListing={openListing}
              onNavigate={navigatePath}
            />
          </Suspense>
        ) : route.name === 'operator_profile' && route.slug ? (
          <Suspense fallback={<RouteFallback />}>
            <OperatorProfilePage slug={route.slug} onNavigate={navigatePath} />
          </Suspense>
        ) : route.name === 'agency_profile' && route.slug ? (
          <Suspense fallback={<RouteFallback />}>
            <BrokerAgencyProfilePage slug={route.slug} onNavigate={navigatePath} />
          </Suspense>
        ) : route.name === 'partners' && route.section === 'provider' ? (
          <Suspense fallback={<RouteFallback />}>
            <ProviderWorkOrders onNavigate={navigatePath} />
          </Suspense>
        ) : route.name === 'partners' || route.name === 'plans' ? (
          <Suspense fallback={<RouteFallback />}>
            <PartnerCenterPage
              key={route.path}
              initialSection={route.name === 'plans' ? 'plans' : route.section || 'overview'}
              onNavigate={navigatePath}
            />
          </Suspense>
        ) : route.name === 'housing_student' ? (
          <Suspense fallback={<RouteFallback />}>
            <HousingHubPage
              segment="STUDENT"
              onNavigate={navigatePath}
              onSelectListing={(slug) => navigatePath(`/phong/${slug}`)}
            />
          </Suspense>
        ) : route.name === 'housing_worker' ? (
          <Suspense fallback={<RouteFallback />}>
            <HousingHubPage
              segment="WORKER"
              onNavigate={navigatePath}
              onSelectListing={(slug) => navigatePath(`/phong/${slug}`)}
            />
          </Suspense>
        ) : route.name === 'housing_corporate' ? (
          <Suspense fallback={<RouteFallback />}>
            <HousingHubPage
              segment="CORPORATE"
              onNavigate={navigatePath}
              onSelectListing={(slug) => navigatePath(`/phong/${slug}`)}
            />
          </Suspense>
        ) : route.name === 'group_rental' ? (
          <Suspense fallback={<RouteFallback />}>
            <GroupRentalPage onNavigate={navigatePath} />
          </Suspense>
        ) : route.name === 'decision_center' ? (
          <Suspense fallback={<RouteFallback />}>
            <DecisionCenterPage onSelectListing={(slug) => navigatePath(`/phong/${slug}`)} />
          </Suspense>
        ) : route.name === 'support_center' ? (
          <Suspense fallback={<RouteFallback />}>
            <SupportCenterPage />
          </Suspense>
        ) : route.name === 'payment_checkout' ||
          route.name === 'payment_return' ||
          route.name === 'payment_cancel' ||
          route.name === 'payment_history' ? (
          <Suspense fallback={<RouteFallback />}>
            <PaymentCenterPage
              mode={
                route.name === 'payment_return'
                  ? 'return'
                  : route.name === 'payment_cancel'
                  ? 'cancel'
                  : route.name === 'payment_history'
                  ? 'history'
                  : 'checkout'
              }
              query={route.query}
              onNavigate={navigatePath}
            />
          </Suspense>
        ) : route.name === 'auth_login' ||
          route.name === 'auth_register' ||
          route.name === 'auth_forgot_password' ? (
          <Suspense fallback={<RouteFallback />}>
            <PublicAuthPage
              mode={
                route.name === 'auth_register'
                  ? 'register'
                  : route.name === 'auth_forgot_password'
                  ? 'forgot'
                  : 'login'
              }
              query={route.query}
              onNavigate={navigatePath}
              onOpenDemoCenter={isDemoModeAllowed() ? () => setDemoCenterOpen(true) : undefined}
            />
          </Suspense>
        ) : route.name === 'onboarding' ? (
          <Suspense fallback={<RouteFallback />}>
            <OnboardingPage onNavigate={navigatePath} />
          </Suspense>
        ) : route.name === 'account' ? (
          <Suspense fallback={<RouteFallback />}>
            <AccountCenterPage initialSection={route.section} onNavigate={navigatePath} />
          </Suspense>
        ) : route.name === 'auth_callback' || route.name === 'auth_reset_password' ? (
          <Suspense fallback={<RouteFallback />}>
            <AuthCallbackPage
              mode={route.name === 'auth_reset_password' ? 'reset' : 'callback'}
              onNavigate={navigatePath}
            />
          </Suspense>
        ) : route.name === 'not_found' || (route.name === 'listing_detail' && !selectedListing) ? (
          <NotFoundPage onGoHome={() => navigatePath('/')} />
        ) : showMarketplaceFeed ? (
          <>
            <HeroSearch
              filter={searchFilter}
              landmarks={landmarks}
              recentSearches={db.recentSearches}
              onApplySearch={(next) => applySearchAndScroll(next, true)}
              onOpenAI={() => navigatePath('/tim-bang-ai')}
              onOpenMap={() => navigatePath('/ban-do')}
              onQuickCitySelect={handleQuickCitySelect}
              onLocateNearby={handleLocateNearby}
              onOpenPostModal={() => setPostModalOpen(true)}
              onOpenRentalRequests={() => navigatePath('/yeu-cau-thue')}
              onOpenRoommates={() => navigatePath('/o-ghep')}
              onOpenLivingServices={() => navigatePath('/dich-vu')}
              onOpenCostCalc={() => {
                const first = marketplaceListings[0];
                if (first) openListing(first);
                else navigatePath('/tim-bang-ai');
              }}
              onQuickBookFirst={() => {
                const first = marketplaceListings.find((l) => l.roomStatus === 'AVAILABLE') || marketplaceListings[0];
                if (first) handleQuickBook(first);
              }}
            />

            <section ref={listingsRef} id="danh-sach-phong" className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-10 pb-6 scroll-mt-16">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#123D35] tracking-tight">
                    {myListingsOnly
                      ? t.feedMyListings
                      : searchFilter.provinceId
                      ? t.feedRentIn(getCityLabel(searchFilter.provinceId, lang))
                      : hasActiveFilters
                      ? t.feedSearchResults
                      : t.feedLatest}
                  </h2>
                  <p className="mt-1 text-sm text-[#58666E] tabular-nums">
                    {t.feedSubtitle(searchOutput.totalCount, searchOutput.needsConfirmationItems.length)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigatePath('/ban-do')}
                    className="h-10 px-3.5 rounded-xl border border-[#E2E0D8] bg-white hover:border-[#20A47B] text-sm font-medium text-[#123D35] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MapIcon className="w-4 h-4 text-[#20A47B]" />
                    {t.btnMap}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowAdvancedFilters((p) => !p)}
                    className={`h-10 px-3.5 rounded-xl border text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                      showAdvancedFilters || hasActiveFilters
                        ? 'border-[#20A47B] bg-[#E4EEE9] text-[#167F5E]'
                        : 'border-[#E2E0D8] bg-white text-[#123D35]'
                    }`}
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                    {t.btnFilter}
                  </button>

                  <select
                    value={searchFilter.sortBy || 'newest'}
                    onChange={(e) => applySearchAndScroll({ ...searchFilter, sortBy: e.target.value as SearchSortOption }, false)}
                    aria-label={lang === 'en' ? 'Sort results' : 'Sắp xếp kết quả'}
                    className="h-10 px-3 rounded-xl border border-[#E2E0D8] bg-white text-sm font-medium text-[#123D35] cursor-pointer"
                  >
                    <option value="newest">{t.sortNewest}</option>
                    <option value="confirmed">{t.sortConfirmed}</option>
                    <option value="price-asc">{t.sortPriceAsc}</option>
                    <option value="price-desc">{t.sortPriceDesc}</option>
                    <option value="total-cost-asc">{t.sortTotalCostAsc}</option>
                    <option value="area-desc">{t.sortAreaDesc}</option>
                    <option value="distance-asc">{t.sortDistanceAsc}</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 flex-wrap pb-4 mb-6 border-b border-[#E2E0D8]">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {CATEGORY_TABS.map((tab) => {
                    const active =
                      tab === 'all'
                        ? !searchFilter.categoryIds?.length && !myListingsOnly
                        : searchFilter.categoryIds?.includes(tab);
                    return (
                      <button
                        key={tab}
                        type="button"
                        onClick={() =>
                          applySearchAndScroll(
                            { ...searchFilter, categoryIds: tab === 'all' ? undefined : [tab] },
                            false
                          )
                        }
                        className={`px-3.5 py-2 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          active ? 'bg-[#123D35] text-white' : 'bg-white border border-[#E2E0D8] text-[#475569] hover:text-[#123D35]'
                        }`}
                      >
                        {t.categories[tab] || CATEGORY_LABELS[tab]}
                      </button>
                    );
                  })}
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="text-sm font-semibold text-[#D9644A] hover:underline inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {t.clearFilters}
                  </button>
                )}
              </div>

              {showAdvancedFilters && (
                <div className="mb-8 p-5 bg-white border border-[#E2E0D8] rounded-2xl space-y-4 text-sm">
                  <div className="flex flex-wrap gap-4 items-center">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(searchFilter.verifiedOnly)}
                        onChange={(e) => applySearchAndScroll({ ...searchFilter, verifiedOnly: e.target.checked || undefined }, false)}
                        className="accent-[#20A47B]"
                      />
                      {t.filterVerified}
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(searchFilter.availableOnly)}
                        onChange={(e) => applySearchAndScroll({ ...searchFilter, availableOnly: e.target.checked || undefined }, false)}
                        className="accent-[#20A47B]"
                      />
                      {t.filterAvailable}
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(searchFilter.petAllowed)}
                        onChange={(e) => applySearchAndScroll({ ...searchFilter, petAllowed: e.target.checked || undefined }, false)}
                        className="accent-[#20A47B]"
                      />
                      {t.filterPet}
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(searchFilter.onlyCompleteCostInfo)}
                        onChange={(e) => applySearchAndScroll({ ...searchFilter, onlyCompleteCostInfo: e.target.checked || undefined }, false)}
                        className="accent-[#20A47B]"
                      />
                      {t.filterCompleteCost}
                    </label>
                  </div>
                  <div className="pt-3 border-t border-[#E2E0D8]">
                    <div className="text-xs font-medium text-[#58666E] mb-2">{t.filterAmenities}</div>
                    <div className="flex flex-wrap gap-2">
                      {QUICK_FILTER_AMENITIES.map((key) => {
                        const active = searchFilter.requiredAmenities?.includes(key);
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => toggleRequiredAmenity(key)}
                            className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                              active ? 'border-[#20A47B] bg-[#E4EEE9] text-[#167F5E]' : 'border-[#E2E0D8] bg-white text-[#475569]'
                            }`}
                          >
                            {getAmenityLabel(key, lang)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {searchOutput.items.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {searchOutput.items.map(({ listing, distanceKm }) => {
                    const rev = computeListingReviewSummary(db, listing.id);
                    return (
                      <ListingCard
                        key={listing.id}
                        listing={listing}
                        isSaved={db.savedListingIds.includes(listing.id)}
                        isCompared={db.compareListingIds.includes(listing.id)}
                        costProfile={costProfile}
                        distanceKm={distanceKm}
                        reviewAverage={rev?.averageOverall}
                        reviewCount={rev?.count}
                        onToggleSave={toggleSaveListing}
                        onToggleCompare={toggleCompareListing}
                        onSelect={openListing}
                        onBook={handleQuickBook}
                      />
                    );
                  })}
                </div>
              ) : !isDemoModeAllowed() && marketplaceListings.length === 0 && !hasActiveFilters ? (
                <div
                  className="py-14 px-6 bg-white border border-[#E2E0D8] rounded-2xl text-center space-y-4"
                  data-testid="official-empty-state"
                >
                  <div className="mx-auto w-12 h-12 rounded-2xl bg-[#E4EEE9] text-[#123D35] flex items-center justify-center font-display text-xl font-bold">
                    N
                  </div>
                  <div className="space-y-2 max-w-xl mx-auto">
                    <h3 className="font-display text-xl font-bold text-[#123D35]">
                      {lang === 'en'
                        ? 'NESTRA Official is ready for its first verified listings'
                        : 'NESTRA Official đã sẵn sàng đón tin đăng xác thực đầu tiên'}
                    </h3>
                    <p className="text-sm text-[#58666E] leading-relaxed">
                      {lang === 'en'
                        ? 'We never display fictional listings or fake accounts on Official. Register an account, apply as a verified landlord or broker, or post a rental request so our team can assist you.'
                        : 'NESTRA Official tuyệt đối không hiển thị tin ảo hay tài khoản mẫu. Hãy tạo tài khoản thật, đăng ký vai trò chủ nhà/môi giới xác thực hoặc gửi yêu cầu tìm phòng để đội ngũ hỗ trợ trực tiếp.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => navigatePath('/register')}
                      className="h-10 px-5 rounded-xl bg-[#123D35] hover:bg-[#167F5E] text-white text-sm font-semibold cursor-pointer transition-colors"
                    >
                      {lang === 'en' ? 'Create free account' : 'Đăng ký tài khoản miễn phí'}
                    </button>
                    <button
                      type="button"
                      onClick={() => navigatePath('/account/roles')}
                      className="h-10 px-5 rounded-xl border border-[#C9DBD2] bg-white hover:bg-[#F7F6F2] text-[#123D35] text-sm font-semibold cursor-pointer transition-colors"
                    >
                      {lang === 'en' ? 'Apply as Landlord / Broker' : 'Đăng ký Chủ nhà / Môi giới'}
                    </button>
                    <button
                      type="button"
                      onClick={() => navigatePath('/yeu-cau-thue')}
                      className="h-10 px-5 rounded-xl border border-[#E2E0D8] bg-[#F7F6F2] hover:bg-[#EFECE3] text-[#202C33] text-sm font-semibold cursor-pointer transition-colors"
                    >
                      {lang === 'en' ? 'Submit rental request' : 'Gửi yêu cầu tìm phòng'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="py-16 px-6 bg-white border border-[#E2E0D8] rounded-2xl text-center">
                  <h3 className="font-display text-lg font-semibold text-[#123D35]">
                    {t.emptyTitle}
                  </h3>
                  <p className="mt-2 text-sm text-[#58666E] max-w-md mx-auto">
                    {t.emptyDesc}
                  </p>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="mt-6 h-10 px-5 rounded-xl bg-[#20A47B] text-white text-sm font-semibold cursor-pointer"
                  >
                    {t.emptyBtn}
                  </button>
                </div>
              )}

              {/* Separate bucket for rooms with incomplete fee data when filtering total cost */}
              {searchOutput.needsConfirmationItems.length > 0 && (
                <div className="mt-10 pt-6 border-t border-amber-200 space-y-4">
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900">
                    {t.needsConfirmNotice}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {searchOutput.needsConfirmationItems.map(({ listing, distanceKm }) => (
                      <ListingCard
                        key={listing.id}
                        listing={listing}
                        isSaved={db.savedListingIds.includes(listing.id)}
                        isCompared={db.compareListingIds.includes(listing.id)}
                        costProfile={costProfile}
                        distanceKm={distanceKm}
                        onToggleSave={toggleSaveListing}
                        onToggleCompare={toggleCompareListing}
                        onSelect={openListing}
                        onBook={handleQuickBook}
                      />
                    ))}
                  </div>
                </div>
              )}
            </section>

            {!hasActiveFilters && (
              <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
                <HomeSections
                  sections={homepageConfig}
                  listings={marketplaceListings}
                  landmarks={landmarks}
                  collections={rentalCollections}
                  costProfile={costProfile}
                  savedIds={db.savedListingIds}
                  compareIds={db.compareListingIds}
                  onApplyFilter={(f) => applySearchAndScroll(f, true)}
                  onOpenMap={() => navigatePath('/ban-do')}
                  onOpenCollection={(slug) => navigatePath(`/bo-suu-tap/${encodeURIComponent(slug)}`)}
                  onOpenArea={(cityName) => navigatePath(`/khu-vuc/${cityToSlug(cityName)}`)}
                  onOpenUniversity={(lm) => navigatePath(`/gan-truong/${encodeURIComponent(lm.id)}`)}
                  onOpenHost={() => navigatePath('/host')}
                  onOpenGuide={() => navigatePath('/huong-dan')}
                  onOpenRentalRequests={() => navigatePath('/yeu-cau-thue')}
                  onOpenRoommates={() => navigatePath('/o-ghep')}
                  onOpenLivingServices={() => navigatePath('/dich-vu')}
                  onSelectListing={openListing}
                  onBookListing={handleQuickBook}
                  onToggleSave={toggleSaveListing}
                  onToggleCompare={toggleCompareListing}
                />
              </div>
            )}

            <AutoFinderSection
              listings={marketplaceListings as unknown as RentalListing[]}
              alerts={db.alerts}
              userListingCount={db.listings.filter((l) => l.isUserPosted).length}
              onCreateAlert={createAlert}
              onDeleteAlert={deleteAlert}
              onToggleAlert={toggleAlert}
              onApplyAlertFilter={handleApplyAlertFilter}
              onOpenPostModal={() => setPostModalOpen(true)}
              onViewMyListings={() => {
                setMyListingsOnly(true);
                listingsRef.current?.scrollIntoView({ behavior: 'smooth' });
              }}
            />
          </>
        ) : null}
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-[#123D35] text-white/80 mt-8">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <BrandLogo variant="dark" label={brandName} />
            <p className="text-sm text-white/75 leading-relaxed">
              {lang === 'en' ? db.brandSettings.taglineEn : db.brandSettings.taglineVi}
            </p>
            <PWAInstallButton />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white mb-3">{t.footerEcosystem}</h3>
            <ul className="space-y-2 text-sm">
              <li><button type="button" onClick={() => navigatePath('/')} className="hover:text-white cursor-pointer">{t.footerEcoHome}</button></li>
              <li><button type="button" onClick={() => navigatePath('/ban-do')} className="hover:text-white cursor-pointer">{t.footerEcoMaps}</button></li>
              <li><button type="button" onClick={() => navigatePath('/tim-bang-ai')} className="hover:text-white cursor-pointer">{t.footerEcoAI}</button></li>
              <li><button type="button" onClick={() => navigatePath('/yeu-cau-thue')} className="hover:text-white cursor-pointer">{lang === 'en' ? 'Rental Requests' : 'Yêu cầu thuê'}</button></li>
              <li><button type="button" onClick={() => navigatePath('/o-ghep')} className="hover:text-white cursor-pointer">{lang === 'en' ? 'Roommates' : 'Tìm bạn ở ghép'}</button></li>
              <li><button type="button" onClick={() => navigatePath('/dich-vu')} className="hover:text-white cursor-pointer">{lang === 'en' ? 'Living Services' : 'Dịch vụ đời sống'}</button></li>
              <li><button type="button" onClick={() => navigatePath('/host')} className="hover:text-white cursor-pointer">{t.footerEcoHost}</button></li>
              <li><button type="button" onClick={() => navigatePath('/host/executive')} className="hover:text-white cursor-pointer">{t.footerEcoERP}</button></li>
              <li><button type="button" onClick={() => navigatePath('/owner/dashboard')} className="hover:text-white cursor-pointer">{t.footerEcoOwner}</button></li>
              <li><button type="button" onClick={() => navigatePath('/broker/dashboard')} className="hover:text-white cursor-pointer">{t.footerEcoBroker}</button></li>
              <li><button type="button" onClick={() => navigatePath('/tenant')} className="hover:text-white cursor-pointer">{t.footerEcoLiving}</button></li>
              <li><button type="button" onClick={() => navigatePath('/hanh-trinh-xem-phong')} className="hover:text-white cursor-pointer">{t.footerTourPlan}</button></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white mb-3">{t.footerAreas}</h3>
            <ul className="space-y-2 text-sm">
              <li><button type="button" onClick={() => navigatePath('/khu-vuc/tp-ho-chi-minh')} className="hover:text-white cursor-pointer">{getCityLabel('TP. Hồ Chí Minh', lang)}</button></li>
              <li><button type="button" onClick={() => navigatePath('/khu-vuc/ha-noi')} className="hover:text-white cursor-pointer">{getCityLabel('Hà Nội', lang)}</button></li>
              <li><button type="button" onClick={() => navigatePath('/khu-vuc/da-nang')} className="hover:text-white cursor-pointer">{getCityLabel('Đà Nẵng', lang)}</button></li>
              <li><button type="button" onClick={() => navigatePath('/khu-vuc/can-tho')} className="hover:text-white cursor-pointer">{getCityLabel('Cần Thơ', lang)}</button></li>
              <li><button type="button" onClick={() => navigatePath('/khu-vuc/hai-phong')} className="hover:text-white cursor-pointer">{getCityLabel('Hải Phòng', lang)}</button></li>
              <li><button type="button" onClick={() => navigatePath('/khu-vuc/hue')} className="hover:text-white cursor-pointer">{getCityLabel('Thừa Thiên Huế', lang)}</button></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white mb-3">{t.footerSupport}</h3>
            <ul className="space-y-2.5 text-sm">
              <li className="flex items-center gap-2 tabular-nums"><Phone className="w-4 h-4 text-[#20A47B] shrink-0" /><span>{db.brandSettings.hotline}</span></li>
              <li className="flex items-center gap-2"><Mail className="w-4 h-4 text-[#20A47B] shrink-0" /><span>{db.brandSettings.supportEmail}</span></li>
              <li><button type="button" onClick={() => navigatePath('/huong-dan')} className="hover:text-white cursor-pointer">{t.footerGuideCenter}</button></li>
              <li><button type="button" onClick={() => navigatePath('/nhom-tim-nha')} className="hover:text-white cursor-pointer">{lang === 'en' ? 'Group Search & Split' : 'Nhóm tìm nhà & Chia tiền'}</button></li>
              <li><button type="button" onClick={() => navigatePath('/quyet-dinh-thue')} className="hover:text-white cursor-pointer">{lang === 'en' ? 'Decision Center' : 'Trung tâm quyết định'}</button></li>
              <li><button type="button" onClick={() => navigatePath('/ho-tro')} className="hover:text-white cursor-pointer">{lang === 'en' ? 'Support & Beta Feedback' : 'Hỗ trợ & Phản hồi Beta'}</button></li>
              <li><button type="button" onClick={() => setPostModalOpen(true)} className="text-sm font-semibold text-[#D5B47C] hover:text-white cursor-pointer">{t.footerFreePost}</button></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-white/60">
            <span>
              © 2026 {brandName} v{getPublicBuildMetadata().version} ({getPublicBuildMetadata().commitSha} · {getPublicBuildMetadata().dataMode}).{' '}
              {lang === 'en' ? BRAND.productNameEn : BRAND.productNameVi}.
            </span>
            <span>{t.footerDemoNote}</span>
          </div>
        </div>
      </footer>

      {/* Floating Compare Bar */}
      {db.compareListingIds.length > 0 && (
        <div
          data-testid="compare-bar"
          data-count={db.compareListingIds.length}
          className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-40 bg-[#123D35] text-white px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-4 text-sm"
        >
          <span className="tabular-nums whitespace-nowrap">
            {t.compareLabel(db.compareListingIds.length)}
          </span>
          <button
            type="button"
            onClick={openCompareRoute}
            className="h-8 px-3.5 rounded-lg bg-[#20A47B] hover:bg-[#167F5E] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            {t.compareView}
          </button>
          <button type="button" onClick={clearCompareListings} className="text-xs text-white/75 hover:text-white cursor-pointer whitespace-nowrap">
            {t.reset}
          </button>
        </div>
      )}

      <MobileBottomNav provider={route.section === 'provider'} currentRoute={route.name} savedCount={db.savedListingIds.length} onNavigate={(path) => navigatePath(path)} />

      {compareModalOpen && (
        <Suspense fallback={null}>
          <CompareModal
            listings={comparedListings}
            missingIds={missingCompareIds}
            costProfile={costProfile}
            isOpen={compareModalOpen}
            onClose={() => {
              setCompareModalOpen(false);
              if (route.name === 'compare') navigatePath('/');
            }}
            onRemove={handleRemoveCompareItem}
            onSelectListing={openListing}
            onCopyShareLink={handleCopyCompareShareLink}
          />
        </Suspense>
      )}

      {quickBookListing && (
        <Suspense fallback={null}>
          <QuickBookingModal
            listing={quickBookListing}
            onClose={() => setQuickBookListing(null)}
            onOpenDetail={(l) => {
              setQuickBookListing(null);
              openListing(l);
            }}
          />
        </Suspense>
      )}

      {postModalOpen && (
        <Suspense fallback={null}>
          <PostListingModal isOpen={postModalOpen} onClose={() => setPostModalOpen(false)} onCreateListing={handleCreateListingFromModal} />
        </Suspense>
      )}
      {demoCenterOpen && isDemoModeAllowed() && (
        <Suspense fallback={null}>
          <DemoCenterModal open={demoCenterOpen} onClose={() => setDemoCenterOpen(false)} onNavigate={navigatePath} />
        </Suspense>
      )}
      {swUpdateWorker && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 max-w-sm rounded-2xl bg-[#123D35] text-white shadow-xl border border-white/10 p-4 space-y-2.5 text-xs"
        >
          <p className="font-semibold">
            {lang === 'en'
              ? 'A new version is available. Update now? (Unsaved forms will NOT reload automatically.)'
              : 'Đã có phiên bản mới. Cập nhật ngay? (Hệ thống không tự tải lại khi bạn đang nhập liệu.)'}
          </p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={swUpdating}
              onClick={() => {
                swCleanupRef.current?.();
                setSwUpdating(false);
                setSwUpdateWorker(null);
              }}
              className="rounded-lg border border-white/20 px-3 py-1.5 font-medium hover:bg-white/10 disabled:opacity-50 cursor-pointer"
            >
              {lang === 'en' ? 'Later' : 'Để sau'}
            </button>
            <button
              type="button"
              disabled={swUpdating}
              onClick={handleApplySwUpdate}
              className="rounded-lg bg-[#20A47B] hover:bg-[#167F5E] disabled:opacity-60 px-3 py-1.5 font-semibold cursor-pointer"
            >
              {swUpdating
                ? lang === 'en' ? 'Updating...' : 'Đang cập nhật...'
                : lang === 'en' ? 'Update now' : 'Cập nhật ngay'}
            </button>
          </div>
        </div>
      )}
      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AuthProvider>
          <AppStoreProvider>
            <NestraShell />
          </AppStoreProvider>
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
