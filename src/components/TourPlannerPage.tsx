import { CalendarPlus, Download, Route, Trash2, CheckSquare, Square, HelpCircle } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { generateTourPlanIcs } from '../services/tourPlannerService';
import { haversineDistanceKm, formatStraightLineDistance } from '../services/locationService';
import { formatPricePerMonth } from '../utils/format';

export function TourPlannerPage({ onOpenListingBySlug }: { onOpenListingBySlug: (slug: string) => void }) {
  const {
    currentUserTourPlan,
    allListingsIncludingStale,
    updateTourStop,
    removeTourStop,
    optimizeTourOrderByDistance,
    setTourChecklistStatus,
    bookViewing,
    currentUser,
    showToast,
  } = useAppStore();

  const orderedStops = [...currentUserTourPlan.stops].sort((a, b) => a.order - b.order);

  const handleExportIcs = () => {
    if (orderedStops.length === 0) return;
    const ics = generateTourPlanIcs(currentUserTourPlan, allListingsIncludingStale);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nestra-tour-plan-${new Date().toISOString().split('T')[0]}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã xuất lịch trình xem phòng (.ics) để thêm vào Google/Apple Calendar.');
  };

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43]">Kế hoạch đi xem nhiều phòng</h1>
          <p className="text-sm text-[#64748B] mt-1">
            Sắp xếp thứ tự ghé thăm theo khoảng cách đường chim bay (Haversine — chưa dùng dữ liệu đường bộ thực tế) và mang theo checklist 15 điểm.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={orderedStops.length < 2}
            onClick={optimizeTourOrderByDistance}
            className="h-9 px-3.5 rounded-xl bg-[#E5F8F2] text-[#007F64] disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Route className="w-4 h-4" />
            Gợi ý thứ tự gần nhau
          </button>
          <button
            type="button"
            disabled={orderedStops.length === 0}
            onClick={handleExportIcs}
            className="h-9 px-3.5 rounded-xl bg-[#102A43] text-white disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Xuất lịch .ics
          </button>
        </div>
      </div>

      {/* Stops */}
      <div className="space-y-3">
        {orderedStops.length > 0 ? (
          orderedStops.map((stop, idx) => {
            const listing = allListingsIncludingStale.find((l) => l.id === stop.listingId);
            const prevStop = idx > 0 ? orderedStops[idx - 1] : null;
            const prevListing = prevStop ? allListingsIncludingStale.find((l) => l.id === prevStop.listingId) : null;
            const legDist =
              listing && prevListing
                ? haversineDistanceKm(prevListing.latitude, prevListing.longitude, listing.latitude, listing.longitude)
                : null;
            if (!listing) return null;
            return (
              <div key={stop.listingId} className="space-y-2">
                {legDist !== null && (
                  <div className="pl-6 text-[11px] text-[#007F64] font-medium">
                    ↓ Cách điểm trước {formatStraightLineDistance(legDist)}
                  </div>
                )}
                <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-[#102A43] text-white font-bold text-sm flex items-center justify-center shrink-0 tabular-nums">
                      {stop.order}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <button
                        type="button"
                        onClick={() => onOpenListingBySlug(listing.slug)}
                        className="text-left font-bold text-sm text-[#102A43] hover:text-[#007F64] cursor-pointer"
                      >
                        {listing.title}
                      </button>
                      <div className="text-xs text-[#64748B]">
                        {listing.address}, {listing.district} · <strong className="text-[#007F64]">{formatPricePerMonth(listing.price)}</strong>
                      </div>
                      <input
                        type="text"
                        value={stop.note}
                        onChange={(e) => updateTourStop(stop.listingId, { note: e.target.value })}
                        placeholder="Ghi chú khi tới xem..."
                        className="w-full max-w-md h-8 px-2.5 rounded border border-[#E2E8F0] text-xs bg-[#F5F7FA]"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs">
                    <input
                      type="date"
                      value={stop.scheduledDate}
                      onChange={(e) => updateTourStop(stop.listingId, { scheduledDate: e.target.value })}
                      className="h-8 px-2 rounded border border-[#E2E8F0]"
                    />
                    <input
                      type="text"
                      value={stop.timeSlot}
                      onChange={(e) => updateTourStop(stop.listingId, { timeSlot: e.target.value })}
                      className="w-28 h-8 px-2 rounded border border-[#E2E8F0]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        bookViewing({
                          listingId: listing.id,
                          roomId: stop.roomId,
                          visitorName: currentUser.fullName,
                          visitorPhone: currentUser.phone || '0900000000',
                          date: stop.scheduledDate,
                          timeSlot: stop.timeSlot,
                          note: stop.note || 'Đặt từ Kế hoạch đi xem phòng',
                        });
                      }}
                      className="h-8 px-2.5 rounded bg-[#00A982] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      Gửi lịch
                    </button>
                    <button
                      type="button"
                      onClick={() => removeTourStop(stop.listingId)}
                      aria-label="Xóa điểm xem"
                      className="h-8 w-8 rounded border border-red-200 text-red-700 flex items-center justify-center hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-10 text-center text-sm text-[#64748B]">
            Chưa có điểm xem nào. Hãy mở chi tiết phòng và nhấn <strong>“Thêm tour”</strong> để lập lịch đi xem nhiều phòng.
          </div>
        )}
      </div>

      {/* 15-item Inspection Checklist */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#102A43]">Checklist 15 điểm khi đi xem phòng thực tế</h2>
          <p className="text-xs text-[#64748B]">Chạm để chuyển trạng thái: Đã kiểm tra · Cần hỏi thêm · Chưa kiểm tra.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {currentUserTourPlan.checklist.map((item) => {
            const nextStatus = item.status === 'unchecked' ? 'checked' : item.status === 'checked' ? 'ask_more' : 'unchecked';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTourChecklistStatus(item.id, nextStatus)}
                className={`p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer transition-colors ${
                  item.status === 'checked'
                    ? 'bg-[#E5F8F2] border-[#00A982]/40 text-[#007F64] font-medium'
                    : item.status === 'ask_more'
                    ? 'bg-amber-50 border-amber-300 text-amber-800 font-medium'
                    : 'bg-[#F5F7FA] border-[#E2E8F0] text-[#334155]'
                }`}
              >
                {item.status === 'checked' ? (
                  <CheckSquare className="w-4 h-4 shrink-0" />
                ) : item.status === 'ask_more' ? (
                  <HelpCircle className="w-4 h-4 shrink-0" />
                ) : (
                  <Square className="w-4 h-4 shrink-0 text-[#94A3B8]" />
                )}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
