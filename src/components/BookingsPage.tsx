import { Calendar, MapPin, XCircle } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import type { AppointmentStatus } from '../types/domain';

const STATUS_META: Record<AppointmentStatus, { label: string; className: string }> = {
  PENDING: { label: 'Chờ xác nhận', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  CONFIRMED: { label: 'Đã xác nhận', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  RESCHEDULED: { label: 'Chủ nhà đề xuất đổi giờ', className: 'bg-[#EEF4FC] text-[#0057C2] border-[#BFDBFE]' },
  DECLINED: { label: 'Đã từ chối', className: 'bg-red-50 text-red-700 border-red-200' },
  CANCELLED: { label: 'Đã hủy', className: 'bg-[#F1F5F9] text-[#64748B] border-[#CBD5E1]' },
  COMPLETED: { label: 'Đã xem xong', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  NO_SHOW: { label: 'Không đến xem', className: 'bg-red-50 text-red-700 border-red-200' },
};

export function BookingsPage({ onOpenListingBySlug }: { onOpenListingBySlug: (slug: string) => void }) {
  const { db, currentUser, updateAppointmentStatus } = useAppStore();

  const myAppointments = db.appointments.filter((a) => {
    if (currentUser.role === 'admin' || currentUser.role === 'super_admin') return true;
    return a.seekerUserId === currentUser.id || a.visitorPhone === currentUser.phone;
  });

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div>
        <div className="text-xs font-medium text-[#64748B] mb-1">
          Lịch hẹn của bạn · {currentUser.fullName}
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
          Lịch xem phòng của tôi
        </h1>
        <p className="mt-1 text-sm text-[#475569]">
          Theo dõi trạng thái xác nhận từ chủ nhà và quản lý lịch hẹn trực tiếp.
        </p>
      </div>

      {myAppointments.length > 0 ? (
        <div className="space-y-4">
          {myAppointments.map((apt) => {
            const meta = STATUS_META[apt.status];
            const listing = db.listings.find((l) => l.id === apt.listingId);
            const bld = db.buildings.find((b) => b.id === apt.buildingId);
            const canCancel = apt.status === 'PENDING' || apt.status === 'CONFIRMED' || apt.status === 'RESCHEDULED';
            return (
              <div
                key={apt.id}
                className="bg-white border border-[#E2E8F0] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded border ${meta.className}`}>
                      {meta.label}
                    </span>
                    <span className="text-xs text-[#64748B] inline-flex items-center gap-1 tabular-nums">
                      <Calendar className="w-3.5 h-3.5" />
                      {apt.date} · {apt.timeSlot}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => listing && onOpenListingBySlug(listing.slug)}
                    className="text-left font-display text-base font-bold text-[#0F172A] hover:text-[#0057C2] cursor-pointer"
                  >
                    {apt.listingTitle}
                  </button>
                  {bld && (
                    <div className="text-xs text-[#475569] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#0057C2] shrink-0" />
                      <span>{bld.address}, {bld.city}</span>
                    </div>
                  )}
                  {apt.note && <p className="text-xs text-[#64748B]">Ghi chú của bạn: {apt.note}</p>}
                  {apt.hostNote && (
                    <p className="text-xs text-[#0057C2] font-medium">Phản hồi chủ nhà: {apt.hostNote}</p>
                  )}
                </div>

                {canCancel && (
                  <button
                    type="button"
                    onClick={() => updateAppointmentStatus(apt.id, 'CANCELLED', 'Khách hủy lịch từ trang Lịch của tôi.')}
                    className="h-9 px-3.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer self-start sm:self-center"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Hủy lịch
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-12 text-center space-y-3">
          <Calendar className="w-8 h-8 text-[#94A3B8] mx-auto" />
          <h2 className="font-display text-lg font-semibold text-[#0F172A]">
            Bạn chưa có lịch xem phòng nào
          </h2>
          <p className="text-sm text-[#64748B] max-w-md mx-auto">
            Hãy mở một tin đăng phù hợp và đặt khung giờ xem phòng trực tiếp với chủ nhà.
          </p>
        </div>
      )}
    </div>
  );
}
