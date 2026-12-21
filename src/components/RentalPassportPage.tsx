import { useMemo, useState } from 'react';
import { ShieldCheck, Eye, Share2, Ban, Save } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { PASSPORT_FIELD_META, type PassportFieldKey } from '../types/v15';
import {
  createPassportShareGrant,
  projectSharedPassportFields,
  revokePassportShareGrant,
  upsertRentalPassport,
} from '../services/passportService';
import { getVietnamDateString } from '../utils/vietnamTime';

export function RentalPassportPage() {
  const { db, currentUser, commitDbState, showToast } = useAppStore();
  const { lang, tr } = useLanguage();

  const existing = useMemo(
    () => (db.rentalPassports || []).find((p) => p.userId === currentUser.id),
    [db.rentalPassports, currentUser.id]
  );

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

  const myGrants = useMemo(
    () => (db.passportShareGrants || []).filter((g) => g.ownerUserId === currentUser.id),
    [db.passportShareGrants, currentUser.id]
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

  const handleShareDemo = () => {
    const targetHost = db.users.find((u) => u.role === 'landlord') || db.users[0];
    const res = createPassportShareGrant(db, currentUser, {
      recipientUserId: targetHost.id,
      recipientName: targetHost.fullName,
      sharedFields: selectedFields,
      expiresInDays: 14,
    });
    if (!res.ok) {
      showToast(res.error, 'info');
      return;
    }
    commitDbState(res.nextState, tr('Đã tạo liên kết chia sẻ có thời hạn 14 ngày.', 'Created 14-day share grant.'));
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <span className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
          NESTRA Passport • V1.5
        </span>
        <h1 className="mt-1 flex items-center gap-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
          <ShieldCheck className="h-7 w-7 text-brand-primary" />
          {tr('Hồ sơ thuê chủ động chia sẻ', 'Rental Passport')}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {tr(
            'Tự chọn từng trường muốn chia sẻ khi gửi cho chủ nhà — có thể thu hồi bất kỳ lúc nào. NESTRA KHÔNG chấm điểm tín dụng hay xếp hạng con người.',
            'Choose exactly which fields to share with landlords — revocable anytime. NESTRA does NOT compute credit or human scores.'
          )}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-3 text-sm">
          <div className="grid gap-3 sm:grid-cols-2">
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
            <p className="mb-2 text-xs font-bold text-slate-700">{tr('Chọn trường cho phép chủ nhà nhìn thấy:', 'Fields allowed to share:')}</p>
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
            <button type="button" onClick={handleSave} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-xs font-bold text-white">
              <Save className="h-4 w-4" /> {tr('Lưu hồ sơ', 'Save passport')}
            </button>
            <button type="button" onClick={handleShareDemo} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white">
              <Share2 className="h-4 w-4" /> {tr('Tạo lượt chia sẻ mới (14 ngày)', 'Share selected fields (14d)')}
            </button>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5">
            <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-emerald-900">
              <Eye className="h-4 w-4" /> {tr('Xem trước bản chủ nhà nhìn thấy', 'Landlord preview')}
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
                <p className="text-slate-400">{tr('Chưa chia sẻ với chủ nhà nào.', 'No active shares.')}</p>
              ) : (
                myGrants.map((g) => (
                  <div key={g.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-2.5">
                    <div>
                      <p className="font-bold text-slate-900">{g.recipientName}</p>
                      <p className="text-[10px] text-slate-500">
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
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2 py-1 text-[10px] font-bold text-rose-700"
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
    </div>
  );
}
