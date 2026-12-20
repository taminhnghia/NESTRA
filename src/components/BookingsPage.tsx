import { useState } from 'react';
import { Calendar, MapPin, Route, XCircle, RefreshCw } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { getCityLabel } from '../i18n/labels';
import { getLocalizedListingTitle } from '../i18n/content';
import type { AppointmentStatus } from '../types/domain';
import { getVietnamDateString } from '../utils/vietnamTime';

const STATUS_META: Record<AppointmentStatus, { vi: string; en: string; className: string }> = {
  PENDING: { vi: 'Chờ xác nhận', en: 'Pending confirmation', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  CONFIRMED: { vi: 'Đã xác nhận', en: 'Confirmed', className: 'bg-[#E5F8F2] text-[#007F64] border-[#00A982]/30' },
  RESCHEDULED: { vi: 'Đã đề xuất đổi giờ', en: 'Reschedule proposed', className: 'bg-sky-50 text-sky-700 border-sky-200' },
  DECLINED: { vi: 'Đã từ chối', en: 'Declined', className: 'bg-red-50 text-red-700 border-red-200' },
  CANCELLED: { vi: 'Đã hủy', en: 'Cancelled', className: 'bg-[#F1F5F9] text-[#64748B] border-[#CBD5E1]' },
  COMPLETED: { vi: 'Đã xem xong', en: 'Completed', className: 'bg-[#E5F8F2] text-[#007F64] border-[#00A982]/30' },
  NO_SHOW: { vi: 'Không đến xem', en: 'No show', className: 'bg-red-50 text-red-700 border-red-200' },
};

const TIME_SLOTS = ['09:00 – 10:30', '10:30 – 12:00', '14:00 – 15:30', '16:00 – 17:30', '18:00 – 19:30'];

export function BookingsPage({
  onOpenListingBySlug,
  onOpenTourPlanner,
}: {
  onOpenListingBySlug: (slug: string) => void;
  onOpenTourPlanner?: () => void;
}) {
  const { db, currentUser, updateAppointmentStatus } = useAppStore();
  const { lang, tr } = useLanguage();
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [newDate, setNewDate] = useState(getVietnamDateString(new Date(Date.now() + 86_400_000).toISOString()));
  const [newSlot, setNewSlot] = useState(TIME_SLOTS[0]);

  const myAppointments = db.appointments.filter((a) => {
    if (currentUser.role === 'admin' || currentUser.role === 'super_admin') return true;
    return a.seekerUserId === currentUser.id || a.visitorPhone === currentUser.phone;
  });

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-[#64748B] mb-1">
            {tr('Lịch hẹn của bạn', 'Your appointments')} · {currentUser.fullName}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43] tracking-tight">
            {tr('Lịch xem phòng của tôi', 'My viewing schedule')}
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            {tr(
              'Theo dõi trạng thái xác nhận từ chủ nhà, đổi lịch hợp lệ theo giờ Việt Nam hoặc hủy lịch.',
              'Track host confirmation status, reschedule using Vietnam time (GMT+7), or cancel bookings.'
            )}
          </p>
        </div>
        {onOpenTourPlanner && (
          <button
            type="button"
            onClick={onOpenTourPlanner}
            className="h-9 px-3.5 rounded-xl bg-[#E5F8F2] text-[#007F64] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Route className="w-4 h-4" />
            {tr('Kế hoạch đi xem nhiều phòng', 'Multi-stop tour planner')}
          </button>
        )}
      </div>

      {myAppointments.length > 0 ? (
        <div className="space-y-4">
          {myAppointments.map((apt) => {
            const meta = STATUS_META[apt.status];
            const listing = db.listings.find((l) => l.id === apt.listingId);
            const bld = db.buildings.find((b) => b.id === apt.buildingId);
            const canAct = apt.status === 'PENDING' || apt.status === 'CONFIRMED' || apt.status === 'RESCHEDULED';
            return (
              <div key={apt.id} className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded border ${meta.className}`}>
                        {lang === 'en' ? meta.en : meta.vi}
                      </span>
                      <span className="text-xs text-[#64748B] inline-flex items-center gap-1 tabular-nums">
                        <Calendar className="w-3.5 h-3.5" />
                        {apt.date} · {apt.timeSlot}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => listing && onOpenListingBySlug(listing.slug)}
                      className="text-left font-display text-base font-bold text-[#102A43] hover:text-[#007F64] cursor-pointer"
                    >
                      {getLocalizedListingTitle(apt.listingId, apt.listingTitle, lang)}
                    </button>
                    {bld && (
                      <div className="text-xs text-[#475569] flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#00A982] shrink-0" />
                        <span>
                          {bld.address}, {getCityLabel(bld.city, lang)}
                        </span>
                      </div>
                    )}
                    {apt.note && (
                      <p className="text-xs text-[#64748B]">
                        {tr('Ghi chú', 'Note')}: {apt.note}
                      </p>
                    )}
                    {apt.hostNote && (
                      <p className="text-xs text-[#007F64] font-medium">
                        {tr('Phản hồi', 'Host reply')}: {apt.hostNote}
                      </p>
                    )}
                  </div>

                  {canAct && (
                    <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                      <button
                        type="button"
                        onClick={() => setRescheduleId(rescheduleId === apt.id ? null : apt.id)}
                        className="h-9 px-3 rounded-lg border border-[#E2E8F0] hover:bg-[#F5F7FA] text-[#102A43] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        {tr('Đổi giờ', 'Reschedule')}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateAppointmentStatus(
                            apt.id,
                            'CANCELLED',
                            tr('Khách hủy lịch từ trang Lịch của tôi.', 'Cancelled by renter from My Bookings.')
                          )
                        }
                        className="h-9 px-3 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        {tr('Hủy lịch', 'Cancel')}
                      </button>
                    </div>
                  )}
                </div>

                {rescheduleId === apt.id && (
                  <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center gap-2 text-xs">
                    <input
                      type="date"
                      min={getVietnamDateString()}
                      value={newDate}
                      onChange={(e) => setNewDate(e.target.value)}
                      className="h-9 px-2.5 rounded-lg border border-[#E2E8F0]"
                    />
                    <select
                      value={newSlot}
                      onChange={(e) => setNewSlot(e.target.value)}
                      className="h-9 px-2.5 rounded-lg border border-[#E2E8F0]"
                    >
                      {TIME_SLOTS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        const res = updateAppointmentStatus(
                          apt.id,
                          'RESCHEDULED',
                          tr('Đề xuất đổi khung giờ xem phòng.', 'Requested a new viewing time slot.'),
                          newDate,
                          newSlot
                        );
                        if (res.ok) setRescheduleId(null);
                      }}
                      className="h-9 px-4 rounded-lg bg-[#00A982] text-white font-semibold cursor-pointer"
                    >
                      {tr('Xác nhận đổi giờ', 'Confirm new time')}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-12 text-center space-y-3">
          <Calendar className="w-8 h-8 text-[#94A3B8] mx-auto" />
          <h2 className="font-display text-lg font-semibold text-[#102A43]">
            {tr('Bạn chưa có lịch xem phòng nào', 'No viewing appointments yet')}
          </h2>
          <p className="text-sm text-[#64748B] max-w-md mx-auto">
            {tr(
              'Hãy mở một tin đăng phù hợp và đặt khung giờ xem phòng trực tiếp với chủ nhà.',
              'Open a listing you like and schedule an in-person viewing directly with the host.'
            )}
          </p>
        </div>
      )}
    </div>
  );
}
