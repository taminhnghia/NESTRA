import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SlidersHorizontal, RotateCcw, Phone, Mail, Map as MapIcon } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppStoreProvider, useAppStore } from './contexts/AppStoreContext';
import { RoleGuard } from './components/auth/Guards';
import { Header, type AppView } from './components/Header';
import { MobileBottomNav } from './components/MobileBottomNav';
import { HeroSearch } from './components/HeroSearch';
import { ListingCard } from './components/ListingCard';
import { HomeSections } from './components/HomeSections';
import { PropertyDetailPage } from './components/PropertyDetailPage';
import { CollectionsPage } from './components/CollectionsPage';
import { FavoritesPage } from './components/FavoritesPage';
import { TourPlannerPage } from './components/TourPlannerPage';
import { AutoFinderSection } from './components/AutoFinderSection';
import { PostListingModal } from './components/PostListingModal';
import { GuideCenterPage } from './components/GuideCenterPage';
import { NestraAIPage } from './components/NestraAIPage';
import { HostPortalPage } from './components/HostPortalPage';
import { TenantPortalPage } from './components/TenantPortalPage';
import { AdminPortalPage } from './components/AdminPortalPage';
import { CompareModal } from './components/CompareModal';
import { BookingsPage } from './components/BookingsPage';
import { BuildingProfilePage } from './components/BuildingProfilePage';
import { LandlordProfilePage } from './components/LandlordProfilePage';
import { NotFoundPage } from './components/NotFoundPage';
import { BrandLogo } from './components/BrandLogo';
import { Toast } from './components/Toast';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { BRAND } from './config/brand';
import type { GuideTopic } from './data/guideContent';
import type { AmenityKey, AutoSearchAlert, RentalCategory, RentalListing } from './types/rental';
import type { Landmark, MarketplaceListingView, SearchFilter, SearchSortOption } from './types/domain';
import { AMENITY_LABELS, CATEGORY_LABELS } from './utils/format';
import { parsePathname, resolveLegacyHash, type ParsedRoute } from './utils/router';
import {
  convertLegacyAlertToSearchFilter,
  executeMarketplaceSearch,
  parseSearchFilterFromParams,
  serializeSearchFilterToParams,
} from './services/searchService';
import { computeListingReviewSummary } from './services/reviewService';
import { applyPageSeoMeta } from './utils/seo';

const SmartMapPage = lazy(() => import('./components/maps/SmartMapPage'));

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
  hue: 'Thừa Thiên Huế',
};

function cityToSlug(city: string): string {
  if (city.includes('Hồ Chí Minh')) return 'tp-ho-chi-minh';
  if (city.includes('Hà Nội')) return 'ha-noi';
  if (city.includes('Đà Nẵng')) return 'da-nang';
  return 'hue';
}

function appViewFromRoute(route: ParsedRoute): AppView {
  switch (route.name) {
    case 'map':
      return 'map';
    case 'ai':
      return 'ai';
    case 'host':
      return 'host';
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
    case 'host':
      return '/host';
    case 'tenant':
      return '/tenant';
    case 'guide':
      return '/huong-dan';
    case 'admin':
      return '/admin';
    case 'bookings':
      return '/lich-xem';
    case 'tour_planner':
      return '/lich-xem/ke-hoach';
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
  const {
    db,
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

  const [route, setRoute] = useState<ParsedRoute>(() => {
    const legacyPath = resolveLegacyHash(window.location.hash);
    if (legacyPath) {
      window.history.replaceState(null, '', legacyPath);
      return parsePathname(legacyPath, window.location.search);
    }
    return parsePathname(window.location.pathname, window.location.search);
  });

  const [searchFilter, setSearchFilter] = useState<SearchFilter>(() =>
    parseSearchFilterFromParams(window.location.search)
  );
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [myListingsOnly, setMyListingsOnly] = useState(false);
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [compareModalOpen, setCompareModalOpen] = useState(false);

  // Sync Service Worker registration cleanly
  useEffect(() => {
    if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
  }, []);

  // Browser back/forward & legacy hash support
  useEffect(() => {
    const handlePop = () => {
      const legacyPath = resolveLegacyHash(window.location.hash);
      if (legacyPath) {
        window.history.replaceState(null, '', legacyPath);
        setRoute(parsePathname(legacyPath, window.location.search));
        return;
      }
      setRoute(parsePathname(window.location.pathname, window.location.search));
      setSearchFilter(parseSearchFilterFromParams(window.location.search));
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
    const parsed = parsePathname(rawPath, rawSearch);
    setRoute(parsed);
    const fullUrl = rawSearch ? `${parsed.path}?${rawSearch}` : parsed.path;
    if (replace) {
      window.history.replaceState(null, '', fullUrl);
    } else if (window.location.pathname + window.location.search !== fullUrl) {
      window.history.pushState(null, '', fullUrl);
    }
    if (parsed.name === 'compare') {
      setCompareModalOpen(true);
    }
    if (rawSearch) {
      setSearchFilter(parseSearchFilterFromParams(rawSearch));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateView = useCallback((view: AppView) => navigatePath(pathFromAppView(view)), [navigatePath]);

  const applySearchAndScroll = useCallback(
    (next: SearchFilter, scroll = true) => {
      setSearchFilter(next);
      setMyListingsOnly(false);
      if (next.keyword) recordRecentSearch(next.keyword);
      const qs = serializeSearchFilterToParams(next);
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
        title: `${selectedListing.title}`,
        description: `${selectedListing.district}, ${selectedListing.city} · ${selectedListing.area} m²`,
        canonicalPath: `/phong/${selectedListing.slug}`,
      });
    } else if (selectedCollection) {
      applyPageSeoMeta({
        title: selectedCollection.seoTitle,
        description: selectedCollection.metaDescription,
        canonicalPath: `/bo-suu-tap/${selectedCollection.slug}`,
      });
    } else if (route.name === 'map') {
      applyPageSeoMeta({ title: `Bản đồ phòng trọ thông minh`, canonicalPath: '/ban-do' });
    } else if (route.name === 'ai') {
      applyPageSeoMeta({ title: `${brandName} AI — Gợi ý tìm phòng`, canonicalPath: '/tim-bang-ai' });
    } else {
      applyPageSeoMeta({
        title: `${brandName} – ${BRAND.marketingHeadline}`,
        description: BRAND.seoDescription,
        canonicalPath: '/',
      });
    }
  }, [route.name, selectedListing, selectedCollection, db.brandSettings.name]);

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
      openListing(item);
    },
    [openListing]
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
      showToast('Trình duyệt không hỗ trợ định vị. Hãy mở Bản đồ để chọn khu vực thủ công.', 'info');
      navigatePath('/ban-do');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const qs = `radius=5`;
        setSearchFilter({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          radiusKm: 5,
          sortBy: 'distance-asc',
        });
        navigatePath(`/ban-do?${qs}`);
      },
      () => {
        showToast('Không lấy được quyền định vị. Vui lòng chọn khu vực trên bản đồ.', 'info');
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

  const comparedListings = useMemo(
    () => allListingsIncludingStale.filter((l) => db.compareListingIds.includes(l.id)),
    [allListingsIncludingStale, db.compareListingIds]
  );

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
    <div className="min-h-screen flex flex-col bg-[#F5F7FA] pb-16 md:pb-0">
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
      />

      <main className="flex-1">
        {route.name === 'map' ? (
          <Suspense
            fallback={
              <div className="p-16 text-center text-sm text-[#64748B]">Đang tải bản đồ thông minh NESTRA Maps...</div>
            }
          >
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
          <PropertyDetailPage
            listing={selectedListing}
            onBack={() => navigatePath('/')}
            onSelectListing={openListing}
            onOpenLandlord={(slug) => navigatePath(`/chu-nha/${encodeURIComponent(slug)}`)}
            onOpenTourPlanner={() => navigatePath('/lich-xem/ke-hoach')}
          />
        ) : route.name === 'collection_detail' && selectedCollection ? (
          <CollectionsPage
            mode="collection"
            title={selectedCollection.title}
            description={selectedCollection.description}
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
        ) : route.name === 'area_detail' && route.slug ? (
          <CollectionsPage
            mode="area"
            title={`Phòng cho thuê tại ${AREA_SLUGS[route.slug] || route.slug}`}
            description="Danh sách phòng đang còn trống và mới được xác nhận tại khu vực này."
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
        ) : route.name === 'university_detail' && selectedLandmark ? (
          <CollectionsPage
            mode="university"
            title={`Tìm phòng quanh ${selectedLandmark.name}`}
            description={`${selectedLandmark.address} · Sắp xếp theo khoảng cách đường chim bay (tọa độ Demo gần đúng).`}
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
        ) : route.name === 'saved' ? (
          <FavoritesPage onSelectListing={openListing} onOpenCompare={() => setCompareModalOpen(true)} />
        ) : route.name === 'tour_planner' ? (
          <TourPlannerPage onOpenListingBySlug={(slug) => navigatePath(`/phong/${encodeURIComponent(slug)}`)} />
        ) : route.name === 'guide' || route.name === 'guide_detail' ? (
          <GuideCenterPage onBackHome={() => navigatePath('/')} onAction={handleGuideAction} />
        ) : route.name === 'ai' ? (
          <NestraAIPage brandName={brandName} listings={marketplaceListings} onSelectListing={openListing} />
        ) : route.name === 'host' ? (
          <RoleGuard
            allowedRoles={['landlord', 'property_manager', 'accountant', 'maintenance_staff', 'admin', 'super_admin']}
            onGoHome={() => navigatePath('/')}
          >
            <HostPortalPage onOpenAdmin={() => navigatePath('/admin')} />
          </RoleGuard>
        ) : route.name === 'tenant' ? (
          <RoleGuard allowedRoles={['tenant', 'admin', 'super_admin']} onGoHome={() => navigatePath('/')}>
            <TenantPortalPage onGoHome={() => navigatePath('/')} />
          </RoleGuard>
        ) : route.name === 'admin' ? (
          <RoleGuard allowedRoles={['admin', 'super_admin']} onGoHome={() => navigatePath('/')}>
            <AdminPortalPage />
          </RoleGuard>
        ) : route.name === 'bookings' ? (
          <BookingsPage
            onOpenListingBySlug={(slug) => navigatePath(`/phong/${encodeURIComponent(slug)}`)}
            onOpenTourPlanner={() => navigatePath('/lich-xem/ke-hoach')}
          />
        ) : route.name === 'building_detail' && route.slug ? (
          <BuildingProfilePage slug={route.slug} onBack={() => navigatePath('/')} onSelectListing={openListing} />
        ) : route.name === 'landlord_profile' && route.slug ? (
          <LandlordProfilePage slug={route.slug} onBack={() => navigatePath('/')} onSelectListing={openListing} />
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
            />

            <section ref={listingsRef} id="danh-sach-phong" className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-10 pb-6 scroll-mt-16">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43] tracking-tight">
                    {myListingsOnly
                      ? 'Tin đã đăng của bạn'
                      : searchFilter.provinceId
                      ? `Cho thuê tại ${searchFilter.provinceId}`
                      : hasActiveFilters
                      ? 'Kết quả tìm kiếm'
                      : 'Tin cho thuê mới nhất'}
                  </h2>
                  <p className="mt-1 text-sm text-[#64748B] tabular-nums">
                    Hiển thị {searchOutput.totalCount} phòng phù hợp
                    {searchOutput.needsConfirmationItems.length > 0 &&
                      ` · ${searchOutput.needsConfirmationItems.length} phòng cần xác nhận thêm phí`}
                    {' · Tự ẩn tin quá 7 ngày chưa xác nhận'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigatePath('/ban-do')}
                    className="h-10 px-3.5 rounded-xl border border-[#E2E8F0] bg-white hover:border-[#00A982] text-sm font-medium text-[#102A43] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MapIcon className="w-4 h-4 text-[#00A982]" />
                    Bản đồ
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowAdvancedFilters((p) => !p)}
                    className={`h-10 px-3.5 rounded-xl border text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                      showAdvancedFilters || hasActiveFilters
                        ? 'border-[#00A982] bg-[#E5F8F2] text-[#007F64]'
                        : 'border-[#E2E8F0] bg-white text-[#102A43]'
                    }`}
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                    Bộ lọc
                  </button>

                  <select
                    value={searchFilter.sortBy || 'newest'}
                    onChange={(e) => applySearchAndScroll({ ...searchFilter, sortBy: e.target.value as SearchSortOption }, false)}
                    aria-label="Sắp xếp kết quả"
                    className="h-10 px-3 rounded-xl border border-[#E2E8F0] bg-white text-sm font-medium text-[#102A43] cursor-pointer"
                  >
                    <option value="newest">Mới & xác nhận gần đây</option>
                    <option value="confirmed">Vừa xác nhận còn trống</option>
                    <option value="price-asc">Giá thuê thấp → cao</option>
                    <option value="price-desc">Giá thuê cao → thấp</option>
                    <option value="total-cost-asc">Tổng chi phí thấp → cao</option>
                    <option value="area-desc">Diện tích lớn nhất</option>
                    <option value="distance-asc">Gần mốc nhất</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 flex-wrap pb-4 mb-6 border-b border-[#E2E8F0]">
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
                          active ? 'bg-[#102A43] text-white' : 'bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#102A43]'
                        }`}
                      >
                        {CATEGORY_LABELS[tab]}
                      </button>
                    );
                  })}
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="text-sm font-semibold text-[#FF6846] hover:underline inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Xóa bộ lọc
                  </button>
                )}
              </div>

              {showAdvancedFilters && (
                <div className="mb-8 p-5 bg-white border border-[#E2E8F0] rounded-2xl space-y-4 text-sm">
                  <div className="flex flex-wrap gap-4 items-center">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(searchFilter.verifiedOnly)}
                        onChange={(e) => applySearchAndScroll({ ...searchFilter, verifiedOnly: e.target.checked || undefined }, false)}
                        className="accent-[#00A982]"
                      />
                      Chỉ tin xác thực
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(searchFilter.availableOnly)}
                        onChange={(e) => applySearchAndScroll({ ...searchFilter, availableOnly: e.target.checked || undefined }, false)}
                        className="accent-[#00A982]"
                      />
                      Còn trống nhận ngay
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(searchFilter.petAllowed)}
                        onChange={(e) => applySearchAndScroll({ ...searchFilter, petAllowed: e.target.checked || undefined }, false)}
                        className="accent-[#00A982]"
                      />
                      Cho nuôi thú cưng
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(searchFilter.onlyCompleteCostInfo)}
                        onChange={(e) => applySearchAndScroll({ ...searchFilter, onlyCompleteCostInfo: e.target.checked || undefined }, false)}
                        className="accent-[#00A982]"
                      />
                      Chỉ hiện phòng đủ thông tin phí
                    </label>
                  </div>
                  <div className="pt-3 border-t border-[#E2E8F0]">
                    <div className="text-xs font-medium text-[#64748B] mb-2">Tiện ích mong muốn</div>
                    <div className="flex flex-wrap gap-2">
                      {QUICK_FILTER_AMENITIES.map((key) => {
                        const active = searchFilter.requiredAmenities?.includes(key);
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => toggleRequiredAmenity(key)}
                            className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                              active ? 'border-[#00A982] bg-[#E5F8F2] text-[#007F64]' : 'border-[#E2E8F0] bg-white text-[#475569]'
                            }`}
                          >
                            {AMENITY_LABELS[key]}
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
              ) : (
                <div className="py-16 px-6 bg-white border border-[#E2E8F0] rounded-2xl text-center">
                  <h3 className="font-display text-lg font-semibold text-[#102A43]">
                    Chưa tìm thấy phòng khớp hoàn toàn bộ lọc hiện tại
                  </h3>
                  <p className="mt-2 text-sm text-[#64748B] max-w-md mx-auto">
                    Thử mở rộng ngân sách, xóa bộ lọc hoặc chuyển sang Bản đồ để khám phá khu vực lân cận.
                  </p>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="mt-6 h-10 px-5 rounded-xl bg-[#00A982] text-white text-sm font-semibold cursor-pointer"
                  >
                    Xem tất cả phòng
                  </button>
                </div>
              )}

              {/* Separate bucket for rooms with incomplete fee data when filtering total cost */}
              {searchOutput.needsConfirmationItems.length > 0 && (
                <div className="mt-10 pt-6 border-t border-amber-200 space-y-4">
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900">
                    Các phòng bên dưới chưa đủ thông tin điện/nước/internet/gửi xe để khẳng định nằm trong tổng ngân sách của bạn — hãy hỏi lại chủ nhà trước khi chốt.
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
      </main>

      {/* Footer */}
      <footer className="bg-[#102A43] text-white/80 mt-8">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <BrandLogo variant="dark" label={brandName} />
            <p className="text-sm text-white/75 leading-relaxed">{db.brandSettings.taglineVi}</p>
            <p className="text-xs text-white/55">{db.brandSettings.taglineEn}</p>
            <PWAInstallButton />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Hệ sinh thái</h3>
            <ul className="space-y-2 text-sm">
              <li><button type="button" onClick={() => navigatePath('/')} className="hover:text-white cursor-pointer">{brandName} Home</button></li>
              <li><button type="button" onClick={() => navigatePath('/ban-do')} className="hover:text-white cursor-pointer">{brandName} Maps</button></li>
              <li><button type="button" onClick={() => navigatePath('/tim-bang-ai')} className="hover:text-white cursor-pointer">{brandName} AI</button></li>
              <li><button type="button" onClick={() => navigatePath('/host')} className="hover:text-white cursor-pointer">{brandName} Host</button></li>
              <li><button type="button" onClick={() => navigatePath('/tenant')} className="hover:text-white cursor-pointer">{brandName} Living</button></li>
              <li><button type="button" onClick={() => navigatePath('/lich-xem/ke-hoach')} className="hover:text-white cursor-pointer">Kế hoạch đi xem phòng</button></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Khu vực nổi bật</h3>
            <ul className="space-y-2 text-sm">
              <li><button type="button" onClick={() => navigatePath('/khu-vuc/tp-ho-chi-minh')} className="hover:text-white cursor-pointer">TP. Hồ Chí Minh</button></li>
              <li><button type="button" onClick={() => navigatePath('/khu-vuc/ha-noi')} className="hover:text-white cursor-pointer">Hà Nội</button></li>
              <li><button type="button" onClick={() => navigatePath('/khu-vuc/da-nang')} className="hover:text-white cursor-pointer">Đà Nẵng</button></li>
              <li><button type="button" onClick={() => navigatePath('/khu-vuc/hue')} className="hover:text-white cursor-pointer">Thừa Thiên Huế</button></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Hỗ trợ</h3>
            <ul className="space-y-2.5 text-sm">
              <li className="flex items-center gap-2 tabular-nums"><Phone className="w-4 h-4 text-[#00A982] shrink-0" /><span>{db.brandSettings.hotline}</span></li>
              <li className="flex items-center gap-2"><Mail className="w-4 h-4 text-[#00A982] shrink-0" /><span>{db.brandSettings.supportEmail}</span></li>
              <li><button type="button" onClick={() => navigatePath('/huong-dan')} className="hover:text-white cursor-pointer">Trung tâm cẩm nang</button></li>
              <li><button type="button" onClick={() => setPostModalOpen(true)} className="text-sm font-semibold text-[#FF6846] hover:text-white cursor-pointer">Đăng tin miễn phí</button></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-white/60">
            <span>© 2026 {brandName} v{BRAND.version}. {BRAND.productNameVi}.</span>
            <span>Chế độ Demo cục bộ · TP. HCM · Hà Nội · Đà Nẵng · Huế</span>
          </div>
        </div>
      </footer>

      {/* Floating Compare Bar */}
      {db.compareListingIds.length > 0 && (
        <div className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-40 bg-[#102A43] text-white px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-4 text-sm">
          <span className="tabular-nums whitespace-nowrap">
            So sánh <strong>{db.compareListingIds.length}</strong>/5 phòng
          </span>
          <button
            type="button"
            onClick={() => setCompareModalOpen(true)}
            className="h-8 px-3.5 rounded-lg bg-[#00A982] hover:bg-[#007F64] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            Xem bảng so sánh
          </button>
          <button type="button" onClick={clearCompareListings} className="text-xs text-white/75 hover:text-white cursor-pointer whitespace-nowrap">
            Xóa
          </button>
        </div>
      )}

      <MobileBottomNav currentRoute={route.name} savedCount={db.savedListingIds.length} onNavigate={(path) => navigatePath(path)} />

      <CompareModal
        listings={comparedListings}
        costProfile={costProfile}
        isOpen={compareModalOpen}
        onClose={() => {
          setCompareModalOpen(false);
          if (route.name === 'compare') navigatePath('/');
        }}
        onRemove={toggleCompareListing}
        onSelectListing={openListing}
      />

      <PostListingModal isOpen={postModalOpen} onClose={() => setPostModalOpen(false)} onCreateListing={handleCreateListingFromModal} />
      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppStoreProvider>
        <NestraShell />
      </AppStoreProvider>
    </ErrorBoundary>
  );
}
