import { Building2, CheckCircle2, Mail, MapPin, Phone, ShieldCheck, ArrowLeft, AlertTriangle } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { resolveOperatorBySlug } from '../services/partnerService';
import { formatVND } from '../utils/format';

interface OperatorProfilePageProps {
  slug: string;
  onNavigate: (path: string) => void;
}

export default function OperatorProfilePage({ slug, onNavigate }: OperatorProfilePageProps) {
  const { db, marketplaceListings } = useAppStore();
  const { lang } = useLanguage();
  const operator = resolveOperatorBySlug(db, slug) || (db.operatorProfiles || [])[0];

  if (!operator) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center">
        <p className="text-slate-600 mb-4">
          {lang === 'en' ? 'Operator profile not found.' : 'Không tìm thấy hồ sơ đơn vị vận hành.'}
        </p>
        <button
          onClick={() => onNavigate('/')}
          className="px-4 py-2 rounded-xl bg-[#102A43] text-white text-sm font-medium"
        >
          {lang === 'en' ? 'Back to marketplace' : 'Quay lại trang chủ'}
        </button>
      </div>
    );
  }

  const managedListings = marketplaceListings.filter(
    (l) => l.organizationId === operator.organizationId || operator.buildingIds.includes(l.buildingId)
  );
  const grants = (db.distributionGrants || []).filter(
    (g) => g.granteeType === 'OPERATOR' && g.granteeId === operator.id
  );

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      <button
        onClick={() => onNavigate('/tim-kiem')}
        className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-[#102A43]"
      >
        <ArrowLeft className="w-4 h-4" />
        {lang === 'en' ? 'Back to listings' : 'Quay lại danh sách phòng'}
      </button>

      {/* Hero */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide px-2.5 py-1 rounded-full bg-[#E5F8F2] text-[#007F64]">
                {lang === 'en' ? 'Rental Operator' : 'Đơn vị vận hành'}
              </span>
              {operator.isDemo && (
                <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                  {lang === 'en' ? 'Demo profile' : 'Hồ sơ mẫu'}
                </span>
              )}
              {operator.verifiedBadge && (
                <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {lang === 'en' ? 'Operations verified (Demo)' : 'Đã xác thực vận hành (Demo)'}
                </span>
              )}
            </div>
            <h1 className="text-2xl font-bold text-[#102A43]">{operator.name}</h1>
            <p className="text-sm text-[#007F64] font-medium">
              {lang === 'en' ? operator.taglineEn : operator.taglineVi}
            </p>
            <p className="text-sm text-slate-600 max-w-2xl">
              {lang === 'en' ? operator.descriptionEn : operator.descriptionVi}
            </p>
          </div>
          <div className="bg-[#F5F7FA] rounded-xl p-4 min-w-[240px] space-y-2 text-sm">
            <div className="flex items-center gap-2 text-slate-700">
              <MapPin className="w-4 h-4 text-[#00A982]" />
              <span>{operator.city}</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700">
              <Phone className="w-4 h-4 text-[#00A982]" />
              <span>{operator.contactPhone}</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700">
              <Mail className="w-4 h-4 text-[#00A982]" />
              <span>{operator.contactEmail}</span>
            </div>
            <p className="text-xs text-slate-500 pt-1">{operator.responseRateLabel}</p>
          </div>
        </div>

        {/* Clear Role Distinction */}
        <div className="mt-5 pt-4 border-t border-slate-100 grid md:grid-cols-2 gap-4 text-xs">
          <div className="bg-slate-50 rounded-xl p-3">
            <p className="font-semibold text-[#102A43] mb-1">
              {lang === 'en' ? 'Legal Property Owner(s)' : 'Chủ sở hữu pháp lý (tách biệt)'}
            </p>
            <p className="text-slate-600">{operator.legalOwnerNames.join(' · ')}</p>
          </div>
          <div className="bg-slate-50 rounded-xl p-3">
            <p className="font-semibold text-[#102A43] mb-1">
              {lang === 'en' ? 'Operating Models' : 'Mô hình vận hành'}
            </p>
            <p className="text-slate-600">{operator.operatingModels.join(' · ')}</p>
          </div>
        </div>
      </div>

      {/* Distribution Grants */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
        <h2 className="text-lg font-bold text-[#102A43]">
          {lang === 'en' ? 'Distribution Grants' : 'Ủy quyền phân phối & khai thác'}
        </h2>
        {grants.length === 0 ? (
          <p className="text-sm text-slate-500">
            {lang === 'en' ? 'No public distribution grants recorded.' : 'Chưa có bản ghi ủy quyền công khai.'}
          </p>
        ) : (
          <div className="grid md:grid-cols-2 gap-3">
            {grants.map((g) => (
              <div key={g.id} className="border border-slate-200 rounded-xl p-4 text-sm space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#102A43]">{g.grantorOwnerName}</span>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                      g.status === 'ACTIVE'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {g.status === 'ACTIVE' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5" />
                    )}
                    {g.status}
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  {lang === 'en' ? 'Valid' : 'Hiệu lực'}: {g.effectiveFrom} → {g.expiresAt}
                </p>
                <p className="text-xs text-slate-500">{g.scope.join(', ')}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Managed Listings */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-[#102A43] flex items-center gap-2">
          <Building2 className="w-5 h-5 text-[#00A982]" />
          {lang === 'en'
            ? `Listings operated (${managedListings.length})`
            : `Phòng đang vận hành (${managedListings.length})`}
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {managedListings.slice(0, 9).map((l) => (
            <button
              key={l.id}
              onClick={() => onNavigate(`/phong/${l.slug}`)}
              className="text-left bg-white border border-slate-200 rounded-2xl overflow-hidden hover:border-[#00A982] transition"
            >
              <img src={l.images[0]} alt={l.title} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="w-full h-40 object-cover" />
              <div className="p-3.5 space-y-1">
                <p className="text-sm font-semibold text-[#102A43] line-clamp-2">{l.title}</p>
                <p className="text-sm font-bold text-[#007F64]">
                  {formatVND(l.price)}
                  <span className="text-xs font-normal text-slate-500">/{lang === 'en' ? 'mo' : 'tháng'}</span>
                </p>
                <p className="text-xs text-slate-500">
                  {l.district}, {l.city}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
