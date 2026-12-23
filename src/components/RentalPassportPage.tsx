import { useMemo, useState } from 'react';
import { ShieldCheck, Eye, Share2, Ban, Save, History, CheckCircle2, Info, Inbox } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { PASSPORT_FIELD_META, type PassportFieldKey } from '../types/v15';
import {
  createPassportShareGrant,
  getEligiblePassportRecipients,
  getProjectedPassportForViewer,
  projectSharedPassportFields,
  revokePassportShareGrant,
  upsertRentalPassport,
} from '../services/passportService';
import { getVietnamDateString } from '../utils/vietnamTime';

export function RentalPassportPage({ initialQuery }: { initialQuery?: string }) {
  const { db, currentUser, commitDbState, showToast } = useAppStore();
  const { lang, tr } = useLanguage();

  const ctxParams = useMemo(() => {
    const p = new URLSearchParams(initialQuery || (typeof window !== 'undefined' ? window.location.search : ''));
    return {
      listingId: p.get('listingId') || undefined,
      roomId: p.get('roomId') || undefined,
      conversationId: p.get('conversationId') || undefined,
      proposalId: p.get('proposalId') || undefined,
    };
  }, [initialQuery]);

  const existing = useMemo(
    () => (db.rentalPassports || []).find((p) => p.userId === currentUser.id),
    [db.rentalPassports, currentUser.id]
  );

  const [tab, setTab] = useState<'MY_PASSPORT' | 'RECEIVED' | 'AUDIT'>('MY_PASSPORT');
  const [displayName, setDisplayName] = useState(existing?.displayName || currentUser.fullName);
  const [occupation, setOccupation] = useState(existing?.occupation || '');
  const [occupants, setOccupants] = useState(existing?.occupants || 1);
  const [expectedMoveIn, setExpectedMoveIn] = useState(
    existing?.expectedMoveIn || getVietnamDateString(new Date(Date.now() + 14 * 86_400_000).toISOString())
  );
  const [preferredTermMonths, setPreferredTermMonths] = useState(existing?.preferredTermMonths || 12);
  const [budgetMin, setBudgetMin] = useState(existing?.budgetMin || 3_500_000);
  const [budgetMax, setBudgetMax] = useState(existing?.budgetMax || 6_000_000);
  const [hasPets, setHasPets] = useState(Boolean(existing?.hasPets));
  const [petNote, setPetNote] = useState(existing?.petNote || '');
  const [lifestyleNote, setLifestyleNote] = useState(existing?.lifestyleNote || '');
  const [contactPhoneMasked, setContactPhoneMasked] = useState(existing?.contactPhoneMasked || '090***000');
  const [selectedFields, setSelectedFields] = useState<PassportFieldKey[]>(
    existing?.defaultVisibleFields || ['displayName', 'occupation', 'occupants', 'expectedMoveIn', 'preferredTermMonths', 'budgetRange']
  );

  // Explicit recipient selection — NEVER auto-picks db.users[0]
  const eligibleRecipients = useMemo(
    () => getEligiblePassportRecipients(db, currentUser, ctxParams),
    [db, currentUser, ctxParams]
  );
  const contextMatchedRecipient = useMemo(
    () =>
      ctxParams.listingId
        ? eligibleRecipients.find((r) => r.source === 'LISTING' && r.listingId === ctxParams.listingId)
        : ctxParams.conversationId
          ? eligibleRecipients.find((r) => r.source === 'CONVERSATION' && r.conversationId === ctxParams.conversationId)
          : undefined,
    [eligibleRecipients, ctxParams]
  );

  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [selectedRecipientId, setSelectedRecipientId] = useState(contextMatchedRecipient?.userId || '');
  const [expiresInDays, setExpiresInDays] = useState(14);
  const [purpose, setPurpose] = useState('');

  const selectedRecipient = eligibleRecipients.find((r) => r.userId === selectedRecipientId);

  const myGrants = useMemo(
    () => (db.passportShareGrants || []).filter((g) => g.ownerUserId === currentUser.id),
    [db.passportShareGrants, currentUser.id]
  );

  const receivedGrants = useMemo(
    () => (db.passportShareGrants || []).filter((g) => g.recipientUserId === currentUser.id),
    [db.passportShareGrants, currentUser.id]
  );

  const myAuditLogs = useMemo(
    () =>
      (db.passportShareAuditLogs || []).filter(
        (a) => a.ownerUserId === currentUser.id || a.recipientUserId === currentUser.id || currentUser.role === 'admin' || currentUser.role === 'super_admin'
      ),
    [db.passportShareAuditLogs, currentUser]
  );

  const draftPassport = {
    id: existing?.id || 'preview',
    userId: currentUser.id,
    displayName,
    occupation,
    occupants,
    expectedMoveIn,
    preferredTermMonths,
    budgetMin,
    budgetMax,
    hasPets,
    petNote,
    lifestyleNote,
    contactPhoneMasked,
    defaultVisibleFields: selectedFields,
    updatedAt: new Date().toISOString(),
  };

  const previewData = projectSharedPassportFields(draftPassport, selectedFields);

  const toggleField = (k: PassportFieldKey) => {
    setSelectedFields((prev) =>
      prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]
    );
  };

  const handleSave = () => {
    const res = upsertRentalPassport(db, currentUser, {
      displayName,
      occupation,
      occupants,
      expectedMoveIn,
      preferredTermMonths,
      budgetMin,
      budgetMax,
      hasPets,
      petNote,
      lifestyleNote,
      contactPhoneMasked,
      defaultVisibleFields: selectedFields,
    });
    commitDbState(res.nextState, tr('Đã lưu hồ sơ thuê (Rental Passport).', 'Rental Passport saved.'));
  };

  const handleOpenShareModal = () => {
    if (!existing) {
      showToast(tr('Vui lòng bấm "Lưu hồ sơ" trước khi tạo lượt chia sẻ.', 'Please save your passport first before sharing.'), 'info');
      return;
    }
    if (contextMatchedRecipient && !selectedRecipientId) {
      setSelectedRecipientId(contextMatchedRecipient.userId);
    }
    setShareModalOpen(true);
  };

  const handleConfirmShare = () => {
    if (!selectedRecipient) {
      showToast(tr('Vui lòng chọn đúng người nhận hồ sơ.', 'Please choose an explicit recipient.'), 'info');
      return;
    }
    const res = createPassportShareGrant(db, currentUser, {
      recipientUserId: selectedRecipient.userId,
      recipientName: selectedRecipient.fullName,
      sharedFields: selectedFields,
      listingId: selectedRecipient.listingId || ctxParams.listingId,
      roomId: selectedRecipient.roomId || ctxParams.roomId,
      conversationId: selectedRecipient.conversationId || ctxParams.conversationId,
      proposalId: selectedRecipient.proposalId || ctxParams.proposalId,
      purpose,
      expiresInDays,
      confirmedExplicitly: true,
    });
    if (!res.ok) {
      showToast(res.error, 'info');
      return;
    }
    commitDbState(
      res.nextState,
      tr(
        `Đã chia sẻ ${selectedFields.length} trường cho ${selectedRecipient.fullName} (hạn ${expiresInDays} ngày).`,
        `Shared ${selectedFields.length} fields with ${selectedRecipient.fullName} (${expiresInDays}d).`
      )
    );
    setShareModalOpen(false);
    setPurpose('');
  };

  return (
    <div className="mx-auto max-w-5xl px-3 py-4 sm:px-6 sm:py-8 space-y-3.5 sm:space-y-6">
      <div>
        <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-brand-primary">
          NESTRA Passport • V1.6
        </span>
        <h1 className="mt-0.5 sm:mt-1 flex items-center gap-1.5 sm:gap-2 text-xl font-extrabold text-slate-900 sm:text-3xl leading-tight">
          <ShieldCheck className="h-5 w-5 sm:h-7 sm:w-7 shrink-0 text-brand-primary" />
          {tr('Hồ sơ thuê chủ động chia sẻ', 'Rental Passport')}
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-snug line-clamp-2 sm:line-clamp-none">
          {tr(
            'Chỉ chia sẻ cho đúng người nhận bạn chọn và xác nhận rõ ràng. KHÔNG tự chọn chủ nhà mặc định, KHÔNG truyền dữ liệu cá nhân qua URL, KHÔNG chấm điểm tín dụng.',
            'Share strictly with an explicitly chosen & confirmed recipient. No default host fallback, no PII in URLs, no credit scoring.'
          )}
        </p>
        <div className="mt-2 inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] sm:text-[11px] font-semibold text-amber-800">
          <Info className="h-3.5 w-3.5 shrink-0" />
          {tr(
            'DEMO: dữ liệu lưu cục bộ trên trình duyệt, chưa mã hóa server-side.',
            'DEMO mode: stored locally in your browser (not yet server-side E2EE).'
          )}
        </div>
      </div>

      {/* Tabs (single-line scrollable on mobile) */}
      <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 sm:gap-2 border-b border-slate-200 pb-2.5 sm:pb-3">
        <button
          type="button"
          onClick={() => setTab('MY_PASSPORT')}
          className={`shrink-0 whitespace-nowrap rounded-xl px-3 py-1.5 sm:px-4 sm:py-2 text-xs font-bold cursor-pointer ${
            tab === 'MY_PASSPORT' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'
          }`}
        >
          {tr('Hồ sơ của tôi', 'My passport')} ({myGrants.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('RECEIVED')}
          className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 sm:px-4 sm:py-2 text-xs font-bold cursor-pointer ${
            tab === 'RECEIVED' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'
          }`}
        >
          <Inbox className="h-3.5 w-3.5" />
          {tr('Được chia sẻ', 'Shared with me')} ({receivedGrants.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('AUDIT')}
          className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 sm:px-4 sm:py-2 text-xs font-bold cursor-pointer ${
            tab === 'AUDIT' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'
          }`}
        >
          <History className="h-3.5 w-3.5" />
          {tr('Nhật ký', 'Audit log')} ({myAuditLogs.length})
        </button>
      </div>

      {tab === 'MY_PASSPORT' && (
        <div className="grid min-w-0 gap-4 sm:gap-6 lg:grid-cols-5">
          <div className="min-w-0 space-y-3 sm:space-y-4 rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-5 shadow-xs lg:col-span-3 text-sm">
            <div className="grid gap-2.5 sm:gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-semibold text-slate-600">{tr('Tên hiển thị', 'Display name')}</span>
                <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-slate-600">{tr('Nghề nghiệp / vai trò', 'Occupation')}</span>
                <input value={occupation} onChange={(e) => setOccupation(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-slate-600">{tr('Số người ở', 'Occupants')}</span>
                <input type="number" min={1} max={10} value={occupants} onChange={(e) => setOccupants(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-slate-600">{tr('Ngày dự kiến chuyển vào', 'Move-in date')}</span>
                <input type="date" value={expectedMoveIn} onChange={(e) => setExpectedMoveIn(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-slate-600">{tr('Ngân sách tối thiểu', 'Min budget')}</span>
                <input type="number" value={budgetMin} onChange={(e) => setBudgetMin(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-slate-600">{tr('Ngân sách tối đa', 'Max budget')}</span>
                <input type="number" value={budgetMax} onChange={(e) => setBudgetMax(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-slate-600">{tr('Thời hạn mong muốn (tháng)', 'Preferred term (mo)')}</span>
                <input type="number" min={1} max={36} value={preferredTermMonths} onChange={(e) => setPreferredTermMonths(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-slate-600">{tr('Số điện thoại (đã che)', 'Masked phone')}</span>
                <input value={contactPhoneMasked} onChange={(e) => setContactPhoneMasked(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input type="checkbox" checked={hasPets} onChange={(e) => setHasPets(e.target.checked)} />
              {tr('Có nuôi thú cưng', 'I have pets')}
            </label>
            {hasPets && (
              <input value={petNote} onChange={(e) => setPetNote(e.target.value)} placeholder={tr('Loại thú cưng, đã tiêm phòng...', 'Pet details...')} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            )}
            <textarea rows={2} value={lifestyleNote} onChange={(e) => setLifestyleNote(e.target.value)} placeholder={tr('Ghi chú lối sống (giờ giấc, nấu ăn...)', 'Lifestyle note...')} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />

            <div className="border-t border-slate-100 pt-3">
              <p className="mb-2 text-xs font-bold text-slate-700">{tr('Chọn trường cho phép người nhận nhìn thấy:', 'Fields allowed to share:')}</p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {PASSPORT_FIELD_META.map((f) => (
                  <label key={f.key} className="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5">
                    <input type="checkbox" checked={selectedFields.includes(f.key)} onChange={() => toggleField(f.key)} />
                    <span>{lang === 'vi' ? f.vi : f.en}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <button type="button" onClick={handleSave} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-xs font-bold text-white cursor-pointer">
                <Save className="h-4 w-4" /> {tr('Lưu hồ sơ', 'Save passport')}
              </button>
              <button type="button" onClick={handleOpenShareModal} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white cursor-pointer">
                <Share2 className="h-4 w-4" /> {tr('Chọn người nhận & chia sẻ', 'Choose recipient & share')}
              </button>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-2">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5">
              <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-emerald-900">
                <Eye className="h-4 w-4" /> {tr('Xem trước bản người nhận nhìn thấy', 'Recipient preview')}
              </h2>
              <div className="mt-3 space-y-2 text-xs">
                {Object.entries(previewData).map(([k, v]) => {
                  const meta = PASSPORT_FIELD_META.find((f) => f.key === k);
                  return (
                    <div key={k} className="flex justify-between gap-2 border-b border-emerald-200/50 pb-1">
                      <span className="text-slate-600">{lang === 'vi' ? meta?.vi : meta?.en}</span>
                      <span className="font-bold text-slate-900 text-right">{String(v)}</span>
                    </div>
                  );
                })}
                {Object.keys(previewData).length === 0 && (
                  <p className="text-slate-500">{tr('Chưa chọn trường nào để hiển thị.', 'No fields selected.')}</p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="text-sm font-extrabold text-slate-900">
                {tr('Quyền chia sẻ đang quản lý', 'Share grants')} ({myGrants.length})
              </h2>
              <div className="mt-3 space-y-2 text-xs">
                {myGrants.length === 0 ? (
                  <p className="text-slate-400">{tr('Chưa chia sẻ với người nhận nào.', 'No active shares.')}</p>
                ) : (
                  myGrants.map((g) => (
                    <div key={g.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-2.5">
                      <div>
                        <p className="font-bold text-slate-900">{g.recipientName}</p>
                        <p className="text-[10px] text-slate-500">
                          {g.recipientOrgName ? `${g.recipientOrgName} • ` : ''}
                          {g.sharedFields.length} {tr('trường', 'fields')} • {g.status} • {tr('Hạn:', 'Exp:')} {g.expiresAt.slice(0, 10)}
                        </p>
                      </div>
                      {g.status === 'ACTIVE' && (
                        <button
                          type="button"
                          onClick={() => {
                            const res = revokePassportShareGrant(db, currentUser, g.id);
                            if (res.ok) commitDbState(res.nextState, tr('Đã thu hồi quyền xem hồ sơ.', 'Share grant revoked.'));
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2 py-1 text-[10px] font-bold text-rose-700 cursor-pointer"
                        >
                          <Ban className="h-3 w-3" /> {tr('Thu hồi', 'Revoke')}
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'RECEIVED' && (
        <div className="space-y-3">
          {receivedGrants.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              {tr('Chưa có hồ sơ thuê nào được chia sẻ cho tài khoản hiện tại.', 'No rental passports have been shared with you yet.')}
            </div>
          ) : (
            receivedGrants.map((g) => {
              const res = getProjectedPassportForViewer(db, g.id, currentUser);
              return (
                <div key={g.id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-sm text-slate-900">
                      {tr('Quyền chia sẻ:', 'Grant:')} {g.id}
                    </span>
                    <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${g.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>
                      {g.status}
                    </span>
                  </div>
                  {res.ok ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                      {Object.entries(res.projected).map(([k, v]) => {
                        const meta = PASSPORT_FIELD_META.find((f) => f.key === k);
                        return (
                          <div key={k} className="rounded-lg bg-slate-50 px-3 py-2 flex justify-between gap-2">
                            <span className="text-slate-500">{lang === 'vi' ? meta?.vi : meta?.en}</span>
                            <span className="font-bold text-slate-900">{String(v)}</span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-rose-600 font-semibold">{res.error}</p>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'AUDIT' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2 text-xs">
          {myAuditLogs.length === 0 ? (
            <p className="text-slate-400 text-center py-8">{tr('Chưa có lịch sử chia sẻ nào.', 'No share audit events yet.')}</p>
          ) : (
            myAuditLogs.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5">
                <div>
                  <span className="font-bold text-slate-900">{a.action}</span> • {a.actorName} → <strong>{a.recipientName}</strong>
                  {a.recipientOrgName && <span className="text-slate-500"> ({a.recipientOrgName})</span>}
                  {a.note && <p className="text-[11px] text-slate-500">{a.note}</p>}
                </div>
                <span className="text-[10px] text-slate-400">{new Date(a.createdAt).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US')}</span>
              </div>
            ))
          )}
        </div>
      )}

      {/* Explicit Confirmation Modal Before Sharing */}
      {shareModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs" onClick={() => setShareModalOpen(false)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4 text-sm" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-brand-primary" />
              {tr('Xác nhận người nhận & phạm vi chia sẻ', 'Confirm recipient & scope')}
            </h2>

            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">{tr('Chọn đúng người nhận (bắt buộc)', 'Choose explicit recipient (required)')}</span>
              <select
                value={selectedRecipientId}
                onChange={(e) => setSelectedRecipientId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              >
                <option value="">{tr('— Chọn chủ nhà / môi giới nhận hồ sơ —', '— Select host / broker recipient —')}</option>
                {eligibleRecipients.map((r) => (
                  <option key={`${r.userId}-${r.listingId || ''}`} value={r.userId}>
                    {r.fullName} ({r.roleLabel}{r.organizationName ? ` • ${r.organizationName}` : ''}) — {r.source}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-600">{tr('Thời hạn (ngày)', 'Expires in (days)')}</span>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={expiresInDays}
                  onChange={(e) => setExpiresInDays(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-600">{tr('Số trường gửi đi', 'Fields shared')}</span>
                <div className="rounded-xl bg-slate-50 px-3 py-2 font-bold text-emerald-700">
                  {selectedFields.length} / {PASSPORT_FIELD_META.length}
                </div>
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-600">{tr('Mục đích chia sẻ (tùy chọn)', 'Purpose (optional)')}</span>
              <input
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder={tr('Ví dụ: Xác nhận thông tin trước khi xem phòng P302', 'e.g., Pre-viewing intro for Unit P302')}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </label>

            {selectedRecipient && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                <p>
                  {tr('Người nhận:', 'Recipient:')} <strong>{selectedRecipient.fullName}</strong>
                </p>
                <p>
                  {tr('Vai trò / Tổ chức:', 'Role / Org:')} {selectedRecipient.roleLabel}
                  {selectedRecipient.organizationName ? ` • ${selectedRecipient.organizationName}` : ''}
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setShareModalOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold cursor-pointer">
                {tr('Hủy', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={!selectedRecipient || selectedFields.length === 0}
                onClick={handleConfirmShare}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
              >
                {tr('Xác nhận chia sẻ', 'Confirm & share')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
