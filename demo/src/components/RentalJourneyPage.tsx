import { useMemo, useState } from 'react';
import {
  Compass,
  Heart,
  GitCompare,
  Calendar,
  Handshake,
  CheckSquare,
  MessageSquare,
  ShieldCheck,
  ArrowRight,
  Layers,
  Info,
  FileEdit,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { PIPELINE_STAGE_META, type PipelineStage } from '../types/v16';
import { buildRentalPipelines, buildUniversalRentalJourneys } from '../services/rentalPipelineService';
import { deleteDraft, listDraftsForUser } from '../services/draftCenterService';
import { getLocalizedListingTitle } from '../i18n/content';

export function RentalJourneyPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { db, currentUser, activeWorkspace, showToast } = useAppStore();
  const { lang, tr } = useLanguage();
  const [draftTick, setDraftTick] = useState(0);

  const pipelines = useMemo(() => buildRentalPipelines(db, currentUser), [db, currentUser]);
  const universalJourneys = useMemo(
    () => buildUniversalRentalJourneys(db, currentUser, activeWorkspace.id),
    [db, currentUser, activeWorkspace.id]
  );
  const activeDrafts = useMemo(
    () => listDraftsForUser({ userId: currentUser.id, workspaceId: activeWorkspace.id }),
    [currentUser.id, activeWorkspace.id, draftTick]
  );
  const hasSessionOnlyDraft = activeDrafts.some((d) => d.persistenceState === 'SESSION_ONLY');

  const stageMap = useMemo(() => {
    const map = new Map<PipelineStage, { vi: string; en: string; order: number }>();
    for (const m of PIPELINE_STAGE_META) map.set(m.stage, { vi: m.vi, en: m.en, order: m.order });
    return map;
  }, []);

  const userCollections = (db.userCollections || []).filter((c) => c.userId === currentUser.id);
  const collectionListingIds = new Set(userCollections.flatMap((c) => c.items.map((it) => it.listingId)));
  const savedCount =
    currentUser.id === 'usr-seeker-1'
      ? new Set([...db.savedListingIds, ...collectionListingIds]).size
      : collectionListingIds.size;
  const compareCount = currentUser.id === 'usr-seeker-1' ? db.compareListingIds.length : 0;
  const requestCount = (db.rentalRequests || []).filter((r) => r.authorUserId === currentUser.id).length;
  const tourCount = (db.tourItineraries || []).filter((t) => t.userId === currentUser.id).length;
  const offerCount = (db.rentalOffers || []).filter(
    (o) => o.renterUserId === currentUser.id || o.hostUserId === currentUser.id
  ).length;
  const convCount = (db.conversations || []).filter((c) => c.participantUserIds.includes(currentUser.id)).length;
  const checklist = (db.moveInChecklists || []).find((c) => c.userId === currentUser.id);
  const moveInPct =
    checklist && checklist.tasks.length > 0
      ? Math.round((checklist.tasks.filter((t) => t.done).length / checklist.tasks.length) * 100)
      : 0;

  const steps = [
    {
      step: 1,
      title: tr('Tìm kiếm & Nhu cầu thuê', 'Search & Rental Requests'),
      desc: tr('Lưu tiêu chí tìm kiếm hoặc đăng nhu cầu để chủ nhà đề xuất phòng trống.', 'Save searches or post a request so hosts propose matching rooms.'),
      stat: `${requestCount} ${tr('nhu cầu đang quản lý', 'requests')}`,
      cta: tr('Đăng / xem nhu cầu', 'Open requests'),
      path: '/yeu-cau-thue',
      icon: Compass,
    },
    {
      step: 2,
      title: tr('Phòng đã lưu', 'Saved Listings'),
      desc: tr('Quản lý bộ sưu tập phòng ưng ý để theo dõi giá và tình trạng còn trống.', 'Track shortlisted rooms, prices, and availability.'),
      stat: `${savedCount} ${tr('phòng đã lưu', 'saved')}`,
      cta: tr('Mở danh sách lưu', 'View saved'),
      path: '/da-luu',
      icon: Heart,
    },
    {
      step: 3,
      title: tr('So sánh chi phí thực tế', 'True Cost Comparison'),
      desc: tr('Đối chiếu tiền thuê + điện nước + gửi xe + chi phí dọn vào.', 'Compare rent + utilities + parking + move-in costs side by side.'),
      stat: `${compareCount} ${tr('phòng đang so sánh', 'comparing')}`,
      cta: tr('So sánh ngay', 'Open compare'),
      path: '/so-sanh',
      icon: GitCompare,
    },
    {
      step: 4,
      title: tr('Hành trình xem phòng & Chat', 'Viewing Tour & Messages'),
      desc: tr('Lên lịch xem nhiều phòng trong ngày và trao đổi trực tiếp qua NESTRA Chat.', 'Plan multi-stop tours and message hosts directly.'),
      stat: `${tourCount} ${tr('hành trình', 'tours')} • ${convCount} ${tr('hội thoại', 'chats')}`,
      cta: tr('Lập hành trình xem', 'Plan tour'),
      path: '/hanh-trinh-xem-phong',
      icon: Calendar,
    },
    {
      step: 5,
      title: tr('Thương lượng giá thuê (Offer)', 'Rental Offers & Negotiation'),
      desc: tr('Gửi mức giá đề nghị, phản đề xuất rõ ràng và khóa lịch sử khi đồng thuận.', 'Negotiate rent, deposit & term with full version history.'),
      stat: `${offerCount} ${tr('đề nghị giá', 'offers')}`,
      cta: tr('Mở đề nghị giá', 'Open offers'),
      path: '/de-nghi-gia',
      icon: Handshake,
    },
    {
      step: 6,
      title: tr('Chuẩn bị chuyển nhà', 'Move-In Preparation'),
      desc: tr('Hoàn tất 12 nhóm việc từ chốt chỉ số điện nước đến đặt dịch vụ chuyển đồ.', 'Complete 12 move-in task groups linked to Living Services.'),
      stat: `${moveInPct}% ${tr('hoàn thành', 'complete')}`,
      cta: tr('Mở checklist chuyển nhà', 'Open checklist'),
      path: '/chuyen-nha',
      icon: CheckSquare,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl min-w-0 px-3 py-4 sm:px-6 sm:py-8 space-y-4 sm:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 sm:gap-4 min-w-0">
        <div className="min-w-0">
          <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-brand-primary">
            NESTRA Journey • V1.6
          </span>
          <h1 className="mt-0.5 text-xl font-extrabold text-slate-900 sm:mt-1 sm:text-3xl leading-tight">
            {tr('Hành trình thuê nhà của tôi', 'My Rental Journey')}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-snug">
            {tr(
              'Theo dõi trọn vẹn 6 bước từ tìm phòng đến ngày dọn vào ở cùng pipeline kết nối trực tiếp từng phòng.',
              'Track all 6 steps from search to move-in with live connected room pipelines.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('/tin-nhan')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-bold text-slate-700 cursor-pointer whitespace-nowrap"
          >
            <MessageSquare className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-brand-primary" /> {tr('Tin nhắn', 'Messages')} ({convCount})
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/ho-so-thue')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
          >
            <ShieldCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> Rental Passport
          </button>
        </div>
      </div>

      {/* Personal Rental Command Center — Active Drafts (Draft Center 2.0) */}
      <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-5 shadow-xs space-y-2.5 sm:space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2">
            <FileEdit className="h-5 w-5 text-brand-primary" />
            <h2 className="text-base font-extrabold text-slate-900">
              {tr('Trung tâm bản nháp (Draft Center 2.0)', 'Draft Center 2.0')} ({activeDrafts.length})
            </h2>
          </div>
          <span className="text-[11px] font-semibold text-slate-500">
            {tr('Hành trình hợp nhất:', 'Unified journeys:')} {universalJourneys.length}
          </span>
        </div>

        {hasSessionOnlyDraft && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              {tr(
                'Một số bản nháp chỉ đang lưu tạm trong phiên (SESSION_ONLY) và có thể mất sau khi tải lại trang.',
                'Some drafts are stored in session memory only (SESSION_ONLY) and may not survive a page reload.'
              )}
            </span>
          </div>
        )}

        {activeDrafts.length === 0 ? (
          <p className="text-xs text-slate-500">
            {tr(
              'Chưa có bản nháp nào đang lưu cho tài khoản & workspace hiện tại.',
              'No active drafts for the current account and workspace.'
            )}
          </p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {activeDrafts.map((d) => (
              <div
                key={`${d.draftType}:${d.draftId}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-[#E5F8F2] px-1.5 py-0.5 text-[10px] font-bold text-[#007F64]">
                      {d.draftType}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500">
                      {d.persistenceState || 'PERSISTED'}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-slate-700">
                    {d.draftId} · {new Date(d.updatedAt).toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN')}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={tr(`Xóa bản nháp ${d.draftId}`, `Delete draft ${d.draftId}`)}
                  onClick={() => {
                    const delRes = deleteDraft({
                      userId: currentUser.id,
                      workspaceId: activeWorkspace.id,
                      draftType: d.draftType,
                      draftId: d.draftId,
                    });
                    if (!delRes.ok) {
                      showToast(
                        delRes.error || tr('Không thể xóa bản nháp khỏi bộ nhớ thiết bị.', 'Unable to delete draft from device storage.'),
                        'info'
                      );
                    }
                    setDraftTick((t) => t + 1);
                  }}
                  className="rounded-lg border border-slate-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Connected Rental Pipeline (Derived live from Chat / Viewing / Offer / Passport / Move-In) */}
      <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-5 shadow-xs space-y-3 sm:space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <Layers className="h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-brand-primary" />
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
              {tr('Pipeline giao dịch đang kết nối', 'Connected Rental Pipeline')} ({pipelines.length})
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 sm:px-2.5 sm:py-1 text-[10px] sm:text-[11px] font-semibold text-slate-600 shrink-0">
            <Info className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />
            {tr('Chưa tạo hợp đồng pháp lý', 'No legal contract created')}
          </span>
        </div>

        {pipelines.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500">
            {tr(
              'Chưa có pipeline giao dịch nào cho tài khoản hiện tại. Hãy nhắn tin, đặt lịch xem phòng hoặc gửi đề nghị giá từ trang chi tiết phòng.',
              'No active pipelines for this account yet. Start a chat, request a viewing, or submit an offer from any listing page.'
            )}
          </div>
        ) : (
          <div className="grid min-w-0 grid-cols-1 gap-2.5 sm:gap-3 md:grid-cols-2">
            {pipelines.map((p) => {
              const meta = stageMap.get(p.currentStage);
              const badgeClass =
                p.currentStage === 'CANCELLED' || p.currentStage === 'LOST'
                  ? 'bg-rose-50 text-rose-700'
                  : p.currentStage === 'COMPLETED' || p.currentStage === 'TERMS_AGREED'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-blue-50 text-blue-700';

              return (
                <div key={p.key} className="w-full max-w-full min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:p-4 space-y-2">
                  <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-1.5 sm:gap-2 min-w-0 w-full">
                    <div className="min-w-0 flex-1 w-full sm:w-auto">
                      <p className="truncate text-xs sm:text-sm font-extrabold text-slate-900">
                        {getLocalizedListingTitle(p.listingId, p.listingTitle, lang)}
                      </p>
                      <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                        {tr('Phòng', 'Room')}: <strong className="text-slate-700">{p.roomCode || p.roomId}</strong>
                      </p>
                    </div>
                    <span className={`shrink-0 max-w-full rounded-lg px-2 py-0.5 text-[10px] font-bold leading-tight whitespace-normal sm:whitespace-nowrap ${badgeClass}`}>
                      {meta ? (lang === 'en' ? meta.en : meta.vi) : p.currentStage}
                    </span>
                  </div>

                  <p className="text-[10px] sm:text-[11px] font-semibold text-amber-800 leading-snug break-words">
                    {tr(
                      'Lưu ý: Chưa tạo hợp đồng pháp lý (bước đồng thuận chỉ ghi nhận điều khoản dự kiến).',
                      'Note: No legal contract created yet (agreed terms are non-binding until signed externally).'
                    )}
                  </p>

                  <div className="flex flex-wrap gap-1.5 pt-0.5 text-[11px] font-semibold">
                    {p.conversationId && (
                      <button
                        type="button"
                        onClick={() => onNavigate(`/tin-nhan/${encodeURIComponent(p.conversationId!)}`)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-700 hover:border-brand-primary cursor-pointer"
                      >
                        {tr('Mở Chat', 'Open Chat')}
                      </button>
                    )}
                    {p.appointmentId && (
                      <button
                        type="button"
                        onClick={() => onNavigate('/lich-xem')}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-700 hover:border-brand-primary cursor-pointer"
                      >
                        {tr('Lịch xem', 'Viewing')}
                      </button>
                    )}
                    {p.offerId && (
                      <button
                        type="button"
                        onClick={() => onNavigate(`/de-nghi-gia/${encodeURIComponent(p.offerId!)}`)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-700 hover:border-brand-primary cursor-pointer"
                      >
                        {tr('Đề nghị giá', 'Offer')}
                      </button>
                    )}
                    {p.passportGrantId && (
                      <button
                        type="button"
                        onClick={() => onNavigate('/ho-so-thue')}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-700 hover:border-brand-primary cursor-pointer"
                      >
                        Passport
                      </button>
                    )}
                    {p.checklistId && (
                      <button
                        type="button"
                        onClick={() => onNavigate('/chuyen-nha')}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-700 hover:border-brand-primary cursor-pointer"
                      >
                        {tr('Chuyển nhà', 'Move-in')}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid min-w-0 grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
        {steps.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.step} className="min-w-0 flex flex-col rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl bg-brand-primary-light text-brand-primary">
                  <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                </span>
                <span className="rounded-lg bg-slate-100 px-2 py-0.5 sm:px-2.5 sm:py-1 text-[10px] sm:text-[11px] font-bold text-slate-700">
                  {tr('Bước', 'Step')} {s.step}/6
                </span>
              </div>
              <h2 className="mt-2.5 sm:mt-3 text-sm sm:text-base font-extrabold text-slate-900">{s.title}</h2>
              <p className="mt-1 text-xs text-slate-600 leading-snug">{s.desc}</p>
              <p className="mt-2.5 sm:mt-3 text-xs sm:text-sm font-extrabold text-brand-primary">{s.stat}</p>
              <button
                type="button"
                onClick={() => onNavigate(s.path)}
                className="mt-auto pt-3 sm:pt-4 inline-flex items-center gap-1 text-xs font-bold text-slate-900 hover:text-brand-primary cursor-pointer"
              >
                {s.cta} <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* V2.0 Multi-Journey Workspace */}
      {(db.rentalJourneys || []).length > 0 && (
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-5 space-y-2.5 sm:space-y-3">
          <h2 className="text-sm sm:text-base font-extrabold text-[#102A43]">
            {tr('Các hành trình thuê đang theo dõi (Multi-Journey • V2.0)', 'Active Multi-Journeys (V2.0)')}
          </h2>
          <div className="grid min-w-0 md:grid-cols-2 gap-2.5 sm:gap-3">
            {(db.rentalJourneys || []).map((j) => {
              const doneCount = j.steps.filter((st) => st.status === 'DONE').length;
              return (
                <div key={j.id} className="min-w-0 overflow-hidden rounded-xl border border-slate-200 p-3 sm:p-4 space-y-1.5 sm:space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <span className="font-bold text-[#102A43] text-xs sm:text-sm truncate">{j.title}</span>
                    <span className="shrink-0 rounded-full bg-[#E5F8F2] px-2 py-0.5 text-[10px] font-semibold text-[#007F64]">
                      {j.purpose}
                    </span>
                  </div>
                  <p className="text-slate-500">
                    {j.city} · {j.occupants} {tr('người', 'people')} · {doneCount}/10 {tr('bước hoàn tất', 'steps done')}
                  </p>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full bg-[#00A982]" style={{ width: `${Math.round((doneCount / 10) * 100)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

