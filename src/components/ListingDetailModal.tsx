import { useEffect, useState } from 'react';
import {
  X,
  Heart,
  Share2,
  MapPin,
  ShieldCheck,
  Phone,
  Calendar,
  CheckCircle2,
  Play,
  Users,
  Maximize2,
  Zap,
  Droplets,
  Wifi,
  Bike,
  Trash2,
  Calculator,
} from 'lucide-react';
import { calculateTrueCost } from '../utils/costCalculator';
import type { RentalListing, ViewingAppointment } from '../types/rental';
import {
  AMENITY_LABELS,
  CATEGORY_LABELS,
  formatPricePerMonth,
  formatVND,
  maskPhoneNumber,
} from '../utils/format';

interface ListingDetailModalProps {
  listing: RentalListing | null;
  isSaved: boolean;
  initialTab?: 'photos' | 'video';
  existingAppointment?: ViewingAppointment;
  onClose: () => void;
  onToggleSave: (id: string) => void;
  onCopyLink: (listing: RentalListing) => void;
  onBookViewing: (appointment: Omit<ViewingAppointment, 'id' | 'createdAt'>) => void;
  onDeleteListing?: (id: string) => void;
}

const TIME_SLOTS = ['09:00 – 10:30', '13:30 – 15:00', '16:00 – 17:30', '18:30 – 20:00'];

export function ListingDetailModal({
  listing,
  isSaved,
  initialTab = 'photos',
  existingAppointment,
  onClose,
  onToggleSave,
  onCopyLink,
  onBookViewing,
  onDeleteListing,
}: ListingDetailModalProps) {
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [mediaTab, setMediaTab] = useState<'photos' | 'video'>(initialTab);
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const [phoneRevealed, setPhoneRevealed] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);

  const [visitorName, setVisitorName] = useState('');
  const [visitorPhone, setVisitorPhone] = useState('');
  const [visitDate, setVisitDate] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  });
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[0]);
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');
  const [calcOccupants, setCalcOccupants] = useState(2);
  const [calcBikes, setCalcBikes] = useState(1);
  const [calcKwh, setCalcKwh] = useState(90);

  useEffect(() => {
    if (!listing) return;
    setActiveImageIndex(0);
    setMediaTab(initialTab === 'video' && listing.hasVideoReview ? 'video' : 'photos');
    setActiveChapterIdx(0);
    setPhoneRevealed(false);
    setBookingOpen(false);
    setFormError('');
  }, [listing, initialTab]);

  useEffect(() => {
    if (!listing) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [listing, onClose]);

  if (!listing) return null;

  const handleBookingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!visitorName.trim() || !visitorPhone.trim()) {
      setFormError('Vui lòng nhập đầy đủ họ tên và số điện thoại liên hệ.');
      return;
    }
    if (visitorPhone.replace(/\D/g, '').length < 9) {
      setFormError('Số điện thoại chưa hợp lệ. Vui lòng kiểm tra lại.');
      return;
    }
    setFormError('');
    onBookViewing({
      listingId: listing.id,
      listingTitle: listing.title,
      visitorName: visitorName.trim(),
      visitorPhone: visitorPhone.trim(),
      date: visitDate,
      timeSlot,
      note: note.trim(),
    });
    setBookingOpen(false);
    setVisitorName('');
    setVisitorPhone('');
    setNote('');
  };

  const activeChapter = listing.videoChapters?.[activeChapterIdx];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 backdrop-blur-sm p-0 sm:p-4 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-5xl h-full sm:h-auto sm:max-h-[92vh] bg-white sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar inside modal */}
        <div className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3.5 border-b border-[#E2E8F0] shrink-0 bg-white">
          <div className="flex items-center gap-2 text-xs sm:text-sm text-[#64748B] truncate">
            <span>{CATEGORY_LABELS[listing.category]}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{listing.district}</span>
            {listing.verified && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#0057C2] font-medium shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  Đã xác thực
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleSave(listing.id)}
              className="h-9 px-3 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] text-xs font-medium text-[#334155] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Heart
                className={`w-4 h-4 ${isSaved ? 'fill-[#F25C05] text-[#F25C05]' : 'text-[#475569]'}`}
              />
              <span className="hidden sm:inline">{isSaved ? 'Đã lưu' : 'Lưu tin'}</span>
            </button>
            <button
              type="button"
              onClick={() => onCopyLink(listing)}
              className="h-9 px-3 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] text-xs font-medium text-[#334155] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Share2 className="w-4 h-4 text-[#475569]" />
              <span className="hidden sm:inline">Chia sẻ</span>
            </button>
            {listing.isUserPosted && onDeleteListing && (
              <button
                type="button"
                onClick={() => {
                  onDeleteListing(listing.id);
                  onClose();
                }}
                className="h-9 px-3 rounded-lg border border-red-200 hover:bg-red-50 text-xs font-medium text-red-700 flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Xóa tin đăng của bạn"
              >
                <Trash2 className="w-4 h-4" />
                <span className="hidden sm:inline">Xóa tin</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng chi tiết phòng"
              className="w-9 h-9 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center text-[#334155] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto flex-1">
          <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
            {/* Left Column: Media + Info */}
            <div className="lg:col-span-7 space-y-6">
              {/* Media switcher if video review available */}
              {listing.hasVideoReview && (
                <div className="inline-flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setMediaTab('photos')}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      mediaTab === 'photos'
                        ? 'bg-white text-[#0F172A] shadow-sm'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    Hình ảnh thực tế ({listing.images.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMediaTab('video')}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                      mediaTab === 'video'
                        ? 'bg-white text-[#0057C2] shadow-sm'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Video review ({listing.videoDuration})
                  </button>
                </div>
              )}

              {mediaTab === 'photos' ? (
                <div className="space-y-3">
                  <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#EDF2F7]">
                    <img
                      src={listing.images[activeImageIndex] || listing.images[0]}
                      alt={`${listing.title} - ảnh ${activeImageIndex + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {listing.images.length > 1 && (
                    <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                      {listing.images.map((img, idx) => (
                        <button
                          key={`${img}-${idx}`}
                          type="button"
                          onClick={() => setActiveImageIndex(idx)}
                          className={`relative w-24 aspect-[4/3] rounded-lg overflow-hidden shrink-0 border-2 transition-colors cursor-pointer ${
                            activeImageIndex === idx
                              ? 'border-[#0057C2]'
                              : 'border-transparent opacity-70 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={img}
                            alt={`Thu nhỏ ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#0B2545]">
                    <img
                      src={listing.images[Math.min(activeChapterIdx, listing.images.length - 1)]}
                      alt={activeChapter?.label || listing.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-85"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/15 flex flex-col justify-between p-5 text-white">
                      <div className="flex items-center justify-between text-xs font-medium text-white/90">
                        <span>Bản quay thực tế NESTRA Reels</span>
                        <span className="tabular-nums">{activeChapter?.time || '00:00'} / {listing.videoDuration}</span>
                      </div>
                      <div>
                        <p className="text-base sm:text-lg font-semibold leading-snug">
                          {activeChapter?.label}
                        </p>
                        <p className="mt-1.5 text-sm text-white/85 leading-relaxed">
                          {activeChapter?.description}
                        </p>
                      </div>
                    </div>
                  </div>
                  {listing.videoChapters && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {listing.videoChapters.map((chap, idx) => (
                        <button
                          key={chap.time}
                          type="button"
                          onClick={() => setActiveChapterIdx(idx)}
                          className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                            activeChapterIdx === idx
                              ? 'border-[#0057C2] bg-[#EEF4FC]'
                              : 'border-[#E2E8F0] hover:border-[#CBD5E1] bg-white'
                          }`}
                        >
                          <div className="text-xs font-semibold text-[#0057C2] tabular-nums">
                            {chap.time}
                          </div>
                          <div className="text-xs font-medium text-[#0F172A] mt-0.5 line-clamp-2">
                            {chap.label}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Title & Address */}
              <div>
                <h2
                  id="detail-modal-title"
                  className="font-display text-xl sm:text-2xl font-bold text-[#0F172A] leading-snug"
                >
                  {listing.title}
                </h2>
                <p className="mt-2 flex items-start gap-2 text-sm text-[#475569]">
                  <MapPin className="w-4 h-4 text-[#0057C2] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{listing.address}, {listing.city}</span>
                </p>
              </div>

              {/* Transparent Utility Costs Table */}
              <div className="border-t border-[#E2E8F0] pt-5">
                <h3 className="text-base font-semibold text-[#0F172A] mb-3">
                  Chi phí & thông tin phòng
                </h3>
                <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-4 text-sm">
                  <div>
                    <dt className="text-[#64748B] flex items-center gap-1.5 text-xs mb-1">
                      <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Diện tích
                    </dt>
                    <dd className="font-semibold text-[#0F172A] tabular-nums">{listing.area} m²</dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B] flex items-center gap-1.5 text-xs mb-1">
                      <Users className="w-3.5 h-3.5" aria-hidden="true" />
                      Ở tối đa
                    </dt>
                    <dd className="font-semibold text-[#0F172A] tabular-nums">{listing.maxOccupants} người</dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B] text-xs mb-1">Tiền cọc</dt>
                    <dd className="font-semibold text-[#0F172A] tabular-nums">{formatVND(listing.deposit)}</dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B] flex items-center gap-1.5 text-xs mb-1">
                      <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                      Tiền điện
                    </dt>
                    <dd className="font-medium text-[#0F172A] tabular-nums">{listing.electricityFee}</dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B] flex items-center gap-1.5 text-xs mb-1">
                      <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
                      Tiền nước
                    </dt>
                    <dd className="font-medium text-[#0F172A] tabular-nums">{listing.waterFee}</dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B] flex items-center gap-1.5 text-xs mb-1">
                      <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
                      Internet
                    </dt>
                    <dd className="font-medium text-[#0F172A]">{listing.internetFee}</dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B] flex items-center gap-1.5 text-xs mb-1">
                      <Bike className="w-3.5 h-3.5" aria-hidden="true" />
                      Giữ xe
                    </dt>
                    <dd className="font-medium text-[#0F172A]">{listing.parkingFee}</dd>
                  </div>
                </dl>

                {/* Interactive True Cost Calculator */}
                <div className="mt-5 p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl space-y-3.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                    <Calculator className="w-4 h-4 text-[#0057C2]" aria-hidden="true" />
                    Tính tổng chi phí thực tế
                  </div>
                  <div className="grid grid-cols-3 gap-2.5 text-xs">
                    <label className="space-y-1">
                      <span className="text-[#64748B] block">Số người ở</span>
                      <input
                        type="number"
                        min={1}
                        max={listing.maxOccupants + 2}
                        value={calcOccupants}
                        onChange={(e) => setCalcOccupants(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full h-9 px-2.5 bg-white border border-[#CBD5E1] rounded-lg tabular-nums font-medium"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#64748B] block">Số xe máy</span>
                      <input
                        type="number"
                        min={0}
                        max={6}
                        value={calcBikes}
                        onChange={(e) => setCalcBikes(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full h-9 px-2.5 bg-white border border-[#CBD5E1] rounded-lg tabular-nums font-medium"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#64748B] block">Điện (kWh)</span>
                      <input
                        type="number"
                        min={0}
                        max={800}
                        step={10}
                        value={calcKwh}
                        onChange={(e) => setCalcKwh(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full h-9 px-2.5 bg-white border border-[#CBD5E1] rounded-lg tabular-nums font-medium"
                      />
                    </label>
                  </div>
                  {(() => {
                    const result = calculateTrueCost(listing, {
                      occupants: calcOccupants,
                      motorbikes: calcBikes,
                      electricityKwh: calcKwh,
                      waterM3: calcOccupants * 3,
                    });
                    return (
                      <div className="space-y-1.5 pt-2 border-t border-[#E2E8F0] text-xs">
                        {result.lines.map((line) => (
                          <div key={line.label} className="flex items-center justify-between gap-2">
                            <span className="text-[#475569]">
                              {line.label}
                              {line.status === 'unknown' && (
                                <span className="text-amber-700"> (Chưa rõ)</span>
                              )}
                            </span>
                            <span className="tabular-nums font-medium text-[#0F172A]">
                              {line.amount === null ? 'Cần hỏi chủ nhà' : formatVND(line.amount)}
                            </span>
                          </div>
                        ))}
                        <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-sm font-bold">
                          <span className="text-[#0F172A]">Tổng dự kiến / tháng</span>
                          <span className="tabular-nums text-[#0057C2]">
                            {formatVND(result.monthlyEstimatedTotal)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs text-[#64748B]">
                          <span>Bình quân mỗi người</span>
                          <span className="tabular-nums font-medium text-[#0F172A]">
                            {formatVND(result.costPerPerson)}/người
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs text-[#64748B]">
                          <span>Chuẩn bị ban đầu (Cọc + tháng đầu)</span>
                          <span className="tabular-nums font-medium text-[#0F172A]">
                            {formatVND(result.initialMoveInCost)}
                          </span>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Description */}
              <div className="border-t border-[#E2E8F0] pt-5">
                <h3 className="text-base font-semibold text-[#0F172A] mb-2">Mô tả chi tiết</h3>
                <p className="text-[15px] text-[#334155] leading-relaxed">{listing.description}</p>
              </div>

              {/* Amenities */}
              <div className="border-t border-[#E2E8F0] pt-5">
                <h3 className="text-base font-semibold text-[#0F172A] mb-3">Tiện ích đi kèm</h3>
                <ul className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-sm text-[#334155]">
                  {listing.amenities.map((amenity) => (
                    <li key={amenity} className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#0057C2] shrink-0" aria-hidden="true" />
                      <span>{AMENITY_LABELS[amenity]}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Nearby places */}
              {listing.nearbyPlaces.length > 0 && (
                <div className="border-t border-[#E2E8F0] pt-5">
                  <h3 className="text-base font-semibold text-[#0F172A] mb-2">Khu vực lân cận</h3>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[#475569]">
                    {listing.nearbyPlaces.map((place, idx) => (
                      <span key={place} className="inline-flex items-center gap-2.5">
                        <span>{place}</span>
                        {idx < listing.nearbyPlaces.length - 1 && (
                          <span aria-hidden="true" className="text-[#CBD5E1]">
                            ·
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right Column: Contiguous Landlord & Booking Module */}
            <div className="lg:col-span-5">
              <div className="lg:sticky lg:top-0 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-5 space-y-5">
                <div>
                  <div className="text-xs text-[#64748B] mb-1">Giá thuê mỗi tháng</div>
                  <div className="font-display text-2xl sm:text-3xl font-bold text-[#0057C2] tabular-nums">
                    {formatPricePerMonth(listing.price)}
                  </div>
                  <div className="text-xs text-[#64748B] mt-1">
                    {listing.postedLabel} · Đặt cọc {formatVND(listing.deposit)}
                  </div>
                </div>

                {/* Landlord profile */}
                <div className="pt-4 border-t border-[#E2E8F0] flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-[#0057C2] text-white font-display font-bold flex items-center justify-center shrink-0">
                    {listing.landlordName.split(' ').slice(-1)[0][0]}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-[#0F172A] truncate">
                      {listing.landlordName}
                    </div>
                    <div className="text-xs text-[#64748B]">
                      {listing.landlordRole} · {listing.landlordResponseRate}
                    </div>
                  </div>
                </div>

                {/* Phone reveal CTA */}
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setPhoneRevealed(true)}
                    className="w-full h-12 rounded-xl bg-[#0057C2] hover:bg-[#004299] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Phone className="w-4 h-4" aria-hidden="true" />
                    <span className="tabular-nums">
                      {phoneRevealed ? listing.landlordPhone : `${maskPhoneNumber(listing.landlordPhone)} · Hiện số`}
                    </span>
                  </button>

                  {!existingAppointment ? (
                    <button
                      type="button"
                      onClick={() => setBookingOpen((prev) => !prev)}
                      className="w-full h-12 rounded-xl bg-[#F25C05] hover:bg-[#D44E00] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Calendar className="w-4 h-4" aria-hidden="true" />
                      {bookingOpen ? 'Ẩn biểu mẫu đặt lịch' : 'Đặt lịch xem phòng'}
                    </button>
                  ) : (
                    <div className="p-3.5 rounded-xl bg-white border border-emerald-200 text-sm">
                      <div className="font-semibold text-emerald-800 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        Đã đặt lịch xem phòng
                      </div>
                      <p className="mt-1 text-xs text-[#475569] tabular-nums">
                        {existingAppointment.date} · {existingAppointment.timeSlot}
                      </p>
                      <p className="mt-0.5 text-xs text-[#64748B]">
                        Người xem: {existingAppointment.visitorName} ({existingAppointment.visitorPhone})
                      </p>
                    </div>
                  )}
                </div>

                {/* Inline booking form */}
                {bookingOpen && !existingAppointment && (
                  <form
                    onSubmit={handleBookingSubmit}
                    className="pt-4 border-t border-[#E2E8F0] space-y-3"
                  >
                    <div className="text-sm font-semibold text-[#0F172A]">
                      Thông tin hẹn xem thực tế
                    </div>
                    <div>
                      <label htmlFor="visit-name" className="block text-xs font-medium text-[#475569] mb-1">
                        Họ và tên
                      </label>
                      <input
                        id="visit-name"
                        type="text"
                        value={visitorName}
                        onChange={(e) => setVisitorName(e.target.value)}
                        placeholder="Nguyễn Văn An"
                        className="w-full h-10 px-3 bg-white border border-[#CBD5E1] rounded-lg text-sm focus:outline-none focus:border-[#0057C2] focus:ring-2 focus:ring-[#0057C2]/15"
                      />
                    </div>
                    <div>
                      <label htmlFor="visit-phone" className="block text-xs font-medium text-[#475569] mb-1">
                        Số điện thoại
                      </label>
                      <input
                        id="visit-phone"
                        type="tel"
                        value={visitorPhone}
                        onChange={(e) => setVisitorPhone(e.target.value)}
                        placeholder="0901 234 567"
                        className="w-full h-10 px-3 bg-white border border-[#CBD5E1] rounded-lg text-sm tabular-nums focus:outline-none focus:border-[#0057C2] focus:ring-2 focus:ring-[#0057C2]/15"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="visit-date" className="block text-xs font-medium text-[#475569] mb-1">
                          Ngày xem
                        </label>
                        <input
                          id="visit-date"
                          type="date"
                          value={visitDate}
                          onChange={(e) => setVisitDate(e.target.value)}
                          className="w-full h-10 px-2.5 bg-white border border-[#CBD5E1] rounded-lg text-xs focus:outline-none focus:border-[#0057C2]"
                        />
                      </div>
                      <div>
                        <label htmlFor="visit-slot" className="block text-xs font-medium text-[#475569] mb-1">
                          Khung giờ
                        </label>
                        <select
                          id="visit-slot"
                          value={timeSlot}
                          onChange={(e) => setTimeSlot(e.target.value)}
                          className="w-full h-10 px-2 bg-white border border-[#CBD5E1] rounded-lg text-xs focus:outline-none focus:border-[#0057C2]"
                        >
                          {TIME_SLOTS.map((slot) => (
                            <option key={slot} value={slot}>
                              {slot}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label htmlFor="visit-note" className="block text-xs font-medium text-[#475569] mb-1">
                        Ghi chú (không bắt buộc)
                      </label>
                      <input
                        id="visit-note"
                        type="text"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Ví dụ: Ở 2 người, chuyển vào đầu tháng"
                        className="w-full h-10 px-3 bg-white border border-[#CBD5E1] rounded-lg text-sm focus:outline-none focus:border-[#0057C2]"
                      />
                    </div>
                    {formError && <p className="text-xs text-red-600">{formError}</p>}
                    <button
                      type="submit"
                      className="w-full h-11 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                      Xác nhận lịch hẹn
                    </button>
                  </form>
                )}

                <p className="text-xs text-[#64748B] leading-relaxed pt-2 border-t border-[#E2E8F0]">
                  Lưu ý an toàn: Chỉ đặt cọc sau khi đã trực tiếp xem phòng và kiểm tra giấy tờ chính chủ hợp lệ.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
