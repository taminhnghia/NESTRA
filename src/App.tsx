import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SlidersHorizontal, Heart, RotateCcw, ArrowRight, Phone, Mail } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppStoreProvider, useAppStore } from './contexts/AppStoreContext';
import { RoleGuard } from './components/auth/Guards';
import { Header, type AppView } from './components/Header';
import { MobileBottomNav } from './components/MobileBottomNav';
import { HeroSearch } from './components/HeroSearch';
import { ListingCard } from './components/ListingCard';
import { ListingDetailModal } from './components/ListingDetailModal';
import { VideoReviewSection } from './components/VideoReviewSection';
import { AutoFinderSection } from './components/AutoFinderSection';
import { PostListingModal } from './components/PostListingModal';
import { GuideModal } from './components/GuideModal';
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
import { RENTAL_GUIDES } from './data/mockListings';
import { BRAND } from './config/brand';
import type { GuideTopic } from './data/guideContent';
import type {
  AmenityKey,
  AutoSearchAlert,
  PriceRangeKey,
  RentalCategory,
  RentalGuideArticle,
  RentalListing,
  SortOption,
} from './types/rental';
import type { MarketplaceListingView } from './types/domain';
import { AMENITY_LABELS, CATEGORY_LABELS, matchesPriceRange } from './utils/format';
import { parsePathname, resolveLegacyHash, type ParsedRoute } from './utils/router';
import { buildListingUrl } from './utils/slug';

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

const CATEGORY_TABS: RentalCategory[] = [
  'all',
  'phong-tro',
  'nha-nguyen-can',
  'can-ho',
  'o-ghep',
];

function appViewFromRoute(route: ParsedRoute): AppView {
  switch (route.name) {
    case 'ai':
      return 'ai';
    case 'host':
      return 'host';
    case 'tenant':
      return 'tenant';
    case 'guide':
      return 'guide';
    case 'admin':
      return 'admin';
    case 'bookings':
      return 'bookings';
    case 'saved':
      return 'saved';
    default:
      return 'home';
  }
}

function pathFromAppView(view: AppView): string {
  switch (view) {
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
    toast,
    dismissToast,
    showToast,
    toggleSaveListing,
    toggleCompareListing,
    clearCompareListings,
    createListing,
    deleteListing,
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
      return parsePathname(legacyPath);
    }
    return parsePathname(window.location.pathname);
  });

  // Search / filter UI state
  const [category, setCategory] = useState<RentalCategory>('all');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [priceRange, setPriceRange] = useState<PriceRangeKey>('all');
  const [keyword, setKeyword] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [myListingsOnly, setMyListingsOnly] = useState(false);
  const [minArea, setMinArea] = useState<number>(0);
  const [requiredAmenities, setRequiredAmenities] = useState<AmenityKey[]>([]);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Modals
  const [detailInitialTab, setDetailInitialTab] = useState<'photos' | 'video'>('photos');
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [selectedGuide, setSelectedGuide] = useState<RentalGuideArticle | null>(null);

  // Browser back/forward & legacy hash compatibility
  useEffect(() => {
    const handlePop = () => {
      const legacyPath = resolveLegacyHash(window.location.hash);
      if (legacyPath) {
        window.history.replaceState(null, '', legacyPath);
        setRoute(parsePathname(legacyPath));
        return;
      }
      setRoute(parsePathname(window.location.pathname));
    };
    window.addEventListener('popstate', handlePop);
    window.addEventListener('hashchange', handlePop);
    return () => {
      window.removeEventListener('popstate', handlePop);
      window.removeEventListener('hashchange', handlePop);
    };
  }, []);

  const navigatePath = useCallback((path: string, replace = false) => {
    const parsed = parsePathname(path);
    setRoute(parsed);
    if (replace) {
      window.history.replaceState(null, '', parsed.path);
    } else if (window.location.pathname !== parsed.path) {
      window.history.pushState(null, '', parsed.path);
    }
    if (parsed.name === 'compare') {
      setCompareModalOpen(true);
    }
    if (parsed.name === 'saved') {
      setSavedOnly(true);
      setMyListingsOnly(false);
    } else if (parsed.name === 'home') {
      setSavedOnly(false);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateView = useCallback(
    (view: AppView) => {
      navigatePath(pathFromAppView(view));
    },
    [navigatePath]
  );

  // Shareable listing detail resolved from URL `/phong/:slug`
  const selectedListing = useMemo<MarketplaceListingView | null>(() => {
    if (route.name !== 'listing_detail' || !route.slug) return null;
    return allListingsIncludingStale.find((l) => l.slug === route.slug || l.id === route.slug) || null;
  }, [route, allListingsIncludingStale]);

  const openListing = useCallback(
    (item: MarketplaceListingView | RentalListing, tab: 'photos' | 'video' = 'photos') => {
      const target = allListingsIncludingStale.find((l) => l.id === item.id);
      setDetailInitialTab(tab);
      if (target) {
        navigatePath(`/phong/${encodeURIComponent(target.slug)}`);
      }
    },
    [allListingsIncludingStale, navigatePath]
  );

  const handleCloseDetail = useCallback(() => {
    if (route.name === 'listing_detail') {
      navigatePath('/');
    }
  }, [route.name, navigatePath]);

  const handleResetFilters = () => {
    setCategory('all');
    setCity('');
    setDistrict('');
    setPriceRange('all');
    setKeyword('');
    setVerifiedOnly(false);
    setSavedOnly(false);
    setMyListingsOnly(false);
    setMinArea(0);
    setRequiredAmenities([]);
    setSortBy('newest');
  };

  const scrollToListings = useCallback(() => {
    if (route.name !== 'home' && route.name !== 'search' && route.name !== 'saved') {
      navigatePath('/');
      window.setTimeout(() => {
        listingsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
      return;
    }
    listingsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [route.name, navigatePath]);

  const scrollToSection = useCallback(
    (sectionId: string) => {
      if (route.name !== 'home') {
        navigatePath('/');
        window.setTimeout(() => {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
        return;
      }
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [route.name, navigatePath]
  );

  const handleQuickCitySelect = (cityName: string) => {
    setCity(cityName);
    setDistrict('');
    setSavedOnly(false);
    setMyListingsOnly(false);
    scrollToListings();
  };

  const handleShareListing = useCallback(
    (listing: RentalListing) => {
      const full = allListingsIncludingStale.find((l) => l.id === listing.id);
      const url = full ? buildListingUrl(full.slug) : window.location.href;
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        navigator
          .share({ title: listing.title, text: `${listing.title} — ${listing.address}`, url })
          .catch(() => {});
        return;
      }
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(url).catch(() => {});
      }
      showToast('Đã sao chép liên kết chia sẻ phòng (lưu ý: dữ liệu Demo lưu cục bộ trên trình duyệt).');
    },
    [allListingsIncludingStale, showToast]
  );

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
      setTimeout(scrollToListings, 120);
    } else {
      showToast(res.error || 'Không thể đăng tin.', 'info');
    }
  };

  const handleApplyAlertFilter = (alert: AutoSearchAlert) => {
    setCategory(alert.category);
    setCity(alert.city);
    setDistrict(alert.district);
    setMinArea(alert.minArea);
    setSavedOnly(false);
    setMyListingsOnly(false);
    if (alert.maxPrice <= 2) setPriceRange('under-2');
    else if (alert.maxPrice <= 3.5) setPriceRange('2-3.5');
    else if (alert.maxPrice <= 5) setPriceRange('3.5-5');
    else if (alert.maxPrice <= 8) setPriceRange('5-8');
    else setPriceRange('all');
    scrollToListings();
  };

  const handleGuideAction = (action: NonNullable<GuideTopic['actionType']>) => {
    switch (action) {
      case 'home-search':
        scrollToSection('danh-sach-phong');
        break;
      case 'auto-finder':
        scrollToSection('tim-tu-dong');
        break;
      case 'video-review':
        scrollToSection('video-review');
        break;
      case 'post-listing':
        setPostModalOpen(true);
        break;
      case 'my-listings':
        setSavedOnly(false);
        setMyListingsOnly(true);
        scrollToSection('danh-sach-phong');
        break;
    }
  };

  const filteredListings = useMemo(() => {
    const query = keyword.trim().toLowerCase();
    const isSavedMode = savedOnly || route.name === 'saved';

    const list = marketplaceListings.filter((item) => {
      if (isSavedMode && !db.savedListingIds.includes(item.id)) return false;
      if (myListingsOnly && !item.isUserPosted) return false;
      if (category !== 'all' && item.category !== category) return false;
      if (city && item.city !== city) return false;
      if (district && item.district !== district) return false;
      if (!matchesPriceRange(item.price, priceRange)) return false;
      if (verifiedOnly && !item.verified) return false;
      if (minArea > 0 && item.area < minArea) return false;
      if (requiredAmenities.length > 0 && !requiredAmenities.every((am) => item.amenities.includes(am))) {
        return false;
      }
      if (query) {
        const haystack = [item.title, item.address, item.district, item.ward, item.city, item.nearbyPlaces.join(' ')]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'price-asc':
          return a.price - b.price;
        case 'price-desc':
          return b.price - a.price;
        case 'area-desc':
          return b.area - a.area;
        case 'newest':
        default: {
          // 72h freshness ranking boost: ageing (>72h unconfirmed) listings rank below fresh listings
          if (a.isAgeing !== b.isAgeing) return a.isAgeing ? 1 : -1;
          return a.postedHoursAgo - b.postedHoursAgo;
        }
      }
    });
  }, [
    marketplaceListings,
    db.savedListingIds,
    savedOnly,
    route.name,
    myListingsOnly,
    category,
    city,
    district,
    priceRange,
    verifiedOnly,
    minArea,
    requiredAmenities,
    keyword,
    sortBy,
  ]);

  const comparedListings = useMemo(
    () => allListingsIncludingStale.filter((l) => db.compareListingIds.includes(l.id)),
    [allListingsIncludingStale, db.compareListingIds]
  );

  const activeAppointmentForSelected = selectedListing
    ? db.appointments.find((a) => a.listingId === selectedListing.id && a.status !== 'CANCELLED')
    : undefined;

  const hasActiveFilters =
    category !== 'all' ||
    city !== '' ||
    district !== '' ||
    priceRange !== 'all' ||
    keyword.trim() !== '' ||
    verifiedOnly ||
    savedOnly ||
    myListingsOnly ||
    minArea > 0 ||
    requiredAmenities.length > 0;

  const toggleRequiredAmenity = (key: AmenityKey) => {
    setRequiredAmenities((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const brandName = db.brandSettings.name;
  const currentView = appViewFromRoute(route);
  const showMarketplace =
    route.name === 'home' || route.name === 'search' || route.name === 'saved' || route.name === 'listing_detail' || route.name === 'compare';

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] pb-16 md:pb-0">
      <Header
        currentView={currentView}
        brandName={brandName}
        onNavigate={navigateView}
        onNavigatePath={navigatePath}
        onOpenPostModal={() => setPostModalOpen(true)}
        onResetHome={() => {
          handleResetFilters();
          navigatePath('/');
        }}
      />

      <main className="flex-1">
        {route.name === 'guide' ? (
          <GuideCenterPage onBackHome={() => navigatePath('/')} onAction={handleGuideAction} />
        ) : route.name === 'ai' ? (
          <NestraAIPage
            brandName={brandName}
            listings={marketplaceListings as unknown as RentalListing[]}
            onSelectListing={(item) => openListing(item, 'photos')}
          />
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
          <BookingsPage onOpenListingBySlug={(slug) => navigatePath(`/phong/${encodeURIComponent(slug)}`)} />
        ) : route.name === 'building_detail' && route.slug ? (
          <BuildingProfilePage
            slug={route.slug}
            onBack={() => navigatePath('/')}
            onSelectListing={(item) => openListing(item, 'photos')}
          />
        ) : route.name === 'landlord_profile' && route.slug ? (
          <LandlordProfilePage
            slug={route.slug}
            onBack={() => navigatePath('/')}
            onSelectListing={(item) => openListing(item, 'photos')}
          />
        ) : route.name === 'not_found' ? (
          <NotFoundPage onGoHome={() => navigatePath('/')} />
        ) : showMarketplace ? (
          <>
            {route.name !== 'saved' && (
              <HeroSearch
                category={category}
                city={city}
                district={district}
                priceRange={priceRange}
                keyword={keyword}
                onCategoryChange={setCategory}
                onCityChange={setCity}
                onDistrictChange={setDistrict}
                onPriceRangeChange={setPriceRange}
                onKeywordChange={setKeyword}
                onSubmitSearch={scrollToListings}
                onQuickCitySelect={handleQuickCitySelect}
              />
            )}

            <section
              ref={listingsRef}
              id="danh-sach-phong"
              className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 md:py-16 scroll-mt-16"
            >
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
                    {myListingsOnly
                      ? 'Tin đã đăng của bạn'
                      : savedOnly || route.name === 'saved'
                      ? 'Phòng đã lưu yêu thích'
                      : city
                      ? `Cho thuê tại ${city}`
                      : 'Tin cho thuê mới nhất'}
                  </h2>
                  <p className="mt-1 text-sm text-[#64748B] tabular-nums">
                    Hiển thị {filteredListings.length} tin khả dụng
                    {district ? ` · ${district}` : ''}
                    {verifiedOnly ? ' · Đã xác thực' : ''}
                    {' · Tự ẩn tin quá 7 ngày chưa xác nhận'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSavedOnly((prev) => !prev);
                      setMyListingsOnly(false);
                    }}
                    className={`h-10 px-3.5 rounded-lg border text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                      savedOnly || route.name === 'saved'
                        ? 'border-[#F25C05] bg-[#FFF3EC] text-[#D44E00]'
                        : 'border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${savedOnly || route.name === 'saved' ? 'fill-[#F25C05] text-[#F25C05]' : ''}`} />
                    <span className="tabular-nums">Đã lưu ({db.savedListingIds.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowAdvancedFilters((prev) => !prev)}
                    aria-expanded={showAdvancedFilters}
                    className={`h-10 px-3.5 rounded-lg border text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                      showAdvancedFilters || requiredAmenities.length > 0 || verifiedOnly || minArea > 0
                        ? 'border-[#0057C2] bg-[#EEF4FC] text-[#0057C2]'
                        : 'border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                    Bộ lọc
                  </button>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    aria-label="Sắp xếp kết quả"
                    className="h-10 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm font-medium text-[#334155] cursor-pointer"
                  >
                    <option value="newest">Mới & xác nhận gần đây</option>
                    <option value="price-asc">Giá thấp đến cao</option>
                    <option value="price-desc">Giá cao đến thấp</option>
                    <option value="area-desc">Diện tích lớn nhất</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 flex-wrap pb-5 mb-6 border-b border-[#E2E8F0]">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {CATEGORY_TABS.map((tab) => {
                    const active = category === tab && !savedOnly && route.name !== 'saved' && !myListingsOnly;
                    return (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => {
                          setCategory(tab);
                          setSavedOnly(false);
                          setMyListingsOnly(false);
                          if (route.name === 'saved') navigatePath('/');
                        }}
                        className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[#0057C2] text-white'
                            : 'bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A]'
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
                    onClick={() => {
                      handleResetFilters();
                      if (route.name === 'saved') navigatePath('/');
                    }}
                    className="text-sm font-medium text-[#0057C2] hover:text-[#004299] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Xóa bộ lọc
                  </button>
                )}
              </div>

              {showAdvancedFilters && (
                <div className="mb-8 p-5 bg-white border border-[#E2E8F0] rounded-xl space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <label className="inline-flex items-center gap-2.5 text-sm font-medium text-[#0F172A] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={verifiedOnly}
                        onChange={(e) => setVerifiedOnly(e.target.checked)}
                        className="w-4 h-4 accent-[#0057C2] rounded cursor-pointer"
                      />
                      Chỉ hiện tin đã xác thực thực tế
                    </label>
                    <div className="flex items-center gap-2.5 text-sm">
                      <span className="text-[#475569]">Diện tích tối thiểu:</span>
                      <select
                        value={minArea}
                        onChange={(e) => setMinArea(Number(e.target.value))}
                        className="h-9 px-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-sm font-medium cursor-pointer"
                      >
                        <option value={0}>Bất kỳ</option>
                        <option value={20}>Từ 20 m²</option>
                        <option value={25}>Từ 25 m²</option>
                        <option value={30}>Từ 30 m²</option>
                        <option value={45}>Từ 45 m²</option>
                        <option value={70}>Từ 70 m²</option>
                      </select>
                    </div>
                  </div>
                  <div className="pt-3 border-t border-[#E2E8F0]">
                    <div className="text-xs font-medium text-[#64748B] mb-2.5">Tiện ích mong muốn</div>
                    <div className="flex flex-wrap gap-2">
                      {QUICK_FILTER_AMENITIES.map((key) => {
                        const active = requiredAmenities.includes(key);
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => toggleRequiredAmenity(key)}
                            className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                              active
                                ? 'border-[#0057C2] bg-[#EEF4FC] text-[#0057C2]'
                                : 'border-[#E2E8F0] bg-white text-[#475569]'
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

              {filteredListings.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredListings.map((listing) => (
                    <ListingCard
                      key={listing.id}
                      listing={listing as unknown as RentalListing}
                      isSaved={db.savedListingIds.includes(listing.id)}
                      isCompared={db.compareListingIds.includes(listing.id)}
                      onToggleSave={toggleSaveListing}
                      onToggleCompare={toggleCompareListing}
                      onSelect={(item) => openListing(item, 'photos')}
                    />
                  ))}
                </div>
              ) : (
                <div className="py-16 px-6 bg-white border border-[#E2E8F0] rounded-2xl text-center">
                  <h3 className="font-display text-lg font-semibold text-[#0F172A]">
                    Chưa tìm thấy phòng phù hợp với bộ lọc hiện tại
                  </h3>
                  <p className="mt-2 text-sm text-[#64748B] max-w-md mx-auto">
                    Hãy thử mở rộng khoảng giá, chọn khu vực lân cận hoặc tạo cảnh báo tìm trọ tự động.
                  </p>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="mt-6 h-10 px-5 rounded-lg bg-[#0057C2] hover:bg-[#004299] text-white text-sm font-semibold cursor-pointer"
                  >
                    Xem tất cả phòng
                  </button>
                </div>
              )}
            </section>

            {route.name !== 'saved' && (
              <>
                <VideoReviewSection
                  listings={marketplaceListings as unknown as RentalListing[]}
                  onOpenVideo={(item) => openListing(item, 'video')}
                  onSelectCity={handleQuickCitySelect}
                />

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
                    setSavedOnly(false);
                    setMyListingsOnly(true);
                    scrollToListings();
                  }}
                />

                <section className="py-14 md:py-20 bg-white border-t border-[#E2E8F0]">
                  <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
                    <div className="mb-8">
                      <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
                        Kinh nghiệm thuê trọ
                      </h2>
                      <p className="mt-1.5 text-[15px] text-[#475569]">
                        Cẩm nang thực tế giúp bạn xem phòng kỹ, ký hợp đồng an toàn và tiết kiệm chi phí.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                      {RENTAL_GUIDES.map((article) => (
                        <article
                          key={article.id}
                          onClick={() => setSelectedGuide(article)}
                          className="group cursor-pointer flex flex-col pt-5 border-t border-[#CBD5E1] hover:border-[#0057C2] transition-colors"
                        >
                          <div className="text-xs text-[#64748B] mb-2">
                            {article.category} · {article.readTime}
                          </div>
                          <h3 className="font-display text-lg font-semibold text-[#0F172A] group-hover:text-[#0057C2] transition-colors leading-snug">
                            {article.title}
                          </h3>
                          <p className="mt-2.5 text-sm text-[#475569] leading-relaxed flex-1">
                            {article.excerpt}
                          </p>
                          <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0057C2]">
                            Đọc bài viết
                            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                          </span>
                        </article>
                      ))}
                    </div>
                  </div>
                </section>
              </>
            )}
          </>
        ) : null}
      </main>

      {/* Footer */}
      <footer className="bg-[#0F172A] text-white/80">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <BrandLogo variant="dark" label={brandName} />
            <p className="mt-3 text-sm text-white/70 leading-relaxed">{db.brandSettings.taglineVi}</p>
            <p className="mt-1 text-xs text-white/50">{db.brandSettings.taglineEn}</p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Hệ sinh thái</h3>
            <ul className="space-y-2 text-sm">
              <li><button type="button" onClick={() => navigatePath('/')} className="hover:text-white cursor-pointer">{brandName} Home</button></li>
              <li><button type="button" onClick={() => navigatePath('/tim-bang-ai')} className="hover:text-white cursor-pointer">{brandName} AI</button></li>
              <li><button type="button" onClick={() => navigatePath('/host')} className="hover:text-white cursor-pointer">{brandName} Host</button></li>
              <li><button type="button" onClick={() => navigatePath('/tenant')} className="hover:text-white cursor-pointer">{brandName} Living</button></li>
              <li><button type="button" onClick={() => navigatePath('/lich-xem')} className="hover:text-white cursor-pointer">Lịch xem của tôi</button></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Khu vực nổi bật</h3>
            <ul className="space-y-2 text-sm">
              <li><button type="button" onClick={() => handleQuickCitySelect('TP. Hồ Chí Minh')} className="hover:text-white cursor-pointer">TP. Hồ Chí Minh</button></li>
              <li><button type="button" onClick={() => handleQuickCitySelect('Hà Nội')} className="hover:text-white cursor-pointer">Hà Nội</button></li>
              <li><button type="button" onClick={() => handleQuickCitySelect('Đà Nẵng')} className="hover:text-white cursor-pointer">Đà Nẵng</button></li>
              <li><button type="button" onClick={() => handleQuickCitySelect('Thừa Thiên Huế')} className="hover:text-white cursor-pointer">Thừa Thiên Huế</button></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Hỗ trợ & Quản trị</h3>
            <ul className="space-y-2.5 text-sm">
              <li className="flex items-center gap-2 tabular-nums"><Phone className="w-4 h-4 text-[#F25C05] shrink-0" /><span>{db.brandSettings.hotline}</span></li>
              <li className="flex items-center gap-2"><Mail className="w-4 h-4 text-[#F25C05] shrink-0" /><span>{db.brandSettings.supportEmail}</span></li>
              <li className="pt-1"><button type="button" onClick={() => navigatePath('/huong-dan')} className="hover:text-white cursor-pointer">Trung tâm hướng dẫn</button></li>
              <li><button type="button" onClick={() => navigatePath('/admin')} className="hover:text-white cursor-pointer">Quản trị hệ thống</button></li>
              <li><button type="button" onClick={() => setPostModalOpen(true)} className="text-sm font-semibold text-[#FDBA74] hover:text-white cursor-pointer">Đăng tin cho thuê ngay</button></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-white/60">
            <span>© 2026 {brandName} v{BRAND.version}. {BRAND.productNameVi}.</span>
            <span>TP. HCM · Hà Nội · Đà Nẵng · Huế</span>
          </div>
        </div>
      </footer>

      {/* Floating Compare Bar */}
      {db.compareListingIds.length > 0 && showMarketplace && (
        <div className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-40 bg-[#0B2545] text-white px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-4 text-sm">
          <span className="tabular-nums whitespace-nowrap">
            So sánh <strong>{db.compareListingIds.length}</strong>/5 phòng
          </span>
          <button
            type="button"
            onClick={() => setCompareModalOpen(true)}
            className="h-8 px-3.5 rounded-lg bg-[#F25C05] hover:bg-[#D44E00] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            Xem bảng so sánh
          </button>
          <button
            type="button"
            onClick={clearCompareListings}
            className="text-xs text-white/75 hover:text-white cursor-pointer whitespace-nowrap"
          >
            Xóa
          </button>
        </div>
      )}

      <MobileBottomNav
        currentRoute={route.name}
        savedCount={db.savedListingIds.length}
        onNavigate={(path) => navigatePath(path)}
      />

      <CompareModal
        listings={comparedListings as unknown as RentalListing[]}
        isOpen={compareModalOpen}
        onClose={() => {
          setCompareModalOpen(false);
          if (route.name === 'compare') navigatePath('/');
        }}
        onRemove={toggleCompareListing}
        onSelectListing={(item) => openListing(item, 'photos')}
      />

      <ListingDetailModal
        listing={selectedListing as unknown as RentalListing | null}
        isSaved={selectedListing ? db.savedListingIds.includes(selectedListing.id) : false}
        initialTab={detailInitialTab}
        existingAppointment={
          activeAppointmentForSelected
            ? {
                id: activeAppointmentForSelected.id,
                listingId: activeAppointmentForSelected.listingId,
                listingTitle: activeAppointmentForSelected.listingTitle,
                visitorName: activeAppointmentForSelected.visitorName,
                visitorPhone: activeAppointmentForSelected.visitorPhone,
                date: activeAppointmentForSelected.date,
                timeSlot: activeAppointmentForSelected.timeSlot,
                note: activeAppointmentForSelected.note,
                createdAt: activeAppointmentForSelected.createdAt,
              }
            : undefined
        }
        onClose={handleCloseDetail}
        onToggleSave={toggleSaveListing}
        onCopyLink={handleShareListing}
        onBookViewing={(data) => {
          const res = bookViewing({
            listingId: data.listingId,
            visitorName: data.visitorName,
            visitorPhone: data.visitorPhone,
            date: data.date,
            timeSlot: data.timeSlot,
            note: data.note,
          });
          if (!res.ok) showToast(res.error || 'Không thể đặt lịch xem.', 'info');
        }}
        onDeleteListing={deleteListing}
      />

      <PostListingModal
        isOpen={postModalOpen}
        onClose={() => setPostModalOpen(false)}
        onCreateListing={handleCreateListingFromModal}
      />

      <GuideModal article={selectedGuide} onClose={() => setSelectedGuide(null)} />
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
