import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  SlidersHorizontal,
  Heart,
  RotateCcw,
  ArrowRight,
  Phone,
  Mail,
} from 'lucide-react';
import { Header, type AppView } from './components/Header';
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
import { BrandLogo } from './components/BrandLogo';
import { Toast, type ToastMessage } from './components/Toast';
import { INITIAL_LISTINGS, RENTAL_GUIDES } from './data/mockListings';
import { INITIAL_DEMO_DB } from './data/demoDatabase';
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
  ViewingAppointment,
} from './types/rental';
import type {
  BrandOverrides,
  DemoDatabaseState,
  FeatureFlags,
  MaintenanceTicket,
  ManagedRoom,
  RoomStatus,
  TicketStatus,
} from './types/saas';
import {
  AMENITY_LABELS,
  CATEGORY_LABELS,
  matchesPriceRange,
  safeLoadJSON,
  safeSaveJSON,
} from './utils/format';

// Legacy storage keys preserved intentionally for backward compatibility
const STORAGE_KEYS = {
  savedIds: 'tromoi_saved_ids_v1',
  userListings: 'tromoi_user_listings_v1',
  alerts: 'tromoi_alerts_v1',
  appointments: 'tromoi_appointments_v1',
  demoDb: 'nestra_demo_db_v1',
  brandOverrides: 'nestra_brand_overrides_v1',
  compareIds: 'nestra_compare_ids_v1',
  verifyOverrides: 'nestra_verify_overrides_v1',
};

const DEFAULT_BRAND_OVERRIDES: BrandOverrides = {
  name: BRAND.name,
  taglineVi: BRAND.taglineVi,
  taglineEn: BRAND.taglineEn,
  supportEmail: BRAND.supportEmail,
  hotline: BRAND.hotline,
};

function viewFromHash(hash: string): AppView {
  switch (hash) {
    case '#ai':
      return 'ai';
    case '#chu-nha':
      return 'host';
    case '#nguoi-thue':
      return 'tenant';
    case '#huong-dan':
      return 'guide';
    case '#admin':
      return 'admin';
    default:
      return 'home';
  }
}

function hashFromView(view: AppView): string {
  switch (view) {
    case 'ai':
      return '#ai';
    case 'host':
      return '#chu-nha';
    case 'tenant':
      return '#nguoi-thue';
    case 'guide':
      return '#huong-dan';
    case 'admin':
      return '#admin';
    default:
      return '';
  }
}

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

export default function App() {
  const listingsRef = useRef<HTMLElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Persisted state
  const [savedIds, setSavedIds] = useState<string[]>(() =>
    safeLoadJSON<string[]>(STORAGE_KEYS.savedIds, [])
  );
  const [userListings, setUserListings] = useState<RentalListing[]>(() =>
    safeLoadJSON<RentalListing[]>(STORAGE_KEYS.userListings, [])
  );
  const [alerts, setAlerts] = useState<AutoSearchAlert[]>(() =>
    safeLoadJSON<AutoSearchAlert[]>(STORAGE_KEYS.alerts, [])
  );
  const [appointments, setAppointments] = useState<ViewingAppointment[]>(() =>
    safeLoadJSON<ViewingAppointment[]>(STORAGE_KEYS.appointments, [])
  );
  const [demoDb, setDemoDb] = useState<DemoDatabaseState>(() =>
    safeLoadJSON<DemoDatabaseState>(STORAGE_KEYS.demoDb, INITIAL_DEMO_DB)
  );
  const [brandOverrides, setBrandOverrides] = useState<BrandOverrides>(() =>
    safeLoadJSON<BrandOverrides>(STORAGE_KEYS.brandOverrides, DEFAULT_BRAND_OVERRIDES)
  );
  const [compareIds, setCompareIds] = useState<string[]>(() =>
    safeLoadJSON<string[]>(STORAGE_KEYS.compareIds, [])
  );
  const [verifyOverrides, setVerifyOverrides] = useState<Record<string, boolean>>(() =>
    safeLoadJSON<Record<string, boolean>>(STORAGE_KEYS.verifyOverrides, {})
  );

  // Filter & view state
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

  // Modals & navigation view
  const [currentView, setCurrentView] = useState<AppView>(() =>
    viewFromHash(window.location.hash)
  );
  const [selectedListing, setSelectedListing] = useState<RentalListing | null>(null);
  const [detailInitialTab, setDetailInitialTab] = useState<'photos' | 'video'>('photos');
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [selectedGuide, setSelectedGuide] = useState<RentalGuideArticle | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    const syncHash = () => setCurrentView(viewFromHash(window.location.hash));
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  // Sync document title when Super Admin updates brand name
  useEffect(() => {
    document.title = `${brandOverrides.name} – ${BRAND.productNameVi}`;
  }, [brandOverrides.name]);

  // Sync to localStorage
  useEffect(() => {
    safeSaveJSON(STORAGE_KEYS.savedIds, savedIds);
  }, [savedIds]);

  useEffect(() => {
    safeSaveJSON(STORAGE_KEYS.demoDb, demoDb);
  }, [demoDb]);

  useEffect(() => {
    safeSaveJSON(STORAGE_KEYS.brandOverrides, brandOverrides);
  }, [brandOverrides]);

  useEffect(() => {
    safeSaveJSON(STORAGE_KEYS.compareIds, compareIds);
  }, [compareIds]);

  useEffect(() => {
    safeSaveJSON(STORAGE_KEYS.verifyOverrides, verifyOverrides);
  }, [verifyOverrides]);

  useEffect(() => {
    safeSaveJSON(STORAGE_KEYS.userListings, userListings);
  }, [userListings]);

  useEffect(() => {
    safeSaveJSON(STORAGE_KEYS.alerts, alerts);
  }, [alerts]);

  useEffect(() => {
    safeSaveJSON(STORAGE_KEYS.appointments, appointments);
  }, [appointments]);

  const showToast = useCallback((message: string, tone: 'success' | 'info' = 'success') => {
    setToast({ id: Date.now(), message, tone });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3400);
  }, []);

  const navigateTo = useCallback((view: AppView) => {
    setCurrentView(view);
    const nextHash = hashFromView(view);
    if (nextHash) {
      if (window.location.hash !== nextHash) {
        window.history.pushState(null, '', nextHash);
      }
    } else if (window.location.hash) {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openGuidePage = useCallback(() => navigateTo('guide'), [navigateTo]);

  const returnToHome = useCallback((scrollTargetId?: string) => {
    setCurrentView('home');
    if (window.location.hash) {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
    if (scrollTargetId) {
      window.setTimeout(() => {
        document.getElementById(scrollTargetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }, []);

  const scrollToListings = useCallback(() => {
    if (currentView !== 'home') {
      returnToHome('danh-sach-phong');
      return;
    }
    listingsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [currentView, returnToHome]);

  const scrollToSection = useCallback(
    (sectionId: string) => {
      if (currentView !== 'home') {
        returnToHome(sectionId);
        return;
      }
      const el = document.getElementById(sectionId);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [currentView, returnToHome]
  );

  const allListings = useMemo(
    () =>
      [...userListings, ...INITIAL_LISTINGS].map((item) =>
        Object.prototype.hasOwnProperty.call(verifyOverrides, item.id)
          ? { ...item, verified: verifyOverrides[item.id] }
          : item
      ),
    [userListings, verifyOverrides]
  );

  const comparedListings = useMemo(
    () => allListings.filter((l) => compareIds.includes(l.id)),
    [allListings, compareIds]
  );

  const filteredListings = useMemo(() => {
    const query = keyword.trim().toLowerCase();

    const filtered = allListings.filter((item) => {
      if (savedOnly && !savedIds.includes(item.id)) return false;
      if (myListingsOnly && !item.isUserPosted) return false;
      if (category !== 'all' && item.category !== category) return false;
      if (city && item.city !== city) return false;
      if (district && item.district !== district) return false;
      if (!matchesPriceRange(item.price, priceRange)) return false;
      if (verifiedOnly && !item.verified) return false;
      if (minArea > 0 && item.area < minArea) return false;
      if (
        requiredAmenities.length > 0 &&
        !requiredAmenities.every((am) => item.amenities.includes(am))
      ) {
        return false;
      }
      if (query) {
        const haystack = [
          item.title,
          item.address,
          item.district,
          item.ward,
          item.city,
          item.nearbyPlaces.join(' '),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'price-asc':
          return a.price - b.price;
        case 'price-desc':
          return b.price - a.price;
        case 'area-desc':
          return b.area - a.area;
        case 'newest':
        default:
          return a.postedHoursAgo - b.postedHoursAgo;
      }
    });
  }, [
    allListings,
    savedOnly,
    savedIds,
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

  const handleToggleSave = (id: string) => {
    setSavedIds((prev) => {
      const exists = prev.includes(id);
      if (exists) {
        showToast('Đã bỏ lưu tin khỏi danh sách yêu thích.', 'info');
        return prev.filter((item) => item !== id);
      }
      showToast('Đã lưu tin vào danh sách yêu thích.');
      return [id, ...prev];
    });
  };

  const handleCopyLink = (listing: RentalListing) => {
    const shareText = `${listing.title} — ${listing.address}, ${listing.city}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareText).catch(() => {});
    }
    showToast('Đã sao chép thông tin tin đăng để chia sẻ.');
  };

  const handleBookViewing = (data: Omit<ViewingAppointment, 'id' | 'createdAt'>) => {
    const newAppointment: ViewingAppointment = {
      ...data,
      id: `apt-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setAppointments((prev) => [newAppointment, ...prev]);
    showToast(`Đã đặt lịch xem phòng ngày ${data.date} (${data.timeSlot}).`);
  };

  const handleCreateListing = (newListing: RentalListing) => {
    setUserListings((prev) => [newListing, ...prev]);
    handleResetFilters();
    showToast('Đăng tin thành công! Tin của bạn đang hiển thị đầu danh sách.');
    setTimeout(scrollToListings, 120);
  };

  const handleDeleteListing = (id: string) => {
    setUserListings((prev) => prev.filter((item) => item.id !== id));
    setSavedIds((prev) => prev.filter((saved) => saved !== id));
    showToast('Đã xóa tin đăng của bạn.', 'info');
  };

  const handleCreateAlert = (data: Omit<AutoSearchAlert, 'id' | 'createdAt' | 'active'>) => {
    const newAlert: AutoSearchAlert = {
      ...data,
      id: `alert-${Date.now()}`,
      createdAt: new Date().toISOString(),
      active: true,
    };
    setAlerts((prev) => [newAlert, ...prev]);
    showToast('Đã kích hoạt tìm trọ tự động theo tiêu chí của bạn.');
  };

  const handleToggleAlert = (id: string) => {
    setAlerts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, active: !a.active } : a))
    );
  };

  const handleDeleteAlert = (id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
    showToast('Đã xóa tiêu chí tìm trọ tự động.', 'info');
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

  const toggleRequiredAmenity = (key: AmenityKey) => {
    setRequiredAmenities((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const handleHeaderCategory = (nextCategory: RentalCategory) => {
    setCategory(nextCategory);
    setSavedOnly(false);
    setMyListingsOnly(false);
    scrollToListings();
  };

  const handleQuickCitySelect = (cityName: string) => {
    setCity(cityName);
    setDistrict('');
    setSavedOnly(false);
    setMyListingsOnly(false);
    scrollToListings();
  };

  const activeAppointmentForSelected = selectedListing
    ? appointments.find((a) => a.listingId === selectedListing.id)
    : undefined;

  const handleGuideAction = (action: NonNullable<GuideTopic['actionType']>) => {
    switch (action) {
      case 'home-search':
        returnToHome('danh-sach-phong');
        break;
      case 'auto-finder':
        returnToHome('tim-tu-dong');
        break;
      case 'video-review':
        returnToHome('video-review');
        break;
      case 'post-listing':
        setPostModalOpen(true);
        break;
      case 'my-listings':
        setSavedOnly(false);
        setMyListingsOnly(true);
        returnToHome('danh-sach-phong');
        break;
    }
  };

  const handleToggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 5) {
        showToast('Chỉ hỗ trợ so sánh tối đa 5 phòng cùng lúc.', 'info');
        return prev;
      }
      showToast(`Đã thêm vào danh sách so sánh (${prev.length + 1}/5).`);
      return [...prev, id];
    });
  };

  // SaaS Demo DB mutations
  const handleUpdateRoomStatus = (roomId: string, status: RoomStatus) => {
    setDemoDb((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) => (r.id === roomId ? { ...r, status } : r)),
    }));
    showToast('Đã cập nhật trạng thái phòng.');
  };

  const handleConfirmRoomAvailable = (roomId: string) => {
    const today = new Date().toISOString().split('T')[0];
    setDemoDb((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) =>
        r.id === roomId ? { ...r, status: 'AVAILABLE', lastConfirmedAt: today } : r
      ),
    }));
    showToast('Đã xác nhận phòng còn trống hôm nay.');
  };

  const handleAddRoom = (room: Omit<ManagedRoom, 'id'>) => {
    setDemoDb((prev) => ({
      ...prev,
      rooms: [{ ...room, id: `rm-${Date.now()}` }, ...prev.rooms],
    }));
    showToast(`Đã thêm phòng ${room.code}.`);
  };

  const handleRecordPayment = (invoiceId: string, amount: number) => {
    setDemoDb((prev) => ({
      ...prev,
      invoices: prev.invoices.map((inv) => {
        if (inv.id !== invoiceId) return inv;
        const nextPaid = Math.min(inv.totalAmount, inv.paidAmount + amount);
        return {
          ...inv,
          paidAmount: nextPaid,
          status: nextPaid >= inv.totalAmount ? 'PAID' : 'PARTIALLY_PAID',
        };
      }),
    }));
    showToast('Đã ghi nhận thanh toán thành công (Demo).');
  };

  const handleUpdateMeterReading = (roomId: string, currElectricity: number, currWater: number) => {
    setDemoDb((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) =>
        r.id === roomId
          ? {
              ...r,
              currElectricityReading: currElectricity,
              currWaterReading: currWater,
            }
          : r
      ),
    }));
    showToast('Đã cập nhật chỉ số điện nước.');
  };

  const handleCreateTicket = (ticket: Omit<MaintenanceTicket, 'id' | 'createdAt' | 'status'>) => {
    const newTicket: MaintenanceTicket = {
      ...ticket,
      id: `tkt-${Date.now()}`,
      status: 'OPEN',
      createdAt: new Date().toISOString().split('T')[0],
    };
    setDemoDb((prev) => ({
      ...prev,
      tickets: [newTicket, ...prev.tickets],
    }));
    showToast('Đã gửi yêu cầu bảo trì tới chủ nhà.');
  };

  const handleUpdateTicketStatus = (ticketId: string, status: TicketStatus) => {
    setDemoDb((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => (t.id === ticketId ? { ...t, status } : t)),
    }));
    showToast('Đã cập nhật trạng thái bảo trì.');
  };

  const handleToggleFeatureFlag = (flag: keyof FeatureFlags) => {
    setDemoDb((prev) => ({
      ...prev,
      featureFlags: { ...prev.featureFlags, [flag]: !prev.featureFlags[flag] },
    }));
  };

  const handleToggleListingVerify = (listingId: string) => {
    const current = allListings.find((l) => l.id === listingId);
    if (!current) return;
    setVerifyOverrides((prev) => ({ ...prev, [listingId]: !current.verified }));
    showToast(!current.verified ? 'Đã cấp nhãn NESTRA Verify.' : 'Đã thu hồi nhãn xác thực.', 'info');
  };

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      brand: brandOverrides,
      savedIds,
      userListings,
      alerts,
      appointments,
      demoDb,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nestra-demo-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã tải xuống bản sao lưu JSON.');
  };

  const handleResetAllDemoData = () => {
    setDemoDb(INITIAL_DEMO_DB);
    setSavedIds([]);
    setUserListings([]);
    setAlerts([]);
    setAppointments([]);
    setCompareIds([]);
    setVerifyOverrides({});
    setBrandOverrides(DEFAULT_BRAND_OVERRIDES);
    showToast('Đã khôi phục toàn bộ dữ liệu Demo về mặc định.', 'info');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB]">
      <Header
        currentView={currentView}
        brandName={brandOverrides.name}
        onNavigate={navigateTo}
        onOpenPostModal={() => setPostModalOpen(true)}
        onResetHome={() => {
          handleResetFilters();
          returnToHome();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {currentView === 'guide' ? (
        <main className="flex-1">
          <GuideCenterPage
            onBackHome={() => {
              returnToHome();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onAction={handleGuideAction}
          />
        </main>
      ) : currentView === 'ai' ? (
        <main className="flex-1">
          <NestraAIPage
            brandName={brandOverrides.name}
            listings={allListings}
            onSelectListing={(item) => {
              setDetailInitialTab('photos');
              setSelectedListing(item);
            }}
          />
        </main>
      ) : currentView === 'host' ? (
        <main className="flex-1">
          <HostPortalPage
            brandName={brandOverrides.name}
            db={demoDb}
            onUpdateRoomStatus={handleUpdateRoomStatus}
            onConfirmRoomAvailable={handleConfirmRoomAvailable}
            onAddRoom={handleAddRoom}
            onRecordPayment={handleRecordPayment}
            onUpdateMeterReading={handleUpdateMeterReading}
            onUpdateTicketStatus={handleUpdateTicketStatus}
            onOpenAdmin={() => navigateTo('admin')}
          />
        </main>
      ) : currentView === 'tenant' ? (
        <main className="flex-1">
          <TenantPortalPage
            brandName={brandOverrides.name}
            db={demoDb}
            onPayInvoiceDemo={(id) => {
              const inv = demoDb.invoices.find((i) => i.id === id);
              if (inv) handleRecordPayment(id, inv.totalAmount - inv.paidAmount);
            }}
            onCreateTicket={handleCreateTicket}
          />
        </main>
      ) : currentView === 'admin' ? (
        <main className="flex-1">
          <AdminPortalPage
            brandOverrides={brandOverrides}
            listings={allListings}
            db={demoDb}
            onToggleFeatureFlag={handleToggleFeatureFlag}
            onToggleListingVerify={handleToggleListingVerify}
            onSaveBrandOverrides={(next) => {
              setBrandOverrides(next);
              showToast('Đã cập nhật cấu hình thương hiệu.');
            }}
            onResetBrandOverrides={() => {
              setBrandOverrides(DEFAULT_BRAND_OVERRIDES);
              showToast('Đã khôi phục thương hiệu NESTRA mặc định.', 'info');
            }}
            onResetAllDemoData={handleResetAllDemoData}
            onExportBackup={handleExportBackup}
          />
        </main>
      ) : (
      <main className="flex-1">
        {/* Section 1: Hero & Integrated Search */}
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

        {/* Section 2: Featured Listings Grid with Interactive Filter Toolbar */}
        <section
          ref={listingsRef}
          id="danh-sach-phong"
          className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 md:py-16 scroll-mt-16"
        >
          {/* Section Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
                {myListingsOnly
                  ? 'Tin đã đăng của bạn'
                  : savedOnly
                  ? 'Phòng đã lưu yêu thích'
                  : city
                  ? `Cho thuê tại ${city}`
                  : 'Tin cho thuê mới nhất'}
              </h2>
              <p className="mt-1 text-sm text-[#64748B] tabular-nums">
                Hiển thị {filteredListings.length} tin phù hợp
                {district ? ` · ${district}` : ''}
                {verifiedOnly ? ' · Đã xác thực' : ''}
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
                  savedOnly
                    ? 'border-[#F25C05] bg-[#FFF3EC] text-[#D44E00]'
                    : 'border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]'
                }`}
              >
                <Heart className={`w-4 h-4 ${savedOnly ? 'fill-[#F25C05] text-[#F25C05]' : ''}`} />
                <span className="tabular-nums">Đã lưu ({savedIds.length})</span>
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
                className="h-10 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm font-medium text-[#334155] focus:outline-none focus:border-[#0057C2] cursor-pointer"
              >
                <option value="newest">Mới nhất</option>
                <option value="price-asc">Giá thấp đến cao</option>
                <option value="price-desc">Giá cao đến thấp</option>
                <option value="area-desc">Diện tích lớn nhất</option>
              </select>
            </div>
          </div>

          {/* Segmented Category Filter Row */}
          <div className="flex items-center justify-between gap-4 flex-wrap pb-5 mb-6 border-b border-[#E2E8F0]">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {CATEGORY_TABS.map((tab) => {
                const active = category === tab && !savedOnly && !myListingsOnly;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setCategory(tab);
                      setSavedOnly(false);
                      setMyListingsOnly(false);
                    }}
                    className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#0057C2] text-white'
                        : 'bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] hover:border-[#CBD5E1]'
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
                className="text-sm font-medium text-[#0057C2] hover:text-[#004299] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Xóa bộ lọc
              </button>
            )}
          </div>

          {/* Expandable Advanced Filter Panel */}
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
                    className="h-9 px-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-sm font-medium text-[#0F172A] cursor-pointer"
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
                <div className="text-xs font-medium text-[#64748B] mb-2.5">
                  Tiện ích mong muốn
                </div>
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
                            : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1]'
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

          {/* Listings 3-column grid or clean empty state */}
          {filteredListings.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredListings.map((listing) => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  isSaved={savedIds.includes(listing.id)}
                  isCompared={compareIds.includes(listing.id)}
                  onToggleSave={handleToggleSave}
                  onToggleCompare={handleToggleCompare}
                  onSelect={(item) => {
                    setDetailInitialTab('photos');
                    setSelectedListing(item);
                  }}
                />
              ))}
            </div>
          ) : (
            <div className="py-16 px-6 bg-white border border-[#E2E8F0] rounded-2xl text-center">
              <h3 className="font-display text-lg font-semibold text-[#0F172A]">
                Chưa tìm thấy phòng phù hợp với bộ lọc hiện tại
              </h3>
              <p className="mt-2 text-sm text-[#64748B] max-w-md mx-auto">
                Hãy thử mở rộng khoảng giá, chọn khu vực lân cận hoặc thiết lập tính năng Tìm trọ tự động để nhận thông báo ngay khi có phòng mới.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="h-10 px-5 rounded-lg bg-[#0057C2] hover:bg-[#004299] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  Xem tất cả phòng
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('tim-tu-dong')}
                  className="h-10 px-5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#334155] text-sm font-medium transition-colors cursor-pointer"
                >
                  Tạo tìm trọ tự động
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Section 3: Video Review thực tế & Khám phá theo tỉnh thành */}
        <VideoReviewSection
          listings={allListings}
          onOpenVideo={(item) => {
            setDetailInitialTab('video');
            setSelectedListing(item);
          }}
          onSelectCity={handleQuickCitySelect}
        />

        {/* Section 4: Tìm trọ tự động & Dành cho chủ trọ */}
        <AutoFinderSection
          listings={allListings}
          alerts={alerts}
          userListingCount={userListings.length}
          onCreateAlert={handleCreateAlert}
          onDeleteAlert={handleDeleteAlert}
          onToggleAlert={handleToggleAlert}
          onApplyAlertFilter={handleApplyAlertFilter}
          onOpenPostModal={() => setPostModalOpen(true)}
          onViewMyListings={() => {
            setSavedOnly(false);
            setMyListingsOnly(true);
            scrollToListings();
          }}
        />

        {/* Section 5: Kinh nghiệm thuê trọ (Clean 3-column editorial strip) */}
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
                    <ArrowRight
                      className="w-4 h-4 transition-transform group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </span>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>
      )}

      {/* Clean Footer */}
      <footer className="bg-[#0F172A] text-white/80">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <BrandLogo variant="dark" label={brandOverrides.name} />
            <p className="mt-3 text-sm text-white/70 leading-relaxed">
              {brandOverrides.taglineVi}
            </p>
            <p className="mt-1 text-xs text-white/50">
              {brandOverrides.taglineEn}
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Hệ sinh thái</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('home')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {brandOverrides.name} Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('ai')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {brandOverrides.name} AI
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('host')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {brandOverrides.name} Host
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('tenant')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {brandOverrides.name} Living
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Khu vực nổi bật</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => handleQuickCitySelect('TP. Hồ Chí Minh')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  TP. Hồ Chí Minh
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleQuickCitySelect('Hà Nội')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Hà Nội
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleQuickCitySelect('Đà Nẵng')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Đà Nẵng
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleQuickCitySelect('Thừa Thiên Huế')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Thừa Thiên Huế
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Hỗ trợ & Quản trị</h3>
            <ul className="space-y-2.5 text-sm">
              <li className="flex items-center gap-2 tabular-nums">
                <Phone className="w-4 h-4 text-[#F25C05] shrink-0" aria-hidden="true" />
                <span>{brandOverrides.hotline}</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#F25C05] shrink-0" aria-hidden="true" />
                <span>{brandOverrides.supportEmail}</span>
              </li>
              <li className="pt-1">
                <button
                  type="button"
                  onClick={openGuidePage}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Trung tâm hướng dẫn
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('admin')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Quản trị hệ thống
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setPostModalOpen(true)}
                  className="text-sm font-semibold text-[#FDBA74] hover:text-white transition-colors cursor-pointer"
                >
                  Đăng tin cho thuê ngay
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-white/60">
            <span>© 2026 {brandOverrides.name}. {BRAND.productNameVi}.</span>
            <span>TP. HCM · Hà Nội · Đà Nẵng · Huế</span>
          </div>
        </div>
      </footer>

      {/* Floating Compare Bar (visible only when ≥1 room queued) */}
      {compareIds.length > 0 && currentView === 'home' && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 bg-[#0B2545] text-white px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-4 text-sm">
          <span className="tabular-nums whitespace-nowrap">
            So sánh <strong>{compareIds.length}</strong>/5 phòng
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
            onClick={() => setCompareIds([])}
            className="text-xs text-white/75 hover:text-white cursor-pointer whitespace-nowrap"
          >
            Xóa
          </button>
        </div>
      )}

      <CompareModal
        listings={comparedListings}
        isOpen={compareModalOpen}
        onClose={() => setCompareModalOpen(false)}
        onRemove={(id) => setCompareIds((prev) => prev.filter((item) => item !== id))}
        onSelectListing={(item) => {
          setDetailInitialTab('photos');
          setSelectedListing(item);
        }}
      />

      {/* Modals & Toasts */}
      <ListingDetailModal
        listing={selectedListing}
        isSaved={selectedListing ? savedIds.includes(selectedListing.id) : false}
        initialTab={detailInitialTab}
        existingAppointment={activeAppointmentForSelected}
        onClose={() => setSelectedListing(null)}
        onToggleSave={handleToggleSave}
        onCopyLink={handleCopyLink}
        onBookViewing={handleBookViewing}
        onDeleteListing={handleDeleteListing}
      />

      <PostListingModal
        isOpen={postModalOpen}
        onClose={() => setPostModalOpen(false)}
        onCreateListing={handleCreateListing}
      />

      <GuideModal
        article={selectedGuide}
        onClose={() => setSelectedGuide(null)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
