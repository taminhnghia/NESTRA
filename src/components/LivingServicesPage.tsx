import { useMemo, useState } from 'react';
import {
  ShieldCheck,
  Wrench,
  Send,
  X,
  ClipboardList,
  CheckCircle2,
  Calendar,
  AlertTriangle,
  Star,
} from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import {
  LIVING_SERVICE_CATEGORIES,
  type LivingServiceCategoryKey,
  type LivingServiceProvider,
} from '../types/v14';
import {
  customerAcceptQuote,
  openServiceDispute,
  providerSendQuote,
  scheduleServiceRequest,
  submitLivingServiceRequest,
  submitServiceReview,
  transitionServiceRequestStatus,
} from '../services/livingServiceService';
import { formatCurrencyLocalized } from '../i18n/content';
import { getCityLabel } from '../i18n/labels';
import { getVietnamDateString } from '../utils/vietnamTime';

const STATUS_STYLE: Record<string, string> = {
  REQUESTED: 'bg-slate-100 text-slate-700',
  SUBMITTED: 'bg-slate-100 text-slate-700',
  RECEIVED: 'bg-blue-50 text-blue-700',
  CONTACTED: 'bg-blue-50 text-blue-700',
  QUOTED: 'bg-amber-50 text-amber-700',
  ACCEPTED: 'bg-emerald-50 text-emerald-700',
  SCHEDULED: 'bg-indigo-50 text-indigo-700',
  IN_PROGRESS: 'bg-purple-50 text-purple-700',
  COMPLETED: 'bg-emerald-100 text-emerald-800',
  CANCELLED: 'bg-rose-50 text-rose-700',
  DISPUTED: 'bg-orange-100 text-orange-800',
};

export function LivingServicesPage({
  initialTab = 'PROVIDERS',
  providerSlug,
}: {
  initialTab?: 'PROVIDERS' | 'MY_REQUESTS';
  providerSlug?: string;
}) {
  const { db, currentUser, commitDbState, showToast } = useAppStore();
  const { lang, tr } = useLanguage();

  const [tab, setTab] = useState<'PROVIDERS' | 'MY_REQUESTS'>(initialTab);
  const [selectedCat, setSelectedCat] = useState<'ALL' | LivingServiceCategoryKey>('ALL');
  const [requestProvider, setRequestProvider] = useState<LivingServiceProvider | null>(null);
  const [detailProvider, setDetailProvider] = useState<LivingServiceProvider | null>(() =>
    providerSlug ? (db.livingServiceProviders || []).find((p) => p.id === providerSlug) || null : null
  );
  const [contactName, setContactName] = useState(currentUser.role === 'guest' ? '' : currentUser.fullName);
  const [contactPhone, setContactPhone] = useState(currentUser.role === 'guest' ? '' : currentUser.phone);
  const [preferredDate, setPreferredDate] = useState(
    getVietnamDateString(new Date(Date.now() + 86_400_000).toISOString())
  );
  const [note, setNote] = useState('');

  const [reviewDraft, setReviewDraft] = useState<{ requestId: string; rating: number; comment: string } | null>(null);
  const [disputeDraft, setDisputeDraft] = useState<{ requestId: string; reason: string; detail: string } | null>(null);

  const providers = useMemo(() => {
    const list = db.livingServiceProviders || [];
    return selectedCat === 'ALL' ? list : list.filter((p) => p.category === selectedCat);
  }, [db.livingServiceProviders, selectedCat]);

  const myRequests = useMemo(() => {
    const isAdmin = currentUser.role === 'admin' || currentUser.role === 'super_admin';
    return (db.livingServiceRequests || []).filter((r) => isAdmin || r.userId === currentUser.id);
  }, [db.livingServiceRequests, currentUser]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestProvider) return;
    const res = submitLivingServiceRequest(db, currentUser, {
      providerId: requestProvider.id,
      category: requestProvider.category,
      city: requestProvider.cities[0] || 'TP. Hồ Chí Minh',
      district: requestProvider.districts[0] || '',
      preferredDate,
      contactName,
      contactPhone,
      note,
    });
    if (!res.ok) {
      showToast(res.error, 'info');
      return;
    }
    commitDbState(res.nextState, tr('Đã gửi yêu cầu dịch vụ (trạng thái: REQUESTED).', 'Service request submitted.'));
    setRequestProvider(null);
    setNote('');
    setTab('MY_REQUESTS');
  };

  return (
    <div className="mx-auto max-w-6xl px-3 py-4 sm:px-6 sm:py-8" data-testid="living-services-page">
      <div className="mb-3.5 sm:mb-6 flex flex-col justify-between gap-2.5 sm:gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-brand-primary">
            NESTRA Living Services • V1.5
          </span>
          <h1 className="mt-0.5 sm:mt-1 flex items-center gap-1.5 sm:gap-2 text-xl font-extrabold text-slate-900 sm:text-3xl leading-tight">
            <Wrench className="h-5 w-5 sm:h-7 sm:w-7 shrink-0 text-brand-primary" />
            {tr('Dịch vụ sinh hoạt & chuyển nhà', 'Living Services Marketplace')}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-snug line-clamp-2 sm:line-clamp-none">
            {tr(
              'Theo dõi đầy đủ quy trình Yêu cầu → Báo giá → Chấp nhận → Hẹn lịch → Hoàn tất → Đánh giá. Không thu tiền giả trực tuyến.',
              'Track Request → Quote → Accept → Schedule → Complete → Review. No fake online payments.'
            )}
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTab('PROVIDERS')}
            className={`rounded-xl px-3 py-1.5 sm:px-4 sm:py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${tab === 'PROVIDERS' ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-700'}`}
          >
            {tr('Danh sách đối tác', 'Providers')} ({providers.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('MY_REQUESTS')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 sm:px-4 sm:py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${tab === 'MY_REQUESTS' ? 'bg-brand-primary text-white' : 'border border-slate-200 bg-white text-slate-700'}`}
          >
            <ClipboardList className="h-3.5 w-3.5" />
            {tr('Yêu cầu của tôi', 'My requests')} ({myRequests.length})
          </button>
        </div>
      </div>

      {tab === 'PROVIDERS' && (
        <>
          <div className="mb-3.5 sm:mb-6 flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 sm:gap-2 pb-1 sm:pb-0">
            <button
              type="button"
              onClick={() => setSelectedCat('ALL')}
              className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 sm:px-3 text-xs font-semibold cursor-pointer ${
                selectedCat === 'ALL' ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-700'
              }`}
            >
              {tr('Tất cả (12)', 'All (12)')}
            </button>
            {LIVING_SERVICE_CATEGORIES.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setSelectedCat(c.key)}
                className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 sm:px-3 text-xs font-semibold cursor-pointer ${
                  selectedCat === c.key ? 'bg-brand-primary text-white' : 'border border-slate-200 bg-white text-slate-700'
                }`}
              >
                {lang === 'vi' ? c.vi : c.en}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {providers.map((p) => {
              const cat = LIVING_SERVICE_CATEGORIES.find((c) => c.key === p.category);
              const reviews = (db.livingServiceReviews || []).filter((r) => r.providerId === p.id);
              const avg =
                reviews.length > 0
                  ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
                  : null;
              return (
                <div key={p.id} className="min-w-0 flex flex-col rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-5 shadow-xs">
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700 truncate">
                      {lang === 'vi' ? cat?.vi : cat?.en}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {p.verified && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] sm:text-[11px] font-bold text-emerald-700 whitespace-nowrap">
                          <ShieldCheck className="h-3.5 w-3.5" /> {tr('Xác minh mẫu', 'Demo verified')}
                        </span>
                      )}
                      {p.isDemo && (
                        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">DEMO</span>
                      )}
                    </div>
                  </div>
                  <h3 className="mt-1.5 sm:mt-2 text-sm sm:text-base font-extrabold text-slate-900">{p.name}</h3>
                  <p className="mt-0.5 text-[11px] sm:text-xs text-slate-500">
                    {p.cities.map((c) => getCityLabel(c, lang)).join(', ')} • {p.phoneMasked}
                  </p>
                  {avg && (
                    <p className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                      <Star className="h-3.5 w-3.5 fill-amber-400" /> {avg} ({reviews.length})
                    </p>
                  )}
                  <p className="mt-1.5 text-xs text-slate-700 line-clamp-2">{lang === 'vi' ? p.descriptionVi : p.descriptionEn}</p>
                  <div className="mt-2.5 rounded-xl bg-slate-50 px-2.5 py-2 text-xs">
                    <span className="text-slate-500">{tr('Giá tham khảo:', 'Ref. price:')} </span>
                    <span className="font-bold text-slate-900">
                      {formatCurrencyLocalized(p.referencePriceMin, lang)} – {formatCurrencyLocalized(p.referencePriceMax, lang)}
                    </span>
                    <span className="text-slate-500"> / {lang === 'vi' ? p.priceUnitVi : p.priceUnitEn}</span>
                  </div>
                  <div className="mt-auto pt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailProvider(p)}
                      className="rounded-xl border border-slate-200 px-3 py-1.5 sm:py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      {tr('Chi tiết', 'Details')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRequestProvider(p)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-1.5 sm:py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {tr('Gửi yêu cầu', 'Request quote')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {tab === 'MY_REQUESTS' && (
        <div className="space-y-4">
          {myRequests.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              {tr('Bạn chưa có yêu cầu dịch vụ nào.', 'You have no service requests yet.')}
            </div>
          ) : (
            myRequests.map((req) => {
              const cat = LIVING_SERVICE_CATEGORIES.find((c) => c.key === req.category);
              const quotes = (db.livingServiceQuotes || []).filter((q) => q.requestId === req.id);
              const existingReview = (db.livingServiceReviews || []).find((rv) => rv.requestId === req.id);

              return (
                <div key={req.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${STATUS_STYLE[req.status] || 'bg-slate-100'}`}>
                          {req.status}
                        </span>
                        <span className="text-xs font-bold text-slate-800">{lang === 'vi' ? cat?.vi : cat?.en}</span>
                        {req.isDemo && (
                          <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">DEMO</span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {req.district}, {getCityLabel(req.city, lang)} • {tr('Ngày mong muốn:', 'Preferred:')} {req.preferredDate}
                      </p>
                      <p className="mt-1 text-sm text-slate-700">{req.note}</p>
                    </div>
                  </div>

                  {/* Quotes */}
                  {quotes.length > 0 && (
                    <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {tr('Báo giá tham khảo', 'Quotes')} ({quotes.length})
                      </p>
                      {quotes.map((q) => (
                        <div key={q.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-2.5 text-xs border border-slate-200">
                          <div>
                            <p className="font-bold text-slate-900">{q.providerName}</p>
                            <p className="text-slate-500">{q.includedItems}</p>
                            <p className="text-[10px] text-slate-400">{tr('Loại trừ:', 'Excluded:')} {q.excludedItems}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-extrabold text-brand-primary">{formatCurrencyLocalized(q.quotedPrice, lang)}</p>
                            <span className="text-[10px] font-semibold text-slate-500">{q.status}</span>
                            {req.status === 'QUOTED' && q.status === 'PENDING' && (
                              <button
                                type="button"
                                onClick={() => {
                                  const res = customerAcceptQuote(db, currentUser, req.id, q.id);
                                  if (res.ok) commitDbState(res.nextState, tr('Đã chấp nhận báo giá (chưa thu tiền online).', 'Quote accepted.'));
                                  else showToast(res.error, 'info');
                                }}
                                className="mt-1 block rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white"
                              >
                                {tr('Chấp nhận báo giá', 'Accept quote')}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Workflow Actions (clearly labeled demo provider simulation where needed) */}
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    {(req.status === 'REQUESTED' || req.status === 'SUBMITTED') && (
                      <button
                        type="button"
                        onClick={() => {
                          const res = providerSendQuote(db, currentUser, {
                            requestId: req.id,
                            providerId: req.providerId || db.livingServiceProviders?.[0]?.id || 'demo-provider',
                            quotedPrice: 450_000,
                            estimatedDurationLabel: '2 giờ',
                            includedItems: 'Nhân công và dụng cụ tiêu chuẩn',
                            excludedItems: 'Vật tư phát sinh ngoài gói',
                          });
                          if (res.ok) commitDbState(res.nextState, tr('[DEMO] Đối tác đã gửi báo giá mẫu.', '[DEMO] Sample quote sent.'));
                          else showToast(res.error, 'info');
                        }}
                        className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 font-bold text-amber-800"
                      >
                        [DEMO] {tr('Giả lập đối tác gửi báo giá', 'Simulate quote')}
                      </button>
                    )}
                    {req.status === 'ACCEPTED' && (
                      <button
                        type="button"
                        onClick={() => {
                          const res = scheduleServiceRequest(db, currentUser, req.id, req.preferredDate, '09:00 – 11:00');
                          if (res.ok) commitDbState(res.nextState, tr('Đã hẹn lịch thực hiện.', 'Scheduled.'));
                          else showToast(res.error, 'info');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 font-bold text-white"
                      >
                        <Calendar className="h-3 w-3" /> {tr('Chốt lịch hẹn', 'Schedule')}
                      </button>
                    )}
                    {req.status === 'SCHEDULED' && (
                      <button
                        type="button"
                        onClick={() => {
                          const res = transitionServiceRequestStatus(db, currentUser, req.id, 'IN_PROGRESS', 'Bắt đầu thực hiện');
                          if (res.ok) commitDbState(res.nextState, tr('Đã chuyển sang Đang thực hiện.', 'Marked in progress.'));
                        }}
                        className="rounded-lg bg-purple-600 px-2.5 py-1 font-bold text-white"
                      >
                        {tr('Bắt đầu làm', 'Start work')}
                      </button>
                    )}
                    {req.status === 'IN_PROGRESS' && (
                      <button
                        type="button"
                        onClick={() => {
                          const res = transitionServiceRequestStatus(db, currentUser, req.id, 'COMPLETED', 'Khách xác nhận hoàn tất');
                          if (res.ok) commitDbState(res.nextState, tr('Đã hoàn tất dịch vụ!', 'Completed!'));
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 font-bold text-white"
                      >
                        <CheckCircle2 className="h-3 w-3" /> {tr('Xác nhận hoàn tất', 'Complete')}
                      </button>
                    )}
                    {req.status === 'COMPLETED' && !existingReview && (
                      <button
                        type="button"
                        onClick={() => setReviewDraft({ requestId: req.id, rating: 5, comment: '' })}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 font-bold text-white"
                      >
                        <Star className="h-3 w-3" /> {tr('Đánh giá dịch vụ', 'Review')}
                      </button>
                    )}
                    {!['COMPLETED', 'CANCELLED', 'DISPUTED'].includes(req.status) && (
                      <button
                        type="button"
                        onClick={() => {
                          const res = transitionServiceRequestStatus(db, currentUser, req.id, 'CANCELLED', 'Khách hủy yêu cầu');
                          if (res.ok) commitDbState(res.nextState, tr('Đã hủy yêu cầu.', 'Cancelled.'));
                          else showToast(res.error, 'info');
                        }}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold text-slate-600"
                      >
                        {tr('Hủy', 'Cancel')}
                      </button>
                    )}
                    {['ACCEPTED', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED'].includes(req.status) && (
                      <button
                        type="button"
                        onClick={() => setDisputeDraft({ requestId: req.id, reason: '', detail: '' })}
                        className="inline-flex items-center gap-1 rounded-lg border border-orange-200 px-2.5 py-1 font-semibold text-orange-700"
                      >
                        <AlertTriangle className="h-3 w-3" /> {tr('Báo sự cố', 'Dispute')}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Provider Detail Modal */}
      {detailProvider && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-extrabold text-slate-900">{detailProvider.name}</h2>
              <button type="button" onClick={() => setDetailProvider(null)} className="rounded-lg p-1 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-2 text-sm text-slate-700">
              <p>{lang === 'vi' ? detailProvider.descriptionVi : detailProvider.descriptionEn}</p>
              <p className="text-xs text-slate-500">
                {tr('Khu vực phục vụ:', 'Coverage:')} {detailProvider.districts.join(', ')}
              </p>
              <p className="text-xs text-slate-500">
                {lang === 'vi' ? detailProvider.responseTimeLabelVi : detailProvider.responseTimeLabelEn}
              </p>
              <button
                type="button"
                onClick={() => {
                  const p = detailProvider;
                  setDetailProvider(null);
                  setRequestProvider(p);
                }}
                className="mt-3 w-full rounded-xl bg-brand-primary py-2.5 text-sm font-bold text-white"
              >
                {tr('Gửi yêu cầu báo giá', 'Request quote')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Request Modal */}
      {requestProvider && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-extrabold text-slate-900">{requestProvider.name}</h2>
              <button type="button" onClick={() => setRequestProvider(null)} className="rounded-lg p-1 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-4 space-y-3 text-sm">
              <input value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder={tr('Họ tên liên hệ', 'Contact name')} className="w-full rounded-xl border border-slate-200 px-3 py-2" required />
              <input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder={tr('Số điện thoại', 'Phone number')} className="w-full rounded-xl border border-slate-200 px-3 py-2" required />
              <input type="date" value={preferredDate} onChange={(e) => setPreferredDate(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
              <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr('Mô tả phòng, khối lượng công việc...', 'Describe room & work scope...')} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
              <button type="submit" className="w-full rounded-xl bg-brand-primary py-2.5 text-sm font-bold text-white">
                {tr('Gửi yêu cầu (chưa thu tiền online)', 'Submit request (no online payment)')}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Review Modal */}
      {reviewDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
            <h3 className="text-base font-extrabold text-slate-900">{tr('Đánh giá dịch vụ', 'Review Service')}</h3>
            <div className="mt-3 flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" onClick={() => setReviewDraft({ ...reviewDraft, rating: n })}>
                  <Star className={`h-6 w-6 ${n <= reviewDraft.rating ? 'fill-amber-400 text-amber-500' : 'text-slate-300'}`} />
                </button>
              ))}
            </div>
            <textarea rows={3} value={reviewDraft.comment} onChange={(e) => setReviewDraft({ ...reviewDraft, comment: e.target.value })} placeholder={tr('Nhận xét của bạn...', 'Your review...')} className="mt-3 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <div className="mt-3 flex justify-end gap-2">
              <button type="button" onClick={() => setReviewDraft(null)} className="rounded-lg border px-3 py-1.5 text-xs font-semibold">{tr('Đóng', 'Close')}</button>
              <button
                type="button"
                onClick={() => {
                  const res = submitServiceReview(db, currentUser, reviewDraft);
                  if (res.ok) {
                    commitDbState(res.nextState, tr('Đã gửi đánh giá!', 'Review submitted!'));
                    setReviewDraft(null);
                  } else showToast(res.error, 'info');
                }}
                className="rounded-lg bg-brand-primary px-3 py-1.5 text-xs font-bold text-white"
              >
                {tr('Gửi', 'Submit')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dispute Modal */}
      {disputeDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
            <h3 className="text-base font-extrabold text-slate-900">{tr('Báo sự cố / tranh chấp', 'Report Issue / Dispute')}</h3>
            <input value={disputeDraft.reason} onChange={(e) => setDisputeDraft({ ...disputeDraft, reason: e.target.value })} placeholder={tr('Lý do ngắn gọn', 'Short reason')} className="mt-3 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <textarea rows={3} value={disputeDraft.detail} onChange={(e) => setDisputeDraft({ ...disputeDraft, detail: e.target.value })} placeholder={tr('Chi tiết sự việc...', 'Details...')} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <div className="mt-3 flex justify-end gap-2">
              <button type="button" onClick={() => setDisputeDraft(null)} className="rounded-lg border px-3 py-1.5 text-xs font-semibold">{tr('Đóng', 'Close')}</button>
              <button
                type="button"
                onClick={() => {
                  const res = openServiceDispute(db, currentUser, disputeDraft);
                  if (res.ok) {
                    commitDbState(res.nextState, tr('Đã mở phiếu báo sự cố.', 'Dispute opened.'));
                    setDisputeDraft(null);
                  } else showToast(res.error, 'info');
                }}
                className="rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-bold text-white"
              >
                {tr('Gửi báo sự cố', 'Submit dispute')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
