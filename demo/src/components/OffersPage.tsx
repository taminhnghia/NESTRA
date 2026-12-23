import { useMemo, useState } from 'react';
import {
  Handshake,
  Plus,
  X,
  CheckCircle2,
  XCircle,
  ArrowLeftRight,
  History,
  Lock,
} from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import type { RentalOffer } from '../types/v15';
import {
  counterRentalOffer,
  createRentalOffer,
  respondRentalOffer,
} from '../services/offerService';
import { formatCurrencyLocalized, getLocalizedListingTitle } from '../i18n/content';
import { getVietnamDateString } from '../utils/vietnamTime';
import { ListingPickerModal } from './ListingPickerModal';
import { getAvailableSelectionsForListing } from '../services/rentalSelectionService';

const STATUS_STYLE: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-700',
  SUBMITTED: 'bg-blue-50 text-blue-700',
  COUNTERED: 'bg-amber-50 text-amber-700',
  ACCEPTED: 'bg-emerald-100 text-emerald-800',
  REJECTED: 'bg-rose-50 text-rose-700',
  WITHDRAWN: 'bg-slate-100 text-slate-500',
  EXPIRED: 'bg-orange-50 text-orange-700',
};

export function OffersPage({
  offerId,
  initialQuery,
  onOpenListingById,
}: {
  offerId?: string;
  initialQuery?: string;
  onOpenListingById?: (id: string) => void;
}) {
  const { db, currentUser, commitDbState, showToast } = useAppStore();
  const { lang, tr } = useLanguage();

  const ctxParams = useMemo(() => {
    const p = new URLSearchParams(initialQuery || (typeof window !== 'undefined' ? window.location.search : ''));
    return {
      listingId: p.get('listingId') || '',
      roomId: p.get('roomId') || '',
    };
  }, [initialQuery]);

  const [createOpen, setCreateOpen] = useState(Boolean(ctxParams.listingId));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [counterTarget, setCounterTarget] = useState<RentalOffer | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | RentalOffer['status']>('ALL');

  // Create form — explicit listingId + roomId (no silent slice/first-room fallback)
  const [listingId, setListingId] = useState(ctxParams.listingId);
  const [roomId, setRoomId] = useState(ctxParams.roomId);
  const selectedListingMeta = db.listings.find((l) => l.id === listingId);
  const roomOptions = useMemo(
    () => (listingId ? getAvailableSelectionsForListing(db, listingId) : []),
    [db, listingId]
  );
  const [offeredRent, setOfferedRent] = useState(4_000_000);
  const [depositAmount, setDepositAmount] = useState(4_000_000);
  const [leaseTerm, setLeaseTerm] = useState(12);
  const [moveInDate, setMoveInDate] = useState(
    getVietnamDateString(new Date(Date.now() + 14 * 86_400_000).toISOString())
  );
  const [note, setNote] = useState('');

  // Counter form
  const [counterRent, setCounterRent] = useState(4_200_000);
  const [counterDeposit, setCounterDeposit] = useState(4_200_000);
  const [counterTerm, setCounterTerm] = useState(12);
  const [counterNote, setCounterNote] = useState('');

  const offers = useMemo(() => {
    const isAdmin = currentUser.role === 'admin' || currentUser.role === 'super_admin';
    return (db.rentalOffers || []).filter((o) => {
      if (offerId && o.id !== offerId) return false;
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      return (
        isAdmin ||
        o.renterUserId === currentUser.id ||
        o.hostUserId === currentUser.id ||
        currentUser.organizationIds?.includes(o.organizationId)
      );
    });
  }, [db.rentalOffers, currentUser, offerId, statusFilter]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createRentalOffer(db, currentUser, {
      listingId,
      roomId: roomId || undefined,
      offeredRent,
      depositAmount,
      leaseTermMonths: leaseTerm,
      moveInDate,
      occupants: 1,
      note,
    });
    if (!res.ok) {
      showToast(res.error, 'info');
      return;
    }
    commitDbState(res.nextState, tr('Đã gửi đề nghị giá thuê.', 'Rental offer submitted.'));
    setCreateOpen(false);
    setNote('');
  };

  const handleCounter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!counterTarget) return;
    const res = counterRentalOffer(db, currentUser, counterTarget.id, {
      offeredRent: counterRent,
      depositAmount: counterDeposit,
      leaseTermMonths: counterTerm,
      note: counterNote,
    });
    if (!res.ok) {
      showToast(res.error, 'info');
      return;
    }
    commitDbState(res.nextState, tr('Đã gửi phản đề xuất mới.', 'Counter-offer sent.'));
    setCounterTarget(null);
    setCounterNote('');
  };

  return (
    <div className="mx-auto max-w-6xl px-3 py-4 sm:px-6 sm:py-8">
      <div className="mb-3.5 sm:mb-6 flex flex-col justify-between gap-2.5 sm:gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-brand-primary">
            NESTRA Offer • V1.5
          </span>
          <h1 className="mt-0.5 sm:mt-1 flex items-center gap-1.5 sm:gap-2 text-xl font-extrabold text-slate-900 sm:text-3xl leading-tight">
            <Handshake className="h-5 w-5 sm:h-7 sm:w-7 shrink-0 text-brand-primary" />
            {tr('Đề nghị & thương lượng giá thuê', 'Rental Offers & Negotiation')}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-snug line-clamp-2 sm:line-clamp-none">
            {tr(
              'Lưu đầy đủ lịch sử từng vòng thương lượng. Đề nghị đã chấp nhận được khóa bất biến (chưa tự tạo hợp đồng hay đặt cọc).',
              'Full versioned negotiation history. Accepted offers are immutable (no lease or deposit auto-created).'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-brand-primary px-3.5 py-2 sm:px-4 sm:py-2.5 text-xs sm:text-sm font-bold text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          {tr('Tạo đề nghị giá mới', 'New offer')}
        </button>
      </div>

      <div className="mb-3.5 sm:mb-5 flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 sm:gap-2 pb-1 sm:pb-0">
        {(['ALL', 'SUBMITTED', 'COUNTERED', 'ACCEPTED', 'REJECTED', 'WITHDRAWN', 'EXPIRED'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 sm:px-3 text-xs font-bold cursor-pointer ${
              statusFilter === s ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-600'
            }`}
          >
            {s === 'ALL' ? tr('Tất cả', 'All') : s}
          </button>
        ))}
      </div>

      <div className="space-y-3 sm:space-y-4">
        {offers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 sm:p-10 text-center text-xs sm:text-sm text-slate-500">
            {tr(
              'Chưa có đề nghị giá nào cho tài khoản hiện tại. Hãy tạo mới hoặc đổi sang tài khoản Demo Người tìm thuê / Chủ nhà.',
              'No offers for this account yet. Create one or switch role in Demo Center.'
            )}
          </div>
        ) : (
          offers.map((o) => {
            const delta = o.offeredRent - o.listedRent;
            const lastRev = o.revisions[o.revisions.length - 1];
            const isRenter = o.renterUserId === currentUser.id;
            const isHost = o.hostUserId === currentUser.id || currentUser.organizationIds?.includes(o.organizationId);
            const canAccept =
              ['SUBMITTED', 'COUNTERED'].includes(o.status) &&
              ((lastRev?.actorSide === 'RENTER' && isHost) || (lastRev?.actorSide === 'HOST' && isRenter));
            const lst = db.listings.find((l) => l.id === o.listingId);

            return (
              <div key={o.id} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-5 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${STATUS_STYLE[o.status] || 'bg-slate-100'}`}>
                        {o.status}
                      </span>
                      {o.status === 'ACCEPTED' && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700">
                          <Lock className="h-3 w-3" /> {tr('Bất biến', 'Locked')}
                        </span>
                      )}
                      {o.isDemo && (
                        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">DEMO</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => lst && onOpenListingById?.(lst.id)}
                      className="mt-1.5 text-base font-extrabold text-slate-900 hover:text-brand-primary text-left"
                    >
                      {getLocalizedListingTitle(o.listingId, o.listingTitle, lang)} ({o.roomCode})
                    </button>
                    <p className="text-xs text-slate-500">
                      {o.renterName} ↔ {o.hostName}
                    </p>
                  </div>
                </div>

                {/* Comparison Table */}
                <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-xs sm:grid-cols-4">
                  <div>
                    <p className="text-slate-500">{tr('Giá niêm yết', 'Listed rent')}</p>
                    <p className="font-bold text-slate-900">{formatCurrencyLocalized(o.listedRent, lang)}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">{tr('Giá đề nghị hiện tại', 'Current offer')}</p>
                    <p className="font-extrabold text-brand-primary">{formatCurrencyLocalized(o.offeredRent, lang)}</p>
                    <p className={`text-[10px] font-semibold ${delta <= 0 ? 'text-emerald-700' : 'text-amber-700'}`}>
                      {delta > 0 ? `+${formatCurrencyLocalized(delta, lang)}` : formatCurrencyLocalized(delta, lang)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">{tr('Tiền cọc / Kỳ hạn', 'Deposit / Term')}</p>
                    <p className="font-bold text-slate-900">
                      {formatCurrencyLocalized(o.depositAmount, lang)} • {o.leaseTermMonths} {tr('tháng', 'mo')}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">{tr('Ước tính tổng/tháng', 'Est. total/mo')}</p>
                    <p className="font-bold text-slate-900">{formatCurrencyLocalized(o.estimatedMonthlyTotal, lang)}</p>
                  </div>
                </div>

                {/* Negotiation History */}
                <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3">
                  <p className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <History className="h-3 w-3" /> {tr('Lịch sử vòng thương lượng', 'Negotiation rounds')} ({o.revisions.length})
                  </p>
                  {o.revisions.map((r) => (
                    <div key={r.version} className="flex flex-wrap justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-[11px]">
                      <span>
                        <strong>V{r.version} ({r.actorSide})</strong> {r.actorName}: {r.note}
                      </span>
                      <span className="font-bold text-slate-800">
                        {formatCurrencyLocalized(r.offeredRent, lang)} / {r.leaseTermMonths} {tr('tháng', 'mo')}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Actions */}
                <div className="mt-4 flex flex-wrap gap-2">
                  {canAccept && (
                    <button
                      type="button"
                      onClick={() => {
                        const res = respondRentalOffer(db, currentUser, o.id, 'ACCEPT');
                        if (res.ok) commitDbState(res.nextState, tr('Đã chấp nhận mức giá!', 'Offer accepted!'));
                        else showToast(res.error, 'info');
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> {tr('Chấp nhận giá này', 'Accept')}
                    </button>
                  )}
                  {['SUBMITTED', 'COUNTERED'].includes(o.status) && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setCounterTarget(o);
                          setCounterRent(o.offeredRent);
                          setCounterDeposit(o.depositAmount);
                          setCounterTerm(o.leaseTermMonths);
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white"
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5" /> {tr('Phản đề xuất', 'Counter')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const res = respondRentalOffer(db, currentUser, o.id, 'REJECT');
                          if (res.ok) commitDbState(res.nextState, tr('Đã từ chối đề nghị.', 'Offer rejected.'));
                          else showToast(res.error, 'info');
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
                      >
                        <XCircle className="h-3.5 w-3.5" /> {tr('Từ chối', 'Reject')}
                      </button>
                    </>
                  )}
                  {isRenter && ['DRAFT', 'SUBMITTED', 'COUNTERED'].includes(o.status) && (
                    <button
                      type="button"
                      onClick={() => {
                        const res = respondRentalOffer(db, currentUser, o.id, 'WITHDRAW');
                        if (res.ok) commitDbState(res.nextState, tr('Đã rút đề nghị.', 'Offer withdrawn.'));
                        else showToast(res.error, 'info');
                      }}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-500"
                    >
                      {tr('Rút đề nghị', 'Withdraw')}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create Offer Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-extrabold text-slate-900">{tr('Tạo đề nghị giá thuê', 'Submit Rental Offer')}</h2>
              <button type="button" onClick={() => setCreateOpen(false)} className="rounded-lg p-1 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-3 text-sm">
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-left text-xs font-semibold text-slate-700 hover:border-brand-primary cursor-pointer"
                >
                  {selectedListingMeta
                    ? `${getLocalizedListingTitle(selectedListingMeta.id, selectedListingMeta.title, lang)}`
                    : tr('Tìm & chọn tin đăng (không giới hạn 20 tin)...', 'Search & select listing (unbounded)...')}
                </button>
                {roomOptions.length > 0 && (
                  <select
                    value={roomId}
                    onChange={(e) => setRoomId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  >
                    <option value="">{tr('— Chọn đúng mã phòng —', '— Select specific room —')}</option>
                    {roomOptions.map((opt) => (
                      <option key={`${opt.selection.roomId}-${opt.selection.bedId || ''}`} value={opt.selection.roomId} disabled={!opt.available}>
                        {opt.roomCode}{opt.bedCode ? `/${opt.bedCode}` : ''} • {opt.area}m² • {formatCurrencyLocalized(opt.baseRent, lang)} ({opt.available ? tr('Trống', 'Available') : opt.roomStatus})
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input type="number" value={offeredRent} onChange={(e) => setOfferedRent(Number(e.target.value))} placeholder={tr('Giá đề nghị', 'Offered rent')} className="rounded-xl border border-slate-200 px-3 py-2" />
                <input type="number" value={depositAmount} onChange={(e) => setDepositAmount(Number(e.target.value))} placeholder={tr('Tiền cọc', 'Deposit')} className="rounded-xl border border-slate-200 px-3 py-2" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input type="number" min={1} max={36} value={leaseTerm} onChange={(e) => setLeaseTerm(Number(e.target.value))} placeholder={tr('Số tháng', 'Term (mo)')} className="rounded-xl border border-slate-200 px-3 py-2" />
                <input type="date" value={moveInDate} onChange={(e) => setMoveInDate(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2" />
              </div>
              <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr('Lý do / cam kết thuê dài hạn...', 'Notes / lease commitment...')} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
              <button type="submit" className="w-full rounded-xl bg-brand-primary py-2.5 text-sm font-bold text-white">
                {tr('Gửi đề nghị giá', 'Send offer')}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Counter Offer Modal */}
      {counterTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-extrabold text-slate-900">{tr('Phản đề xuất giá mới', 'Counter Offer')}</h2>
              <button type="button" onClick={() => setCounterTarget(null)} className="rounded-lg p-1 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCounter} className="mt-4 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <input type="number" value={counterRent} onChange={(e) => setCounterRent(Number(e.target.value))} className="rounded-xl border border-slate-200 px-3 py-2" />
                <input type="number" value={counterDeposit} onChange={(e) => setCounterDeposit(Number(e.target.value))} className="rounded-xl border border-slate-200 px-3 py-2" />
              </div>
              <input type="number" min={1} max={36} value={counterTerm} onChange={(e) => setCounterTerm(Number(e.target.value))} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
              <textarea rows={3} value={counterNote} onChange={(e) => setCounterNote(e.target.value)} placeholder={tr('Ghi chú cho phản đề xuất...', 'Counter-offer notes...')} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
              <button type="submit" className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-bold text-white">
                {tr('Gửi phản đề xuất', 'Send counter-offer')}
              </button>
            </form>
          </div>
        </div>
      )}
      <ListingPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        excludeLandlordUserId={currentUser.id}
        selectedSelections={listingId && roomId ? [{ listingId, roomId, visitType: 'ROOM_VISIT' }] : []}
        onConfirm={(picks) => {
          const first = picks[0];
          if (first) {
            setListingId(first.listingId);
            setRoomId(first.roomId);
            const room = db.rooms.find((r) => r.id === first.roomId);
            if (room) {
              setOfferedRent(room.baseRent);
              setDepositAmount(room.depositAmount);
            }
          }
        }}
      />
    </div>
  );
}
