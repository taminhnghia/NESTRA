import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ArrowLeft,
  Calendar,
  Check,
  Flag,
  Heart,
  MapPin,
  Maximize2,
  MessageSquare,
  Phone,
  Play,
  Route,
  Scale,
  Share2,
  ShieldCheck,
  Star,
  Video,
  Handshake,
  Building2,
  X,
} from 'lucide-react';
import type { MarketplaceListingView, ReviewRatings, Room } from '../types/domain';
import { getPropertyTypeMeta, REPORT_REASON_META } from '../types/v14';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { formatPostedLabel, getAmenityLabel, getCategoryLabel, getCityLabel } from '../i18n/labels';
import {
  formatCurrencyLocalized,
  formatDistanceLocalized,
  formatMonthlyRentLocalized,
  getLocalizedDistrict,
  getLocalizedLandmarkName,
  getLocalizedListingDescription,
  getLocalizedListingTitle,
  translateCostLineLabel,
  translateSystemText,
} from '../i18n/content';
import { calculateRoomTrueCost } from '../services/costCalculatorService';
import { haversineDistanceKm } from '../services/locationService';
import { canBookRoomForViewing } from '../services/availabilityService';
import { getVietnamDateString } from '../utils/vietnamTime';
import { checkReviewEligibility, computeListingReviewSummary } from '../services/reviewService';
import { evaluateListingQuality } from '../services/listingQualityService';
import { ListingCard } from './ListingCard';
import { CategorySpecsSection } from './CategorySpecsSection';

const TIME_SLOTS = ['09:00 – 10:30', '10:30 – 12:00', '14:00 – 15:30', '16:00 – 17:30', '18:00 – 19:30'];

interface PropertyDetailPageProps {
  listing: MarketplaceListingView;
  onBack: () => void;
  onSelectListing: (listing: MarketplaceListingView) => void;
  onOpenLandlord: (slug: string) => void;
  onOpenBuilding?: (slug: string) => void;
  onOpenBroker?: (slug: string) => void;
  onOpenTourPlanner: () => void;
  onNavigatePath?: (path: string) => void;
}

export function PropertyDetailPage({
  listing,
  onBack,
  onSelectListing,
  onOpenLandlord,
  onOpenBuilding,
  onOpenBroker,
  onOpenTourPlanner,
  onNavigatePath,
}: PropertyDetailPageProps) {
  const { lang, tr } = useLanguage();
  const {
    db,
    currentUser,
    landmarks,
    costProfile,
    setCostProfile,
    marketplaceListings,
    toggleSaveListing,
    toggleCompareListing,
    bookViewing,
    addTourStop,
    submitVerifiedReview,
    replyToReview,
    reportReviewById,
    askQuestion,
    answerQuestion,
    reportListing,
    startListingChat,
    recordListingViewed,
    showToast,
  } = useAppStore();

  const unitRooms: Room[] = useMemo(() => {
    const ids = listing.unitRoomIds && listing.unitRoomIds.length > 0 ? listing.unitRoomIds : [listing.roomId];
    return db.rooms.filter((r) => ids.includes(r.id));
  }, [db.rooms, listing.unitRoomIds, listing.roomId]);

  const [selectedRoomId, setSelectedRoomId] = useState(listing.roomId);
  const activeRoom = unitRooms.find((r) => r.id === selectedRoomId) || listing.room;
  const roomBeds = useMemo(
    () => (db.beds || []).filter((b) => b.roomId === activeRoom.id),
    [db.beds, activeRoom.id]
  );
  const [selectedBedId, setSelectedBedId] = useState<string>('');
  const activeBuilding = useMemo(
    () => db.buildings.find((b) => b.id === listing.buildingId),
    [db.buildings, listing.buildingId]
  );
  const authorizedBroker = useMemo(() => {
    const activeAssign = (db.brokerAssignments || []).find(
      (a) =>
        a.active &&
        a.buildingId === listing.buildingId &&
        (!a.roomIds || a.roomIds.length === 0 || a.roomIds.includes(activeRoom.id))
    );
    if (!activeAssign?.brokerId) return undefined;
    return (db.brokerProfiles || []).find((b) => b.id === activeAssign.brokerId && b.status === 'ACTIVE');
  }, [db.brokerAssignments, db.brokerProfiles, listing.buildingId, activeRoom.id]);

  const [activePhoto, setActivePhoto] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'photos' | 'video'>('photos');

  const tomorrow = useMemo(() => getVietnamDateString(new Date(Date.now() + 86_400_000).toISOString()), []);
  const [visitDate, setVisitDate] = useState(tomorrow);
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[0]);
  const [visitorName, setVisitorName] = useState(currentUser.role === 'guest' ? '' : currentUser.fullName);
  const [visitorPhone, setVisitorPhone] = useState(currentUser.role === 'guest' ? '' : currentUser.phone);
  const [visitNote, setVisitNote] = useState('');
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [showBookingModal, setShowBookingModal] = useState(false);

  const [reviewText, setReviewText] = useState('');
  const [reviewOverall, setReviewOverall] = useState(5);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [replyTextMap, setReplyTextMap] = useState<Record<string, string>>({});

  const [qaText, setQaText] = useState('');
  const [qaAnswerMap, setQaAnswerMap] = useState<Record<string, string>>({});

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState(REPORT_REASON_META[2].vi);
  const [reportDetail, setReportDetail] = useState('');

  const miniMapRef = useRef<HTMLDivElement | null>(null);
  const leafletRef = useRef<L.Map | null>(null);

  const localizedTitle = getLocalizedListingTitle(listing.id, listing.title, lang);
  const localizedDesc = getLocalizedListingDescription(listing.id, listing.description, lang);

  useEffect(() => {
    setSelectedRoomId(listing.roomId);
    setSelectedBedId('');
    setActivePhoto(0);
    recordListingViewed(listing.id, listing.roomId);
  }, [listing.id, listing.roomId, recordListingViewed]);

  useEffect(() => {
    if (!miniMapRef.current || typeof listing.latitude !== 'number' || typeof listing.longitude !== 'number') return;
    if (leafletRef.current) {
      leafletRef.current.remove();
      leafletRef.current = null;
    }
    const map = L.map(miniMapRef.current, {
      center: [listing.latitude, listing.longitude],
      zoom: 14,
      scrollWheelZoom: false,
    });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
      crossOrigin: true,
    }).addTo(map);
    const pin = L.divIcon({
      className: 'nestra-price-marker',
      html: `<div class="nestra-price-pill is-active">${activeRoom.code}</div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 12],
    });
    L.marker([listing.latitude, listing.longitude], { icon: pin }).addTo(map);
    leafletRef.current = map;

    window.requestAnimationFrame(() => map.invalidateSize());
    window.setTimeout(() => map.invalidateSize(), 250);
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(miniMapRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      leafletRef.current = null;
    };
  }, [listing.latitude, listing.longitude, activeRoom.code]);

  const isSaved = db.savedListingIds.includes(listing.id);
  const isCompared = db.compareListingIds.includes(listing.id);

  const trueCost = useMemo(() => calculateRoomTrueCost(activeRoom, costProfile), [activeRoom, costProfile]);
  const dbListing = useMemo(() => db.listings.find((l) => l.id === listing.id), [db.listings, listing.id]);
  const qualityReport = useMemo(
    () => (dbListing ? evaluateListingQuality(dbListing, activeRoom, activeBuilding) : null),
    [dbListing, activeRoom, activeBuilding]
  );
  const bookingEligibility = useMemo(
    () =>
      dbListing
        ? canBookRoomForViewing(activeRoom, dbListing, visitDate, {
            allowPreviewOccupied: db.bookingPolicy?.allowPreviewOccupied,
            allowBackupReserved: db.bookingPolicy?.allowBackupReserved,
            staleHideHours: db.availabilityPolicy?.staleHideHours,
          })
        : { allowed: false, error: tr('Không tìm thấy tin đăng liên kết.', 'Linked listing not found.') },
    [activeRoom, dbListing, visitDate, db.bookingPolicy, db.availabilityPolicy, tr]
  );

  const nearbyLandmarks = useMemo(() => {
    if (typeof listing.latitude !== 'number' || typeof listing.longitude !== 'number') return [];
    return landmarks
      .map((lm) => ({
        lm,
        dist: haversineDistanceKm(listing.latitude, listing.longitude, lm.latitude, lm.longitude),
      }))
      .filter((x): x is { lm: typeof x.lm; dist: number } => x.dist !== null)
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 5);
  }, [landmarks, listing.latitude, listing.longitude]);

  const reviewSummary = useMemo(() => computeListingReviewSummary(db, listing.id), [db, listing.id]);
  const reviewEligibility = useMemo(
    () => checkReviewEligibility(db, currentUser, listing.id, activeRoom.id),
    [db, currentUser, listing.id, activeRoom.id]
  );
  const qaItems = useMemo(() => (db.qaItems || []).filter((q) => q.listingId === listing.id), [db.qaItems, listing.id]);

  const similarListings = useMemo(
    () =>
      marketplaceListings
        .filter((item) => item.id !== listing.id && (item.city === listing.city || item.category === listing.category))
        .slice(0, 3),
    [marketplaceListings, listing.id, listing.city, listing.category]
  );

  const handleBook = (e: React.FormEvent) => {
    e.preventDefault();
    setBookingError(null);
    const res = bookViewing({
      listingId: listing.id,
      roomId: activeRoom.id,
      visitorName,
      visitorPhone,
      date: visitDate,
      timeSlot,
      note: visitNote,
    });
    if (!res.ok) {
      setBookingError(res.error || tr('Không thể đặt lịch.', 'Could not schedule viewing.'));
      return;
    }
    setVisitNote('');
    setShowBookingModal(false);
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast(tr('Đã sao chép đường dẫn phòng.', 'Listing link copied.'));
    } catch {
      showToast(
        tr('Không thể sao chép tự động, hãy sao chép URL trên thanh địa chỉ.', 'Could not copy automatically. Please copy the URL from the address bar.'),
        'info'
      );
    }
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError(null);
    const ratings: ReviewRatings = {
      accuracy: reviewOverall,
      quality: reviewOverall,
      costTransparency: reviewOverall,
      location: reviewOverall,
      amenities: reviewOverall,
      hostResponse: reviewOverall,
      maintenance: reviewOverall,
      overall: reviewOverall,
    };
    const res = submitVerifiedReview({
      listingId: listing.id,
      roomId: activeRoom.id,
      ratings,
      comment: reviewText,
    });
    if (!res.ok) setReviewError(res.error || tr('Không thể gửi đánh giá.', 'Could not submit review.'));
    else setReviewText('');
  };

  const renderBookingForm = () => (
    <form onSubmit={handleBook} className="space-y-3">
      {!bookingEligibility.allowed && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          {translateSystemText(bookingEligibility.error, lang)}
        </div>
      )}
      {bookingEligibility.allowed && bookingEligibility.warning && (
        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
          {translateSystemText(bookingEligibility.warning, lang)}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs font-medium text-[#475569] space-y-1">
          <span>{tr('Ngày xem', 'Visit date')}</span>
          <input
            type="date"
            required
            min={getVietnamDateString()}
            value={visitDate}
            onChange={(e) => setVisitDate(e.target.value)}
            className="w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] text-xs text-[#0F172A]"
          />
        </label>
        <label className="text-xs font-medium text-[#475569] space-y-1">
          <span>{tr('Khung giờ', 'Time slot')}</span>
          <select
            value={timeSlot}
            onChange={(e) => setTimeSlot(e.target.value)}
            className="w-full h-9 px-2 rounded-lg border border-[#E2E8F0] text-xs text-[#0F172A]"
          >
            {TIME_SLOTS.map((slot) => (
              <option key={slot} value={slot}>
                {slot}
              </option>
            ))}
          </select>
        </label>
      </div>
      <input
        type="text"
        required
        value={visitorName}
        onChange={(e) => setVisitorName(e.target.value)}
        placeholder={tr('Họ và tên của bạn', 'Your full name')}
        className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs"
      />
      <input
        type="tel"
        required
        value={visitorPhone}
        onChange={(e) => setVisitorPhone(e.target.value)}
        placeholder={tr('Số điện thoại liên hệ', 'Contact phone number')}
        className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs"
      />
      <input
        type="text"
        value={visitNote}
        onChange={(e) => setVisitNote(e.target.value)}
        placeholder={tr('Ghi chú (tùy chọn)', 'Note (optional)')}
        className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs"
      />
      {bookingError && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 p-2 rounded-lg">
          {translateSystemText(bookingError, lang)}
        </div>
      )}
      <button
        type="submit"
        disabled={!bookingEligibility.allowed}
        className="w-full h-11 rounded-xl bg-[#00A982] hover:bg-[#007F64] disabled:bg-[#CBD5E1] text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed transition-colors"
      >
        <Calendar className="w-4 h-4" />
        {tr('Đặt lịch xem phòng', 'Schedule a viewing')}
      </button>
    </form>
  );

  return (
    <div className="bg-[#F5F7FA] min-h-screen pb-24 lg:pb-12">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Breadcrumb & actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#64748B]">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 font-semibold text-[#102A43] hover:text-[#007F64] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              {tr('Quay lại', 'Back')}
            </button>
            <span>/</span>
            <span>{getCityLabel(listing.city, lang)}</span>
            <span>/</span>
            <span>{getLocalizedDistrict(listing.district, lang)}</span>
            <span>/</span>
            <span className="text-[#0F172A] font-medium truncate max-w-[240px]">{localizedTitle}</span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => toggleSaveListing(listing.id)}
              className="h-8 px-3 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#00A982] inline-flex items-center gap-1.5 text-[#102A43] font-medium cursor-pointer"
            >
              <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-[#FF6846] text-[#FF6846]' : ''}`} />
              {isSaved ? tr('Đã lưu', 'Saved') : tr('Lưu', 'Save')}
            </button>
            <button
              type="button"
              onClick={() => toggleCompareListing(listing.id)}
              className={`h-8 px-3 rounded-lg border inline-flex items-center gap-1.5 font-medium cursor-pointer ${
                isCompared ? 'bg-[#E5F8F2] border-[#00A982] text-[#007F64]' : 'bg-white border-[#E2E8F0] text-[#102A43]'
              }`}
            >
              <Scale className="w-3.5 h-3.5" />
              {tr('So sánh', 'Compare')}
            </button>
            <button
              type="button"
              onClick={() => {
                addTourStop(listing.id, activeRoom.id);
              }}
              className="h-8 px-3 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#00A982] inline-flex items-center gap-1.5 text-[#102A43] font-medium cursor-pointer"
            >
              <Route className="w-3.5 h-3.5 text-[#00A982]" />
              {tr('Thêm hành trình', 'Add to tour')}
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="h-8 px-3 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#00A982] inline-flex items-center gap-1.5 text-[#102A43] font-medium cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              {tr('Chia sẻ', 'Share')}
            </button>
          </div>
        </div>

        {/* Gallery */}
        <div className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden">
          {listing.hasVideoReview && (
            <div className="px-4 pt-3 flex items-center gap-2 border-b border-[#F1F5F9]">
              <button
                type="button"
                onClick={() => setActiveTab('photos')}
                className={`px-3 py-2 text-xs font-semibold border-b-2 cursor-pointer ${
                  activeTab === 'photos' ? 'border-[#00A982] text-[#007F64]' : 'border-transparent text-[#64748B]'
                }`}
              >
                {tr('Hình ảnh', 'Photos')} ({listing.images.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('video')}
                className={`px-3 py-2 text-xs font-semibold border-b-2 inline-flex items-center gap-1 cursor-pointer ${
                  activeTab === 'video' ? 'border-[#FF6846] text-[#FF6846]' : 'border-transparent text-[#64748B]'
                }`}
              >
                <Play className="w-3 h-3" />
                {tr('Video thực tế', 'Video walkthrough')} ({listing.videoDuration || tr('Đoạn ngắn', 'Clip')})
              </button>
            </div>
          )}

          {activeTab === 'photos' ? (
            <div className="relative aspect-[16/9] max-h-[460px] w-full bg-[#EDF2F7]">
              <img
                src={listing.images[activePhoto] || listing.images[0]}
                alt={localizedTitle}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label={tr('Phóng to ảnh', 'Expand photo')}
                className="absolute bottom-3 right-3 h-9 px-3 rounded-lg bg-black/60 hover:bg-black/80 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                {tr('Xem toàn màn hình', 'Fullscreen')}
              </button>
              {listing.images.length > 1 && (
                <div className="absolute bottom-3 left-3 flex gap-1.5">
                  {listing.images.map((img, i) => (
                    <button
                      key={`${img}-${i}`}
                      type="button"
                      onClick={() => setActivePhoto(i)}
                      className={`w-12 h-9 rounded overflow-hidden border-2 cursor-pointer ${
                        i === activePhoto ? 'border-[#00A982]' : 'border-white/70 opacity-80'
                      }`}
                    >
                      <img src={img} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="p-6 bg-[#102A43] text-white space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Play className="w-5 h-5 text-[#FF6846]" />
                {tr(
                  `Video đánh giá thực tế (${listing.videoDuration || 'Chưa gắn luồng video'}) — Bản mẫu`,
                  `Real video walkthrough (${listing.videoDuration || 'No stream attached'}) — Demo`
                )}
              </div>
              <p className="text-xs text-white/80">
                {tr(
                  'Chế độ thử nghiệm mô phỏng mục lục video thực tế; khi kết nối lưu trữ đám mây ở bản chính thức, video gốc sẽ phát trực tiếp tại đây.',
                  'Demo mode previews the chapter timeline; once cloud video storage is connected in production, the original walkthrough will stream directly here.'
                )}
              </p>
              {listing.videoChapters && listing.videoChapters.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {listing.videoChapters.map((ch) => (
                    <div key={ch.time} className="bg-white/10 rounded-lg px-3 py-2 text-xs flex items-center justify-between">
                      <span>{ch.label}</span>
                      <span className="tabular-nums text-[#E5F8F2]">{ch.time}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Main 2-column content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Content */}
          <div className="lg:col-span-8 space-y-6">
            {/* Title & Summary */}
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {listing.verified && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#E5F8F2] text-[#007F64] font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {tr('Đã xác thực NESTRA', 'Verified by NESTRA')}
                  </span>
                )}
                <span className="px-2.5 py-1 rounded-md bg-[#F5F7FA] text-[#102A43] font-medium">
                  {(() => {
                    const meta = getPropertyTypeMeta(activeRoom.propertyType || listing.propertyType);
                    return meta ? (lang === 'en' ? meta.labelEn : meta.labelVi) : getCategoryLabel(listing.category, lang);
                  })()}
                </span>
                {activeRoom.leaseMode === 'PER_BED' && (
                  <span className="px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 font-medium">
                    {tr('Cho thuê theo giường', 'Per-bed lease')}
                  </span>
                )}
                {activeRoom.status !== 'AVAILABLE' && activeRoom.status !== 'AVAILABLE_SOON' && (
                  <span className="px-2.5 py-1 rounded-md bg-amber-100 text-amber-800 font-semibold">
                    {tr('Tạm hết phòng — xem phòng tương tự bên dưới', 'Currently unavailable — see similar homes below')}
                  </span>
                )}
                <span className="text-[#64748B]">
                  {tr('Cập nhật', 'Updated')}: {formatPostedLabel(listing.postedLabel, lang)}
                </span>
                {reviewSummary && (
                  <span className="inline-flex items-center gap-1 font-semibold text-[#102A43] tabular-nums">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    {reviewSummary.averageOverall}/5 ({reviewSummary.count} {tr('đánh giá xác thực', 'verified reviews')})
                  </span>
                )}
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43] tracking-tight leading-tight">
                {localizedTitle}
              </h1>

              <div className="flex items-start gap-2 text-sm text-[#475569]">
                <MapPin className="w-4 h-4 text-[#00A982] shrink-0 mt-0.5" />
                <span>
                  {listing.address}, {translateSystemText(listing.ward, lang)}, {getLocalizedDistrict(listing.district, lang)}, {getCityLabel(listing.city, lang)}
                </span>
              </div>

              {/* Multi-unit room selector */}
              {unitRooms.length > 1 && (
                <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
                  <div className="text-xs font-semibold text-[#102A43]">
                    {tr(
                      `Chọn phòng cụ thể trong tòa nhà (${unitRooms.length} phòng):`,
                      `Select a specific unit in this building (${unitRooms.length} units):`
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {unitRooms.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setSelectedRoomId(r.id)}
                        className={`px-3 py-2 rounded-xl border text-xs text-left cursor-pointer ${
                          r.id === activeRoom.id
                            ? 'bg-[#E5F8F2] border-[#00A982] text-[#007F64] font-semibold'
                            : 'bg-white border-[#E2E8F0] text-[#334155]'
                        }`}
                      >
                        <div>
                          {tr('Phòng', 'Unit')} {r.code} · {r.area} m²
                        </div>
                        <div className="tabular-nums">{formatMonthlyRentLocalized(r.baseRent, lang)}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Bed selector when room is PER_BED */}
              {activeRoom.leaseMode === 'PER_BED' && roomBeds.length > 0 && (
                <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
                  <div className="text-xs font-semibold text-[#102A43]">
                    {tr('Chọn đúng giường trong phòng ở ghép:', 'Select a specific bed:')}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {roomBeds.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        disabled={b.status !== 'AVAILABLE'}
                        onClick={() => setSelectedBedId(b.id)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer disabled:opacity-40 ${
                          selectedBedId === b.id
                            ? 'bg-blue-50 border-blue-500 text-blue-800'
                            : 'bg-white border-[#E2E8F0] text-[#334155]'
                        }`}
                      >
                        {b.code} • {b.status === 'AVAILABLE' ? tr('Còn trống', 'Available') : b.status}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Specs grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-[#E2E8F0] text-sm">
                <div className="bg-[#F5F7FA] rounded-xl p-3">
                  <div className="text-[11px] text-[#64748B]">{tr('Diện tích', 'Area')}</div>
                  <div className="font-bold text-[#102A43] tabular-nums">{activeRoom.area} m²</div>
                </div>
                <div className="bg-[#F5F7FA] rounded-xl p-3">
                  <div className="text-[11px] text-[#64748B]">{tr('Tiền đặt cọc', 'Deposit')}</div>
                  <div className="font-bold text-[#102A43] tabular-nums">
                    {formatCurrencyLocalized(activeRoom.depositAmount, lang)}
                  </div>
                </div>
                <div className="bg-[#F5F7FA] rounded-xl p-3">
                  <div className="text-[11px] text-[#64748B]">{tr('Sức chứa', 'Capacity')}</div>
                  <div className="font-bold text-[#102A43] tabular-nums">
                    {tr(`Tối đa ${activeRoom.maxOccupants} người`, `Max ${activeRoom.maxOccupants} occupants`)}
                  </div>
                </div>
                <div className="bg-[#F5F7FA] rounded-xl p-3">
                  <div className="text-[11px] text-[#64748B]">{tr('Thời hạn tối thiểu', 'Min lease')}</div>
                  <div className="font-bold text-[#102A43] tabular-nums">
                    {activeRoom.minimumRentalTermMonths || 6} {tr('tháng', 'months')}
                  </div>
                </div>
              </div>

              <CategorySpecsSection
                listing={listing}
                room={activeRoom}
                building={activeBuilding}
                beds={roomBeds}
                sameBuildingRoomCount={
                  activeBuilding ? db.rooms.filter((r) => r.buildingId === activeBuilding.id).length : 1
                }
              />

              <p className="text-sm text-[#334155] leading-relaxed whitespace-pre-line">{localizedDesc}</p>
            </section>

            {/* True Cost Calculator */}
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#102A43]">
                    {tr('Máy tính chi phí thực tế hàng tháng', 'Monthly true cost calculator')}
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    {tr(
                      'Các khoản chưa rõ đơn giá luôn được đánh dấu “Chưa rõ”, tuyệt đối không tự tính là 0 đ.',
                      'Fees without a confirmed rate are always marked “Unknown” — never silently counted as 0.'
                    )}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#F5F7FA] p-3 rounded-xl text-xs">
                <label className="space-y-1">
                  <span className="text-[#64748B]">{tr('Số người ở', 'Occupants')}</span>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={costProfile.occupants}
                    onChange={(e) => setCostProfile({ ...costProfile, occupants: Math.max(1, Number(e.target.value)) })}
                    className="w-full h-8 px-2 rounded border border-[#E2E8F0] bg-white tabular-nums"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[#64748B]">{tr('Số xe máy', 'Motorbikes')}</span>
                  <input
                    type="number"
                    min={0}
                    max={5}
                    value={costProfile.motorbikes}
                    onChange={(e) => setCostProfile({ ...costProfile, motorbikes: Math.max(0, Number(e.target.value)) })}
                    className="w-full h-8 px-2 rounded border border-[#E2E8F0] bg-white tabular-nums"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[#64748B]">{tr('Điện (kWh/th)', 'Electricity (kWh/mo)')}</span>
                  <input
                    type="number"
                    min={0}
                    step={10}
                    value={costProfile.electricityKwh}
                    onChange={(e) => setCostProfile({ ...costProfile, electricityKwh: Math.max(0, Number(e.target.value)) })}
                    className="w-full h-8 px-2 rounded border border-[#E2E8F0] bg-white tabular-nums"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[#64748B]">{tr('Nước (m³/th)', 'Water (m³/mo)')}</span>
                  <input
                    type="number"
                    min={0}
                    value={costProfile.waterM3}
                    onChange={(e) => setCostProfile({ ...costProfile, waterM3: Math.max(0, Number(e.target.value)) })}
                    className="w-full h-8 px-2 rounded border border-[#E2E8F0] bg-white tabular-nums"
                  />
                </label>
              </div>

              <div className="divide-y divide-[#F1F5F9] text-sm">
                {trueCost.lines.map((line) => (
                  <div key={line.key} className="py-2.5 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-medium text-[#0F172A]">{translateCostLineLabel(line.key, line.label, lang)}</div>
                      <div className="text-[11px] text-[#64748B]">{translateSystemText(line.note, lang)}</div>
                    </div>
                    <div className="tabular-nums font-semibold text-right">
                      {line.amount === null ? (
                        <span className="text-amber-700 text-xs">
                          {tr('Chưa rõ — cần hỏi chủ nhà', 'Unknown — confirm with host')}
                        </span>
                      ) : (
                        <span className="text-[#102A43]">{formatCurrencyLocalized(line.amount, lang)}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-xl bg-[#E5F8F2] border border-[#00A982]/25 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <div>
                  <div className="text-xs text-[#007F64]">{tr('Tổng ước tính/tháng', 'Est. total / month')}</div>
                  <div className="text-lg font-extrabold text-[#102A43] tabular-nums">
                    {formatCurrencyLocalized(trueCost.monthlyEstimatedTotal, lang)}
                    {trueCost.hasIncompleteInfo && '*'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#007F64]">
                    {tr(`Mỗi người (${costProfile.occupants} người)`, `Per person (${costProfile.occupants})`)}
                  </div>
                  <div className="text-lg font-extrabold text-[#102A43] tabular-nums">
                    {formatCurrencyLocalized(trueCost.costPerPerson, lang)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#007F64]">{tr('Cần chuẩn bị khi vào ở', 'Move-in upfront cost')}</div>
                  <div className="text-lg font-extrabold text-[#102A43] tabular-nums">
                    {formatCurrencyLocalized(trueCost.initialMoveInCost, lang)}
                  </div>
                  <div className="text-[11px] text-[#475569]">
                    {tr('Gồm tháng đầu + cọc hoàn lại', 'Includes first month + refundable deposit')}
                  </div>
                </div>
              </div>
              {trueCost.hasIncompleteInfo && (
                <p className="text-xs text-amber-800">
                  * {tr('Chưa bao gồm khoản chưa rõ', 'Excludes unknown fee(s)')}:{' '}
                  {trueCost.unknownFeeLabels.map((lbl) => translateSystemText(lbl, lang)).join(', ')}.
                </p>
              )}
            </section>

            {/* Amenities & House Rules */}
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#102A43]">
                {tr('Tiện nghi & Nội quy', 'Amenities & house rules')}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-sm">
                {activeRoom.amenities.map((a) => (
                  <div key={a} className="flex items-center gap-2 text-[#334155]">
                    <Check className="w-4 h-4 text-[#00A982] shrink-0" />
                    <span>{getAmenityLabel(a, lang)}</span>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-[#F1F5F9] text-xs">
                <div className="p-2.5 rounded-lg bg-[#F5F7FA]">
                  {tr('Thú cưng', 'Pets')}:{' '}
                  <strong>{activeRoom.petAllowed ? tr('Cho phép', 'Allowed') : tr('Chưa hỗ trợ', 'Not allowed')}</strong>
                </div>
                <div className="p-2.5 rounded-lg bg-[#F5F7FA]">
                  {tr('Nấu ăn', 'Cooking')}:{' '}
                  <strong>{activeRoom.cookingAllowed !== false ? tr('Có', 'Allowed') : tr('Hạn chế', 'Limited')}</strong>
                </div>
                <div className="p-2.5 rounded-lg bg-[#F5F7FA]">
                  {tr('Phòng tắm riêng', 'Private bath')}:{' '}
                  <strong>{activeRoom.privateBathroom !== false ? tr('Có', 'Yes') : tr('Dùng chung', 'Shared')}</strong>
                </div>
                <div className="p-2.5 rounded-lg bg-[#F5F7FA]">
                  {tr('Sạc xe điện', 'EV charging')}:{' '}
                  <strong>{activeRoom.evCharging ? tr('Hỗ trợ', 'Supported') : tr('Cần hỏi thêm', 'Ask host')}</strong>
                </div>
              </div>
              {activeRoom.houseRules && activeRoom.houseRules.length > 0 && (
                <div className="pt-3 border-t border-[#F1F5F9] space-y-1 text-xs text-[#475569]">
                  <div className="font-semibold text-[#102A43]">
                    {tr('Nội quy & Chính sách đặt cọc', 'House rules & deposit policy')}
                  </div>
                  <ul className="list-disc pl-5 space-y-0.5">
                    {activeRoom.houseRules.map((rule) => (
                      <li key={rule}>{rule}</li>
                    ))}
                  </ul>
                  {activeRoom.depositPolicy && (
                    <p className="pt-1 text-[#007F64] font-medium">
                      {tr('Chính sách cọc', 'Deposit policy')}: {activeRoom.depositPolicy}
                    </p>
                  )}
                </div>
              )}
            </section>

            {/* Mini-map & Nearby Landmarks */}
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="font-display text-lg font-bold text-[#102A43]">
                  {tr('Vị trí & Địa điểm quanh đây', 'Location & nearby landmarks')}
                </h2>
                <span className="text-[11px] text-[#64748B]">
                  {tr('Tọa độ mẫu gần đúng · Khoảng cách đường chim bay', 'Approximate demo pin · Straight-line distance')}
                </span>
              </div>
              {typeof listing.latitude === 'number' && typeof listing.longitude === 'number' ? (
                <div ref={miniMapRef} className="w-full h-[260px] rounded-xl overflow-hidden border border-[#E2E8F0] z-0" />
              ) : (
                <div className="p-6 rounded-xl bg-[#F5F7FA] text-xs text-[#64748B]">
                  {tr('Tin đăng này chưa có tọa độ xác minh.', 'This listing does not yet have verified coordinates.')}
                </div>
              )}
              {nearbyLandmarks.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {nearbyLandmarks.map(({ lm, dist }) => (
                    <div key={lm.id} className="p-2.5 rounded-lg bg-[#F5F7FA] flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-[#0F172A]">{getLocalizedLandmarkName(lm, lang)}</span>
                      <span className="text-[#007F64] font-semibold shrink-0 tabular-nums">
                        {formatDistanceLocalized(dist, lang)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Verified Reviews */}
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="font-display text-lg font-bold text-[#102A43]">
                  {tr('Đánh giá xác thực', 'Verified reviews')}
                </h2>
                <span className="text-xs text-[#64748B]">
                  {tr('Chỉ dành cho người đã xem phòng hoặc đang/đã thuê', 'Only for verified visitors or residents')}
                </span>
              </div>

              {reviewEligibility.eligible ? (
                <form onSubmit={handleReviewSubmit} className="bg-[#F5F7FA] p-4 rounded-xl space-y-3 text-xs">
                  <div className="font-semibold text-[#007F64]">
                    {tr('Bạn đủ điều kiện đánh giá', 'You are eligible to review')} (
                    {reviewEligibility.type === 'TENANT'
                      ? tr('Cư dân đã/đang thuê', 'Verified resident')
                      : tr('Người đã đi xem phòng', 'Verified visitor')}
                    ).
                  </div>
                  <div className="flex items-center gap-2">
                    <span>{tr('Điểm tổng thể:', 'Overall rating:')}</span>
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setReviewOverall(s)}
                        className="cursor-pointer"
                        aria-label={tr(`${s} sao`, `${s} star(s)`)}
                      >
                        <Star className={`w-5 h-5 ${s <= reviewOverall ? 'fill-amber-400 text-amber-400' : 'text-[#CBD5E1]'}`} />
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={3}
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    placeholder={tr(
                      'Chia sẻ trải nghiệm trung thực về độ chính xác tin đăng, chi phí, an ninh...',
                      'Share honest feedback about listing accuracy, fees, and safety...'
                    )}
                    className="w-full p-3 rounded-lg border border-[#E2E8F0] bg-white"
                  />
                  {reviewError && <div className="text-red-700">{translateSystemText(reviewError, lang)}</div>}
                  <button type="submit" className="h-9 px-4 rounded-lg bg-[#00A982] text-white font-semibold cursor-pointer">
                    {tr('Gửi đánh giá xác thực', 'Submit verified review')}
                  </button>
                </form>
              ) : (
                <div className="text-xs text-[#64748B] bg-[#F5F7FA] p-3 rounded-xl">
                  {translateSystemText(reviewEligibility.reason, lang)}
                </div>
              )}

              {reviewSummary && reviewSummary.reviews.length > 0 ? (
                <div className="space-y-3">
                  {reviewSummary.reviews.map((rev) => (
                    <div key={rev.id} className="border border-[#E2E8F0] rounded-xl p-4 space-y-2 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-[#102A43]">{rev.authorName}</span>
                          <span className="px-2 py-0.5 rounded bg-[#E5F8F2] text-[#007F64] text-[10px] font-semibold">
                            {rev.type === 'TENANT' ? tr('Đã thuê xác thực', 'Verified tenant') : tr('Đã xem phòng', 'Verified viewer')}
                          </span>
                          <span className="text-xs font-bold text-[#102A43] tabular-nums">{rev.ratings.overall}/5</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => reportReviewById(rev.id)}
                          className="text-[11px] text-[#64748B] hover:text-[#FF6846] cursor-pointer"
                        >
                          {tr('Báo cáo', 'Report')}
                        </button>
                      </div>
                      <p className="text-[#334155] text-xs leading-relaxed">{rev.comment}</p>
                      {rev.ownerResponse ? (
                        <div className="bg-[#F5F7FA] rounded-lg p-3 text-xs text-[#334155]">
                          <strong className="text-[#102A43]">{tr('Phản hồi từ chủ nhà', 'Host response')}:</strong> {rev.ownerResponse.text}
                        </div>
                      ) : currentUser.role === 'landlord' || currentUser.role === 'property_manager' ? (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={replyTextMap[rev.id] || ''}
                            onChange={(e) => setReplyTextMap((p) => ({ ...p, [rev.id]: e.target.value }))}
                            placeholder={tr('Phản hồi đánh giá...', 'Write a host reply...')}
                            className="flex-1 h-8 px-2.5 rounded border border-[#E2E8F0] text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const res = replyToReview(rev.id, replyTextMap[rev.id] || '');
                              if (res.ok) setReplyTextMap((p) => ({ ...p, [rev.id]: '' }));
                            }}
                            className="h-8 px-3 rounded bg-[#102A43] text-white text-xs font-medium cursor-pointer"
                          >
                            {tr('Gửi', 'Send')}
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#64748B]">
                  {tr('Chưa có đánh giá xác thực nào cho phòng này.', 'No verified reviews for this room yet.')}
                </p>
              )}
            </section>

            {/* Q&A */}
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#102A43] flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-[#00A982]" />
                {tr('Hỏi đáp với chủ nhà', 'Q&A with host')}
              </h2>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={qaText}
                  onChange={(e) => setQaText(e.target.value)}
                  placeholder={tr('Hỏi về giờ giấc, chi phí phát sinh, bãi xe...', 'Ask about curfew, extra fees, or parking...')}
                  className="flex-1 h-10 px-3 rounded-xl border border-[#E2E8F0] text-sm"
                />
                <button
                  type="button"
                  onClick={() => {
                    const res = askQuestion(listing.id, qaText);
                    if (res.ok) setQaText('');
                  }}
                  className="h-10 px-4 rounded-xl bg-[#102A43] text-white text-xs font-semibold cursor-pointer"
                >
                  {tr('Đặt câu hỏi', 'Ask')}
                </button>
              </div>
              {qaItems.length > 0 && (
                <div className="space-y-3 text-xs">
                  {qaItems.map((q) => (
                    <div key={q.id} className="p-3 rounded-xl bg-[#F5F7FA] space-y-2">
                      <div className="font-semibold text-[#0F172A]">
                        {q.authorName}: {q.question}
                      </div>
                      {q.answer ? (
                        <div className="text-[#007F64] pl-3 border-l-2 border-[#00A982]">
                          <strong>{q.answeredByName || tr('Chủ nhà', 'Host')}:</strong> {q.answer}
                        </div>
                      ) : currentUser.role === 'landlord' || currentUser.role === 'admin' || currentUser.role === 'super_admin' ? (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={qaAnswerMap[q.id] || ''}
                            onChange={(e) => setQaAnswerMap((p) => ({ ...p, [q.id]: e.target.value }))}
                            placeholder={tr('Trả lời khách...', 'Reply to renter...')}
                            className="flex-1 h-8 px-2.5 rounded border border-[#E2E8F0] bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const res = answerQuestion(q.id, qaAnswerMap[q.id] || '');
                              if (res.ok) setQaAnswerMap((p) => ({ ...p, [q.id]: '' }));
                            }}
                            className="h-8 px-3 rounded bg-[#00A982] text-white font-semibold cursor-pointer"
                          >
                            {tr('Trả lời', 'Reply')}
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Sticky Sidebar */}
          <aside className="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-4 shadow-sm">
              <div>
                <div className="text-2xl font-extrabold text-[#102A43] tabular-nums">
                  {formatMonthlyRentLocalized(activeRoom.baseRent, lang)}
                </div>
                <div className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                  {trueCost.hasIncompleteInfo
                    ? tr('Chưa đủ thông tin phí để tính tổng chính xác', 'Incomplete fee info for exact total')
                    : tr(
                        `Tổng dự kiến ~${formatCurrencyLocalized(trueCost.monthlyEstimatedTotal, 'vi')}/tháng`,
                        `Est. total ~${formatCurrencyLocalized(trueCost.monthlyEstimatedTotal, 'en')}/mo`
                      )}
                </div>
              </div>

              <div className="pt-3 border-t border-[#E2E8F0]">{renderBookingForm()}</div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const priceLabel = `${formatMonthlyRentLocalized(activeRoom.baseRent, lang)}`;
                    const cid = startListingChat(listing.id, activeRoom.id, priceLabel);
                    if (cid) onNavigatePath?.(`/tin-nhan/${cid}`);
                  }}
                  className="h-9 rounded-lg bg-[#102A43] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  {tr('Nhắn tin ngay', 'Chat host')}
                </button>
                <a
                  href={`tel:${listing.landlordPhone.replace(/\s+/g, '')}`}
                  className="h-9 rounded-lg bg-[#E5F8F2] text-[#007F64] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Phone className="w-3.5 h-3.5" />
                  {tr('Gọi chủ nhà', 'Call host')}
                </a>
                <button
                  type="button"
                  onClick={() => {
                    addTourStop(listing.id, activeRoom.id);
                    onOpenTourPlanner();
                  }}
                  className="h-9 rounded-lg border border-[#E2E8F0] hover:bg-[#F5F7FA] text-xs font-semibold text-[#102A43] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Route className="w-3.5 h-3.5 text-[#00A982]" />
                  {tr('Thêm Tour', 'Add to tour')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onNavigatePath?.(
                      `/de-nghi-gia?listingId=${encodeURIComponent(listing.id)}&roomId=${encodeURIComponent(activeRoom.id)}`
                    )
                  }
                  className="h-9 rounded-lg border border-[#00A982] text-[#007F64] hover:bg-[#E5F8F2] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Handshake className="w-3.5 h-3.5" />
                  {tr('Đề nghị giá', 'Make offer')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onNavigatePath?.(
                      `/ho-so-thue?listingId=${encodeURIComponent(listing.id)}&roomId=${encodeURIComponent(activeRoom.id)}`
                    )
                  }
                  className="h-9 rounded-lg border border-[#E2E8F0] hover:bg-[#F5F7FA] text-xs font-semibold text-[#102A43] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#00A982]" />
                  {tr('Gửi hồ sơ thuê', 'Share passport')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setVisitNote(tr('Yêu cầu xem phòng trực tuyến qua Video call.', 'Requested remote video viewing.'));
                    setShowBookingModal(true);
                  }}
                  className="h-9 rounded-lg border border-[#E2E8F0] hover:bg-[#F5F7FA] text-xs font-semibold text-[#102A43] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Video className="w-3.5 h-3.5 text-blue-600" />
                  {tr('Xem qua video', 'Video viewing')}
                </button>
              </div>

              {qualityReport && (
                <div className="rounded-xl bg-[#F5F7FA] border border-[#E2E8F0] p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#102A43]">
                      {tr('Chất lượng tin đăng', 'Listing quality')}
                    </span>
                    <span className="font-extrabold text-[#007F64] tabular-nums">
                      {qualityReport.totalScore}/100
                    </span>
                  </div>
                  <p className="text-[10px] text-[#64748B]">
                    {tr(
                      'Điểm hoàn thiện nội dung tin (KHÔNG phải chứng nhận xác minh danh tính).',
                      'Content completeness score (NOT an identity verification badge).'
                    )}
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => onOpenLandlord(listing.landlordSlug)}
                className="w-full pt-3 border-t border-[#E2E8F0] flex items-center justify-between text-left hover:opacity-80 cursor-pointer"
              >
                <div>
                  <div className="text-sm font-bold text-[#102A43]">{listing.landlordName}</div>
                  <div className="text-[11px] text-[#64748B]">
                    {translateSystemText(listing.landlordRole, lang)} · {translateSystemText(listing.landlordResponseRate, lang)}
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#007F64]">{tr('Xem hồ sơ →', 'View profile →')}</span>
              </button>

              <div className="flex flex-wrap gap-2 text-[11px]">
                {activeBuilding && (
                  <button
                    type="button"
                    onClick={() => (onOpenBuilding ? onOpenBuilding(activeBuilding.slug) : onNavigatePath?.(`/toa-nha/${encodeURIComponent(activeBuilding.slug)}`))}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
                  >
                    <Building2 className="w-3 h-3" />
                    {tr('Xem tòa nhà', 'View building')}
                  </button>
                )}
                {authorizedBroker && (
                  <button
                    type="button"
                    onClick={() => (onOpenBroker ? onOpenBroker(authorizedBroker.brokerCode) : onNavigatePath?.(`/moi-gioi/${encodeURIComponent(authorizedBroker.brokerCode)}`))}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                  >
                    {tr(`Môi giới: ${authorizedBroker.displayName}`, `Broker: ${authorizedBroker.displayName}`)}
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setReportOpen(true)}
                className="w-full pt-2 text-[11px] text-[#64748B] hover:text-[#FF6846] inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Flag className="w-3 h-3" />
                {tr('Báo cáo tin đăng sai lệch', 'Report inaccurate listing')}
              </button>
            </div>
          </aside>
        </div>

        {/* Similar Listings */}
        {similarListings.length > 0 && (
          <section className="space-y-4 pt-4">
            <h2 className="font-display text-xl font-bold text-[#102A43]">
              {tr('Phòng tương tự bạn có thể quan tâm', 'Similar homes you may like')}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {similarListings.map((item) => (
                <ListingCard
                  key={item.id}
                  listing={item}
                  isSaved={db.savedListingIds.includes(item.id)}
                  isCompared={db.compareListingIds.includes(item.id)}
                  costProfile={costProfile}
                  onToggleSave={toggleSaveListing}
                  onToggleCompare={toggleCompareListing}
                  onSelect={(l) => onSelectListing(l as MarketplaceListingView)}
                />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Mobile sticky bottom CTA */}
      <div className="lg:hidden fixed inset-x-0 bottom-16 z-30 bg-white border-t border-[#E2E8F0] px-4 py-2.5 flex items-center justify-between gap-3">
        <div>
          <div className="text-base font-extrabold text-[#102A43] tabular-nums">
            {formatMonthlyRentLocalized(activeRoom.baseRent, lang)}
          </div>
          <div className="text-[11px] text-[#64748B]">
            {tr('Cọc', 'Deposit')} {formatCurrencyLocalized(activeRoom.depositAmount, lang)}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowBookingModal(true)}
          className="h-10 px-5 rounded-xl bg-[#00A982] text-white text-sm font-semibold cursor-pointer"
        >
          {tr('Đặt lịch xem', 'Book visit')}
        </button>
      </div>

      {/* Mobile Booking Modal */}
      {showBookingModal && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center p-4"
          onClick={() => setShowBookingModal(false)}
        >
          <div className="w-full max-w-md bg-white rounded-2xl p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-[#102A43]">{tr('Đặt lịch xem phòng', 'Schedule a viewing')}</h3>
              <button type="button" onClick={() => setShowBookingModal(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderBookingForm()}
          </div>
        </div>
      )}

      {/* Lightbox */}
      {lightboxOpen && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4" onClick={() => setLightboxOpen(false)}>
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute top-4 right-4 text-white cursor-pointer"
            aria-label={tr('Đóng ảnh', 'Close image')}
          >
            <X className="w-7 h-7" />
          </button>
          <img
            src={listing.images[activePhoto] || listing.images[0]}
            alt={localizedTitle}
            className="max-w-full max-h-[85vh] object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {/* Report Modal */}
      {reportOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4" onClick={() => setReportOpen(false)}>
          <div className="w-full max-w-md bg-white rounded-2xl p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display font-bold text-[#102A43]">{tr('Báo cáo tin đăng', 'Report listing')}</h3>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm"
            >
              {REPORT_REASON_META.map((r) => (
                <option key={r.code} value={r.vi}>
                  {lang === 'en' ? r.en : r.vi}
                </option>
              ))}
            </select>
            <textarea
              rows={3}
              value={reportDetail}
              onChange={(e) => setReportDetail(e.target.value)}
              placeholder={tr('Mô tả chi tiết để đội kiểm duyệt xử lý...', 'Describe the issue for our moderation team...')}
              className="w-full p-3 rounded-lg border border-[#E2E8F0] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs font-semibold cursor-pointer"
              >
                {tr('Hủy', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = reportListing(listing.id, reportReason, reportDetail);
                  if (res.ok) {
                    setReportOpen(false);
                    setReportDetail('');
                  }
                }}
                className="h-9 px-4 rounded-lg bg-[#FF6846] text-white text-xs font-semibold cursor-pointer"
              >
                {tr('Gửi báo cáo', 'Submit report')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
