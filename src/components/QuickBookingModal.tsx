import { useMemo, useState } from 'react';
import { Calendar, Video, MapPin, X } from 'lucide-react';
import type { MarketplaceListingView, Room } from '../types/domain';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { getVietnamDateString } from '../utils/vietnamTime';
import { canBookRoomForViewing } from '../services/availabilityService';
import { formatMonthlyRentLocalized, getLocalizedDistrict, getLocalizedListingTitle, translateSystemText } from '../i18n/content';
import { getCityLabel } from '../i18n/labels';

const TIME_SLOTS = ['09:00 – 10:30', '10:30 – 12:00', '14:00 – 15:30', '16:00 – 17:30', '18:00 – 19:30'];

interface QuickBookingModalProps {
  listing: MarketplaceListingView | null;
  onClose: () => void;
  onOpenDetail?: (listing: MarketplaceListingView) => void;
}

/**
 * Fix §3.1 — Direct Quick Booking Modal.
 * Opens the actual booking form for the selected listing (never just navigating away).
 * If a listing has multiple rooms, forces/allows choosing the specific room first.
 * Never creates a booking without explicit user confirmation submit.
 */
export function QuickBookingModal({ listing, onClose, onOpenDetail }: QuickBookingModalProps) {
  const { db, currentUser, bookViewing } = useAppStore();
  const { lang, tr } = useLanguage();

  const unitRooms: Room[] = useMemo(() => {
    if (!listing) return [];
    const ids = listing.unitRoomIds?.length ? listing.unitRoomIds : [listing.roomId];
    return db.rooms.filter((r) => ids.includes(r.id));
  }, [db.rooms, listing]);

  const [selectedRoomId, setSelectedRoomId] = useState<string>(listing?.roomId || '');
  const [viewingType, setViewingType] = useState<'IN_PERSON' | 'VIDEO'>('IN_PERSON');
  const [visitDate, setVisitDate] = useState(() =>
    getVietnamDateString(new Date(Date.now() + 86_400_000).toISOString())
  );
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[0]);
  const [visitorName, setVisitorName] = useState(currentUser.role === 'guest' ? '' : currentUser.fullName);
  const [visitorPhone, setVisitorPhone] = useState(currentUser.role === 'guest' ? '' : currentUser.phone);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!listing) return null;

  const activeRoom = unitRooms.find((r) => r.id === selectedRoomId) || listing.room;
  const dbListing = db.listings.find((l) => l.id === listing.id);
  const eligibility = dbListing
    ? canBookRoomForViewing(activeRoom, dbListing, visitDate, {
        allowPreviewOccupied: db.bookingPolicy?.allowPreviewOccupied,
        allowBackupReserved: db.bookingPolicy?.allowBackupReserved,
        staleHideHours: db.availabilityPolicy?.staleHideHours,
      })
    : { allowed: false, error: tr('Không tìm thấy tin đăng.', 'Listing not found.') };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    const res = bookViewing({
      listingId: listing.id,
      roomId: activeRoom.id,
      visitorName,
      visitorPhone,
      date: visitDate,
      timeSlot,
      note,
      viewingType,
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || tr('Không thể đặt lịch xem phòng.', 'Could not schedule viewing.'));
      return;
    }
    onClose();
  };

  const title = getLocalizedListingTitle(listing.id, listing.title, lang);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#102A43]/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-booking-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="quick-booking-title" className="font-display text-lg font-bold text-[#102A43]">
              {tr('Đặt lịch xem phòng', 'Schedule a viewing')}
            </h2>
            <p className="text-xs text-[#64748B] truncate mt-0.5">{title}</p>
            <p className="text-[11px] text-[#475569] inline-flex items-center gap-1 mt-0.5">
              <MapPin className="w-3 h-3 text-[#00A982]" />
              {getLocalizedDistrict(listing.district, lang)}, {getCityLabel(listing.city, lang)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Đóng', 'Close')}
            className="w-8 h-8 rounded-lg hover:bg-[#F5F7FA] flex items-center justify-center text-[#334155] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Multi-unit room selector */}
        {unitRooms.length > 1 && (
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#102A43]">
              {tr('Chọn phòng cụ thể trước khi đặt lịch:', 'Choose a specific room first:')}
            </div>
            <div className="flex flex-wrap gap-2">
              {unitRooms.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRoomId(r.id)}
                  className={`px-3 py-1.5 rounded-xl border text-xs cursor-pointer ${
                    r.id === activeRoom.id
                      ? 'bg-[#E5F8F2] border-[#00A982] text-[#007F64] font-semibold'
                      : 'bg-white border-[#E2E8F0] text-[#334155]'
                  }`}
                >
                  {tr('Phòng', 'Unit')} {r.code} · {r.area}m² · {formatMonthlyRentLocalized(r.baseRent, lang)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Viewing mode: In-person or Video */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setViewingType('IN_PERSON')}
            className={`h-9 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              viewingType === 'IN_PERSON'
                ? 'bg-[#E5F8F2] border-[#00A982] text-[#007F64]'
                : 'bg-white border-[#E2E8F0] text-[#475569]'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            {tr('Xem trực tiếp', 'In-person visit')}
          </button>
          <button
            type="button"
            onClick={() => setViewingType('VIDEO')}
            className={`h-9 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              viewingType === 'VIDEO'
                ? 'bg-[#E5F8F2] border-[#00A982] text-[#007F64]'
                : 'bg-white border-[#E2E8F0] text-[#475569]'
            }`}
          >
            <Video className="w-3.5 h-3.5" />
            {tr('Xem qua video', 'Video viewing')}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {!eligibility.allowed && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              {translateSystemText(eligibility.error, lang)}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <label className="text-xs font-medium text-[#475569] space-y-1">
              <span>{tr('Ngày xem', 'Visit date')}</span>
              <input
                type="date"
                required
                min={getVietnamDateString()}
                value={visitDate}
                onChange={(e) => setVisitDate(e.target.value)}
                className="w-full h-10 px-2.5 rounded-xl border border-[#E2E8F0] text-xs text-[#0F172A]"
              />
            </label>
            <label className="text-xs font-medium text-[#475569] space-y-1">
              <span>{tr('Khung giờ', 'Time slot')}</span>
              <select
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                className="w-full h-10 px-2 rounded-xl border border-[#E2E8F0] text-xs text-[#0F172A]"
              >
                {TIME_SLOTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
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
            className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] text-xs"
          />
          <input
            type="tel"
            required
            value={visitorPhone}
            onChange={(e) => setVisitorPhone(e.target.value)}
            placeholder={tr('Số điện thoại liên hệ', 'Contact phone number')}
            className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] text-xs"
          />
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              viewingType === 'VIDEO'
                ? tr('Ghi chú ứng dụng gọi video (Zalo/Meet...)', 'Video app note (Zalo/Meet...)')
                : tr('Ghi chú thêm (tùy chọn)', 'Note (optional)')
            }
            className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] text-xs"
          />

          {error && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {translateSystemText(error, lang)}
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            {onOpenDetail && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenDetail(listing);
                }}
                className="h-11 px-4 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#102A43] hover:bg-[#F5F7FA] cursor-pointer"
              >
                {tr('Xem chi tiết', 'View details')}
              </button>
            )}
            <button
              type="submit"
              disabled={!eligibility.allowed || submitting}
              className="flex-1 h-11 rounded-xl bg-[#00A982] hover:bg-[#007F64] disabled:bg-[#CBD5E1] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
            >
              <Calendar className="w-4 h-4" />
              {submitting ? tr('Đang gửi...', 'Submitting...') : tr('Xác nhận đặt lịch', 'Confirm booking')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
