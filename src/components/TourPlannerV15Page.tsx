import { useMemo, useState } from 'react';
import {
  Route,
  Plus,
  Download,
  AlertTriangle,
  GripVertical,
  ArrowUp,
  ArrowDown,
  Lock,
  RefreshCcw,
} from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import type { TravelMode } from '../types/v14';
import {
  buildTourIcsContent,
  createTourItinerary,
  recalculateAfterDecline,
  reorderTourStops,
} from '../services/tourService';
import { getLocalizedListingTitle } from '../i18n/content';
import { getVietnamDateString } from '../utils/vietnamTime';

export function TourPlannerV15Page({ tourId }: { tourId?: string }) {
  const { db, currentUser, commitDbState, showToast } = useAppStore();
  const { lang, tr } = useLanguage();

  const itineraries = useMemo(() => {
    const isAdmin = currentUser.role === 'admin' || currentUser.role === 'super_admin';
    return (db.tourItineraries || []).filter((t) => isAdmin || t.userId === currentUser.id);
  }, [db.tourItineraries, currentUser]);

  const [selectedId, setSelectedId] = useState(tourId || '');
  const activeTour = useMemo(
    () => itineraries.find((t) => t.id === selectedId) || itineraries[0],
    [itineraries, selectedId]
  );

  // Quick create state
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [tourDate, setTourDate] = useState(getVietnamDateString(new Date(Date.now() + 86_400_000).toISOString()));
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:00');
  const [travelMode, setTravelMode] = useState<TravelMode>('MOTORBIKE');
  const [selectedListings, setSelectedListings] = useState<string[]>([]);

  const updateTour = (nextTour: NonNullable<typeof activeTour>, msg?: string) => {
    commitDbState(
      {
        ...db,
        tourItineraries: (db.tourItineraries || []).map((t) => (t.id === nextTour.id ? nextTour : t)),
        updatedAt: new Date().toISOString(),
      },
      msg
    );
  };

  const handleExportIcs = () => {
    if (!activeTour) return;
    const ics = buildTourIcsContent(activeTour);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeTour.id}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(tr('Đã xuất file lịch .ics.', 'Exported .ics calendar file.'));
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createTourItinerary(db, currentUser, {
      title,
      tourDate,
      startTime,
      endTime,
      travelMode,
      listingIds: selectedListings,
    });
    if (!res.ok) {
      showToast(res.error, 'info');
      return;
    }
    commitDbState(res.nextState, tr('Đã tạo hành trình xem phòng.', 'Tour itinerary created.'));
    setSelectedId(res.itinerary.id);
    setShowCreate(false);
    setSelectedListings([]);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
            NESTRA Tour • V1.5
          </span>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            <Route className="h-7 w-7 text-brand-primary" />
            {tr('Hành trình xem nhiều phòng trong ngày', 'Multi-Stop Viewing Tour Planner')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {tr(
              'Lập lộ trình 1–10 phòng, sắp xếp lại thứ tự, cảnh báo trùng giờ, giữ nguyên các lịch đã xác nhận khi chủ khác từ chối, ghi chú riêng tư & xuất file .ics.',
              'Plan 1–10 rooms, reorder stops, detect conflicts, preserve confirmed slots on decline, keep private notes & export .ics.'
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-xs font-bold text-white"
          >
            <Plus className="h-4 w-4" /> {tr('Tạo hành trình mới', 'New tour')}
          </button>
          {activeTour && (
            <button
              type="button"
              onClick={handleExportIcs}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700"
            >
              <Download className="h-4 w-4" /> {tr('Xuất .ics', 'Export .ics')}
            </button>
          )}
        </div>
      </div>

      {/* Tour Selector */}
      <div className="mb-5 flex flex-wrap gap-2">
        {itineraries.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSelectedId(t.id)}
            className={`rounded-xl px-3 py-2 text-xs font-bold ${
              activeTour?.id === t.id ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            {t.title} ({t.stops.length})
          </button>
        ))}
      </div>

      {!activeTour ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          {tr('Chưa có hành trình xem phòng nào.', 'No tour itineraries yet.')}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs">
            <div className="flex flex-wrap gap-4">
              <span><strong>{tr('Ngày:', 'Date:')}</strong> {activeTour.tourDate}</span>
              <span><strong>{tr('Khung giờ:', 'Window:')}</strong> {activeTour.startTime} – {activeTour.endTime}</span>
              <span><strong>{tr('Phương tiện:', 'Mode:')}</strong> {activeTour.travelMode}</span>
              <span><strong>{tr('Tổng ước tính:', 'Est. total:')}</strong> {activeTour.totalDistanceKm} km • ~{activeTour.totalTravelMinutes} {tr('phút di chuyển', 'min travel')}</span>
            </div>
            <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
              {tr('Ước tính đường chim bay (Heuristic Demo)', 'Straight-line heuristic estimate')}
            </span>
          </div>

          {activeTour.warnings.length > 0 && (
            <div className="space-y-1.5 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              {activeTour.warnings.map((w, i) => (
                <div key={i} className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{lang === 'vi' ? w.messageVi : w.messageEn}</span>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-3">
            {activeTour.stops.map((stop, idx) => (
              <div key={stop.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <GripVertical className="mt-1 h-4 w-4 text-slate-400" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white">
                          #{idx + 1}
                        </span>
                        <span className="text-xs font-extrabold text-brand-primary">
                          {stop.arrivalTime} – {stop.departureTime}
                        </span>
                        <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${stop.hostConfirmedStatus === 'CONFIRMED' ? 'bg-emerald-100 text-emerald-800' : stop.hostConfirmedStatus === 'DECLINED' ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>
                          {stop.hostConfirmedStatus}
                        </span>
                      </div>
                      <h3 className="mt-1 text-sm font-extrabold text-slate-900">
                        {getLocalizedListingTitle(stop.listingTitle, stop.listingId, lang)} ({stop.roomCode})
                      </h3>
                      <p className="text-xs text-slate-500">
                        {stop.district} • {stop.address}
                        {typeof stop.travelFromPrevMinutes === 'number' &&
                          ` • +${stop.travelFromPrevKm} km (~${stop.travelFromPrevMinutes} ${tr('phút', 'min')})`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => updateTour(reorderTourStops(activeTour, idx, idx - 1), tr('Đã cập nhật thứ tự.', 'Order updated.'))}
                      className="rounded-lg border border-slate-200 p-1.5 disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === activeTour.stops.length - 1}
                      onClick={() => updateTour(reorderTourStops(activeTour, idx, idx + 1), tr('Đã cập nhật thứ tự.', 'Order updated.'))}
                      className="rounded-lg border border-slate-200 p-1.5 disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    {stop.hostConfirmedStatus !== 'DECLINED' && (
                      <button
                        type="button"
                        onClick={() =>
                          updateTour(
                            recalculateAfterDecline(activeTour, stop.id, false),
                            tr('Đã tính lại lộ trình và giữ nguyên các lịch đã xác nhận.', 'Recalculated while preserving confirmed stops.')
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-[10px] font-bold text-rose-700"
                      >
                        <RefreshCcw className="h-3 w-3" /> {tr('Chủ từ chối', 'Simulate decline')}
                      </button>
                    )}
                  </div>
                </div>

                {/* Private Post-Viewing Note */}
                <div className="mt-3 border-t border-slate-100 pt-2.5">
                  <label className="flex items-center gap-1 text-[10px] font-bold text-slate-500">
                    <Lock className="h-3 w-3" /> {tr('Ghi chú riêng sau khi xem (không bao giờ tự đăng công khai)', 'Private note (never auto-published)')}
                  </label>
                  <input
                    value={stop.privateNote}
                    onChange={(e) => {
                      const nextStops = activeTour.stops.map((s) =>
                        s.id === stop.id ? { ...s, privateNote: e.target.value } : s
                      );
                      updateTour({ ...activeTour, stops: nextStops });
                    }}
                    placeholder={tr('Áp lực nước, ánh sáng, độ ồn, ưu/nhược điểm cá nhân...', 'Water pressure, light, noise, pros/cons...')}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <h2 className="text-lg font-extrabold text-slate-900">{tr('Tạo hành trình xem phòng', 'Create Tour Itinerary')}</h2>
            <form onSubmit={handleCreate} className="mt-4 space-y-3 text-sm">
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={tr('Tên hành trình', 'Tour title')} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
              <div className="grid grid-cols-3 gap-2">
                <input type="date" value={tourDate} onChange={(e) => setTourDate(e.target.value)} className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs" />
                <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs" />
                <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs" />
              </div>
              <select value={travelMode} onChange={(e) => setTravelMode(e.target.value as TravelMode)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs">
                <option value="MOTORBIKE">{tr('Xe máy', 'Motorbike')}</option>
                <option value="CAR">{tr('Ô tô', 'Car')}</option>
                <option value="WALK">{tr('Đi bộ', 'Walk')}</option>
                <option value="BICYCLE">{tr('Xe đạp', 'Bicycle')}</option>
                <option value="TRANSIT">{tr('Công cộng', 'Transit')}</option>
              </select>
              <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-200 p-2 space-y-1 text-xs">
                {db.listings.filter((l) => l.status === 'PUBLISHED').slice(0, 15).map((l) => (
                  <label key={l.id} className="flex items-center gap-2 p-1 hover:bg-slate-50 rounded">
                    <input
                      type="checkbox"
                      checked={selectedListings.includes(l.id)}
                      onChange={(e) =>
                        setSelectedListings((prev) =>
                          e.target.checked ? [...prev, l.id].slice(0, 10) : prev.filter((id) => id !== l.id)
                        )
                      }
                    />
                    <span className="truncate">{getLocalizedListingTitle(l.title, l.slug, lang)}</span>
                  </label>
                ))}
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowCreate(false)} className="rounded-xl border px-4 py-2 text-xs font-semibold">{tr('Đóng', 'Close')}</button>
                <button type="submit" className="rounded-xl bg-brand-primary px-4 py-2 text-xs font-bold text-white">{tr('Tạo hành trình', 'Create')}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
