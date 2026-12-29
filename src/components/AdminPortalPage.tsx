import { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { ShieldCheck, RotateCcw, Download, Upload, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useAppStore } from '../contexts/AppStoreContext';
import { getPublicBuildMetadata } from '../config/runtimeConfig';
import { BRAND } from '../config/brand';
import { runDatabaseIntegrityCheck, runDataQualityWarnings } from '../services/integrityService';
import { ECOSYSTEM_MODULES } from '../config/brand';
import type { BrandOverrides, FeatureFlags } from '../types/saas';
import { useLanguage } from '../contexts/LanguageContext';
import { AdminLanguagesPanel } from './admin/AdminLanguagesPanel';
import { getRoomStatusLabel } from '../i18n/labels';
import { getClientRuntimeStatus, getOperatingMode } from '../config/runtimeConfig';
import { getSystemActivationFlagsSnapshot, SYSTEM_ACTIVATION_FLAG_CATALOG } from '../config/commercialFlags';
import { getSystemIntegrationsCatalog, type IntegrationStatus } from '../services/futureAdapters';
import { runSupabaseDiagnostics, type SupabaseDiagnosticReport } from '../services/supabaseService';

import { AdminAccountsPanel } from './admin/AdminAccountsPanel';
import { ProductionReadinessCenter } from './admin/ProductionReadinessCenter';
import { BusinessOperationsCenter } from './admin/BusinessOperationsCenter';

const AdminV22Panel = lazy(() => import('./AdminV22Panel'));

type AdminTab = 'system' | 'readiness360' | 'operations' | 'accounts' | 'v22' | 'marketplace' | 'verify' | 'integrity' | 'brand' | 'languages' | 'data';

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
  const [diagReport, setDiagReport] = useState<SupabaseDiagnosticReport | null>(null);
  const [diagLoading, setDiagLoading] = useState(false);
  const [payosHealth, setPayosHealth] = useState<{
    checkedAt: string;
    serverSupabaseStatus: string;
    payosConfigStatus: string;
    paymentActivationStatus: string;
    paymentReadinessStatus?: string;
    paymentMode?: string;
    reconciliationVerified?: boolean;
    readinessEvidence?: Array<{
      stage: string;
      verified: boolean;
      stale: boolean;
      verifiedAt: string | null;
      reason?: string;
    }>;
    webhookEndpoint: string;
    webhookVerified: boolean;
    paymentTested: boolean;
    paymentActivated: boolean;
    missingVars: string[];
    error?: string;
  } | null>(null);
  const [payosLoading, setPayosLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleRunDiagnostics = async () => {
    setDiagLoading(true);
    try {
      const report = await runSupabaseDiagnostics();
      setDiagReport(report);
    } finally {
      setDiagLoading(false);
    }
  };

  const handleRunPayosHealth = async () => {
    setPayosLoading(true);
    try {
      const res = await fetch('/api/payment/health');
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        setPayosHealth({
          checkedAt: new Date().toISOString(),
          serverSupabaseStatus: 'NOT_CONFIGURED',
          payosConfigStatus: 'ERROR',
          paymentActivationStatus: 'DISABLED',
          webhookEndpoint: 'https://nestra.asia/api/payment/webhook',
          webhookVerified: false,
          paymentTested: false,
          paymentActivated: false,
          missingVars: [],
          error: `Endpoint /api/payment/health trả về ${res.status} (cần deploy Vercel Serverless Functions).`,
        });
        return;
      }
      const data = await res.json();
      setPayosHealth(data);
    } catch {
      setPayosHealth({
        checkedAt: new Date().toISOString(),
        serverSupabaseStatus: 'ERROR',
        payosConfigStatus: 'ERROR',
        paymentActivationStatus: 'DISABLED',
        paymentReadinessStatus: 'DISABLED',
        webhookEndpoint: 'https://nestra.asia/api/payment/webhook',
        webhookVerified: false,
        paymentTested: false,
        paymentActivated: false,
        missingVars: [],
        error: 'Không thể gọi /api/payment/health trong môi trường hiện tại.',
      });
    } finally {
      setPayosLoading(false);
    }
  };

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
    <div className="bg-[#F6F8FB] min-h-[calc(100vh-4rem)] py-4 sm:py-8 md:py-10">
      <div className="max-w-[1200px] mx-auto px-3 sm:px-6 space-y-4 sm:space-y-6">
        <div>
          {(() => {
            const meta = getPublicBuildMetadata();
            return (
              <div className="text-[11px] sm:text-xs font-medium text-[#64748B] mb-0.5 sm:mb-1 break-words">
                {db.brandSettings.name} {t.adminBadge} · v{meta.version} ({meta.commitSha}) · {meta.dataMode} · {storageBackend.toUpperCase()} · {lang === 'en' ? 'Schema' : 'Cấu trúc'} v{db.schemaVersion}
              </div>
            );
          })()}
          <h1 className="font-display text-xl sm:text-3xl font-bold text-[#0F172A] tracking-tight leading-tight">
            {t.adminTitle}
          </h1>
        </div>

        {/* Navigation tabs */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-1 border-b border-[#E2E8F0]">
          {(
            [
              { id: 'system', label: t.adminTabSystem },
              { id: 'readiness360', label: lang === 'en' ? 'Readiness 15 & Gates' : 'Sẵn sàng 15 dịch vụ' },
              { id: 'operations', label: lang === 'en' ? 'Operations & Email' : 'Vận hành & Email' },
              { id: 'accounts', label: lang === 'en' ? 'Accounts & Roles' : 'Tài khoản & Vai trò' },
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
              className={`px-3 py-2 sm:px-4 sm:py-2.5 text-xs sm:text-sm font-medium rounded-t-lg border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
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
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-4">
          <div className="min-w-0 bg-white border border-[#E2E8F0] rounded-xl p-3 sm:p-4">
            <div className="text-[11px] sm:text-xs text-[#64748B] truncate">{t.adminKpiOrgs}</div>
            <div className="mt-0.5 sm:mt-1 font-display text-lg sm:text-2xl font-bold text-[#0F172A] tabular-nums">
              {db.organizations.length} / {db.buildings.length}
            </div>
          </div>
          <div className="min-w-0 bg-white border border-[#E2E8F0] rounded-xl p-3 sm:p-4">
            <div className="text-[11px] sm:text-xs text-[#64748B] truncate">{t.adminKpiRooms}</div>
            <div className="mt-0.5 sm:mt-1 font-display text-lg sm:text-2xl font-bold text-[#0F172A] tabular-nums">
              {db.rooms.length}
            </div>
          </div>
          <div className="min-w-0 bg-white border border-[#E2E8F0] rounded-xl p-3 sm:p-4">
            <div className="text-[11px] sm:text-xs text-[#64748B] truncate">{t.adminKpiContracts}</div>
            <div className="mt-0.5 sm:mt-1 font-display text-lg sm:text-2xl font-bold text-[#0F172A] tabular-nums">
              {db.contracts.length}
            </div>
          </div>
          <div className="min-w-0 bg-white border border-[#E2E8F0] rounded-xl p-3 sm:p-4">
            <div className="text-[11px] sm:text-xs text-[#64748B] truncate">{t.adminKpiVerified}</div>
            <div className="mt-0.5 sm:mt-1 font-display text-lg sm:text-2xl font-bold text-[#0057C2] tabular-nums">
              {allListingsIncludingStale.filter((l) => l.verified).length}/{allListingsIncludingStale.length}
            </div>
          </div>
          <div className="min-w-0 bg-white border border-[#E2E8F0] rounded-xl p-3 sm:p-4">
            <div className="text-[11px] sm:text-xs text-[#64748B] truncate">{t.adminKpiPayments}</div>
            <div className="mt-0.5 sm:mt-1 font-display text-lg sm:text-2xl font-bold text-emerald-700 tabular-nums">
              {db.payments.length}
            </div>
          </div>
        </div>

        {tab === 'readiness360' && <ProductionReadinessCenter />}

        {tab === 'operations' && <BusinessOperationsCenter />}

        {tab === 'accounts' && <AdminAccountsPanel />}

        {tab === 'v22' && (
          <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading V2.2 operations…</div>}>
            <AdminV22Panel />
          </Suspense>
        )}

        {/* SYSTEM TAB */}
        {tab === 'system' && (() => {
          const runtime = getClientRuntimeStatus(storageBackend);
          const buildMeta = getPublicBuildMetadata();
          const rows: { label: string; value: string; tone: 'demo' | 'connected' | 'off'; testId?: string; statusValue?: string }[] = [
            { label: tr('Tên miền chính thức', 'Official Domain'), value: 'https://nestra.asia', tone: 'connected' },
            { label: tr('Triển khai dự phòng', 'Fallback Deployment'), value: 'https://nestra-jet-eight.vercel.app', tone: 'demo' },
            { label: tr('Phiên bản & Commit', 'App Version & Commit'), value: `v${runtime.appVersion} (${buildMeta.commitSha})`, tone: 'connected', testId: 'status-app-version', statusValue: runtime.appVersion },
            { label: tr('Mã triển khai (Build ID)', 'Deployment / Build ID'), value: buildMeta.buildId, tone: 'demo' },
            { label: tr('Phiên bản SQL Migration', 'SQL Migration Target'), value: '015_payment_webhook_strict_p0 → 023 (PENDING_OWNER_EXECUTION)', tone: 'demo' },
            { label: tr('Chế độ dữ liệu', 'Data Mode'), value: runtime.dataMode, tone: runtime.dataMode === 'CONNECTED' ? 'connected' : 'demo', testId: 'status-data-mode', statusValue: runtime.dataMode },
            { label: tr('Xác thực (Auth)', 'Auth Readiness'), value: diagReport ? `${runtime.authMode} · ${diagReport.authStatus}` : runtime.authMode, tone: runtime.authMode === 'SUPABASE_AUTH' || runtime.authMode === 'FIREBASE_JWT' ? 'connected' : 'demo' },
            { label: tr('Cơ sở dữ liệu', 'Database Readiness'), value: diagReport ? `${runtime.databaseStatus} · ${diagReport.databaseStatus}` : runtime.databaseStatus, tone: runtime.databaseStatus === 'POSTGRESQL_CONFIGURED' ? 'connected' : runtime.databaseStatus === 'NOT_CONFIGURED' ? 'off' : 'demo' },
            { label: tr('Lưu trữ tệp', 'File Storage'), value: runtime.storageStatus, tone: runtime.storageStatus === 'CLOUD_OBJECT_STORAGE' ? 'connected' : runtime.storageStatus === 'NOT_CONFIGURED' ? 'off' : 'demo' },
            { label: tr('Thanh toán (payOS)', 'Payment Readiness'), value: payosHealth?.paymentReadinessStatus || payosHealth?.paymentActivationStatus || 'DISABLED', tone: payosHealth?.paymentReadinessStatus === 'LIVE_APPROVED' ? 'connected' : payosHealth?.paymentReadinessStatus === 'CONFIG_PRESENT' ? 'demo' : 'off', testId: 'status-payment-mode', statusValue: payosHealth?.paymentReadinessStatus || payosHealth?.paymentActivationStatus || 'DISABLED' },
            { label: tr('Xác minh Webhook payOS', 'Webhook Verification'), value: payosHealth?.webhookVerified ? 'WEBHOOK_VERIFIED' : 'PENDING_DEPLOYMENT', tone: payosHealth?.webhookVerified ? 'connected' : 'demo' },
            { label: tr('Kiểm thử trình duyệt (E2E)', 'Browser E2E Status'), value: 'BLOCKED_IN_SANDBOX_CI_REQUIRED', tone: 'demo' },
            { label: tr('Thương mại hóa', 'Commercial Flags'), value: 'DISABLED', tone: 'off', testId: 'status-commercial-mode', statusValue: 'DISABLED' },
            { label: tr('Chỉ mục SEO (Indexing)', 'SEO Indexing'), value: 'DISABLED', tone: 'off', testId: 'status-seo-indexing', statusValue: 'DISABLED' },
            { label: tr('Hành động chủ dự án', 'Owner Actions'), value: 'OWNER_ACTIONS.md / OWNER_SETUP_GUIDE_VI.md', tone: 'demo' },
            { label: tr('Thông báo', 'Notifications'), value: runtime.notificationsMode, tone: 'demo' },
            { label: tr('Trợ lý AI', 'AI Mode'), value: runtime.aiMode, tone: runtime.aiMode === 'SERVER_GEMINI_PROXY' ? 'connected' : 'demo' },
            { label: tr('Bản đồ & Định tuyến', 'Maps Mode'), value: runtime.mapsMode, tone: 'demo' },
            { label: 'NESTRA Pro Sync', value: `MOCK (${runtime.nestraProSyncStatus})`, tone: 'off', testId: 'status-nestra-pro', statusValue: 'MOCK' },
          ];
          return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-12 bg-white border border-[#E2E8F0] rounded-2xl p-6" data-testid="admin-readiness-center">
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
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleRunDiagnostics()}
                    disabled={diagLoading}
                    className="rounded-lg bg-[#0057C2] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#00449E] disabled:opacity-60 cursor-pointer"
                  >
                    {diagLoading ? tr('Đang kiểm tra...', 'Probing...') : tr('Kiểm tra kết nối Supabase', 'Run Supabase Diagnostics')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRunPayosHealth()}
                    disabled={payosLoading}
                    className="rounded-lg bg-[#102A43] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E3A5F] disabled:opacity-60 cursor-pointer"
                  >
                    {payosLoading ? tr('Đang kiểm tra...', 'Checking...') : tr('Kiểm tra payOS Server', 'Check payOS Server')}
                  </button>
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-mono text-slate-700">
                    {runtime.dataMode}
                  </span>
                </div>
              </div>
              {diagReport && (
                <div className="mb-4 rounded-xl border border-[#BFDBFE] bg-[#F8FAFC] p-3.5 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#0F172A]">
                      {tr('Kết quả chẩn đoán thực tế', 'Live Diagnostic Result')}: <span className="font-mono text-[#0057C2]">{diagReport.overallStatus}</span>
                    </span>
                    <span className="text-[11px] text-[#64748B] font-mono">{diagReport.checkedAt}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono text-[11px]">
                    <div className="rounded bg-white border border-[#E2E8F0] px-2 py-1">Config: {diagReport.configStatus}</div>
                    <div className="rounded bg-white border border-[#E2E8F0] px-2 py-1">DB: {diagReport.databaseStatus}</div>
                    <div className="rounded bg-white border border-[#E2E8F0] px-2 py-1">Auth: {diagReport.authStatus}</div>
                    <div className="rounded bg-white border border-[#E2E8F0] px-2 py-1">Storage: {diagReport.storageStatus}</div>
                    <div className="rounded bg-white border border-[#E2E8F0] px-2 py-1">Realtime: {diagReport.realtimeStatus}</div>
                  </div>
                  {diagReport.schemaPendingTables.length > 0 && (
                    <div className="text-amber-800">
                      {tr('Bảng chưa chạy migration', 'Pending schema tables')}: <span className="font-mono">{diagReport.schemaPendingTables.join(', ')}</span>
                    </div>
                  )}
                  {diagReport.errors.length > 0 && (
                    <div className="text-rose-700 font-mono">{diagReport.errors.join(' | ')}</div>
                  )}
                </div>
              )}
              {payosHealth && (
                <div className="mb-4 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3.5 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#0F172A]">
                      {tr('Trung tâm Thanh toán payOS (không lộ secret)', 'payOS Payment Center (non-secret)')}
                    </span>
                    <span className="text-[11px] text-[#64748B] font-mono">{payosHealth.checkedAt}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono text-[11px]">
                    <div className="rounded bg-white border border-[#E2E8F0] px-2 py-1">Server SB: {payosHealth.serverSupabaseStatus}</div>
                    <div className="rounded bg-white border border-[#E2E8F0] px-2 py-1">payOS Cfg: {payosHealth.payosConfigStatus}</div>
                    <div className="rounded bg-white border border-[#E2E8F0] px-2 py-1">Mode: {payosHealth.paymentMode || 'DISABLED'}</div>
                    <div className="rounded bg-white border border-[#E2E8F0] px-2 py-1">Readiness: {payosHealth.paymentReadinessStatus || payosHealth.paymentActivationStatus}</div>
                    <div className="rounded bg-white border border-[#E2E8F0] px-2 py-1">Webhook: {payosHealth.webhookVerified ? 'VERIFIED' : 'PENDING'}</div>
                  </div>
                  <div className="text-[11px] font-mono text-[#475569] break-all">
                    Webhook URL: {payosHealth.webhookEndpoint}
                  </div>
                  {payosHealth.readinessEvidence && payosHealth.readinessEvidence.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 text-[10px] font-mono">
                      {payosHealth.readinessEvidence.map((ev) => (
                        <div
                          key={ev.stage}
                          title={ev.reason || ev.verifiedAt || undefined}
                          className={`rounded border px-2 py-1.5 space-y-0.5 ${
                            ev.verified
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : ev.stale
                              ? 'bg-amber-50 border-amber-200 text-amber-800'
                              : 'bg-white border-[#E2E8F0] text-[#64748B]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate">{ev.stage}</span>
                            <span className="font-semibold shrink-0">
                              {ev.verified ? 'VERIFIED' : ev.stale ? 'STALE' : 'PENDING'}
                            </span>
                          </div>
                          {!ev.verified && ev.reason && (
                            <div className="text-[9px] font-sans opacity-85 truncate">{ev.reason}</div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  {payosHealth.missingVars.length > 0 && (
                    <div className="text-amber-800 font-mono">
                      {tr('Biến môi trường server còn thiếu', 'Missing server env vars')}: {payosHealth.missingVars.join(', ')}
                    </div>
                  )}
                  {payosHealth.error && (
                    <div className="text-rose-700 font-mono">{payosHealth.error}</div>
                  )}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3" data-testid="status-integration-table">
                {rows.map((r) => (
                  <div
                    key={r.label}
                    data-testid={r.testId}
                    data-status={r.statusValue}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex items-center justify-between gap-2 min-w-0"
                  >
                    <span className="text-xs font-medium text-[#475569] min-w-0 truncate">{r.label}</span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-mono font-semibold whitespace-nowrap shrink-0 ${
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
                        <div className="text-sm font-medium text-[#0F172A]">{FLAG_LABELS_I18N[lang === 'vi' ? 'vi' : 'en'][key]}</div>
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
                <h2 className="font-display text-lg font-bold text-[#0F172A]">
                  {tr('Trung tâm Kiểm soát Tích hợp (Vercel-First)', 'System Control Center — Integrations')}
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {tr(
                    'Trạng thái trung thực — không hiển thị khóa bí mật, không lưu credential trên trình duyệt và không cho phép bật vượt quyền server.',
                    'Honest status — zero secret exposure, zero browser credentials, and no client-side bypass of server configuration.'
                  )}
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-sm">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs text-[#64748B]">
                    <tr>
                      <th className="text-left px-5 py-3 font-semibold">{tr('Nhóm tích hợp', 'Integration Group')}</th>
                      <th className="text-left px-4 py-3 font-semibold">{tr('Chế độ', 'Mode')}</th>
                      <th className="text-left px-4 py-3 font-semibold">{tr('Biến môi trường yêu cầu', 'Required Env Vars')}</th>
                      <th className="text-left px-4 py-3 font-semibold">{tr('Trạng thái', 'Status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {(() => {
                      const op = getOperatingMode();
                      const catalog = getSystemIntegrationsCatalog({
                        appEnv: op.APP_ENV,
                        dataMode: op.DATA_MODE,
                        authMode: op.AUTH_MODE,
                        storageMode: op.STORAGE_MODE,
                        chatMode: op.CHAT_MODE,
                        paymentMode: op.PAYMENT_MODE,
                        aiMode: op.AI_MODE,
                        commercialMode: op.COMMERCIAL_MODE,
                      });
                      const badgeStyle: Record<IntegrationStatus, string> = {
                        CONNECTED: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
                        CONFIGURED: 'bg-[#EEF4FC] text-[#0057C2] border border-[#BFDBFE]',
                        CONFIG_PRESENT: 'bg-sky-50 text-sky-700 border border-sky-200',
                        SCHEMA_PENDING: 'bg-amber-50 text-amber-800 border border-amber-200',
                        DEMO_ONLY: 'bg-[#EEF4FC] text-[#0057C2] border border-[#CBD5E1]',
                        MOCK: 'bg-amber-50 text-amber-800 border border-amber-200',
                        NOT_CONFIGURED: 'bg-[#F1F5F9] text-[#64748B] border border-[#CBD5E1]',
                        DISABLED: 'bg-[#F8FAFC] text-[#64748B] border border-[#E2E8F0]',
                        DEGRADED: 'bg-orange-50 text-orange-700 border border-orange-200',
                        ERROR: 'bg-rose-50 text-rose-700 border border-rose-200',
                      };
                      return catalog.map((entry) => (
                        <tr key={entry.group}>
                          <td className="px-5 py-3">
                            <div className="font-medium text-[#0F172A]">{lang === 'en' ? entry.labelEn : entry.labelVi}</div>
                            <div className="text-[11px] text-[#64748B]">{entry.provider}</div>
                            <div className="text-[11px] text-[#94A3B8] mt-0.5">{entry.activationPrerequisitesVi}</div>
                          </td>
                          <td className="px-4 py-3 text-xs font-mono text-[#334155] whitespace-nowrap">{entry.mode}</td>
                          <td className="px-4 py-3 text-[11px] font-mono text-[#475569]">
                            {entry.requiredEnvVars.length > 0 ? entry.requiredEnvVars.join(', ') : tr('Không yêu cầu', 'None')}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-md whitespace-nowrap ${badgeStyle[entry.connectionStatus]}`}>
                              {entry.connectionStatus}
                            </span>
                          </td>
                        </tr>
                      ));
                    })()}
                  </tbody>
                </table>
              </div>
              <div className="p-5 border-t border-[#E2E8F0] bg-[#F8FAFC]">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-[#475569]">
                    {tr('Cờ kích hoạt Server-Gated (Chỉ đọc)', 'Server-Gated Activation Flags (Read-Only)')}
                  </h3>
                  <span className="text-[11px] font-mono text-[#64748B]">
                    {tr('Tất cả tắt mặc định', 'Default: all false')}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {(() => {
                    const snap = getSystemActivationFlagsSnapshot();
                    return SYSTEM_ACTIVATION_FLAG_CATALOG.map((meta) => {
                      const active = snap.flags[meta.key];
                      return (
                        <div key={meta.key} className="flex items-center justify-between gap-2 px-3 py-2 bg-white border border-[#E2E8F0] rounded-lg">
                          <div className="min-w-0">
                            <div className="text-[11px] font-mono font-semibold text-[#0F172A] truncate">{meta.key}</div>
                            <div className="text-[10px] text-[#64748B] truncate">{lang === 'en' ? meta.labelEn : meta.labelVi}</div>
                          </div>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded whitespace-nowrap ${
                            active ? 'bg-emerald-50 text-emerald-700' : 'bg-[#F1F5F9] text-[#64748B]'
                          }`}>
                            {active ? 'ON' : 'OFF'}
                          </span>
                        </div>
                      );
                    });
                  })()}
                </div>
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
