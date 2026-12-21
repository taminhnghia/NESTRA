import { useMemo, useState } from 'react';
import { Plus, MapPin, Calendar, Users, Send, CheckCircle2, XCircle, Lock, X } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { PROPERTY_TYPES, type PropertyTypeKey, type RentalRequest } from '../types/v14';
import { createRentalRequest, closeRentalRequest, submitProposalForRequest, updateProposalStatus } from '../services/rentalRequestService';
import { formatCurrencyLocalized, getLocalizedListingTitle } from '../i18n/content';
import { getCityLabel } from '../i18n/labels';
import { getVietnamDateString } from '../utils/vietnamTime';

const CITIES = ['TP. Hồ Chí Minh', 'Hà Nội', 'Đà Nẵng', 'Cần Thơ', 'Hải Phòng', 'Thừa Thiên Huế'];

export function RentalRequestsPage({ onOpenListingById }: { onOpenListingById?: (id: string) => void }) {
  const { db, currentUser, marketplaceListings, commitDbState, showToast } = useAppStore();
  const { lang, tr } = useLanguage();

  const [filterCity, setFilterCity] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [proposeTarget, setProposeTarget] = useState<RentalRequest | null>(null);

  // Create form state
  const [city, setCity] = useState(CITIES[0]);
  const [district, setDistrict] = useState('');
  const [selectedType, setSelectedType] = useState<PropertyTypeKey>('phong-tro');
  const [budgetMin, setBudgetMin] = useState(2_500_000);
  const [budgetMax, setBudgetMax] = useState(4_500_000);
  const [budgetMode, setBudgetMode] = useState<'rent' | 'total_monthly'>('total_monthly');
  const [occupants, setOccupants] = useState(1);
  const [moveInDate, setMoveInDate] = useState(getVietnamDateString(new Date(Date.now() + 7 * 86_400_000).toISOString()));
  const [note, setNote] = useState('');

  // Proposal form state
  const [proposalListingId, setProposalListingId] = useState('');
  const [proposalMessage, setProposalMessage] = useState('');

  const canPropose = ['landlord', 'broker', 'property_manager', 'rental_operator', 'admin', 'super_admin'].includes(
    currentUser.role
  );

  const requests = useMemo(() => {
    const list = db.rentalRequests || [];
    return filterCity ? list.filter((r) => r.city === filterCity) : list;
  }, [db.rentalRequests, filterCity]);

  const availableListingsForProposal = useMemo(
    () => marketplaceListings.filter((l) => l.roomStatus === 'AVAILABLE' || l.roomStatus === 'AVAILABLE_SOON'),
    [marketplaceListings]
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createRentalRequest(db, currentUser, {
      city,
      district,
      preferredPropertyTypes: [selectedType],
      budgetMin,
      budgetMax,
      budgetMode,
      occupants,
      moveInDate,
      leaseTermMonths: 6,
      requiredAmenities: [],
      note,
    });
    if (!res.ok) {
      showToast(res.error, 'info');
      return;
    }
    commitDbState(res.nextState, tr('Đã đăng nhu cầu thuê phòng.', 'Rental request posted.'));
    setCreateOpen(false);
    setNote('');
  };

  const handleSubmitProposal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!proposeTarget) return;
    const chosenId = proposalListingId || availableListingsForProposal[0]?.id;
    if (!chosenId) {
      showToast(tr('Chưa có phòng trống hợp lệ để đề xuất.', 'No available listing to propose.'), 'info');
      return;
    }
    const res = submitProposalForRequest(db, currentUser, proposeTarget.id, chosenId, proposalMessage);
    if (!res.ok) {
      showToast(res.error, 'info');
      return;
    }
    commitDbState(res.nextState, tr('Đã gửi đề xuất phòng phù hợp.', 'Proposal submitted.'));
    setProposeTarget(null);
    setProposalMessage('');
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43]">
            {tr('Chợ nhu cầu thuê phòng', 'Rental Request Marketplace')}
          </h1>
          <p className="text-sm text-[#64748B] mt-1 max-w-2xl">
            {tr(
              'Đăng nhu cầu một lần, nhận đề xuất phòng còn trống thật từ chủ nhà và môi giới. Số điện thoại được ẩn mặc định để bảo vệ quyền riêng tư.',
              'Post your requirements once and receive proposals linked to real available listings. Phone numbers are masked by default.'
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={filterCity}
            onChange={(e) => setFilterCity(e.target.value)}
            className="h-10 px-3 rounded-xl border border-[#E2E8F0] bg-white text-xs font-medium text-[#102A43]"
          >
            <option value="">{tr('Tất cả thành phố', 'All cities')}</option>
            {CITIES.map((c) => (
              <option key={c} value={c}>
                {getCityLabel(c, lang)}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="h-10 px-4 rounded-xl bg-[#00A982] hover:bg-[#007F64] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            {tr('Đăng nhu cầu thuê', 'Post a request')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {requests.map((req) => {
          const isOwner = req.authorUserId === currentUser.id;
          const isClosed = req.status === 'CLOSED' || req.status === 'EXPIRED';
          return (
            <article key={req.id} className="bg-white border border-[#E2E8F0] rounded-2xl p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span
                      className={`px-2 py-0.5 rounded font-semibold ${
                        isClosed
                          ? 'bg-[#F1F5F9] text-[#64748B]'
                          : req.status === 'HAS_PROPOSALS'
                          ? 'bg-[#E5F8F2] text-[#007F64]'
                          : 'bg-sky-50 text-sky-700'
                      }`}
                    >
                      {req.status === 'OPEN'
                        ? tr('Đang mở', 'Open')
                        : req.status === 'HAS_PROPOSALS'
                        ? tr('Có đề xuất', 'Has proposals')
                        : req.status === 'VIEWING'
                        ? tr('Đang xem phòng', 'Viewing')
                        : tr('Đã đóng', 'Closed')}
                    </span>
                    {req.isDemo && (
                      <span className="text-[#64748B] font-medium">{tr('Dữ liệu mẫu', 'Demo')}</span>
                    )}
                    <span className="inline-flex items-center gap-1 text-[#64748B]">
                      <Lock className="w-3 h-3" /> {req.phoneMasked}
                    </span>
                  </div>
                  <h2 className="font-semibold text-[#102A43] mt-1.5 text-sm">
                    {req.authorDisplayName} · {getCityLabel(req.city, lang)} ({req.district})
                  </h2>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-extrabold text-[#007F64] tabular-nums">
                    {formatCurrencyLocalized(req.budgetMin, lang)} – {formatCurrencyLocalized(req.budgetMax, lang)}
                  </div>
                  <div className="text-[11px] text-[#64748B]">
                    {req.budgetMode === 'total_monthly' ? tr('Tổng thực chi/tháng', 'Est. total/mo') : tr('Giá thuê/tháng', 'Base rent/mo')}
                  </div>
                </div>
              </div>

              <p className="text-xs text-[#475569] leading-relaxed">{req.note}</p>

              <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#64748B]">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#00A982]" />
                  {req.district}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-[#00A982]" />
                  {tr(`${req.occupants} người`, `${req.occupants} occupant(s)`)}
                </span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Calendar className="w-3.5 h-3.5 text-[#00A982]" />
                  {tr('Nhận phòng', 'Move-in')}: {req.moveInDate}
                </span>
              </div>

              {req.proposals.length > 0 && (
                <div className="pt-3 border-t border-[#F1F5F9] space-y-2">
                  <div className="text-[11px] font-semibold text-[#102A43]">
                    {tr(`Đề xuất đã nhận (${req.proposals.length})`, `Received proposals (${req.proposals.length})`)}
                  </div>
                  {req.proposals.map((p) => {
                    const lst = db.listings.find((l) => l.id === p.listingId);
                    return (
                      <div key={p.id} className="p-2.5 rounded-xl bg-[#F5F7FA] text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenListingById?.(p.listingId)}
                            className="font-semibold text-[#102A43] hover:text-[#007F64] text-left cursor-pointer"
                          >
                            {lst ? getLocalizedListingTitle(lst.id, lst.title, lang) : p.listingId}
                          </button>
                          <span className="font-bold text-[#007F64] tabular-nums shrink-0">
                            {formatCurrencyLocalized(p.proposedRent, lang)}
                          </span>
                        </div>
                        <p className="text-[#475569]">{p.message}</p>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[11px] text-[#64748B]">
                            {p.senderName} · {p.status}
                          </span>
                          {isOwner && p.status === 'PENDING' && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  const res = updateProposalStatus(db, currentUser, req.id, p.id, 'ACCEPTED');
                                  if (res.ok) commitDbState(res.nextState, tr('Đã chấp nhận đề xuất.', 'Proposal accepted.'));
                                }}
                                className="inline-flex items-center gap-1 text-[#007F64] font-semibold cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" /> {tr('Chấp nhận', 'Accept')}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const res = updateProposalStatus(db, currentUser, req.id, p.id, 'REJECTED');
                                  if (res.ok) commitDbState(res.nextState, tr('Đã từ chối đề xuất.', 'Proposal rejected.'));
                                }}
                                className="inline-flex items-center gap-1 text-[#64748B] font-semibold cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" /> {tr('Từ chối', 'Reject')}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="mt-auto pt-3 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
                {!isClosed && canPropose ? (
                  <button
                    type="button"
                    onClick={() => {
                      setProposeTarget(req);
                      setProposalListingId(availableListingsForProposal[0]?.id || '');
                    }}
                    className="h-8 px-3 rounded-lg bg-[#E5F8F2] text-[#007F64] hover:bg-[#00A982] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {tr('Gửi phòng phù hợp', 'Propose a unit')}
                  </button>
                ) : (
                  <span className="text-[11px] text-[#64748B]">
                    {!canPropose
                      ? tr('Chỉ chủ nhà / môi giới gửi đề xuất', 'Hosts & brokers can propose')
                      : tr('Nhu cầu đã đóng', 'Request closed')}
                  </span>
                )}
                {isOwner && !isClosed && (
                  <button
                    type="button"
                    onClick={() => {
                      const res = closeRentalRequest(db, currentUser, req.id);
                      if (res.ok) commitDbState(res.nextState, tr('Đã đóng nhu cầu thuê.', 'Request closed.'));
                    }}
                    className="text-xs font-semibold text-[#64748B] hover:text-[#FF6846] cursor-pointer"
                  >
                    {tr('Đóng tin', 'Close')}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Create Request Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-[#102A43]/60 flex items-center justify-center p-4" onClick={() => setCreateOpen(false)}>
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-2xl p-6 space-y-3 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#102A43]">
                {tr('Đăng nhu cầu tìm thuê', 'Post rental request')}
              </h2>
              <button type="button" onClick={() => setCreateOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span>{tr('Thành phố', 'City')}</span>
                <select value={city} onChange={(e) => setCity(e.target.value)} className="w-full h-10 px-2.5 rounded-xl border border-[#E2E8F0]">
                  {CITIES.map((c) => <option key={c} value={c}>{getCityLabel(c, lang)}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span>{tr('Khu vực / Quận', 'District / area')}</span>
                <input value={district} onChange={(e) => setDistrict(e.target.value)} placeholder={tr('VD: Bình Thạnh', 'e.g. Binh Thanh')} className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0]" />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span>{tr('Loại hình ưu tiên', 'Preferred type')}</span>
                <select value={selectedType} onChange={(e) => setSelectedType(e.target.value as PropertyTypeKey)} className="w-full h-10 px-2.5 rounded-xl border border-[#E2E8F0]">
                  {PROPERTY_TYPES.map((pt) => <option key={pt.key} value={pt.key}>{lang === 'en' ? pt.labelEn : pt.labelVi}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span>{tr('Tính ngân sách theo', 'Budget mode')}</span>
                <select value={budgetMode} onChange={(e) => setBudgetMode(e.target.value as 'rent' | 'total_monthly')} className="w-full h-10 px-2.5 rounded-xl border border-[#E2E8F0]">
                  <option value="total_monthly">{tr('Tổng thực chi/tháng', 'True monthly total')}</option>
                  <option value="rent">{tr('Giá thuê cơ bản', 'Base rent')}</option>
                </select>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span>{tr('Ngân sách từ (VND)', 'Min budget (VND)')}</span>
                <input type="number" min={0} step={100000} value={budgetMin} onChange={(e) => setBudgetMin(Number(e.target.value))} className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] tabular-nums" />
              </label>
              <label className="space-y-1">
                <span>{tr('Ngân sách tối đa (VND)', 'Max budget (VND)')}</span>
                <input type="number" min={300000} step={100000} value={budgetMax} onChange={(e) => setBudgetMax(Number(e.target.value))} className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] tabular-nums" />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span>{tr('Số người ở', 'Occupants')}</span>
                <input type="number" min={1} max={10} value={occupants} onChange={(e) => setOccupants(Number(e.target.value))} className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0] tabular-nums" />
              </label>
              <label className="space-y-1">
                <span>{tr('Ngày dự kiến chuyển vào', 'Move-in date')}</span>
                <input type="date" value={moveInDate} onChange={(e) => setMoveInDate(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0]" />
              </label>
            </div>
            <label className="block text-xs space-y-1">
              <span>{tr('Yêu cầu chi tiết', 'Additional notes')}</span>
              <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr('VD: Gần trường UEH, có cửa sổ, giờ giấc tự do...', 'e.g. Near UEH, bright window, flexible curfew...')} className="w-full p-3 rounded-xl border border-[#E2E8F0]" />
            </label>
            <button type="submit" className="w-full h-11 rounded-xl bg-[#00A982] hover:bg-[#007F64] text-white font-semibold text-sm cursor-pointer">
              {tr('Đăng nhu cầu', 'Publish request')}
            </button>
          </form>
        </div>
      )}

      {/* Proposal Modal */}
      {proposeTarget && (
        <div className="fixed inset-0 z-50 bg-[#102A43]/60 flex items-center justify-center p-4" onClick={() => setProposeTarget(null)}>
          <form onSubmit={handleSubmitProposal} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-lg font-bold text-[#102A43]">
              {tr('Gửi đề xuất phòng', 'Propose an available listing')}
            </h2>
            <p className="text-xs text-[#64748B]">
              {tr('Đề xuất cho', 'Proposing to')}: <strong>{proposeTarget.authorDisplayName}</strong>
            </p>
            <label className="block text-xs space-y-1">
              <span>{tr('Chọn tin đăng còn trống hợp lệ', 'Select a valid available listing')}</span>
              <select
                value={proposalListingId}
                onChange={(e) => setProposalListingId(e.target.value)}
                className="w-full h-10 px-2.5 rounded-xl border border-[#E2E8F0] text-xs"
              >
                {availableListingsForProposal.slice(0, 40).map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title} ({formatCurrencyLocalized(l.price, lang)})
                  </option>
                ))}
              </select>
            </label>
            <textarea
              rows={3}
              value={proposalMessage}
              onChange={(e) => setProposalMessage(e.target.value)}
              placeholder={tr('Lời nhắn kèm biểu phí điện nước rõ ràng...', 'Include key details and utility fees...')}
              className="w-full p-3 rounded-xl border border-[#E2E8F0] text-xs"
            />
            <button type="submit" className="w-full h-10 rounded-xl bg-[#00A982] text-white font-semibold text-xs cursor-pointer">
              {tr('Gửi đề xuất', 'Send proposal')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
