import { useMemo, useState } from 'react';
import {
  Plus,
  MapPin,
  Calendar,
  Users,
  Send,
  CheckCircle2,
  XCircle,
  Lock,
  X,
  AlertTriangle,
  History,
  Building2,
} from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { PROPERTY_TYPES, type PropertyTypeKey, type RentalRequest } from '../types/v14';
import {
  canUserProposeListing,
  closeRentalRequest,
  createRentalRequest,
  getEligibleRoomsForListing,
  submitProposalForRequest,
  updateProposalStatus,
} from '../services/rentalRequestService';
import { calculateRoomTrueCost } from '../services/costCalculatorService';
import { formatCurrencyLocalized, getLocalizedListingTitle } from '../i18n/content';
import { getCityLabel } from '../i18n/labels';
import { getVietnamDateString } from '../utils/vietnamTime';

const CITIES = ['TP. Hồ Chí Minh', 'Hà Nội', 'Đà Nẵng', 'Cần Thơ', 'Hải Phòng', 'Thừa Thiên Huế'];

const PROPOSAL_STATUS_STYLE: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-700',
  PENDING: 'bg-amber-50 text-amber-700',
  VIEWED: 'bg-blue-50 text-blue-700',
  ACCEPTED: 'bg-emerald-50 text-emerald-700',
  REJECTED: 'bg-rose-50 text-rose-700',
  WITHDRAWN: 'bg-slate-100 text-slate-500',
  EXPIRED: 'bg-orange-50 text-orange-700',
  UNAVAILABLE: 'bg-rose-50 text-rose-600',
};

export function RentalRequestsPage({
  onOpenListingById,
  onNavigate,
}: {
  onOpenListingById?: (id: string) => void;
  onNavigate?: (path: string) => void;
}) {
  const { db, currentUser, commitDbState, showToast } = useAppStore();
  const { lang, tr } = useLanguage();

  const [filterCity, setFilterCity] = useState('');
  const [filterStatus, setFilterStatus] = useState<'ALL' | RentalRequest['status']>('ALL');
  const [createOpen, setCreateOpen] = useState(false);
  const [proposeTarget, setProposeTarget] = useState<RentalRequest | null>(null);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  // Create form state
  const [city, setCity] = useState(CITIES[0]);
  const [district, setDistrict] = useState('');
  const [selectedType, setSelectedType] = useState<PropertyTypeKey>('phong-tro');
  const [budgetMin, setBudgetMin] = useState(2_500_000);
  const [budgetMax, setBudgetMax] = useState(4_500_000);
  const [budgetMode, setBudgetMode] = useState<'rent' | 'total_monthly'>('total_monthly');
  const [occupants, setOccupants] = useState(1);
  const [moveInDate, setMoveInDate] = useState(
    getVietnamDateString(new Date(Date.now() + 7 * 86_400_000).toISOString())
  );
  const [note, setNote] = useState('');

  // Proposal form state (V1.5 multi-room / bed selector)
  const [proposalListingId, setProposalListingId] = useState('');
  const [proposalRoomId, setProposalRoomId] = useState('');
  const [proposalBedId, setProposalBedId] = useState('');
  const [proposalMessage, setProposalMessage] = useState('');
  const [proposalDraftOnly, setProposalDraftOnly] = useState(false);

  const canProposeRole = [
    'landlord',
    'broker',
    'property_manager',
    'rental_operator',
    'admin',
    'super_admin',
  ].includes(currentUser.role);

  const requests = useMemo(() => {
    const list = db.rentalRequests || [];
    return list.filter((r) => {
      if (filterCity && r.city !== filterCity) return false;
      if (filterStatus !== 'ALL' && r.status !== filterStatus) return false;
      return true;
    });
  }, [db.rentalRequests, filterCity, filterStatus]);

  // Only list listings the current user is ACTUALLY authorized to propose
  const authorizedListings = useMemo(() => {
    return db.listings.filter((l) => canUserProposeListing(db, currentUser, l).allowed);
  }, [db, currentUser]);

  const selectedRoomOptions = useMemo(() => {
    if (!proposalListingId) return [];
    return getEligibleRoomsForListing(db, proposalListingId);
  }, [db, proposalListingId]);

  const selectedRoomOption = useMemo(
    () => selectedRoomOptions.find((o) => o.room.id === proposalRoomId),
    [selectedRoomOptions, proposalRoomId]
  );

  // Live True Cost comparison preview inside proposal modal
  const costPreview = useMemo(() => {
    if (!proposeTarget || !selectedRoomOption) return null;
    const room = selectedRoomOption.room;
    const res = calculateRoomTrueCost(room, {
      occupants: proposeTarget.occupants || 1,
      motorbikes: Math.min(2, proposeTarget.occupants || 1),
      electricityKwh: 90,
      waterM3: Math.max(3, (proposeTarget.occupants || 1) * 3),
      hasAC: room.amenities.includes('dieu-hoa'),
      leaseTermMonths: proposeTarget.leaseTermMonths || 12,
    });
    const compared =
      proposeTarget.budgetMode === 'total_monthly' ? res.monthlyEstimatedTotal : room.baseRent;
    return {
      result: res,
      delta: compared - proposeTarget.budgetMax,
      overBudget: compared > proposeTarget.budgetMax,
    };
  }, [proposeTarget, selectedRoomOption]);

  const statusLabel = (s: string) => {
    switch (s) {
      case 'DRAFT':
        return tr('Nháp', 'Draft');
      case 'PENDING':
        return tr('Chờ xem', 'Pending');
      case 'VIEWED':
        return tr('Đã xem', 'Viewed');
      case 'ACCEPTED':
        return tr('Đã chấp nhận (chưa cọc/HĐ)', 'Accepted (not contracted)');
      case 'REJECTED':
        return tr('Từ chối', 'Rejected');
      case 'WITHDRAWN':
        return tr('Đã rút', 'Withdrawn');
      case 'EXPIRED':
        return tr('Hết hạn', 'Expired');
      case 'UNAVAILABLE':
        return tr('Phòng đã hết', 'Unavailable');
      case 'OPEN':
        return tr('Đang mở', 'Open');
      case 'HAS_PROPOSALS':
        return tr('Có đề xuất', 'Has proposals');
      case 'VIEWING':
        return tr('Đang hẹn xem', 'Viewing');
      case 'CLOSED':
        return tr('Đã đóng', 'Closed');
      default:
        return s;
    }
  };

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
    commitDbState(res.nextState, tr('Đã đăng nhu cầu thuê thành công.', 'Rental request posted.'));
    setCreateOpen(false);
    setNote('');
  };

  const handleSelectListing = (id: string) => {
    setProposalListingId(id);
    const opts = getEligibleRoomsForListing(db, id);
    const firstAvail = opts.find((o) => o.available) || opts[0];
    setProposalRoomId(firstAvail?.room.id || '');
    setProposalBedId('');
  };

  const handlePropose = (e: React.FormEvent) => {
    e.preventDefault();
    if (!proposeTarget || !proposalListingId) return;
    const res = submitProposalForRequest(
      db,
      currentUser,
      proposeTarget.id,
      proposalListingId,
      proposalMessage,
      new Date().toISOString(),
      {
        roomId: proposalRoomId || undefined,
        bedId: proposalBedId || undefined,
        draftOnly: proposalDraftOnly,
      }
    );
    if (!res.ok) {
      showToast(res.error, 'info');
      return;
    }
    commitDbState(
      res.nextState,
      proposalDraftOnly
        ? tr('Đã lưu bản nháp đề xuất.', 'Proposal draft saved.')
        : tr('Đã gửi đề xuất phòng kèm chi phí thực tế.', 'Proposal sent with True Cost breakdown.')
    );
    setProposeTarget(null);
    setProposalListingId('');
    setProposalRoomId('');
    setProposalBedId('');
    setProposalMessage('');
    setProposalDraftOnly(false);
  };

  return (
    <div className="mx-auto max-w-6xl px-3 py-4 sm:px-6 sm:py-8">
      <div className="mb-3.5 sm:mb-6 flex flex-col justify-between gap-2.5 sm:gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-brand-primary">
            NESTRA Marketplace • V1.5
          </span>
          <h1 className="mt-0.5 sm:mt-1 text-xl font-extrabold text-slate-900 sm:text-3xl leading-tight">
            {tr('Đăng nhu cầu tìm thuê phòng', 'Rental Request Marketplace')}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-snug line-clamp-2 sm:line-clamp-none">
            {tr(
              'Chủ nhà/môi giới có ủy quyền hợp lệ đề xuất đúng phòng trống kèm ước tính chi phí thực tế. Chấp nhận đề xuất không tự tạo hợp đồng hay đặt cọc.',
              'Authorized landlords/brokers propose specific available rooms with True Cost estimates. Accepting does not create a lease or deposit.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-brand-primary px-3.5 py-2 sm:px-4 sm:py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-brand-primary-hover cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          {tr('Đăng nhu cầu mới', 'Post a request')}
        </button>
      </div>

      {/* Filters (single-line scrollable on mobile) */}
      <div className="mb-3.5 sm:mb-6 flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1.5 sm:gap-2 pb-1 sm:pb-0">
        <button
          type="button"
          onClick={() => setFilterCity('')}
          className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 sm:px-3 text-xs font-semibold transition cursor-pointer ${
            !filterCity ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-700'
          }`}
        >
          {tr('Tất cả tỉnh/thành', 'All cities')}
        </button>
        {CITIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setFilterCity(c)}
            className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 sm:px-3 text-xs font-semibold transition cursor-pointer ${
              filterCity === c ? 'bg-brand-primary text-white' : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            {getCityLabel(c, lang)}
          </button>
        ))}
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value as 'ALL' | RentalRequest['status'])}
          className="shrink-0 sm:ml-auto rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
        >
          <option value="ALL">{tr('Tất cả trạng thái', 'All statuses')}</option>
          <option value="OPEN">{statusLabel('OPEN')}</option>
          <option value="HAS_PROPOSALS">{statusLabel('HAS_PROPOSALS')}</option>
          <option value="VIEWING">{statusLabel('VIEWING')}</option>
          <option value="CLOSED">{statusLabel('CLOSED')}</option>
        </select>
      </div>

      {/* Request List */}
      <div className="grid min-w-0 gap-3 sm:gap-4 md:grid-cols-2">
        {requests.map((req) => {
          const isAuthor = req.authorUserId === currentUser.id;
          const isAdmin = currentUser.role === 'admin' || currentUser.role === 'super_admin';
          const canManageReq = isAuthor || isAdmin;
          const visibleProposals = req.proposals.filter(
            (p) => p.status !== 'DRAFT' || p.senderUserId === currentUser.id || isAdmin
          );

          return (
            <div key={req.id} className="min-w-0 flex flex-col rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-5 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                      {statusLabel(req.status)}
                    </span>
                    {req.isDemo && (
                      <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
                        DEMO
                      </span>
                    )}
                    <span className="text-xs font-semibold text-slate-500">{req.authorDisplayName}</span>
                    <span className="inline-flex items-center gap-0.5 text-[11px] text-slate-400">
                      <Lock className="h-3 w-3" /> {req.phoneMasked}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-bold text-slate-900">
                    {formatCurrencyLocalized(req.budgetMin, lang)} – {formatCurrencyLocalized(req.budgetMax, lang)}{' '}
                    <span className="text-xs font-medium text-slate-500">
                      ({req.budgetMode === 'total_monthly' ? tr('Tổng/tháng', 'Total/mo') : tr('Giá thuê', 'Base rent')})
                    </span>
                  </h3>
                </div>
                {canManageReq && req.status !== 'CLOSED' && (
                  <button
                    type="button"
                    onClick={() => {
                      const res = closeRentalRequest(db, currentUser, req.id);
                      if (res.ok) commitDbState(res.nextState, tr('Đã đóng nhu cầu.', 'Request closed.'));
                      else showToast(res.error, 'info');
                    }}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    {tr('Đóng', 'Close')}
                  </button>
                )}
              </div>

              <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-brand-primary" />
                  {req.district}, {getCityLabel(req.city, lang)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-slate-400" />
                  {req.occupants} {tr('người', 'people')}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  {req.moveInDate}
                </span>
              </div>

              <p className="mt-2.5 text-sm text-slate-700">{req.note}</p>

              {/* Proposals */}
              {visibleProposals.length > 0 && (
                <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {tr('Đề xuất đã nhận', 'Proposals')} ({visibleProposals.length})
                  </p>
                  {visibleProposals.map((p) => {
                    const lst = db.listings.find((l) => l.id === p.listingId);
                    const rm = p.roomId ? db.rooms.find((r) => r.id === p.roomId) : undefined;
                    const showHistory = expandedHistoryId === p.id;

                    return (
                      <div key={p.id} className="rounded-xl bg-slate-50 p-3 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900">
                              {p.senderName}{' '}
                              <span
                                className={`ml-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                  PROPOSAL_STATUS_STYLE[p.status] || 'bg-slate-200 text-slate-700'
                                }`}
                              >
                                {statusLabel(p.status)}
                              </span>
                            </p>
                            {rm && (
                              <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                                <Building2 className="h-3 w-3" /> {tr('Phòng', 'Room')} {p.roomCode || rm.code}
                                {p.bedId && ` • ${tr('Giường', 'Bed')} ${p.bedId}`}
                              </p>
                            )}
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-bold text-brand-primary">
                              {formatCurrencyLocalized(p.proposedRent, lang)}
                            </p>
                            {typeof p.estimatedTotalMonthly === 'number' && (
                              <p className="text-[11px] text-slate-500">
                                {tr('Tổng ~', 'Est. ')}
                                {formatCurrencyLocalized(p.estimatedTotalMonthly, lang)}
                              </p>
                            )}
                          </div>
                        </div>

                        {p.overBudgetWarning && typeof p.budgetDeltaVnd === 'number' && (
                          <div className="mt-1.5 flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-700">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            {tr(
                              `Vượt ngân sách +${formatCurrencyLocalized(p.budgetDeltaVnd, lang)}`,
                              `Over budget by +${formatCurrencyLocalized(p.budgetDeltaVnd, lang)}`
                            )}
                          </div>
                        )}

                        {p.unknownFees && p.unknownFees.length > 0 && (
                          <p className="mt-1 text-[11px] text-amber-700">
                            {tr('Phí chưa rõ:', 'Unknown fees:')} {p.unknownFees.join(', ')}
                          </p>
                        )}

                        {lst && (
                          <button
                            type="button"
                            onClick={() => onOpenListingById?.(lst.id)}
                            className="mt-1 font-semibold text-brand-primary hover:underline text-left"
                          >
                            {getLocalizedListingTitle(lst.title, lst.slug, lang)}
                          </button>
                        )}
                        <p className="mt-1 text-slate-600">{p.message}</p>

                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {canManageReq && (p.status === 'PENDING' || p.status === 'VIEWED') && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  const res = updateProposalStatus(db, currentUser, req.id, p.id, 'ACCEPTED');
                                  if (res.ok)
                                    commitDbState(
                                      res.nextState,
                                      tr(
                                        'Đã chấp nhận để tiếp tục trao đổi/đặt lịch xem (chưa tạo hợp đồng hay cọc).',
                                        'Proposal accepted for viewing/chat (no lease or deposit created).'
                                      )
                                    );
                                  else showToast(res.error, 'info');
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white"
                              >
                                <CheckCircle2 className="h-3 w-3" /> {tr('Chấp nhận xem phòng', 'Accept')}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const res = updateProposalStatus(db, currentUser, req.id, p.id, 'REJECTED');
                                  if (res.ok) commitDbState(res.nextState, tr('Đã từ chối đề xuất.', 'Proposal rejected.'));
                                  else showToast(res.error, 'info');
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                              >
                                <XCircle className="h-3 w-3" /> {tr('Từ chối', 'Reject')}
                              </button>
                            </>
                          )}
                          {p.senderUserId === currentUser.id && p.status === 'DRAFT' && (
                            <button
                              type="button"
                              onClick={() => {
                                const res = updateProposalStatus(db, currentUser, req.id, p.id, 'PENDING');
                                if (res.ok) commitDbState(res.nextState, tr('Đã gửi bản nháp.', 'Draft sent.'));
                                else showToast(res.error, 'info');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-brand-primary px-2.5 py-1 text-[11px] font-bold text-white"
                            >
                              <Send className="h-3 w-3" /> {tr('Gửi đề xuất', 'Send draft')}
                            </button>
                          )}
                          {p.senderUserId === currentUser.id && ['PENDING', 'VIEWED', 'DRAFT'].includes(p.status) && (
                            <button
                              type="button"
                              onClick={() => {
                                const res = updateProposalStatus(db, currentUser, req.id, p.id, 'WITHDRAWN');
                                if (res.ok) commitDbState(res.nextState, tr('Đã rút đề xuất.', 'Proposal withdrawn.'));
                                else showToast(res.error, 'info');
                              }}
                              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600"
                            >
                              {tr('Rút', 'Withdraw')}
                            </button>
                          )}
                          {p.status === 'ACCEPTED' && onNavigate && (
                            <button
                              type="button"
                              onClick={() => onNavigate('/tin-nhan')}
                              className="rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white"
                            >
                              {tr('Mở chat trao đổi', 'Open chat')}
                            </button>
                          )}
                          {p.statusHistory && p.statusHistory.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setExpandedHistoryId(showHistory ? null : p.id)}
                              className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800"
                            >
                              <History className="h-3 w-3" /> {tr('Lịch sử', 'History')}
                            </button>
                          )}
                        </div>

                        {showHistory && p.statusHistory && (
                          <div className="mt-2 space-y-1 border-t border-slate-200 pt-2 text-[10px] text-slate-500">
                            {p.statusHistory.map((h, idx) => (
                              <div key={idx}>
                                <span className="font-bold text-slate-700">{statusLabel(h.status)}</span> — {h.actorName}{' '}
                                ({new Date(h.changedAt).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US')})
                                {h.note ? ` • ${h.note}` : ''}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="mt-auto pt-4 flex items-center justify-between gap-2">
                {canProposeRole && !isAuthor && req.status !== 'CLOSED' && req.status !== 'EXPIRED' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setProposeTarget(req);
                      const first = authorizedListings[0];
                      if (first) handleSelectListing(first.id);
                    }}
                    disabled={authorizedListings.length === 0}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-40"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {authorizedListings.length === 0
                      ? tr('Chưa có tin được ủy quyền', 'No authorized listings')
                      : tr('Đề xuất phòng phù hợp', 'Propose matching room')}
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-400">
                    {isAuthor
                      ? tr('Nhu cầu do bạn đăng', 'Your request')
                      : tr('Chuyển vai trò Chủ nhà / Môi giới ở Demo Center để đề xuất', 'Switch to Landlord / Broker role to propose')}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Request Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-extrabold text-slate-900">{tr('Đăng nhu cầu tìm phòng', 'Post Rental Request')}</h2>
              <button type="button" onClick={() => setCreateOpen(false)} className="rounded-lg p-1 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-semibold text-slate-600">{tr('Tỉnh / Thành', 'City')}</span>
                  <select value={city} onChange={(e) => setCity(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2">
                    {CITIES.map((c) => (
                      <option key={c} value={c}>{getCityLabel(c, lang)}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-slate-600">{tr('Quận / Khu vực', 'District')}</span>
                  <input value={district} onChange={(e) => setDistrict(e.target.value)} placeholder={tr('VD: Quận 10, gần UEH', 'e.g. District 10')} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-semibold text-slate-600">{tr('Loại hình ưu tiên', 'Property type')}</span>
                  <select value={selectedType} onChange={(e) => setSelectedType(e.target.value as PropertyTypeKey)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2">
                    {PROPERTY_TYPES.map((t) => (
                      <option key={t.key} value={t.key}>{lang === 'vi' ? t.labelVi : t.labelEn}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-slate-600">{tr('Cách tính ngân sách', 'Budget basis')}</span>
                  <select value={budgetMode} onChange={(e) => setBudgetMode(e.target.value as 'rent' | 'total_monthly')} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2">
                    <option value="total_monthly">{tr('Tổng chi phí/tháng', 'Total monthly')}</option>
                    <option value="rent">{tr('Giá thuê cơ bản', 'Base rent only')}</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-semibold text-slate-600">{tr('Từ (VNĐ)', 'Min (VND)')}</span>
                  <input type="number" value={budgetMin} onChange={(e) => setBudgetMin(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-slate-600">{tr('Tối đa (VNĐ)', 'Max (VND)')}</span>
                  <input type="number" value={budgetMax} onChange={(e) => setBudgetMax(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-semibold text-slate-600">{tr('Số người ở', 'Occupants')}</span>
                  <input type="number" min={1} max={10} value={occupants} onChange={(e) => setOccupants(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-slate-600">{tr('Ngày dự kiến vào ở', 'Move-in date')}</span>
                  <input type="date" value={moveInDate} onChange={(e) => setMoveInDate(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
                </label>
              </div>
              <label className="block">
                <span className="text-xs font-semibold text-slate-600">{tr('Yêu cầu chi tiết', 'Notes')}</span>
                <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr('VD: ban công, giờ tự do, cho nuôi mèo...', 'e.g. balcony, flexible curfew, pet friendly...')} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <button type="submit" className="w-full rounded-xl bg-brand-primary py-2.5 text-sm font-bold text-white hover:bg-brand-primary-hover">
                {tr('Đăng nhu cầu (ẩn số điện thoại)', 'Publish request (phone masked)')}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Propose Room Modal (V1.5 multi-room & True Cost check) */}
      {proposeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-extrabold text-slate-900">{tr('Đề xuất phòng phù hợp', 'Propose Room')}</h2>
              <button type="button" onClick={() => setProposeTarget(null)} className="rounded-lg p-1 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handlePropose} className="mt-4 space-y-3 text-sm">
              <label className="block">
                <span className="text-xs font-semibold text-slate-600">
                  {tr('Chọn tin đăng thuộc quyền quản lý/ủy quyền', 'Authorized listing')}
                </span>
                <select
                  value={proposalListingId}
                  onChange={(e) => handleSelectListing(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                  required
                >
                  {authorizedListings.map((l) => (
                    <option key={l.id} value={l.id}>
                      {getLocalizedListingTitle(l.title, l.slug, lang)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-600">
                  {tr('Chọn chính xác phòng muốn đề xuất', 'Specific room')} ({selectedRoomOptions.length})
                </span>
                <select
                  value={proposalRoomId}
                  onChange={(e) => {
                    setProposalRoomId(e.target.value);
                    setProposalBedId('');
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                  required
                >
                  {selectedRoomOptions.map((opt) => (
                    <option key={opt.room.id} value={opt.room.id} disabled={!opt.available}>
                      {opt.room.code} • {formatCurrencyLocalized(opt.room.baseRent, lang)} •{' '}
                      {opt.available ? tr('Còn trống / có thể đề xuất', 'Available') : opt.reason}
                    </option>
                  ))}
                </select>
              </label>

              {selectedRoomOption && selectedRoomOption.availableBeds.length > 0 && (
                <label className="block">
                  <span className="text-xs font-semibold text-slate-600">
                    {tr('Chọn giường (tùy chọn cho phòng ghép)', 'Select bed (optional)')}
                  </span>
                  <select
                    value={proposalBedId}
                    onChange={(e) => setProposalBedId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                  >
                    <option value="">{tr('Thuê nguyên phòng', 'Whole room')}</option>
                    {selectedRoomOption.availableBeds.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.code} — {formatCurrencyLocalized(selectedRoomOption.room.baseRent, lang)}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {costPreview && (
                <div
                  className={`rounded-xl border p-3 text-xs ${
                    costPreview.overBudget
                      ? 'border-amber-200 bg-amber-50 text-amber-900'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  }`}
                >
                  <div className="flex justify-between font-bold">
                    <span>{tr('Chi phí thực tế ước tính/tháng', 'Estimated True Monthly Cost')}</span>
                    <span>{formatCurrencyLocalized(costPreview.result.monthlyEstimatedTotal, lang)}</span>
                  </div>
                  <p className="mt-1">
                    {costPreview.overBudget
                      ? tr(
                          `Cảnh báo: Vượt ngân sách khách ${formatCurrencyLocalized(costPreview.delta, lang)}`,
                          `Warning: Over budget by ${formatCurrencyLocalized(costPreview.delta, lang)}`
                        )
                      : tr(
                          `Trong ngân sách khách (dư ${formatCurrencyLocalized(Math.abs(costPreview.delta), lang)})`,
                          `Within budget (${formatCurrencyLocalized(Math.abs(costPreview.delta), lang)} under)`
                        )}
                  </p>
                  {costPreview.result.unknownFeeLabels.length > 0 && (
                    <p className="mt-1 font-semibold">
                      {tr('Chưa rõ phí:', 'Unknown fees:')} {costPreview.result.unknownFeeLabels.join(', ')}
                    </p>
                  )}
                </div>
              )}

              <label className="block">
                <span className="text-xs font-semibold text-slate-600">{tr('Lời nhắn kèm đề xuất', 'Proposal message')}</span>
                <textarea
                  rows={3}
                  value={proposalMessage}
                  onChange={(e) => setProposalMessage(e.target.value)}
                  placeholder={tr('Nêu rõ điện nước, ưu đãi kỳ hạn, thời gian xem phòng...', 'Share fee details, terms, viewing hours...')}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </label>

              <label className="flex items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={proposalDraftOnly}
                  onChange={(e) => setProposalDraftOnly(e.target.checked)}
                />
                {tr('Lưu nháp trước khi gửi', 'Save as draft first')}
              </label>

              <button
                type="submit"
                className="w-full rounded-xl bg-brand-primary py-2.5 text-sm font-bold text-white hover:bg-brand-primary-hover"
              >
                {proposalDraftOnly ? tr('Lưu bản nháp', 'Save draft') : tr('Gửi đề xuất', 'Send proposal')}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
