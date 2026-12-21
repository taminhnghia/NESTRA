import { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { ShieldCheck, RotateCcw, Download, Upload, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { getPublicBuildMetadata } from '../config/runtimeConfig';
import { BRAND } from '../config/brand';
import { runDatabaseIntegrityCheck, runDataQualityWarnings } from '../services/integrityService';
import { INTEGRATION_REGISTRY } from '../data/demoDatabase';
import { ECOSYSTEM_MODULES } from '../config/brand';
import type { BrandOverrides, FeatureFlags } from '../types/saas';
import { useLanguage } from '../contexts/LanguageContext';
import { AdminLanguagesPanel } from './admin/AdminLanguagesPanel';
import { getRoomStatusLabel } from '../i18n/labels';
import { getClientRuntimeStatus } from '../config/runtimeConfig';

const AdminV22Panel = lazy(() => import('./AdminV22Panel'));

type AdminTab = 'system' | 'v22' | 'marketplace' | 'verify' | 'integrity' | 'brand' | 'languages' | 'data';

const FLAG_LABELS_I18N: Record<'vi' | 'en', Record<keyof FeatureFlags, string>> = {
  vi: {
    ENABLE_AI: 'NESTRA AI (Tìm phòng hội thoại)',
    ENABLE_MAPS: 'Bản đồ và khám phá khu vực',
    ENABLE_PAYMENTS: 'Thanh toán hóa đơn (thử nghiệm)',
    ENABLE_VIDEO: 'Video ngắn đánh giá phòng',
    ENABLE_ROOMMATE: 'Tìm người ở ghép',
    ENABLE_SERVICES: 'Dịch vụ sinh hoạt',
    ENABLE_DEMO_MODE: 'Chế độ dữ liệu thử nghiệm và đổi vai trò',
  },
  en: {
    ENABLE_AI: 'NESTRA AI (Conversational search)',
    ENABLE_MAPS: 'Maps & area discovery',
    ENABLE_PAYMENTS: 'Invoice payments (Demo)',
    ENABLE_VIDEO: 'Short video reviews',
    ENABLE_ROOMMATE: 'Roommate matching',
    ENABLE_SERVICES: 'Living services',
    ENABLE_DEMO_MODE: 'Demo data & role switcher',
  },
};

const INTEGRATION_PURPOSE_EN: Record<string, string> = {
  'Gemini AI': 'Conversational room search & listing copy generation',
  'Supabase / PostgreSQL': 'Primary database, authentication & RLS',
  'Map / Routing Provider': 'Interactive maps & live travel time estimates',
  'Payment Gateway': 'Invoice payments & automated reconciliation',
  'Email / SMS Provider': 'Verification emails, invoice reminders & viewing alerts',
  'E-signature Provider': 'Legally binding electronic lease signing',
  'n8n Webhooks': 'Scheduling & CRM workflow automation',
  'NEXO ERP': 'Accounting & asset ledger sync',
};

const ECOSYSTEM_DESC_EN: Record<string, string> = {
  home: 'Search rooms, whole houses, and apartments',
  verify: 'On-site verification of direct owner listings',
  reels: 'Short walkthrough video reviews of spaces',
  match: 'Automatic room matching by lifestyle criteria',
  host: 'Listing publishing and room management for hosts',
  living: 'Resident guides and daily living conveniences',
  maps: 'Rent heatmaps and neighborhood discovery',
  insights: 'Renting guides and transparent cost breakdowns',
  ai: 'Smart conversational housing recommendation assistant',
  services: 'Moving services and resident support',
  partner: 'Housing operator & partner network',
  business: 'Enterprise suite for buildings and portfolios',
};

export function AdminPortalPage() {
  const { lang, t, tr } = useLanguage();
  const {
    db,
    storageBackend,
    allListingsIncludingStale,
    toggleFeatureFlag,
    toggleVerify,
    saveBrandSettings,
    resetBrandSettings,
    exportBackupJson,
    importBackupJson,
    resetDemoData,
    homepageConfig,
    saveHomepageConfig,
    rentalCollections,
    saveRentalCollection,
    deleteRentalCollection,
    searchSynonyms,
    saveSearchSynonyms,
    saveBookingPolicy,
    saveAvailabilityPolicy,
    saveCostDefaults,
    saveSeoConfig,
    moderateReviewById,
  } = useAppStore();

  const [tab, setTab] = useState<AdminTab>('system');
  const [draftBrand, setDraftBrand] = useState<BrandOverrides>(db.brandSettings);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [importError, setImportError] = useState('');
  const [importWarnings, setImportWarnings] = useState<string[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [importSuccess, setImportSuccess] = useState('');
  const [synKey, setSynKey] = useState('');
  const [synValues, setSynValues] = useState('');
  const [newColTitle, setNewColTitle] = useState('');
  const [newColMaxRent, setNewColMaxRent] = useState('4');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const integrityIssues = useMemo(() => runDatabaseIntegrityCheck(db), [db]);
  const qualityWarnings = useMemo(() => runDataQualityWarnings(db), [db]);

  const handleSaveBrand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftBrand.name.trim()) return;
    saveBrandSettings({ ...draftBrand, name: draftBrand.name.trim() });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    setImportSuccess('');
    setImportWarnings([]);
    setIsImporting(true);
    try {
      const text = await file.text();
      const res = await importBackupJson(text);
      if (res.ok) {
        setImportWarnings(res.warnings || []);
        setImportSuccess(tr('Đã xác minh, di chuyển và lưu bản sao lưu thành công.', 'Backup verified, migrated, and persisted successfully.'));
      } else {
        setImportError(res.error || tr('Không thể nhập tệp JSON.', 'Unable to import JSON file.'));
      }
    } catch {
      setImportError(tr('Không thể đọc tệp JSON. Vui lòng thử lại.', 'Unable to read JSON file. Please retry.'));
    } finally {
      setIsImporting(false);
      e.target.value = '';
    }
  };

  return (
    <div className="bg-[#F6F8FB] min-h-[calc(100vh-4rem)] py-8 md:py-10">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-6">
        <div>
          {(() => {
            const meta = getPublicBuildMetadata();
            return (
              <div className="text-xs font-medium text-[#64748B] mb-1">
                {db.brandSettings.name} {t.adminBadge} · v{meta.version} ({meta.commitSha}) · {meta.dataMode} · {storageBackend.toUpperCase()} · {lang === 'en' ? 'Schema' : 'Cấu trúc'} v{db.schemaVersion}
              </div>
            );
          })()}
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
            {t.adminTitle}
          </h1>
        </div>

        {/* Navigation tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#E2E8F0]">
          {(
            [
              { id: 'system', label: t.adminTabSystem },
              { id: 'v22', label: lang === 'en' ? 'V2.2 Operations' : 'Vận hành V2.2' },
              { id: 'marketplace', label: t.adminTabMarketplace },
              { id: 'verify', label: t.adminTabVerify },
              { id: 'integrity', label: t.adminTabIntegrity(integrityIssues.length, qualityWarnings.length) },
              { id: 'brand', label: t.adminTabBrand },
              { id: 'languages', label: t.adminTabLanguages },
              { id: 'data', label: t.adminTabData },
            ] as { id: AdminTab; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-4 py-2.5 text-sm font-medium rounded-t-lg border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id
                  ? 'border-[#0057C2] text-[#0057C2] bg-white font-semibold'
                  : 'border-transparent text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Platform KPIs strictly derived live from state */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
            <div className="text-xs text-[#64748B]">{t.adminKpiOrgs}</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#0F172A] tabular-nums">
              {db.organizations.length} / {db.buildings.length}
            </div>
          </div>
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
            <div className="text-xs text-[#64748B]">{t.adminKpiRooms}</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#0F172A] tabular-nums">
              {db.rooms.length}
            </div>
          </div>
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
            <div className="text-xs text-[#64748B]">{t.adminKpiContracts}</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#0F172A] tabular-nums">
              {db.contracts.length}
            </div>
          </div>
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
            <div className="text-xs text-[#64748B]">{t.adminKpiVerified}</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#0057C2] tabular-nums">
              {allListingsIncludingStale.filter((l) => l.verified).length}/{allListingsIncludingStale.length}
            </div>
          </div>
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
            <div className="text-xs text-[#64748B]">{t.adminKpiPayments}</div>
            <div className="mt-1 font-display text-2xl font-bold text-emerald-700 tabular-nums">
              {db.payments.length}
            </div>
          </div>
        </div>

        {tab === 'v22' && (
          <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading V2.2 operations…</div>}>
            <AdminV22Panel />
          </Suspense>
        )}

        {/* SYSTEM TAB */}
        {tab === 'system' && (() => {
          const runtime = getClientRuntimeStatus(storageBackend);
          const rows: { label: string; value: string; tone: 'demo' | 'connected' | 'off' }[] = [
            { label: tr('Phiên bản ứng dụng', 'App Version'), value: `v${runtime.appVersion}`, tone: 'connected' },
            { label: tr('Chế độ dữ liệu', 'Data Mode'), value: runtime.dataMode, tone: runtime.dataMode === 'CONNECTED' ? 'connected' : 'demo' },
            { label: tr('Xác thực (Auth)', 'Auth Mode'), value: runtime.authMode, tone: runtime.authMode === 'FIREBASE_JWT' ? 'connected' : 'demo' },
            { label: tr('Cơ sở dữ liệu', 'Database'), value: runtime.databaseStatus, tone: runtime.databaseStatus === 'POSTGRESQL_CONFIGURED' ? 'connected' : runtime.databaseStatus === 'NOT_CONFIGURED' ? 'off' : 'demo' },
            { label: tr('Lưu trữ tệp', 'File Storage'), value: runtime.storageStatus, tone: runtime.storageStatus === 'CLOUD_OBJECT_STORAGE' ? 'connected' : runtime.storageStatus === 'NOT_CONFIGURED' ? 'off' : 'demo' },
            { label: tr('Thông báo', 'Notifications'), value: runtime.notificationsMode, tone: 'demo' },
            { label: tr('Trợ lý AI', 'AI Mode'), value: runtime.aiMode, tone: runtime.aiMode === 'SERVER_GEMINI_PROXY' ? 'connected' : 'demo' },
            { label: tr('Bản đồ & Định tuyến', 'Maps Mode'), value: runtime.mapsMode, tone: 'demo' },
            { label: 'NESTRA Pro Sync', value: runtime.nestraProSyncStatus, tone: 'off' },
          ];
          return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-12 bg-white border border-[#E2E8F0] rounded-2xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">
                    {tr('Trạng thái vận hành hệ thống (không lộ khóa bí mật)', 'System Runtime Status (non-secret)')}
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {tr(
                      'Hiển thị trung thực chế độ DEMO_LOCAL hoặc CONNECTED. Không bao giờ tự fallback về dữ liệu mẫu khi đang ở CONNECTED.',
                      'Honestly reports DEMO_LOCAL vs CONNECTED mode. Never silently falls back to demo data in CONNECTED mode.'
                    )}
                  </p>
                </div>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-mono text-slate-700">
                  {runtime.dataMode}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {rows.map((r) => (
                  <div key={r.label} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#475569]">{r.label}</span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-mono font-semibold whitespace-nowrap ${
                        r.tone === 'connected'
                          ? 'bg-emerald-50 text-emerald-700'
                          : r.tone === 'demo'
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {r.value}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">{t.adminFlagHeading}</h2>
              <div className="divide-y divide-[#F1F5F9]">
                {(Object.keys(db.featureFlags) as (keyof FeatureFlags)[]).map((key) => {
                  const enabled = db.featureFlags[key];
                  return (
                    <div key={key} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#0F172A]">{FLAG_LABELS_I18N[lang][key]}</div>
                        <div className="text-[11px] font-mono text-[#64748B]">{key}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleFeatureFlag(key)}
                        className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer shrink-0 ${
                          enabled
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-[#F1F5F9] text-[#64748B] border border-[#CBD5E1]'
                        }`}
                      >
                        {enabled ? (lang === 'en' ? 'Enabled' : 'Đang bật') : (lang === 'en' ? 'Disabled' : 'Đã tắt')}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden">
              <div className="p-5 border-b border-[#E2E8F0]">
                <h2 className="font-display text-lg font-bold text-[#0F172A]">{tr('Tình trạng tích hợp dịch vụ', 'Service Integrations')}</h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {tr('Trạng thái trung thực — không giả lập đã kết nối khi chưa có khóa API.', 'Honest status — integrations stay unconfigured until real API keys are provided.')}
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] text-sm">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs text-[#64748B]">
                    <tr>
                      <th className="text-left px-5 py-3 font-semibold">{tr('Dịch vụ', 'Service')}</th>
                      <th className="text-left px-5 py-3 font-semibold">{tr('Biến môi trường', 'Environment Variable')}</th>
                      <th className="text-left px-5 py-3 font-semibold">{tr('Trạng thái', 'Status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {INTEGRATION_REGISTRY.map((item) => (
                      <tr key={item.name}>
                        <td className="px-5 py-3">
                          <div className="font-medium text-[#0F172A]">{item.name}</div>
                          <div className="text-xs text-[#64748B]">
                            {lang === 'en' ? INTEGRATION_PURPOSE_EN[item.name] || item.purpose : item.purpose}
                          </div>
                        </td>
                        <td className="px-5 py-3 text-xs font-mono text-[#475569]">{item.envVar}</td>
                        <td className="px-5 py-3">
                          <span className={`text-xs font-semibold px-2.5 py-1 rounded-md whitespace-nowrap ${
                            item.status === 'Demo' ? 'bg-[#EEF4FC] text-[#0057C2]' : 'bg-[#F1F5F9] text-[#64748B]'
                          }`}>
                            {item.status === 'Demo' ? tr('Mẫu', 'Demo') : tr('Chưa cấu hình', 'Not configured')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="lg:col-span-12 bg-white border border-[#E2E8F0] rounded-2xl p-6">
              <h2 className="font-display text-lg font-bold text-[#0F172A] mb-4">
                {tr(`Hệ sinh thái ${db.brandSettings.name}`, `${db.brandSettings.name} Ecosystem`)}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {ECOSYSTEM_MODULES.map((mod) => (
                  <div key={mod.key} className="p-3.5 border border-[#E2E8F0] rounded-xl">
                    <div className="text-sm font-semibold text-[#0F172A]">{mod.name}</div>
                    <div className="text-xs text-[#64748B] mt-1">
                      {lang === 'en' ? ECOSYSTEM_DESC_EN[mod.key] || mod.description : mod.description}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
          );
        })()}

        {/* MARKETPLACE V1.2 TAB */}
        {tab === 'marketplace' && (
          <div className="space-y-6">
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-3">
              <h2 className="font-display text-lg font-bold text-[#102A43]">
                {tr(`Cấu hình các khu vực Trang chủ (${homepageConfig.length})`, `Homepage Sections (${homepageConfig.length})`)}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                {homepageConfig.map((sec) => (
                  <label
                    key={sec.id}
                    className="p-3 rounded-xl border border-[#E2E8F0] flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="truncate font-medium text-[#102A43]">{sec.title}</span>
                    <input
                      type="checkbox"
                      checked={sec.enabled}
                      onChange={() =>
                        saveHomepageConfig(
                          homepageConfig.map((s) => (s.id === sec.id ? { ...s, enabled: !s.enabled } : s))
                        )
                      }
                      className="accent-[#00A982]"
                    />
                  </label>
                ))}
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-3 text-xs">
                <h2 className="font-display text-base font-bold text-[#102A43]">
                  {tr(`Quản lý Bộ sưu tập (${rentalCollections.length})`, `Rental Collections (${rentalCollections.length})`)}
                </h2>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newColTitle}
                    onChange={(e) => setNewColTitle(e.target.value)}
                    placeholder={tr('Tên bộ sưu tập mới...', 'New collection title...')}
                    className="flex-1 h-9 px-3 rounded-lg border border-[#E2E8F0]"
                  />
                  <input
                    type="number"
                    min={1}
                    value={newColMaxRent}
                    onChange={(e) => setNewColMaxRent(e.target.value)}
                    placeholder={tr('Tối đa tr', 'Max M')}
                    className="w-20 h-9 px-2 rounded-lg border border-[#E2E8F0] tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newColTitle.trim()) return;
                      const slug = newColTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                      saveRentalCollection({
                        id: `col-${Date.now()}`,
                        slug: `${slug}-${Date.now().toString().slice(-3)}`,
                        title: newColTitle.trim(),
                        description: tr('Bộ sưu tập tùy chỉnh từ quản trị viên.', 'Custom collection created by admin.'),
                        image: '/src/assets/images/room_loft_studio_1797769436380.jpg',
                        filterDefinition: { minRent: 0, maxRent: Math.round(Number(newColMaxRent || 4) * 1_000_000) },
                        displayOrder: rentalCollections.length + 1,
                        active: true,
                        seoTitle: `${newColTitle.trim()} | NESTRA`,
                        metaDescription: newColTitle.trim(),
                      });
                      setNewColTitle('');
                    }}
                    className="h-9 px-3 rounded-lg bg-[#00A982] text-white font-semibold cursor-pointer"
                  >
                    {tr('Thêm', 'Add')}
                  </button>
                </div>
                <div className="max-h-56 overflow-y-auto divide-y divide-[#F1F5F9]">
                  {rentalCollections.map((c) => (
                    <div key={c.id} className="py-2 flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-[#0F172A]">{c.title}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => saveRentalCollection({ ...c, active: !c.active })}
                          className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                            c.active ? 'bg-[#E5F8F2] text-[#007F64]' : 'bg-[#F1F5F9] text-[#64748B]'
                          }`}
                        >
                          {c.active ? tr('Hiện', 'Visible') : tr('Ẩn', 'Hidden')}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteRentalCollection(c.id)}
                          className="text-[#FF6846] cursor-pointer"
                        >
                          {tr('Xóa', 'Delete')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-3 text-xs">
                <h2 className="font-display text-base font-bold text-[#102A43]">{tr('Từ điển đồng nghĩa tìm kiếm', 'Search Synonyms Dictionary')}</h2>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={synKey}
                    onChange={(e) => setSynKey(e.target.value)}
                    placeholder={tr('Từ gốc (vd: binh thanh)', 'Root term (e.g. binh thanh)')}
                    className="w-1/3 h-9 px-2.5 rounded-lg border border-[#E2E8F0]"
                  />
                  <input
                    type="text"
                    value={synValues}
                    onChange={(e) => setSynValues(e.target.value)}
                    placeholder={tr('Bí danh, cách bởi dấu phẩy', 'Aliases, comma-separated')}
                    className="flex-1 h-9 px-2.5 rounded-lg border border-[#E2E8F0]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!synKey.trim() || !synValues.trim()) return;
                      saveSearchSynonyms({
                        ...searchSynonyms,
                        [synKey.trim().toLowerCase()]: synValues.split(',').map((s) => s.trim()).filter(Boolean),
                      });
                      setSynKey('');
                      setSynValues('');
                    }}
                    className="h-9 px-3 rounded-lg bg-[#102A43] text-white font-semibold cursor-pointer"
                  >
                    {tr('Lưu', 'Save')}
                  </button>
                </div>
                <div className="max-h-56 overflow-y-auto divide-y divide-[#F1F5F9]">
                  {Object.entries(searchSynonyms).map(([k, vals]) => (
                    <div key={k} className="py-1.5">
                      <strong className="text-[#102A43]">{k}:</strong> <span className="text-[#64748B]">{vals.join(', ')}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-3 text-xs">
                <h2 className="font-display text-base font-bold text-[#102A43]">{tr('Chính sách đặt lịch & Độ tươi tin đăng', 'Booking & Freshness Policy')}</h2>
                {db.bookingPolicy && (
                  <div className="space-y-2">
                    <label className="flex items-center justify-between">
                      <span>{tr('Cho phép đặt xem trước khi phòng đang ở', 'Allow preview bookings on occupied rooms')}</span>
                      <input
                        type="checkbox"
                        checked={db.bookingPolicy.allowPreviewOccupied}
                        onChange={(e) => saveBookingPolicy({ ...db.bookingPolicy!, allowPreviewOccupied: e.target.checked })}
                        className="accent-[#00A982]"
                      />
                    </label>
                    <label className="flex items-center justify-between">
                      <span>{tr('Cho phép đặt dự phòng khi phòng đang giữ cọc', 'Allow backup bookings on reserved rooms')}</span>
                      <input
                        type="checkbox"
                        checked={db.bookingPolicy.allowBackupReserved}
                        onChange={(e) => saveBookingPolicy({ ...db.bookingPolicy!, allowBackupReserved: e.target.checked })}
                        className="accent-[#00A982]"
                      />
                    </label>
                  </div>
                )}
                {db.availabilityPolicy && (
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#F1F5F9]">
                    <label className="space-y-1">
                      <span className="text-[#64748B]">{tr('Ngưỡng cảnh báo cũ (giờ)', 'Ageing warning (hours)')}</span>
                      <input
                        type="number"
                        min={12}
                        value={db.availabilityPolicy.freshnessWindowHours}
                        onChange={(e) => saveAvailabilityPolicy({ ...db.availabilityPolicy!, freshnessWindowHours: Number(e.target.value) || 72 })}
                        className="w-full h-8 px-2 rounded border border-[#E2E8F0] tabular-nums"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#64748B]">{tr('Ngưỡng tự tạm ẩn (giờ)', 'Auto-hide threshold (hours)')}</span>
                      <input
                        type="number"
                        min={24}
                        value={db.availabilityPolicy.staleHideHours}
                        onChange={(e) => saveAvailabilityPolicy({ ...db.availabilityPolicy!, staleHideHours: Number(e.target.value) || 168 })}
                        className="w-full h-8 px-2 rounded border border-[#E2E8F0] tabular-nums"
                      />
                    </label>
                  </div>
                )}
                {db.costDefaults && (
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#F1F5F9]">
                    <label className="space-y-1">
                      <span className="text-[#64748B]">{tr('Điện mặc định (kWh/th)', 'Default electricity (kWh/mo)')}</span>
                      <input
                        type="number"
                        min={0}
                        value={db.costDefaults.electricityKwh}
                        onChange={(e) => saveCostDefaults({ ...db.costDefaults!, electricityKwh: Number(e.target.value) || 90 })}
                        className="w-full h-8 px-2 rounded border border-[#E2E8F0] tabular-nums"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#64748B]">{tr('Nước mặc định (m³/th)', 'Default water (m³/mo)')}</span>
                      <input
                        type="number"
                        min={0}
                        value={db.costDefaults.waterM3}
                        onChange={(e) => saveCostDefaults({ ...db.costDefaults!, waterM3: Number(e.target.value) || 3 })}
                        className="w-full h-8 px-2 rounded border border-[#E2E8F0] tabular-nums"
                      />
                    </label>
                  </div>
                )}
              </section>

              <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-3 text-xs">
                <h2 className="font-display text-base font-bold text-[#102A43]">{tr('Cấu hình SEO & Kiểm duyệt đánh giá', 'SEO Settings & Review Moderation')}</h2>
                {db.seoConfig && (
                  <div className="space-y-2 pb-3 border-b border-[#F1F5F9]">
                    <input
                      type="text"
                      value={db.seoConfig.siteTitleTemplate}
                      onChange={(e) => saveSeoConfig({ ...db.seoConfig!, siteTitleTemplate: e.target.value })}
                      className="w-full h-8 px-2.5 rounded border border-[#E2E8F0]"
                      aria-label={tr('Mẫu tiêu đề SEO', 'SEO title template')}
                    />
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={db.seoConfig.allowIndexing}
                        onChange={(e) => saveSeoConfig({ ...db.seoConfig!, allowIndexing: e.target.checked })}
                        className="accent-[#00A982]"
                      />
                      {tr('Cho phép công cụ tìm kiếm lập chỉ mục (trang công khai)', 'Allow search engine indexing (public pages)')}
                    </label>
                  </div>
                )}
                <div className="space-y-2">
                  <div className="font-semibold text-[#102A43]">
                    {tr(`Đánh giá chờ kiểm duyệt (${(db.reviews || []).length})`, `Reviews queue (${(db.reviews || []).length})`)}
                  </div>
                  {(db.reviews || []).length === 0 ? (
                    <p className="text-[#64748B]">{tr('Chưa có đánh giá nào.', 'No reviews yet.')}</p>
                  ) : (
                    (db.reviews || []).map((rev) => (
                      <div key={rev.id} className="p-2.5 rounded-lg bg-[#F5F7FA] flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold">{rev.authorName} ({rev.ratings.overall}/5) · {getRoomStatusLabel(rev.status, lang)}</div>
                          <div className="text-[#475569] line-clamp-2">{rev.comment}</div>
                        </div>
                        <div className="flex gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => moderateReviewById(rev.id, 'PUBLISHED', tr('Duyệt hiển thị', 'Approved for display'))}
                            className="px-2 py-1 rounded bg-[#E5F8F2] text-[#007F64] font-semibold cursor-pointer"
                          >
                            {tr('Hiện', 'Publish')}
                          </button>
                          <button
                            type="button"
                            onClick={() => moderateReviewById(rev.id, 'HIDDEN', tr('Quản trị viên ẩn vi phạm', 'Hidden by admin'))}
                            className="px-2 py-1 rounded bg-red-50 text-red-700 font-semibold cursor-pointer"
                          >
                            {tr('Ẩn', 'Hide')}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* VERIFY TAB */}
        {tab === 'verify' && (
          <section className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-[#E2E8F0]">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">{tr('Kiểm duyệt nhãn xác thực NESTRA Verify', 'NESTRA Verify Badge Moderation')}</h2>
            </div>
            <div className="divide-y divide-[#F1F5F9]">
              {allListingsIncludingStale.map((item) => (
                <div key={item.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#0F172A] truncate">{item.title}</div>
                    <div className="text-xs text-[#64748B]">
                      {item.roomCode} · {item.district}, {item.city} · {item.isStaleHidden ? tr('Đang tạm ẩn (>7 ngày)', 'Hidden (>7 days unconfirmed)') : getRoomStatusLabel(item.roomStatus, lang)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleVerify(item.id)}
                    className={`h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
                      item.verified
                        ? 'bg-[#EEF4FC] text-[#0057C2] border border-[#BFDBFE] hover:bg-red-50 hover:text-red-700'
                        : 'bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1] hover:bg-[#0057C2] hover:text-white'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {item.verified ? tr('Đã xác thực (Thu hồi)', 'Verified (Revoke)') : tr('Cấp xác thực Verify', 'Grant Verify Badge')}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* INTEGRITY TAB */}
        {tab === 'integrity' && (
          <div className="space-y-4">
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                {integrityIssues.length === 0 ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                )}
                <h2 className="font-display text-lg font-bold text-[#0F172A]">
                  {integrityIssues.length === 0
                    ? tr('Tất cả liên kết dữ liệu hợp lệ (0 lỗi)', 'All data relationships are valid (0 errors)')
                    : tr(`Phát hiện ${integrityIssues.length} vấn đề toàn vẹn dữ liệu`, `Detected ${integrityIssues.length} data integrity issue(s)`)}
                </h2>
              </div>
              {integrityIssues.length === 0 ? (
                <p className="text-sm text-[#475569]">
                  {tr(
                    'Mọi phòng đang thuê đều có hợp đồng hiệu lực, không có hợp đồng chồng lấn, không có hóa đơn trùng kỳ và sổ cái thanh toán khớp hoàn toàn.',
                    'Every occupied room has an active lease, no overlapping leases exist, no duplicate invoices exist, and the payment ledger reconciles cleanly.'
                  )}
                </p>
              ) : (
                <ul className="divide-y divide-[#F1F5F9] text-sm">
                  {integrityIssues.map((iss) => (
                    <li key={iss.id} className="py-2.5 flex items-start gap-2.5">
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded shrink-0 ${iss.severity === 'error' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>
                        {iss.category}
                      </span>
                      <span className="text-[#334155]">{iss.message}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-3">
              <h3 className="font-display text-base font-bold text-[#0F172A]">{tr('Nhật ký hệ thống gần nhất', 'Recent Audit Log')}</h3>
              <ul className="divide-y divide-[#F1F5F9] text-xs">
                {db.auditLogs.slice(0, 12).map((log) => (
                  <li key={log.id} className="py-2.5 flex flex-wrap justify-between gap-2">
                    <span>
                      <strong className="text-[#0F172A]">{log.actorName}</strong> · {log.summary}
                    </span>
                    <span className="text-[#94A3B8] tabular-nums">{log.createdAt.slice(0, 16).replace('T', ' ')}</span>
                  </li>
                ))}
              </ul>
            </section>
            {qualityWarnings.length > 0 && (
              <section className="bg-white border border-amber-200 rounded-2xl p-6 space-y-3">
                <h3 className="font-display text-base font-bold text-amber-900">
                  {tr(`Cảnh báo chất lượng dữ liệu (${qualityWarnings.length})`, `Data quality warnings (${qualityWarnings.length})`)}
                </h3>
                <ul className="divide-y divide-[#F1F5F9] text-xs">
                  {qualityWarnings.map((w) => (
                    <li key={w.id} className="py-2 flex items-start gap-2">
                      <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold shrink-0">{w.category}</span>
                      <span className="text-[#334155]">{w.message}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        {/* BRAND TAB */}
        {tab === 'brand' && (
          <section className="max-w-2xl bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-[#0F172A]">{tr('Cấu hình nhận diện thương hiệu', 'Brand Identity Settings')}</h2>
            <form onSubmit={handleSaveBrand} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">{tr('Tên thương hiệu', 'Brand Name')}</label>
                <input type="text" value={draftBrand.name} onChange={(e) => setDraftBrand((p) => ({ ...p, name: e.target.value }))} className="w-full h-11 px-3.5 border border-[#E2E8F0] rounded-xl text-sm" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">{tr('Khẩu hiệu tiếng Việt', 'Vietnamese Tagline')}</label>
                  <input type="text" value={draftBrand.taglineVi} onChange={(e) => setDraftBrand((p) => ({ ...p, taglineVi: e.target.value }))} className="w-full h-11 px-3.5 border border-[#E2E8F0] rounded-xl text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">{tr('Khẩu hiệu tiếng Anh', 'English Tagline')}</label>
                  <input type="text" value={draftBrand.taglineEn} onChange={(e) => setDraftBrand((p) => ({ ...p, taglineEn: e.target.value }))} className="w-full h-11 px-3.5 border border-[#E2E8F0] rounded-xl text-sm" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">{tr('Email hỗ trợ', 'Support Email')}</label>
                  <input type="email" value={draftBrand.supportEmail} onChange={(e) => setDraftBrand((p) => ({ ...p, supportEmail: e.target.value }))} className="w-full h-11 px-3.5 border border-[#E2E8F0] rounded-xl text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">{tr('Đường dây nóng', 'Hotline')}</label>
                  <input type="text" value={draftBrand.hotline} onChange={(e) => setDraftBrand((p) => ({ ...p, hotline: e.target.value }))} className="w-full h-11 px-3.5 border border-[#E2E8F0] rounded-xl text-sm tabular-nums" />
                </div>
              </div>
              <div className="pt-2 flex flex-wrap gap-3">
                <button type="submit" className="h-10 px-5 rounded-lg bg-[#0057C2] hover:bg-[#004299] text-white text-sm font-semibold cursor-pointer">
                  {tr('Lưu thay đổi', 'Save Changes')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetBrandSettings();
                    setDraftBrand({
                      name: BRAND.name,
                      taglineVi: BRAND.taglineVi,
                      taglineEn: BRAND.taglineEn,
                      supportEmail: BRAND.supportEmail,
                      hotline: BRAND.hotline,
                    });
                  }}
                  className="h-10 px-4 rounded-lg border border-[#E2E8F0] text-sm text-[#475569] cursor-pointer"
                >
                  {tr('Khôi phục mặc định', 'Reset to Defaults')}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* LANGUAGES & AUTO-TRANSLATE TAB */}
        {tab === 'languages' && <AdminLanguagesPanel />}

        {/* DATA BACKUP & MIGRATION TAB */}
        {tab === 'data' && (
          <div className="space-y-5 max-w-2xl">
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">{tr('Sao lưu, Khôi phục & Đặt lại dữ liệu mẫu', 'Backup, Restore & Reset Demo Data')}</h2>
              <p className="text-sm text-[#475569] leading-relaxed">
                {tr(
                  `Dữ liệu mẫu được lưu cục bộ trong ${storageBackend.toUpperCase()} (nestra_v2). Các khóa dữ liệu phiên bản cũ vẫn được giữ nguyên để đảm bảo an toàn khi chuyển đổi.`,
                  `Demo data is stored locally in ${storageBackend.toUpperCase()} (nestra_v2). Legacy V1.0 storage keys are preserved intact for safe migration.`
                )}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={exportBackupJson} className="h-10 px-4 rounded-lg bg-[#0057C2] hover:bg-[#004299] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer">
                  <Download className="w-4 h-4" />
                  {tr('Xuất JSON sao lưu', 'Export Backup JSON')}
                </button>
                <button type="button" disabled={isImporting} onClick={() => fileInputRef.current?.click()} className="h-10 px-4 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] disabled:opacity-50 text-[#334155] text-sm font-medium inline-flex items-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4" />
                  {isImporting ? tr('Đang khôi phục...', 'Restoring...') : tr('Nhập & Khôi phục JSON', 'Import & Restore JSON')}
                </button>
                <input ref={fileInputRef} type="file" accept=".json,application/json" onChange={handleImportFile} className="hidden" />

                {!confirmResetOpen ? (
                  <button type="button" onClick={() => setConfirmResetOpen(true)} className="h-10 px-4 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 text-sm font-medium inline-flex items-center gap-2 cursor-pointer">
                    <RotateCcw className="w-4 h-4" />
                    {tr('Đặt lại dữ liệu mẫu', 'Reset Demo Data')}
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void resetDemoData();
                        setConfirmResetOpen(false);
                      }}
                      className="h-10 px-4 rounded-lg bg-red-600 text-white text-sm font-semibold cursor-pointer"
                    >
                      {tr('Xác nhận đặt lại', 'Confirm Reset')}
                    </button>
                    <button type="button" onClick={() => setConfirmResetOpen(false)} className="h-10 px-3 rounded-lg border border-[#E2E8F0] text-sm cursor-pointer">
                      {tr('Hủy', 'Cancel')}
                    </button>
                  </div>
                )}
              </div>
              {importError && <p role="alert" className="text-xs text-red-600 font-medium">{importError}</p>}
              {importSuccess && <p role="status" className="text-xs text-emerald-700 font-medium">{importSuccess}</p>}
              {importWarnings.length > 0 && (
                <ul className="text-xs text-amber-700 list-disc pl-4 space-y-0.5">
                  {importWarnings.map((w, i) => <li key={i}>{w}</li>)}
                </ul>
              )}
            </section>

            {db.migrationReport && (
              <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-2 text-xs">
                <h3 className="font-display text-base font-bold text-[#0F172A]">{tr('Báo cáo chuyển đổi từ V1.0', 'V1.0 Migration Report')}</h3>
                <p className="text-[#475569]">
                  {tr(
                    `Tìm thấy ${db.migrationReport.sourceKeysFound.length} khóa cũ · Bỏ qua ${db.migrationReport.skippedDuplicates} trùng lặp · Lỗi: ${db.migrationReport.errors.length}.`,
                    `Found ${db.migrationReport.sourceKeysFound.length} legacy key(s) · Skipped ${db.migrationReport.skippedDuplicates} duplicate(s) · Errors: ${db.migrationReport.errors.length}.`
                  )}
                </p>
                <div className="font-mono text-[#64748B]">
                  {db.migrationReport.sourceKeysFound.join(', ')}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
