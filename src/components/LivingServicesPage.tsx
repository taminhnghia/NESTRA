import { useMemo, useState } from 'react';
import { ShieldCheck, Wrench, Send, X } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import {
  LIVING_SERVICE_CATEGORIES,
  type LivingServiceCategoryKey,
  type LivingServiceProvider,
} from '../types/v14';
import { submitLivingServiceRequest } from '../services/livingServiceService';
import { formatCurrencyLocalized } from '../i18n/content';
import { getCityLabel } from '../i18n/labels';
import { getVietnamDateString } from '../utils/vietnamTime';

export function LivingServicesPage() {
  const { db, currentUser, commitDbState, showToast } = useAppStore();
  const { lang, tr } = useLanguage();

  const [selectedCat, setSelectedCat] = useState<'ALL' | LivingServiceCategoryKey>('ALL');
  const [requestProvider, setRequestProvider] = useState<LivingServiceProvider | null>(null);
  const [contactName, setContactName] = useState(currentUser.role === 'guest' ? '' : currentUser.fullName);
  const [contactPhone, setContactPhone] = useState(currentUser.role === 'guest' ? '' : currentUser.phone);
  const [preferredDate, setPreferredDate] = useState(getVietnamDateString(new Date(Date.now() + 86_400_000).toISOString()));
  const [note, setNote] = useState('');

  const providers = useMemo(() => {
    const list = db.livingServiceProviders || [];
    return selectedCat === 'ALL' ? list : list.filter((p) => p.category === selectedCat);
  }, [db.livingServiceProviders, selectedCat]);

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
    commitDbState(res.nextState, tr('Đã gửi yêu cầu dịch vụ (Demo).', 'Service request submitted (Demo).'));
    setRequestProvider(null);
    setNote('');
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#102A43]">
          {tr('Dịch vụ đời sống NESTRA', 'NESTRA Living Services')}
        </h1>
        <p className="text-sm text-[#64748B] mt-1 max-w-2xl">
          {tr(
            'Danh bạ 12 nhóm dịch vụ thiết yếu khi chuyển trọ và sinh sống (dữ liệu đối tác mẫu — chưa tích hợp thanh toán trực tuyến).',
            'Directory of 12 essential moving and living service categories (demo provider catalog — no online payment yet).'
          )}
        </p>
      </div>

      {/* 12 Category Tiles */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSelectedCat('ALL')}
          className={`px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
            selectedCat === 'ALL' ? 'bg-[#102A43] text-white' : 'bg-white border border-[#E2E8F0] text-[#475569]'
          }`}
        >
          {tr('Tất cả (12 nhóm)', 'All (12 categories)')}
        </button>
        {LIVING_SERVICE_CATEGORIES.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setSelectedCat(c.key)}
            className={`px-3 py-2 rounded-xl text-xs font-medium cursor-pointer ${
              selectedCat === c.key ? 'bg-[#E5F8F2] border border-[#00A982] text-[#007F64] font-semibold' : 'bg-white border border-[#E2E8F0] text-[#334155]'
            }`}
          >
            {lang === 'en' ? c.en : c.vi}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {providers.map((p) => {
          const cat = LIVING_SERVICE_CATEGORIES.find((c) => c.key === p.category);
          return (
            <article key={p.id} className="bg-white border border-[#E2E8F0] rounded-2xl p-5 flex flex-col gap-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="w-9 h-9 rounded-xl bg-[#E5F8F2] text-[#007F64] flex items-center justify-center shrink-0">
                  <Wrench className="w-4 h-4" />
                </div>
                {p.verified && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#007F64]">
                    <ShieldCheck className="w-3.5 h-3.5" /> {tr('Đã xác minh mẫu', 'Verified (Demo)')}
                  </span>
                )}
              </div>
              <h2 className="font-semibold text-[#102A43] text-sm">{p.name}</h2>
              <div className="text-[11px] text-[#64748B]">
                {lang === 'en' ? cat?.en : cat?.vi} · {p.cities.map((c) => getCityLabel(c, lang)).join(', ')}
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">
                {lang === 'en' ? p.descriptionEn : p.descriptionVi}
              </p>
              <div className="text-xs font-bold text-[#007F64] tabular-nums">
                {tr('Giá tham khảo', 'Ref. price')}: {formatCurrencyLocalized(p.referencePriceMin, lang)} – {formatCurrencyLocalized(p.referencePriceMax, lang)} / {lang === 'en' ? p.priceUnitEn : p.priceUnitVi}
              </div>
              <div className="mt-auto pt-2 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#64748B]">{lang === 'en' ? p.responseTimeLabelEn : p.responseTimeLabelVi}</span>
                <button
                  type="button"
                  onClick={() => setRequestProvider(p)}
                  className="h-8 px-3 rounded-lg bg-[#102A43] hover:bg-[#007F64] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Send className="w-3 h-3" /> {tr('Đặt dịch vụ', 'Request')}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {requestProvider && (
        <div className="fixed inset-0 z-50 bg-[#102A43]/60 flex items-center justify-center p-4" onClick={() => setRequestProvider(null)}>
          <form onSubmit={handleSubmit} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white rounded-2xl p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#102A43]">{requestProvider.name}</h2>
              <button type="button" onClick={() => setRequestProvider(null)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <input required value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder={tr('Họ tên liên hệ', 'Contact name')} className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0]" />
            <input required value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder={tr('Số điện thoại', 'Phone number')} className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0]" />
            <input type="date" value={preferredDate} onChange={(e) => setPreferredDate(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-[#E2E8F0]" />
            <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr('Mô tả địa chỉ & công việc cần hỗ trợ...', 'Address & service details...')} className="w-full p-3 rounded-xl border border-[#E2E8F0]" />
            <button type="submit" className="w-full h-10 rounded-xl bg-[#00A982] text-white font-semibold cursor-pointer">
              {tr('Gửi yêu cầu báo giá', 'Submit request')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
