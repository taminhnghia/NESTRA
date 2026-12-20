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
  X,
} from 'lucide-react';
import type { MarketplaceListingView, ReviewRatings, Room } from '../types/domain';
import { useAppStore } from '../contexts/AppStoreContext';
import { AMENITY_LABELS, CATEGORY_LABELS, formatPricePerMonth, formatVND } from '../utils/format';
import { calculateRoomTrueCost } from '../services/costCalculatorService';
import { formatStraightLineDistance, haversineDistanceKm } from '../services/locationService';
import { canBookRoomForViewing } from '../services/availabilityService';
import { getVietnamDateString } from '../utils/vietnamTime';
import { checkReviewEligibility, computeListingReviewSummary } from '../services/reviewService';
import { ListingCard } from './ListingCard';

const TIME_SLOTS = ['09:00 – 10:30', '10:30 – 12:00', '14:00 – 15:30', '16:00 – 17:30', '18:00 – 19:30'];

interface PropertyDetailPageProps {
  listing: MarketplaceListingView;
  onBack: () => void;
  onSelectListing: (listing: MarketplaceListingView) => void;
  onOpenLandlord: (slug: string) => void;
  onOpenTourPlanner: () => void;
}

export function PropertyDetailPage({
  listing,
  onBack,
  onSelectListing,
  onOpenLandlord,
  onOpenTourPlanner,
}: PropertyDetailPageProps) {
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
    showToast,
  } = useAppStore();

  const unitRooms: Room[] = useMemo(() => {
    const ids = listing.unitRoomIds && listing.unitRoomIds.length > 0 ? listing.unitRoomIds : [listing.roomId];
    return db.rooms.filter((r) => ids.includes(r.id));
  }, [db.rooms, listing.unitRoomIds, listing.roomId]);

  const [selectedRoomId, setSelectedRoomId] = useState(listing.roomId);
  const activeRoom = unitRooms.find((r) => r.id === selectedRoomId) || listing.room;

  const [activePhoto, setActivePhoto] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'photos' | 'video'>('photos');

  // Booking state
  const tomorrow = useMemo(() => getVietnamDateString(new Date(Date.now() + 86_400_000).toISOString()), []);
  const [visitDate, setVisitDate] = useState(tomorrow);
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[0]);
  const [visitorName, setVisitorName] = useState(currentUser.role === 'guest' ? '' : currentUser.fullName);
  const [visitorPhone, setVisitorPhone] = useState(currentUser.role === 'guest' ? '' : currentUser.phone);
  const [visitNote, setVisitNote] = useState('');
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [showBookingModal, setShowBookingModal] = useState(false);

  // Review state
  const [reviewText, setReviewText] = useState('');
  const [reviewOverall, setReviewOverall] = useState(5);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [replyTextMap, setReplyTextMap] = useState<Record<string, string>>({});

  // Q&A state
  const [qaText, setQaText] = useState('');
  const [qaAnswerMap, setQaAnswerMap] = useState<Record<string, string>>({});

  // Report listing modal
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Sai giá hoặc phí ẩn');
  const [reportDetail, setReportDetail] = useState('');

  // Embedded mini-map ref
  const miniMapRef = useRef<HTMLDivElement | null>(null);
  const leafletRef = useRef<L.Map | null>(null);

  useEffect(() => {
    setSelectedRoomId(listing.roomId);
    setActivePhoto(0);
  }, [listing.id, listing.roomId]);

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
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 18,
    }).addTo(map);
    const pin = L.divIcon({
      className: 'nestra-price-marker',
      html: `<div class="nestra-price-pill is-active">${activeRoom.code}</div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 12],
    });
    L.marker([listing.latitude, listing.longitude], { icon: pin }).addTo(map);
    leafletRef.current = map;
    return () => {
      map.remove();
      leafletRef.current = null;
    };
  }, [listing.latitude, listing.longitude, activeRoom.code]);

  const isSaved = db.savedListingIds.includes(listing.id);
  const isCompared = db.compareListingIds.includes(listing.id);

  const trueCost = useMemo(() => calculateRoomTrueCost(activeRoom, costProfile), [activeRoom, costProfile]);
  const dbListing = useMemo(() => db.listings.find((l) => l.id === listing.id), [db.listings, listing.id]);
  const bookingEligibility = useMemo(
    () =>
      dbListing
        ? canBookRoomForViewing(activeRoom, dbListing, visitDate, {
            allowPreviewOccupied: db.bookingPolicy?.allowPreviewOccupied,
            allowBackupReserved: db.bookingPolicy?.allowBackupReserved,
            staleHideHours: db.availabilityPolicy?.staleHideHours,
          })
        : { allowed: false, error: 'Không tìm thấy tin đăng liên kết.' },
    [activeRoom, dbListing, visitDate, db.bookingPolicy, db.availabilityPolicy]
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
      setBookingError(res.error || 'Không thể đặt lịch.');
      return;
    }
    setVisitNote('');
    setShowBookingModal(false);
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Đã sao chép đường dẫn phòng.');
    } catch {
      showToast('Không thể sao chép tự động, hãy sao chép URL trên thanh địa chỉ.', 'info');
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
    if (!res.ok) setReviewError(res.error || 'Không thể gửi đánh giá.');
    else setReviewText('');
  };

  const renderBookingForm = () => (
    <form onSubmit={handleBook} className="space-y-3">
      {!bookingEligibility.allowed && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          {bookingEligibility.error}
        </div>
      )}
      {bookingEligibility.allowed && bookingEligibility.warning && (
        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
          {bookingEligibility.warning}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs font-medium text-[#475569] space-y-1">
          <span>Ngày xem</span>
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
          <span>Khung giờ</span>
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
        placeholder="Họ và tên của bạn"
        className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs"
      />
      <input
        type="tel"
        required
        value={visitorPhone}
        onChange={(e) => setVisitorPhone(e.target.value)}
        placeholder="Số điện thoại liên hệ"
        className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs"
      />
      <input
        type="text"
        value={visitNote}
        onChange={(e) => setVisitNote(e.target.value)}
        placeholder="Ghi chú (tùy chọn)"
        className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs"
      />
      {bookingError && <div className="text-xs text-red-700 bg-red-50 border border-red-200 p-2 rounded-lg">{bookingError}</div>}
      <button
        type="submit"
        disabled={!bookingEligibility.allowed}
        className="w-full h-11 rounded-xl bg-[#00A982] hover:bg-[#007F64] disabled:bg-[#CBD5E1] text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed transition-colors"
      >
        <Calendar className="w-4 h-4" />
        Đặt lịch xem phòng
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
              Quay lại
            </button>
            <span>/</span>
            <span>{listing.city}</span>
            <span>/</span>
            <span>{listing.district}</span>
            <span>/</span>
            <span className="text-[#0F172A] font-medium truncate max-w-[240px]">{listing.title}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => toggleSaveListing(listing.id)}
              className="h-8 px-3 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#00A982] inline-flex items-center gap-1.5 text-[#102A43] font-medium cursor-pointer"
            >
              <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-[#FF6846] text-[#FF6846]' : ''}`} />
              {isSaved ? 'Đã lưu' : 'Lưu'}
            </button>
            <button
              type="button"
              onClick={() => toggleCompareListing(listing.id)}
              className={`h-8 px-3 rounded-lg border inline-flex items-center gap-1.5 font-medium cursor-pointer ${
                isCompared ? 'bg-[#E5F8F2] border-[#00A982] text-[#007F64]' : 'bg-white border-[#E2E8F0] text-[#102A43]'
              }`}
            >
              <Scale className="w-3.5 h-3.5" />
              So sánh
            </button>
            <button
              type="button"
              onClick={() => {
                addTourStop(listing.id, activeRoom.id);
              }}
              className="h-8 px-3 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#00A982] inline-flex items-center gap-1.5 text-[#102A43] font-medium cursor-pointer"
            >
              <Route className="w-3.5 h-3.5 text-[#00A982]" />
              Thêm tour
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="h-8 px-3 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#00A982] inline-flex items-center gap-1.5 text-[#102A43] font-medium cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              Chia sẻ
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
                Hình ảnh ({listing.images.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('video')}
                className={`px-3 py-2 text-xs font-semibold border-b-2 inline-flex items-center gap-1 cursor-pointer ${
                  activeTab === 'video' ? 'border-[#FF6846] text-[#FF6846]' : 'border-transparent text-[#64748B]'
                }`}
              >
                <Play className="w-3 h-3" />
                Video review ({listing.videoDuration || 'Reel'})
              </button>
            </div>
          )}

          {activeTab === 'photos' ? (
            <div className="relative aspect-[16/9] max-h-[460px] w-full bg-[#EDF2F7]">
              <img
                src={listing.images[activePhoto] || listing.images[0]}
                alt={listing.title}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label="Phóng to ảnh"
                className="absolute bottom-3 right-3 h-9 px-3 rounded-lg bg-black/60 hover:bg-black/80 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                Xem toàn màn hình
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
                      <img src={img} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="p-6 bg-[#102A43] text-white space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Play className="w-5 h-5 text-[#FF6846]" />
                Video review thực tế ({listing.videoDuration || 'Chưa gắn luồng video'}) — Bản Demo
              </div>
              <p className="text-xs text-white/80">
                Chế độ Demo mô phỏng mục lục video review thực tế; khi kết nối Cloud Storage ở bản Production, video gốc sẽ phát trực tiếp tại đây.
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
                    NESTRA Verify
                  </span>
                )}
                <span className="px-2.5 py-1 rounded-md bg-[#F5F7FA] text-[#102A43] font-medium">
                  {CATEGORY_LABELS[listing.category]}
                </span>
                <span className="text-[#64748B]">Cập nhật: {listing.postedLabel}</span>
                {reviewSummary && (
                  <span className="inline-flex items-center gap-1 font-semibold text-[#102A43] tabular-nums">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    {reviewSummary.averageOverall}/5 ({reviewSummary.count} đánh giá xác thực)
                  </span>
                )}
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43] tracking-tight leading-tight">
                {listing.title}
              </h1>

              <div className="flex items-start gap-2 text-sm text-[#475569]">
                <MapPin className="w-4 h-4 text-[#00A982] shrink-0 mt-0.5" />
                <span>
                  {listing.address}, {listing.ward}, {listing.district}, {listing.city}
                </span>
              </div>

              {/* Multi-unit room selector */}
              {unitRooms.length > 1 && (
                <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
                  <div className="text-xs font-semibold text-[#102A43]">Chọn phòng cụ thể trong tòa nhà ({unitRooms.length} phòng):</div>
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
                        <div>Phòng {r.code} · {r.area} m²</div>
                        <div className="tabular-nums">{formatPricePerMonth(r.baseRent)}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Specs grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-[#E2E8F0] text-sm">
                <div className="bg-[#F5F7FA] rounded-xl p-3">
                  <div className="text-[11px] text-[#64748B]">Diện tích</div>
                  <div className="font-bold text-[#102A43] tabular-nums">{activeRoom.area} m²</div>
                </div>
                <div className="bg-[#F5F7FA] rounded-xl p-3">
                  <div className="text-[11px] text-[#64748B]">Tiền đặt cọc</div>
                  <div className="font-bold text-[#102A43] tabular-nums">{formatVND(activeRoom.depositAmount)}</div>
                </div>
                <div className="bg-[#F5F7FA] rounded-xl p-3">
                  <div className="text-[11px] text-[#64748B]">Sức chứa</div>
                  <div className="font-bold text-[#102A43] tabular-nums">Tối đa {activeRoom.maxOccupants} người</div>
                </div>
                <div className="bg-[#F5F7FA] rounded-xl p-3">
                  <div className="text-[11px] text-[#64748B]">Thời hạn tối thiểu</div>
                  <div className="font-bold text-[#102A43] tabular-nums">{activeRoom.minimumRentalTermMonths || 6} tháng</div>
                </div>
              </div>

              <p className="text-sm text-[#334155] leading-relaxed whitespace-pre-line">{listing.description}</p>
            </section>

            {/* True Cost Calculator */}
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#102A43]">Máy tính chi phí thực tế hàng tháng</h2>
                  <p className="text-xs text-[#64748B]">Các khoản chưa rõ đơn giá luôn được đánh dấu “Chưa rõ”, tuyệt đối không tự tính là 0 đ.</p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#F5F7FA] p-3 rounded-xl text-xs">
                <label className="space-y-1">
                  <span className="text-[#64748B]">Số người ở</span>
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
                  <span className="text-[#64748B]">Số xe máy</span>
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
                  <span className="text-[#64748B]">Điện (kWh/th)</span>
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
                  <span className="text-[#64748B]">Nước (m³/th)</span>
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
                      <div className="font-medium text-[#0F172A]">{line.label}</div>
                      <div className="text-[11px] text-[#64748B]">{line.note}</div>
                    </div>
                    <div className="tabular-nums font-semibold text-right">
                      {line.amount === null ? (
                        <span className="text-amber-700 text-xs">Chưa rõ — cần hỏi chủ nhà</span>
                      ) : (
                        <span className="text-[#102A43]">{formatVND(line.amount)}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-xl bg-[#E5F8F2] border border-[#00A982]/25 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <div>
                  <div className="text-xs text-[#007F64]">Tổng ước tính/tháng</div>
                  <div className="text-lg font-extrabold text-[#102A43] tabular-nums">
                    {formatVND(trueCost.monthlyEstimatedTotal)}
                    {trueCost.hasIncompleteInfo && '*'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#007F64]">Mỗi người ({costProfile.occupants} người)</div>
                  <div className="text-lg font-extrabold text-[#102A43] tabular-nums">{formatVND(trueCost.costPerPerson)}</div>
                </div>
                <div>
                  <div className="text-xs text-[#007F64]">Cần chuẩn bị khi vào ở</div>
                  <div className="text-lg font-extrabold text-[#102A43] tabular-nums">{formatVND(trueCost.initialMoveInCost)}</div>
                  <div className="text-[11px] text-[#475569]">Gồm tháng đầu + cọc hoàn lại</div>
                </div>
              </div>
              {trueCost.hasIncompleteInfo && (
                <p className="text-xs text-amber-800">* Chưa bao gồm khoản chưa rõ: {trueCost.unknownFeeLabels.join(', ')}.</p>
              )}
            </section>

            {/* Amenities & House Rules */}
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#102A43]">Tiện nghi & Nội quy</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-sm">
                {activeRoom.amenities.map((a) => (
                  <div key={a} className="flex items-center gap-2 text-[#334155]">
                    <Check className="w-4 h-4 text-[#00A982] shrink-0" />
                    <span>{AMENITY_LABELS[a]}</span>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-[#F1F5F9] text-xs">
                <div className="p-2.5 rounded-lg bg-[#F5F7FA]">Thú cưng: <strong>{activeRoom.petAllowed ? 'Cho phép' : 'Chưa hỗ trợ'}</strong></div>
                <div className="p-2.5 rounded-lg bg-[#F5F7FA]">Nấu ăn: <strong>{activeRoom.cookingAllowed !== false ? 'Có' : 'Hạn chế'}</strong></div>
                <div className="p-2.5 rounded-lg bg-[#F5F7FA]">WC riêng: <strong>{activeRoom.privateBathroom !== false ? 'Có' : 'Chung'}</strong></div>
                <div className="p-2.5 rounded-lg bg-[#F5F7FA]">Sạc xe điện: <strong>{activeRoom.evCharging ? 'Hỗ trợ' : 'Cần hỏi thêm'}</strong></div>
              </div>
              {activeRoom.houseRules && activeRoom.houseRules.length > 0 && (
                <div className="pt-3 border-t border-[#F1F5F9] space-y-1 text-xs text-[#475569]">
                  <div className="font-semibold text-[#102A43]">Nội quy & Chính sách cọc</div>
                  <ul className="list-disc pl-5 space-y-0.5">
                    {activeRoom.houseRules.map((rule) => (
                      <li key={rule}>{rule}</li>
                    ))}
                  </ul>
                  {activeRoom.depositPolicy && <p className="pt-1 text-[#007F64] font-medium">Chính sách cọc: {activeRoom.depositPolicy}</p>}
                </div>
              )}
            </section>

            {/* Mini-map & Nearby Landmarks */}
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="font-display text-lg font-bold text-[#102A43]">Vị trí & Địa điểm quanh đây</h2>
                <span className="text-[11px] text-[#64748B]">Tọa độ Demo gần đúng · Khoảng cách đường chim bay</span>
              </div>
              {typeof listing.latitude === 'number' && typeof listing.longitude === 'number' ? (
                <div ref={miniMapRef} className="w-full h-[260px] rounded-xl overflow-hidden border border-[#E2E8F0] z-0" />
              ) : (
                <div className="p-6 rounded-xl bg-[#F5F7FA] text-xs text-[#64748B]">
                  Tin đăng này chưa có tọa độ GIS xác minh.
                </div>
              )}
              {nearbyLandmarks.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {nearbyLandmarks.map(({ lm, dist }) => (
                    <div key={lm.id} className="p-2.5 rounded-lg bg-[#F5F7FA] flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-[#0F172A]">{lm.name}</span>
                      <span className="text-[#007F64] font-semibold shrink-0 tabular-nums">{formatStraightLineDistance(dist)}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Verified Reviews */}
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-[#102A43]">Đánh giá xác thực</h2>
                <span className="text-xs text-[#64748B]">Chỉ dành cho người đã xem phòng hoặc đang/đã thuê</span>
              </div>

              {reviewEligibility.eligible ? (
                <form onSubmit={handleReviewSubmit} className="bg-[#F5F7FA] p-4 rounded-xl space-y-3 text-xs">
                  <div className="font-semibold text-[#007F64]">
                    Bạn đủ điều kiện đánh giá ({reviewEligibility.type === 'TENANT' ? 'Cư dân đã/đang thuê' : 'Người đã đi xem phòng'}).
                  </div>
                  <div className="flex items-center gap-2">
                    <span>Điểm tổng thể:</span>
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setReviewOverall(s)}
                        className="cursor-pointer"
                        aria-label={`${s} sao`}
                      >
                        <Star className={`w-5 h-5 ${s <= reviewOverall ? 'fill-amber-400 text-amber-400' : 'text-[#CBD5E1]'}`} />
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={3}
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    placeholder="Chia sẻ trải nghiệm trung thực về độ chính xác tin đăng, chi phí, an ninh..."
                    className="w-full p-3 rounded-lg border border-[#E2E8F0] bg-white"
                  />
                  {reviewError && <div className="text-red-700">{reviewError}</div>}
                  <button type="submit" className="h-9 px-4 rounded-lg bg-[#00A982] text-white font-semibold cursor-pointer">
                    Gửi đánh giá xác thực
                  </button>
                </form>
              ) : (
                <div className="text-xs text-[#64748B] bg-[#F5F7FA] p-3 rounded-xl">{reviewEligibility.reason}</div>
              )}

              {reviewSummary && reviewSummary.reviews.length > 0 ? (
                <div className="space-y-3">
                  {reviewSummary.reviews.map((rev) => (
                    <div key={rev.id} className="border border-[#E2E8F0] rounded-xl p-4 space-y-2 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-[#102A43]">{rev.authorName}</span>
                          <span className="px-2 py-0.5 rounded bg-[#E5F8F2] text-[#007F64] text-[10px] font-semibold">
                            {rev.type === 'TENANT' ? 'Đã thuê xác thực' : 'Đã xem phòng'}
                          </span>
                          <span className="text-xs font-bold text-[#102A43] tabular-nums">{rev.ratings.overall}/5</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => reportReviewById(rev.id)}
                          className="text-[11px] text-[#64748B] hover:text-[#FF6846] cursor-pointer"
                        >
                          Báo cáo
                        </button>
                      </div>
                      <p className="text-[#334155] text-xs leading-relaxed">{rev.comment}</p>
                      {rev.ownerResponse ? (
                        <div className="bg-[#F5F7FA] rounded-lg p-3 text-xs text-[#334155]">
                          <strong className="text-[#102A43]">Phản hồi từ chủ nhà:</strong> {rev.ownerResponse.text}
                        </div>
                      ) : (
                        currentUser.role === 'landlord' || currentUser.role === 'property_manager' ? (
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={replyTextMap[rev.id] || ''}
                              onChange={(e) => setReplyTextMap((p) => ({ ...p, [rev.id]: e.target.value }))}
                              placeholder="Phản hồi đánh giá..."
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
                              Gửi
                            </button>
                          </div>
                        ) : null
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#64748B]">Chưa có đánh giá xác thực nào cho phòng này.</p>
              )}
            </section>

            {/* Q&A */}
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#102A43] flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-[#00A982]" />
                Hỏi đáp với chủ nhà
              </h2>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={qaText}
                  onChange={(e) => setQaText(e.target.value)}
                  placeholder="Hỏi về giờ giấc, chi phí phát sinh, bãi xe..."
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
                  Đặt câu hỏi
                </button>
              </div>
              {qaItems.length > 0 && (
                <div className="space-y-3 text-xs">
                  {qaItems.map((q) => (
                    <div key={q.id} className="p-3 rounded-xl bg-[#F5F7FA] space-y-2">
                      <div className="font-semibold text-[#0F172A]">{q.authorName}: {q.question}</div>
                      {q.answer ? (
                        <div className="text-[#007F64] pl-3 border-l-2 border-[#00A982]">
                          <strong>{q.answeredByName || 'Chủ nhà'}:</strong> {q.answer}
                        </div>
                      ) : (currentUser.role === 'landlord' || currentUser.role === 'admin' || currentUser.role === 'super_admin') ? (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={qaAnswerMap[q.id] || ''}
                            onChange={(e) => setQaAnswerMap((p) => ({ ...p, [q.id]: e.target.value }))}
                            placeholder="Trả lời khách..."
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
                            Trả lời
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
                  {formatPricePerMonth(activeRoom.baseRent)}
                </div>
                <div className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                  {trueCost.hasIncompleteInfo
                    ? 'Chưa đủ thông tin phí để tính tổng chính xác'
                    : `Tổng dự kiến ~${formatVND(trueCost.monthlyEstimatedTotal)}/tháng`}
                </div>
              </div>

              <div className="pt-3 border-t border-[#E2E8F0]">
                {renderBookingForm()}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    addTourStop(listing.id, activeRoom.id);
                    onOpenTourPlanner();
                  }}
                  className="flex-1 h-9 rounded-lg border border-[#E2E8F0] hover:bg-[#F5F7FA] text-xs font-semibold text-[#102A43] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Route className="w-3.5 h-3.5 text-[#00A982]" />
                  Lập kế hoạch xem
                </button>
                <a
                  href={`tel:${listing.landlordPhone.replace(/\s+/g, '')}`}
                  className="flex-1 h-9 rounded-lg bg-[#E5F8F2] text-[#007F64] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Phone className="w-3.5 h-3.5" />
                  Gọi chủ nhà
                </a>
              </div>

              {/* Landlord card */}
              <button
                type="button"
                onClick={() => onOpenLandlord(listing.landlordSlug)}
                className="w-full pt-3 border-t border-[#E2E8F0] flex items-center justify-between text-left hover:opacity-80 cursor-pointer"
              >
                <div>
                  <div className="text-sm font-bold text-[#102A43]">{listing.landlordName}</div>
                  <div className="text-[11px] text-[#64748B]">{listing.landlordRole} · {listing.landlordResponseRate}</div>
                </div>
                <span className="text-xs font-semibold text-[#007F64]">Xem hồ sơ →</span>
              </button>

              <button
                type="button"
                onClick={() => setReportOpen(true)}
                className="w-full pt-2 text-[11px] text-[#64748B] hover:text-[#FF6846] inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Flag className="w-3 h-3" />
                Báo cáo tin đăng sai lệch
              </button>
            </div>
          </aside>
        </div>

        {/* Similar Listings */}
        {similarListings.length > 0 && (
          <section className="space-y-4 pt-4">
            <h2 className="font-display text-xl font-bold text-[#102A43]">Phòng tương tự bạn có thể quan tâm</h2>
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
          <div className="text-base font-extrabold text-[#102A43] tabular-nums">{formatPricePerMonth(activeRoom.baseRent)}</div>
          <div className="text-[11px] text-[#64748B]">Cọc {formatVND(activeRoom.depositAmount)}</div>
        </div>
        <button
          type="button"
          onClick={() => setShowBookingModal(true)}
          className="h-10 px-5 rounded-xl bg-[#00A982] text-white text-sm font-semibold cursor-pointer"
        >
          Đặt lịch xem
        </button>
      </div>

      {/* Mobile Booking Modal */}
      {showBookingModal && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center p-4" onClick={() => setShowBookingModal(false)}>
          <div className="w-full max-w-md bg-white rounded-2xl p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-[#102A43]">Đặt lịch xem phòng</h3>
              <button type="button" onClick={() => setShowBookingModal(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            {renderBookingForm()}
          </div>
        </div>
      )}

      {/* Lightbox */}
      {lightboxOpen && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4" onClick={() => setLightboxOpen(false)}>
          <button type="button" onClick={() => setLightboxOpen(false)} className="absolute top-4 right-4 text-white cursor-pointer" aria-label="Đóng ảnh">
            <X className="w-7 h-7" />
          </button>
          <img
            src={listing.images[activePhoto] || listing.images[0]}
            alt={listing.title}
            className="max-w-full max-h-[85vh] object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {/* Report Modal */}
      {reportOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4" onClick={() => setReportOpen(false)}>
          <div className="w-full max-w-md bg-white rounded-2xl p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display font-bold text-[#102A43]">Báo cáo tin đăng</h3>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm"
            >
              <option>Sai giá hoặc phí ẩn</option>
              <option>Phòng đã cho thuê nhưng chưa cập nhật</option>
              <option>Hình ảnh không đúng thực tế</option>
              <option>Nghi ngờ lừa đảo / đặt cọc bất thường</option>
            </select>
            <textarea
              rows={3}
              value={reportDetail}
              onChange={(e) => setReportDetail(e.target.value)}
              placeholder="Mô tả chi tiết để đội kiểm duyệt xử lý..."
              className="w-full p-3 rounded-lg border border-[#E2E8F0] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReportOpen(false)} className="h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs font-semibold cursor-pointer">Hủy</button>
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
                Gửi báo cáo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
