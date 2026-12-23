import { useEffect, useMemo, useState } from 'react';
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
  CalendarPlus,
  CheckSquare,
  Square,
  HelpCircle,
  Compass,
  Info,
} from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import type { TravelMode } from '../types/v14';
import {
  buildTourIcsContent,
  createTourItinerary,
  optimizeTourItineraryOrder,
  recalculateAfterDecline,
  reorderTourStops,
  syncTourStopWithBooking,
} from '../services/tourService';
import { getLocalizedListingTitle } from '../i18n/content';
import { getVietnamDateString } from '../utils/vietnamTime';
import { ListingPickerModal, type ResolvedTourPick } from './ListingPickerModal';
import type { TourItineraryStopV23 } from '../types/v29';
import { deleteDraft, loadDraft, saveDraft } from '../services/draftCenterService';

interface TourCreateDraftPayload {
  title: string;
  tourDate: string;
  startTime: string;
  endTime: string;
  travelMode: TravelMode;
  pickedSelections: ResolvedTourPick[];
}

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

const STOP_STATUS_STYLE: Record<string, string> = {
  PLANNED: 'bg-slate-100 text-slate-700',
  REQUESTED: 'bg-blue-50 text-blue-700',
  PENDING: 'bg-amber-50 text-amber-800',
  PENDING_CONFIRMATION: 'bg-amber-50 text-amber-800',
  CONFIRMED: 'bg-emerald-100 text-emerald-800',
  RESCHEDULED: 'bg-purple-50 text-purple-700',
  DECLINED: 'bg-rose-100 text-rose-700',
  COMPLETED: 'bg-teal-100 text-teal-800',
  CANCELLED: 'bg-slate-200 text-slate-500',
};

/**
 * Unified Tour Planner (merges legacy TourPlannerPage & TourPlannerV15Page).
 * Preserves 15-point inspection checklist, distance optimizer, booking sync,
 * private notes, RFC 5545 .ics export, and unbounded searchable ListingPickerModal.
 */
export function TourPlannerV15Page({ tourId, isLegacyAlias }: { tourId?: string; isLegacyAlias?: boolean }) {
  const { db, currentUser, activeWorkspace, currentUserTourPlan, setTourChecklistStatus, commitDbState, showToast } = useAppStore();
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
  const [pickerOpen, setPickerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [tourDate, setTourDate] = useState(getVietnamDateString(new Date(Date.now() + 86_400_000).toISOString()));
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:00');
  const [travelMode, setTravelMode] = useState<TravelMode>('MOTORBIKE');
  const [pickedSelections, setPickedSelections] = useState<ResolvedTourPick[]>([]);
  const [pendingDraft, setPendingDraft] = useState<TourCreateDraftPayload | null>(null);
  const [draftStatus, setDraftStatus] = useState<'IDLE' | 'SAVING' | 'PERSISTED' | 'SESSION_ONLY' | 'FAILED'>('IDLE');
  const [draftStatusMsg, setDraftStatusMsg] = useState<string | null>(null);

  const persistCurrentDraftNow = () => {
    if (!title.trim() && pickedSelections.length === 0) return;
    setDraftStatus('SAVING');
    const saved = saveDraft<TourCreateDraftPayload>({
      userId: currentUser.id,
      workspaceId: activeWorkspace.id,
      draftType: 'TOUR',
      draftId: 'create-itinerary',
      payload: { title, tourDate, startTime, endTime, travelMode, pickedSelections },
    });
    if (!saved.ok) {
      setDraftStatus('FAILED');
      setDraftStatusMsg(saved.error);
      return;
    }
    setDraftStatus(saved.persistenceState);
    setDraftStatusMsg(saved.warning || null);
  };

  // Load any saved draft scoped to currentUser + activeWorkspace on mount / switch
  useEffect(() => {
    const existing = loadDraft<TourCreateDraftPayload>({
      userId: currentUser.id,
      workspaceId: activeWorkspace.id,
      draftType: 'TOUR',
      draftId: 'create-itinerary',
    });
    if (existing?.payload && (existing.payload.title || existing.payload.pickedSelections?.length > 0)) {
      setPendingDraft(existing.payload);
    } else {
      setPendingDraft(null);
    }
  }, [currentUser.id, activeWorkspace.id]);

  // Debounced auto-save while create modal has unsaved content
  useEffect(() => {
    if (!showCreate) return;
    if (!title.trim() && pickedSelections.length === 0) return;
    setDraftStatus('SAVING');
    const timer = window.setTimeout(() => {
      persistCurrentDraftNow();
    }, 350);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showCreate, title, tourDate, startTime, endTime, travelMode, pickedSelections, currentUser.id, activeWorkspace.id]);

  const handleRestoreDraft = () => {
    if (!pendingDraft) return;
    setTitle(pendingDraft.title || '');
    if (pendingDraft.tourDate) setTourDate(pendingDraft.tourDate);
    if (pendingDraft.startTime) setStartTime(pendingDraft.startTime);
    if (pendingDraft.endTime) setEndTime(pendingDraft.endTime);
    if (pendingDraft.travelMode) setTravelMode(pendingDraft.travelMode);
    setPickedSelections(Array.isArray(pendingDraft.pickedSelections) ? pendingDraft.pickedSelections : []);
    setPendingDraft(null);
    setShowCreate(true);
    showToast(tr('Đã khôi phục bản nháp hành trình.', 'Tour draft restored.'));
  };

  const handleDiscardDraft = () => {
    const del = deleteDraft({
      userId: currentUser.id,
      workspaceId: activeWorkspace.id,
      draftType: 'TOUR',
      draftId: 'create-itinerary',
    });
    if (!del.ok) {
      setDraftStatus('FAILED');
      setDraftStatusMsg(del.error || null);
      showToast(
        del.error || tr('Không thể xóa bản nháp khỏi thiết bị; đã tạm ẩn trong phiên.', 'Could not delete draft from device storage; hidden temporarily in session.'),
        'info'
      );
      setPendingDraft(null);
      return;
    }
    setPendingDraft(null);
    setDraftStatus('IDLE');
    setDraftStatusMsg(null);
    showToast(tr('Đã xóa bản nháp hành trình.', 'Tour draft discarded.'), 'info');
  };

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
      listingIds: pickedSelections.map((p) => p.listingId),
      selections: pickedSelections.map((p) => ({
        listingId: p.listingId,
        roomId: p.visitType === 'BUILDING_VISIT' ? undefined : p.roomId,
        bedId: p.bedId,
        visitType: p.visitType,
      })),
    });
    if (!res.ok) {
      showToast(res.error, 'info');
      return;
    }
    const tx = commitDbState(res.nextState, tr('Đã tạo hành trình xem phòng.', 'Tour itinerary created.'));
    if (!tx.ok) return;
    const del = deleteDraft({
      userId: currentUser.id,
      workspaceId: activeWorkspace.id,
      draftType: 'TOUR',
      draftId: 'create-itinerary',
    });
    if (!del.ok && del.error) {
      showToast(del.error, 'info');
    }
    setPendingDraft(null);
    setDraftStatus('IDLE');
    setDraftStatusMsg(null);
    setSelectedId(res.itinerary.id);
    setShowCreate(false);
    setPickedSelections([]);
    setTitle('');
  };

  const handleSendBookingForStop = (stopId: string) => {
    if (!activeTour) return;
    const res = syncTourStopWithBooking(db, currentUser, activeTour.id, stopId);
    if (!res.ok) {
      showToast(res.error, 'info');
      return;
    }
    if (res.alreadySynced) {
      showToast(tr('Điểm dừng này đã có lịch hẹn đang hoạt động.', 'This stop already has an active appointment.'), 'info');
      return;
    }
    commitDbState(
      res.nextState,
      tr('Đã gửi yêu cầu lịch xem thực tế tới chủ nhà (chờ xác nhận).', 'Booking request sent to host (pending confirmation).')
    );
  };

  return (
    <div className="mx-auto max-w-6xl px-3 py-4 sm:px-6 sm:py-8 space-y-3.5 sm:space-y-6">
      <div className="flex flex-col justify-between gap-2.5 sm:gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-brand-primary">
            NESTRA Tour • V1.6 (Unified)
          </span>
          <h1 className="mt-0.5 sm:mt-1 flex items-center gap-1.5 sm:gap-2 text-xl font-extrabold text-slate-900 sm:text-3xl leading-tight">
            <Route className="h-5 w-5 sm:h-7 sm:w-7 shrink-0 text-brand-primary" />
            {tr('Hành trình xem nhiều phòng trong ngày', 'Unified Multi-Stop Viewing Tour Planner')}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-snug line-clamp-2 sm:line-clamp-none">
            {tr(
              'Hợp nhất kế hoạch xem phòng & lộ trình V1.5: chọn 1–10 phòng từ toàn bộ kho tin, gửi lịch xem thật không trùng lặp, giữ nguyên lịch đã xác nhận khi chủ khác từ chối, ghi chú riêng tư & bảng kiểm tra 15 điểm.',
              'Unified planner: pick 1–10 rooms across all listings, send real non-duplicate booking requests, preserve confirmed slots on decline, keep private notes & 15-point checklist.'
            )}
          </p>
          {isLegacyAlias && (
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-blue-50 border border-blue-200 px-2.5 py-1 text-[11px] font-semibold text-blue-800">
              <Info className="h-3.5 w-3.5 shrink-0" />
              {tr(
                'Đã tự động chuyển hướng từ /lich-xem/ke-hoach sang trình lập hành trình hợp nhất — toàn bộ ghi chú cũ được bảo toàn.',
                'Redirected from /lich-xem/ke-hoach to the unified tour planner — all legacy notes preserved.'
              )}
            </div>
          )}
        </div>
        <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 sm:gap-2 shrink-0 pb-0.5 sm:pb-0">
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-xl bg-brand-primary px-3 py-1.5 sm:px-4 sm:py-2 text-xs font-bold text-white cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> {tr('Tạo hành trình mới', 'New tour')}
          </button>
          {activeTour && activeTour.stops.length >= 2 && (
            <button
              type="button"
              onClick={() =>
                updateTour(
                  optimizeTourItineraryOrder(activeTour),
                  tr('Đã tối ưu thứ tự theo khoảng cách đường chim bay.', 'Optimized order by straight-line distance.')
                )
              }
              className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-xl bg-[#E5F8F2] px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-bold text-[#007F64] cursor-pointer"
            >
              <Compass className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> {tr('Tối ưu thứ tự', 'Optimize order')}
            </button>
          )}
          {activeTour && (
            <button
              type="button"
              onClick={handleExportIcs}
              className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 sm:px-4 sm:py-2 text-xs font-bold text-slate-700 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> {tr('Xuất .ics', 'Export .ics')}
            </button>
          )}
        </div>
      </div>

      {/* Draft Restore Banner (Universal Draft Center V3.1) */}
      {pendingDraft && !showCreate && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#00A982]/30 bg-[#E5F8F2] px-3 py-2.5 sm:px-4 sm:py-3 text-xs text-[#102A43]">
          <div className="flex items-center gap-2 font-medium min-w-0">
            <Info className="h-4 w-4 shrink-0 text-[#007F64]" />
            <span>
              {tr(
                `Bạn có bản nháp hành trình chưa lưu (${pendingDraft.pickedSelections.length} điểm dừng${pendingDraft.title ? ` · "${pendingDraft.title}"` : ''}).`,
                `You have an unsaved tour draft (${pendingDraft.pickedSelections.length} stops${pendingDraft.title ? ` · "${pendingDraft.title}"` : ''}).`
              )}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRestoreDraft}
              className="rounded-lg bg-[#00A982] px-3 py-1.5 font-bold text-white cursor-pointer"
            >
              {tr('Khôi phục nháp', 'Restore draft')}
            </button>
            <button
              type="button"
              onClick={handleDiscardDraft}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 cursor-pointer"
            >
              {tr('Xóa nháp', 'Discard')}
            </button>
          </div>
        </div>
      )}

      {/* Tour Selector (single-line scrollable on mobile) */}
      <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 sm:gap-2 pb-1 sm:pb-0">
        {itineraries.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSelectedId(t.id)}
            className={`shrink-0 whitespace-nowrap rounded-xl px-3 py-1.5 sm:py-2 text-xs font-bold cursor-pointer ${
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
                        <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${STOP_STATUS_STYLE[stop.hostConfirmedStatus] || 'bg-slate-100 text-slate-600'}`}>
                          {stop.hostConfirmedStatus}
                        </span>
                      </div>
                      <h3 className="mt-1 text-sm font-extrabold text-slate-900">
                        {getLocalizedListingTitle(stop.listingId, stop.listingTitle, lang)} ({stop.roomCode})
                        {(stop as TourItineraryStopV23).visitType === 'BUILDING_VISIT' && (
                          <span className="ml-2 rounded bg-[#102A43]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#102A43]">
                            {tr('Xem tòa nhà', 'Building visit')}
                          </span>
                        )}
                        {idx > 0 && activeTour.stops[idx - 1].address && activeTour.stops[idx - 1].address === stop.address && (
                          <span className="ml-2 rounded bg-[#E5F8F2] px-1.5 py-0.5 text-[10px] font-bold text-[#007F64]">
                            {tr('Cùng địa điểm', 'Same location')}
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {stop.district} • {stop.address}
                        {typeof stop.travelFromPrevMinutes === 'number' &&
                          ` • +${stop.travelFromPrevKm} km (~${stop.travelFromPrevMinutes} ${tr('phút', 'min')})`}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {!stop.appointmentId && stop.hostConfirmedStatus === 'PLANNED' && (
                      <button
                        type="button"
                        onClick={() => handleSendBookingForStop(stop.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#00A982] px-2.5 py-1 text-[10px] font-bold text-white cursor-pointer"
                      >
                        <CalendarPlus className="h-3 w-3" /> {tr('Gửi lịch hẹn', 'Send booking')}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => updateTour(reorderTourStops(activeTour, idx, idx - 1), tr('Đã cập nhật thứ tự.', 'Order updated.'))}
                      className="rounded-lg border border-slate-200 p-1.5 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === activeTour.stops.length - 1}
                      onClick={() => updateTour(reorderTourStops(activeTour, idx, idx + 1), tr('Đã cập nhật thứ tự.', 'Order updated.'))}
                      className="rounded-lg border border-slate-200 p-1.5 disabled:opacity-30 cursor-pointer"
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
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-[10px] font-bold text-rose-700 cursor-pointer"
                      >
                        <RefreshCcw className="h-3 w-3" /> {tr('Báo từ chối', 'Mark declined')}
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

      {/* Merged 15-Point On-Site Inspection Checklist */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#102A43]">
            {tr('Danh sách 15 điểm cần kiểm tra thực tế', '15-point on-site inspection checklist')}
          </h2>
          <p className="text-xs text-[#64748B]">
            {tr('Chạm để chuyển trạng thái: Đã kiểm tra · Cần hỏi thêm · Chưa kiểm tra.', 'Tap to cycle status: Checked · Ask host · Unchecked.')}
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
                <span>{lang === 'en' && CHECKLIST_EN[item.id] ? CHECKLIST_EN[item.id] : item.label}</span>
              </button>
            );
          })}
        </div>
      </section>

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
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-xs font-bold text-slate-700 hover:border-brand-primary cursor-pointer"
              >
                {pickedSelections.length > 0
                  ? tr(`Đã chọn ${pickedSelections.length}/10 phòng (nhấn để chỉnh sửa)`, `${pickedSelections.length}/10 stops selected (click to edit)`)
                  : tr('Tìm & chọn 1–10 phòng từ toàn bộ kho tin...', 'Search & pick 1–10 rooms across all listings...')}
              </button>
              {pickedSelections.length > 0 && (
                <div className="max-h-32 overflow-y-auto space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-2 text-[11px]">
                  {pickedSelections.map((p) => {
                    const room = p.roomId ? db.rooms.find((r) => r.id === p.roomId) : undefined;
                    const lst = db.listings.find((l) => l.id === p.listingId);
                    return (
                      <div key={p.selectionId} className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5">
                        <span className="truncate font-medium text-slate-800">
                          {p.visitType === 'BUILDING_VISIT'
                            ? `${tr('[Tòa nhà]', '[Building]')} ${lst?.title || p.listingId}`
                            : `${lst?.title || p.listingId} · ${room?.code || p.roomId}`}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPickedSelections((prev) => prev.filter((x) => x.selectionId !== p.selectionId))}
                          className="text-rose-600 hover:underline shrink-0 cursor-pointer"
                        >
                          {tr('Bỏ', 'Remove')}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
              {draftStatus !== 'IDLE' && (
                <div
                  role="status"
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] ${
                    draftStatus === 'PERSISTED'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : draftStatus === 'SESSION_ONLY'
                        ? 'border-amber-200 bg-amber-50 text-amber-900'
                        : draftStatus === 'FAILED'
                          ? 'border-rose-200 bg-rose-50 text-rose-800'
                          : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  <span className="truncate">
                    {draftStatus === 'SAVING' && tr('Đang lưu bản nháp...', 'Saving draft...')}
                    {draftStatus === 'PERSISTED' && tr('Đã lưu bản nháp', 'Draft saved')}
                    {draftStatus === 'SESSION_ONLY' &&
                      tr('Chỉ lưu trong phiên hiện tại (SESSION_ONLY)', 'Session only — may be lost on refresh')}
                    {draftStatus === 'FAILED' && (draftStatusMsg || tr('Không thể lưu bản nháp', 'Unable to save draft'))}
                  </span>
                  {(draftStatus === 'SESSION_ONLY' || draftStatus === 'FAILED') && (
                    <button
                      type="button"
                      onClick={persistCurrentDraftNow}
                      className="shrink-0 rounded-lg border border-current px-2 py-0.5 font-bold cursor-pointer"
                    >
                      {tr('Thử lại', 'Retry')}
                    </button>
                  )}
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowCreate(false)} className="rounded-xl border px-4 py-2 text-xs font-semibold cursor-pointer">{tr('Đóng', 'Close')}</button>
                <button type="submit" disabled={pickedSelections.length === 0} className="rounded-xl bg-brand-primary px-4 py-2 text-xs font-bold text-white disabled:opacity-40 cursor-pointer">{tr('Tạo hành trình', 'Create')}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ListingPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        multiSelect
        allowBuildingVisit
        maxSelection={10}
        selectedSelections={pickedSelections}
        onConfirm={(picks) => setPickedSelections(picks)}
      />
    </div>
  );
}
