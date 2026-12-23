import { ArrowLeft, Briefcase, Users, MapPin, Shield } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { useLanguage } from '../contexts/LanguageContext';
import { resolveAgencyBySlug } from '../services/partnerService';

interface BrokerAgencyProfilePageProps {
  slug: string;
  onNavigate: (path: string) => void;
}

export default function BrokerAgencyProfilePage({ slug, onNavigate }: BrokerAgencyProfilePageProps) {
  const { db } = useAppStore();
  const { lang } = useLanguage();
  const agency = resolveAgencyBySlug(db, slug) || (db.brokerAgencies || [])[0];

  if (!agency) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center space-y-4">
        <p className="text-slate-600">
          {lang === 'en' ? 'Broker agency profile not found.' : 'Không tìm thấy hồ sơ sàn/công ty môi giới.'}
        </p>
        <button
          onClick={() => onNavigate('/doi-tac')}
          className="px-4 py-2 rounded-xl bg-[#102A43] text-white text-sm font-medium"
        >
          {lang === 'en' ? 'Go to Partner Center' : 'Về Trung tâm Đối tác'}
        </button>
      </div>
    );
  }

  const agents = (db.brokerProfiles || []).filter((b) => b.agencyId === agency.id);

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <button
        onClick={() => onNavigate('/doi-tac')}
        className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-[#102A43]"
      >
        <ArrowLeft className="w-4 h-4" />
        {lang === 'en' ? 'Back to Partner Center' : 'Quay lại Trung tâm Đối tác'}
      </button>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-[#E5F8F2] text-[#007F64]">
            <Briefcase className="w-3.5 h-3.5" />
            {lang === 'en' ? 'Broker Agency' : 'Công ty / Sàn môi giới'}
          </span>
          <span className="text-xs px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
            Demo
          </span>
        </div>
        <h1 className="text-2xl font-bold text-[#102A43]">{agency.name}</h1>
        <div className="flex flex-wrap gap-4 text-sm text-slate-600">
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-4 h-4 text-[#00A982]" />
            {agency.territories.join(', ') || 'Vietnam'} · {agency.contactPhone}
          </span>
          <span className="inline-flex items-center gap-1">
            <Shield className="w-4 h-4 text-[#00A982]" />
            {lang === 'en'
              ? 'Authorized broker — distinct from legal property owner'
              : 'Môi giới ủy quyền — tách biệt với chủ sở hữu pháp lý'}
          </span>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-bold text-[#102A43] flex items-center gap-2">
          <Users className="w-5 h-5 text-[#00A982]" />
          {lang === 'en' ? `Brokers (${agents.length})` : `Đội ngũ môi giới (${agents.length})`}
        </h2>
        {agents.length === 0 ? (
          <p className="text-sm text-slate-500">
            {lang === 'en' ? 'No brokers assigned yet.' : 'Chưa có chuyên viên môi giới liên kết.'}
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {agents.map((b) => (
              <button
                key={b.id}
                onClick={() => onNavigate(`/moi-gioi/${b.id}`)}
                className="text-left border border-slate-200 rounded-xl p-4 hover:border-[#00A982] transition space-y-1"
              >
                <p className="font-semibold text-[#102A43]">{b.displayName}</p>
                <p className="text-xs text-slate-500">{b.phone}</p>
                <span className="inline-block text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                  {b.status}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
