import { CalendarPlus, Download, Route, Trash2, CheckSquare, Square, HelpCircle } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import {
  formatDistanceLocalized,
  formatMonthlyRentLocalized,
  getLocalizedDistrict,
  getLocalizedListingTitle,
} from '../i18n/content';
import { generateTourPlanIcs } from '../services/tourPlannerService';
import { haversineDistanceKm } from '../services/locationService';

const CHECKLIST_EN: Record<string, string> = {
  'check-1': 'Water pressure & drainage speed',
  'check-2': 'Natural light & ventilation',
  'check-3': 'Electricity & water meter readings',
  'check-4': 'Air conditioner cooling & remote',
  'check-5': 'Wi-Fi signal strength in bedroom',
  'check-6': 'Power outlets & safety breakers',
  'check-7': 'Door locks, deadbolts & building security',
  'check-8': 'Motorbike parking space & EV outlets',
  'check-9': 'Noise level from street & neighbors',
  'check-10': 'Flooding history on the alley/street',
  'check-11': 'Fire extinguisher & emergency exit',
  'check-12': 'Curfew & guest overnight policy',
  'check-13': 'Hidden fees (trash, cleaning, elevator)',
  'check-14': 'Deposit refund terms & notice period',
  'check-15': 'Existing furniture & wall condition photos',
};

function getLocalizedChecklistLabel(id: string, fallback: string, lang: 'vi' | 'en'): string {
  if (lang === 'en' && CHECKLIST_EN[id]) return CHECKLIST_EN[id];
  return fallback;
}

export function TourPlannerPage({ onOpenListingBySlug }: { onOpenListingBySlug: (slug: string) => void }) {
  const { lang, tr } = useLanguage();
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
    showToast(
      tr(
        'Đã xuất lịch trình xem phòng (.ics) để thêm vào lịch điện thoại hoặc máy tính.',
        'Exported viewing tour schedule (.ics) for your calendar app.'
      )
    );
  };

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43]">
            {tr('Kế hoạch đi xem nhiều phòng', 'Multi-stop viewing planner')}
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            {tr(
              'Sắp xếp thứ tự ghé thăm theo khoảng cách đường chim bay và mang theo danh sách kiểm tra 15 điểm.',
              'Order stops by straight-line distance and bring along our 15-point inspection checklist.'
            )}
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
            {tr('Gợi ý thứ tự gần nhau', 'Optimize stop order')}
          </button>
          <button
            type="button"
            disabled={orderedStops.length === 0}
            onClick={handleExportIcs}
            className="h-9 px-3.5 rounded-xl bg-[#102A43] text-white disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {tr('Xuất lịch .ics', 'Export .ics')}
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
                    ↓ {tr('Cách điểm trước', 'From previous stop')} {formatDistanceLocalized(legDist, lang)}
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
                        {getLocalizedListingTitle(listing.id, listing.title, lang)}
                      </button>
                      <div className="text-xs text-[#64748B]">
                        {listing.address}, {getLocalizedDistrict(listing.district, lang)} ·{' '}
                        <strong className="text-[#007F64]">{formatMonthlyRentLocalized(listing.price, lang)}</strong>
                      </div>
                      <input
                        type="text"
                        value={stop.note}
                        onChange={(e) => updateTourStop(stop.listingId, { note: e.target.value })}
                        placeholder={tr('Ghi chú khi tới xem...', 'Notes for this visit...')}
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
                          note: stop.note || tr('Đặt từ kế hoạch đi xem phòng', 'Booked from tour planner'),
                        });
                      }}
                      className="h-8 px-2.5 rounded bg-[#00A982] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      {tr('Gửi lịch', 'Send request')}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeTourStop(stop.listingId)}
                      aria-label={tr('Xóa điểm xem', 'Remove stop')}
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
            {tr(
              'Chưa có điểm xem nào. Hãy mở chi tiết phòng và nhấn “Thêm hành trình” để lập lịch đi xem nhiều phòng.',
              'No stops added yet. Open a listing detail page and click “Add to tour” to plan your visits.'
            )}
          </div>
        )}
      </div>

      {/* 15-item Inspection Checklist */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#102A43]">
            {tr('Danh sách 15 điểm cần kiểm tra thực tế', '15-point on-site inspection checklist')}
          </h2>
          <p className="text-xs text-[#64748B]">
            {tr(
              'Chạm để chuyển trạng thái: Đã kiểm tra · Cần hỏi thêm · Chưa kiểm tra.',
              'Tap to cycle status: Checked · Ask host · Unchecked.'
            )}
          </p>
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
                <span>{getLocalizedChecklistLabel(item.id, item.label, lang)}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
