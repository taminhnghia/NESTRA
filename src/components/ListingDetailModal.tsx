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
import { maskPhoneNumber } from '../utils/format';
import { useLanguage } from '../contexts/LanguageContext';
import { formatPostedLabel, getAmenityLabel, getCategoryLabel, getCityLabel } from '../i18n/labels';
import {
  formatCurrencyLocalized,
  formatMonthlyRentLocalized,
  getLocalizedDistrict,
  getLocalizedListingDescription,
  getLocalizedListingTitle,
  translateCostLineLabel,
  translateFeeString,
  translateSystemText,
} from '../i18n/content';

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
  const { lang, tr } = useLanguage();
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

  const localizedTitle = getLocalizedListingTitle(listing.id, listing.title, lang);
  const localizedDesc = getLocalizedListingDescription(listing.id, listing.description, lang);

  const handleBookingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!visitorName.trim() || !visitorPhone.trim()) {
      setFormError(
        tr('Vui lòng nhập đầy đủ họ tên và số điện thoại liên hệ.', 'Please enter your full name and phone number.')
      );
      return;
    }
    if (visitorPhone.replace(/\D/g, '').length < 9) {
      setFormError(tr('Số điện thoại chưa hợp lệ. Vui lòng kiểm tra lại.', 'Invalid phone number. Please double-check.'));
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
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3.5 border-b border-[#E2E8F0] shrink-0 bg-white">
          <div className="flex items-center gap-2 text-xs sm:text-sm text-[#64748B] truncate">
            <span>{getCategoryLabel(listing.category, lang)}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{getLocalizedDistrict(listing.district, lang)}</span>
            {listing.verified && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#007F64] font-medium shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  {tr('Đã xác thực', 'Verified')}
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
                className={`w-4 h-4 ${isSaved ? 'fill-[#FF6846] text-[#FF6846]' : 'text-[#475569]'}`}
              />
              <span className="hidden sm:inline">{isSaved ? tr('Đã lưu', 'Saved') : tr('Lưu tin', 'Save')}</span>
            </button>
            <button
              type="button"
              onClick={() => onCopyLink(listing)}
              className="h-9 px-3 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] text-xs font-medium text-[#334155] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Share2 className="w-4 h-4 text-[#475569]" />
              <span className="hidden sm:inline">{tr('Chia sẻ', 'Share')}</span>
            </button>
            {listing.isUserPosted && onDeleteListing && (
              <button
                type="button"
                onClick={() => {
                  onDeleteListing(listing.id);
                  onClose();
                }}
                className="h-9 px-3 rounded-lg border border-red-200 hover:bg-red-50 text-xs font-medium text-red-700 flex items-center gap-1.5 transition-colors cursor-pointer"
                title={tr('Xóa tin đăng của bạn', 'Delete your listing')}
              >
                <Trash2 className="w-4 h-4" />
                <span className="hidden sm:inline">{tr('Xóa tin', 'Delete')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={tr('Đóng chi tiết phòng', 'Close listing details')}
              className="w-9 h-9 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center text-[#334155] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto flex-1">
          <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
            <div className="lg:col-span-7 space-y-6">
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
                    {tr('Hình ảnh thực tế', 'Photos')} ({listing.images.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMediaTab('video')}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                      mediaTab === 'video'
                        ? 'bg-white text-[#007F64] shadow-sm'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    {tr('Video thực tế', 'Video tour')} ({listing.videoDuration})
                  </button>
                </div>
              )}

              {mediaTab === 'photos' ? (
                <div className="space-y-3">
                  <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#EDF2F7]">
                    <img
                      src={listing.images[activeImageIndex] || listing.images[0]}
                      alt={`${localizedTitle} - ${activeImageIndex + 1}`}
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
                              ? 'border-[#00A982]'
                              : 'border-transparent opacity-70 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={img}
                            alt={tr(`Ảnh thu nhỏ ${idx + 1}`, `Thumbnail ${idx + 1}`)}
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
                  <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#102A43]">
                    <img
                      src={listing.images[Math.min(activeChapterIdx, listing.images.length - 1)]}
                      alt={activeChapter?.label || localizedTitle}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-85"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/15 flex flex-col justify-between p-5 text-white">
                      <div className="flex items-center justify-between text-xs font-medium text-white/90">
                        <span>{tr('Bản quay thực tế NESTRA', 'NESTRA walkthrough')}</span>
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
                              ? 'border-[#00A982] bg-[#E5F8F2]'
                              : 'border-[#E2E8F0] hover:border-[#CBD5E1] bg-white'
                          }`}
                        >
                          <div className="text-xs font-semibold text-[#007F64] tabular-nums">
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

              <div>
                <h2
                  id="detail-modal-title"
                  className="font-display text-xl sm:text-2xl font-bold text-[#0F172A] leading-snug"
                >
                  {localizedTitle}
                </h2>
                <p className="mt-2 flex items-start gap-2 text-sm text-[#475569]">
                  <MapPin className="w-4 h-4 text-[#00A982] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{listing.address}, {getCityLabel(listing.city, lang)}</span>
                </p>
              </div>

              <div className="border-t border-[#E2E8F0] pt-5">
                <h3 className="text-base font-semibold text-[#0F172A] mb-3">
                  {tr('Chi phí & thông tin phòng', 'Costs & unit specs')}
                </h3>
                <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-4 text-sm">
                  <div>
                    <dt className="text-[#64748B] flex items-center gap-1.5 text-xs mb-1">
                      <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {tr('Diện tích', 'Area')}
                    </dt>
                    <dd className="font-semibold text-[#0F172A] tabular-nums">{listing.area} m²</dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B] flex items-center gap-1.5 text-xs mb-1">
                      <Users className="w-3.5 h-3.5" aria-hidden="true" />
                      {tr('Ở tối đa', 'Max occupants')}
                    </dt>
                    <dd className="font-semibold text-[#0F172A] tabular-nums">
                      {tr(`${listing.maxOccupants} người`, `${listing.maxOccupants} person(s)`)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B] text-xs mb-1">{tr('Tiền cọc', 'Deposit')}</dt>
                    <dd className="font-semibold text-[#0F172A] tabular-nums">
                      {formatCurrencyLocalized(listing.deposit, lang)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B] flex items-center gap-1.5 text-xs mb-1">
                      <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                      {tr('Tiền điện', 'Electricity')}
                    </dt>
                    <dd className="font-medium text-[#0F172A] tabular-nums">
                      {translateFeeString(listing.electricityFee, lang)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B] flex items-center gap-1.5 text-xs mb-1">
                      <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
                      {tr('Tiền nước', 'Water')}
                    </dt>
                    <dd className="font-medium text-[#0F172A] tabular-nums">
                      {translateFeeString(listing.waterFee, lang)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B] flex items-center gap-1.5 text-xs mb-1">
                      <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
                      {tr('Mạng không dây', 'Internet')}
                    </dt>
                    <dd className="font-medium text-[#0F172A]">{translateFeeString(listing.internetFee, lang)}</dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B] flex items-center gap-1.5 text-xs mb-1">
                      <Bike className="w-3.5 h-3.5" aria-hidden="true" />
                      {tr('Giữ xe', 'Parking')}
                    </dt>
                    <dd className="font-medium text-[#0F172A]">{translateFeeString(listing.parkingFee, lang)}</dd>
                  </div>
                </dl>

                <div className="mt-5 p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl space-y-3.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                    <Calculator className="w-4 h-4 text-[#00A982]" aria-hidden="true" />
                    {tr('Tính tổng chi phí thực tế', 'True monthly cost calculator')}
                  </div>
                  <div className="grid grid-cols-3 gap-2.5 text-xs">
                    <label className="space-y-1">
                      <span className="text-[#64748B] block">{tr('Số người ở', 'Occupants')}</span>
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
                      <span className="text-[#64748B] block">{tr('Số xe máy', 'Motorbikes')}</span>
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
                      <span className="text-[#64748B] block">{tr('Điện (kWh)', 'Electricity (kWh)')}</span>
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
                              {translateCostLineLabel(line.label.toLowerCase(), line.label, lang)}
                              {line.status === 'unknown' && (
                                <span className="text-amber-700"> ({tr('Chưa rõ', 'Unknown')})</span>
                              )}
                            </span>
                            <span className="tabular-nums font-medium text-[#0F172A]">
                              {line.amount === null ? tr('Cần hỏi chủ nhà', 'Ask host') : formatCurrencyLocalized(line.amount, lang)}
                            </span>
                          </div>
                        ))}
                        <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-sm font-bold">
                          <span className="text-[#0F172A]">{tr('Tổng dự kiến / tháng', 'Est. total / month')}</span>
                          <span className="tabular-nums text-[#007F64]">
                            {formatCurrencyLocalized(result.monthlyEstimatedTotal, lang)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs text-[#64748B]">
                          <span>{tr('Bình quân mỗi người', 'Per person')}</span>
                          <span className="tabular-nums font-medium text-[#0F172A]">
                            {formatCurrencyLocalized(result.costPerPerson, lang)}/{tr('người', 'person')}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs text-[#64748B]">
                          <span>{tr('Chuẩn bị ban đầu (Cọc + tháng đầu)', 'Upfront (deposit + 1st month)')}</span>
                          <span className="tabular-nums font-medium text-[#0F172A]">
                            {formatCurrencyLocalized(result.initialMoveInCost, lang)}
                          </span>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>

              <div className="border-t border-[#E2E8F0] pt-5">
                <h3 className="text-base font-semibold text-[#0F172A] mb-2">{tr('Mô tả chi tiết', 'Description')}</h3>
                <p className="text-[15px] text-[#334155] leading-relaxed">{localizedDesc}</p>
              </div>

              <div className="border-t border-[#E2E8F0] pt-5">
                <h3 className="text-base font-semibold text-[#0F172A] mb-3">{tr('Tiện ích đi kèm', 'Amenities')}</h3>
                <ul className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-sm text-[#334155]">
                  {listing.amenities.map((amenity) => (
                    <li key={amenity} className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#00A982] shrink-0" aria-hidden="true" />
                      <span>{getAmenityLabel(amenity, lang)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {listing.nearbyPlaces.length > 0 && (
                <div className="border-t border-[#E2E8F0] pt-5">
                  <h3 className="text-base font-semibold text-[#0F172A] mb-2">{tr('Khu vực lân cận', 'Nearby places')}</h3>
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

            {/* Right Column */}
            <div className="lg:col-span-5">
              <div className="lg:sticky lg:top-0 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-5 space-y-5">
                <div>
                  <div className="text-xs text-[#64748B] mb-1">{tr('Giá thuê mỗi tháng', 'Monthly rent')}</div>
                  <div className="font-display text-2xl sm:text-3xl font-bold text-[#007F64] tabular-nums">
                    {formatMonthlyRentLocalized(listing.price, lang)}
                  </div>
                  <div className="text-xs text-[#64748B] mt-1">
                    {formatPostedLabel(listing.postedLabel, lang)} · {tr('Đặt cọc', 'Deposit')}{' '}
                    {formatCurrencyLocalized(listing.deposit, lang)}
                  </div>
                </div>

                <div className="pt-4 border-t border-[#E2E8F0] flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-[#102A43] text-white font-display font-bold flex items-center justify-center shrink-0">
                    {listing.landlordName.split(' ').slice(-1)[0][0]}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-[#0F172A] truncate">
                      {listing.landlordName}
                    </div>
                    <div className="text-xs text-[#64748B]">
                      {translateSystemText(listing.landlordRole, lang)} · {translateSystemText(listing.landlordResponseRate, lang)}
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setPhoneRevealed(true)}
                    className="w-full h-12 rounded-xl bg-[#102A43] hover:bg-[#1E3A5F] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Phone className="w-4 h-4" aria-hidden="true" />
                    <span className="tabular-nums">
                      {phoneRevealed ? listing.landlordPhone : `${maskPhoneNumber(listing.landlordPhone)} · ${tr('Hiện số', 'Show number')}`}
                    </span>
                  </button>

                  {!existingAppointment ? (
                    <button
                      type="button"
                      onClick={() => setBookingOpen((prev) => !prev)}
                      className="w-full h-12 rounded-xl bg-[#FF6846] hover:bg-[#E25334] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Calendar className="w-4 h-4" aria-hidden="true" />
                      {bookingOpen ? tr('Ẩn biểu mẫu đặt lịch', 'Hide booking form') : tr('Đặt lịch xem phòng', 'Schedule viewing')}
                    </button>
                  ) : (
                    <div className="p-3.5 rounded-xl bg-white border border-emerald-200 text-sm">
                      <div className="font-semibold text-[#007F64] flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        {tr('Đã đặt lịch xem phòng', 'Viewing scheduled')}
                      </div>
                      <p className="mt-1 text-xs text-[#475569] tabular-nums">
                        {existingAppointment.date} · {existingAppointment.timeSlot}
                      </p>
                      <p className="mt-0.5 text-xs text-[#64748B]">
                        {tr('Người xem', 'Visitor')}: {existingAppointment.visitorName} ({existingAppointment.visitorPhone})
                      </p>
                    </div>
                  )}
                </div>

                {bookingOpen && !existingAppointment && (
                  <form onSubmit={handleBookingSubmit} className="pt-4 border-t border-[#E2E8F0] space-y-3">
                    <div className="text-sm font-semibold text-[#0F172A]">
                      {tr('Thông tin hẹn xem thực tế', 'Viewing details')}
                    </div>
                    <div>
                      <label htmlFor="visit-name" className="block text-xs font-medium text-[#475569] mb-1">
                        {tr('Họ và tên', 'Full name')}
                      </label>
                      <input
                        id="visit-name"
                        type="text"
                        value={visitorName}
                        onChange={(e) => setVisitorName(e.target.value)}
                        placeholder={tr('Nguyễn Văn An', 'Your name')}
                        className="w-full h-10 px-3 bg-white border border-[#CBD5E1] rounded-lg text-sm focus:outline-none focus:border-[#00A982]"
                      />
                    </div>
                    <div>
                      <label htmlFor="visit-phone" className="block text-xs font-medium text-[#475569] mb-1">
                        {tr('Số điện thoại', 'Phone number')}
                      </label>
                      <input
                        id="visit-phone"
                        type="tel"
                        value={visitorPhone}
                        onChange={(e) => setVisitorPhone(e.target.value)}
                        placeholder="0901 234 567"
                        className="w-full h-10 px-3 bg-white border border-[#CBD5E1] rounded-lg text-sm tabular-nums focus:outline-none focus:border-[#00A982]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="visit-date" className="block text-xs font-medium text-[#475569] mb-1">
                          {tr('Ngày xem', 'Date')}
                        </label>
                        <input
                          id="visit-date"
                          type="date"
                          value={visitDate}
                          onChange={(e) => setVisitDate(e.target.value)}
                          className="w-full h-10 px-2.5 bg-white border border-[#CBD5E1] rounded-lg text-xs focus:outline-none focus:border-[#00A982]"
                        />
                      </div>
                      <div>
                        <label htmlFor="visit-slot" className="block text-xs font-medium text-[#475569] mb-1">
                          {tr('Khung giờ', 'Time slot')}
                        </label>
                        <select
                          id="visit-slot"
                          value={timeSlot}
                          onChange={(e) => setTimeSlot(e.target.value)}
                          className="w-full h-10 px-2 bg-white border border-[#CBD5E1] rounded-lg text-xs focus:outline-none focus:border-[#00A982]"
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
                        {tr('Ghi chú (không bắt buộc)', 'Note (optional)')}
                      </label>
                      <input
                        id="visit-note"
                        type="text"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder={tr('Ví dụ: Ở 2 người, chuyển vào đầu tháng', 'e.g. 2 occupants, moving in next month')}
                        className="w-full h-10 px-3 bg-white border border-[#CBD5E1] rounded-lg text-sm focus:outline-none focus:border-[#00A982]"
                      />
                    </div>
                    {formError && <p className="text-xs text-red-600">{formError}</p>}
                    <button
                      type="submit"
                      className="w-full h-11 rounded-lg bg-[#00A982] hover:bg-[#007F64] text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                      {tr('Xác nhận lịch hẹn', 'Confirm booking')}
                    </button>
                  </form>
                )}

                <p className="text-xs text-[#64748B] leading-relaxed pt-2 border-t border-[#E2E8F0]">
                  {tr(
                    'Lưu ý an toàn: Chỉ đặt cọc sau khi đã trực tiếp xem phòng và kiểm tra giấy tờ chính chủ hợp lệ.',
                    'Safety tip: Only pay a deposit after viewing the room in person and verifying ownership documents.'
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
