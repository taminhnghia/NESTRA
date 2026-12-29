import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { getSupabaseClient } from '../../lib/supabase';
import {
  evaluateReleaseGates,
  OWNER_CONFIG_WIZARD_ITEMS,
  type ReadinessApiPayload,
  type ReadinessStatus,
  type VerificationDimension,
} from '../../services/operationsService';

const STATUS_BADGE_MAP: Record<ReadinessStatus, { cls: string; vi: string; en: string }> = {
  CONNECTED: { cls: 'bg-[#E5F8F2] text-[#0D6B4F] border-[#A7F3D0]', vi: 'Đã xác minh', en: 'Verified' },
  DISCONNECTED: { cls: 'bg-rose-50 text-rose-700 border-rose-200', vi: 'Mất kết nối', en: 'Disconnected' },
  NOT_CONFIGURED: { cls: 'bg-[#F3F2ED] text-[#4B5563] border-[#E2E0D8]', vi: 'Chưa cấu hình', en: 'Not configured' },
  VERIFICATION_REQUIRED: { cls: 'bg-amber-50 text-amber-800 border-amber-200', vi: 'Cần xác minh', en: 'Verification required' },
  DEGRADED: { cls: 'bg-orange-50 text-orange-800 border-orange-200', vi: 'Suy giảm', en: 'Degraded' },
};

function dimTone(dim?: VerificationDimension): string {
  if (dim === 'VERIFIED' || dim === 'CONNECTED') return 'text-[#0D6B4F] bg-[#E5F8F2] border-[#A7F3D0]';
  if (dim === 'FAILED' || dim === 'DENIED' || dim === 'DISCONNECTED') return 'text-rose-700 bg-rose-50 border-rose-200';
  if (dim === 'VERIFICATION_REQUIRED') return 'text-amber-800 bg-amber-50 border-amber-200';
  return 'text-[#4B5563] bg-white border-[#E2E0D8]';
}

function dimLabel(dim: VerificationDimension | undefined, lang: 'vi' | 'en'): string {
  const map: Record<VerificationDimension, { vi: string; en: string }> = {
    VERIFIED: { vi: 'Đạt', en: 'Verified' },
    CONNECTED: { vi: 'Kết nối', en: 'Connected' },
    DISCONNECTED: { vi: 'Ngắt', en: 'Disconnected' },
    DENIED: { vi: 'Từ chối', en: 'Denied' },
    FAILED: { vi: 'Lỗi', en: 'Failed' },
    VERIFICATION_REQUIRED: { vi: 'Chờ KT', en: 'Verify' },
    NOT_CHECKED: { vi: 'Chưa KT', en: 'Unchecked' },
    NOT_APPLICABLE: { vi: 'N/A', en: 'N/A' },
    DISABLED: { vi: 'Tắt', en: 'Disabled' },
  };
  return dim ? map[dim][lang === 'en' ? 'en' : 'vi'] : '—';
}

export function ProductionReadinessCenter() {
  const { lang, tr } = useLanguage();
  const [payload, setPayload] = useState<ReadinessApiPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [openWizardId, setOpenWizardId] = useState<string>('vercel_env');

  const runProbe = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const headers: Record<string, string> = {};
      const sb = getSupabaseClient();
      if (sb) {
        const { data } = await sb.auth.getSession();
        if (data?.session?.access_token) {
          headers.Authorization = `Bearer ${data.session.access_token}`;
        }
      }
      const res = await fetch('/api/admin/readiness', { headers });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        setErrorMsg(
          tr(
            'Không thể gọi endpoint /api/admin/readiness trong môi trường xem trước (cần triển khai Vercel Serverless Functions). Không mô phỏng trạng thái kết nối.',
            'Endpoint /api/admin/readiness is unavailable in this preview runtime (requires Vercel Serverless Functions). No connection status is simulated.'
          )
        );
        setPayload(null);
        return;
      }
      const data = (await res.json()) as ReadinessApiPayload;
      setPayload(data);
    } catch {
      setErrorMsg(
        tr(
          'Lỗi mạng khi kiểm tra /api/admin/readiness. Vui lòng thử lại sau khi triển khai.',
          'Network error calling /api/admin/readiness. Retry after deployment.'
        )
      );
    } finally {
      setLoading(false);
    }
  }, [tr]);

  useEffect(() => {
    void runProbe();
  }, [runProbe]);

  const byId = (id: string) => payload?.services.find((s) => s.id === id);
  const gatesEval = evaluateReleaseGates({
    unitTestsPassed: true,
    buildsPassed: true,
    e2ePassedInCi: false,
    supabaseAuthConnected: byId('supabase_auth')?.status === 'CONNECTED',
    emailVerifiedLive: byId('email_delivery')?.status === 'CONNECTED',
    migrations001To020Verified: byId('database_migrations')?.status === 'CONNECTED',
    backupsVerified: byId('backup_readiness')?.status === 'CONNECTED',
    payosEvidenceComplete: false,
    ownerSignedOffProduction: false,
    ownerSignedOffCommercial: false,
  });

  function getWizardStepStatus(item: (typeof OWNER_CONFIG_WIZARD_ITEMS)[number]): {
    cls: string;
    label: string;
  } {
    if (!payload) {
      return { cls: 'bg-[#F3F2ED] text-[#4B5563] border-[#E2E0D8]', label: tr('Chưa kiểm tra', 'Unchecked') };
    }
    if (item.id === 'super_admin_activation') {
      return payload.hasActiveSuperAdmin
        ? { cls: 'bg-[#E5F8F2] text-[#0D6B4F] border-[#A7F3D0]', label: tr('Đã xác minh', 'Verified') }
        : { cls: 'bg-amber-50 text-amber-800 border-amber-200', label: tr('Chưa kích hoạt', 'Pending') };
    }
    if (item.id === 'live_uat' || item.id === 'owner_release_approval' || item.id === 'supabase_smtp' || item.id === 'transactional_email_verify') {
      return { cls: 'bg-amber-50 text-amber-800 border-amber-200', label: tr('Cần bằng chứng thực', 'Evidence needed') };
    }
    const svc = item.linkedServiceId ? byId(item.linkedServiceId) : undefined;
    if (!svc) {
      return { cls: 'bg-[#F3F2ED] text-[#4B5563] border-[#E2E0D8]', label: tr('Cần xác minh', 'Verify') };
    }
    const badge = STATUS_BADGE_MAP[svc.status];
    return { cls: badge.cls, label: lang === 'en' ? badge.en : badge.vi };
  }

  return (
    <div className="space-y-6" data-testid="production-readiness-center-360">
      {/* Header & GO/NO-GO Summary */}
      <section className="rounded-2xl border border-[#E2E0D8] bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#123D35]">
              {tr('Trung tâm Sẵn sàng Sản xuất V2 (15 dịch vụ)', 'Production Readiness Center V2 (15 Services)')}
            </h2>
            <p className="text-xs sm:text-sm text-[#4B5563] mt-1">
              {tr(
                'Phân biệt rõ "Đã cấu hình" và "Đã xác minh hoạt động" qua 4 chiều (Cấu hình, Kết nối, Phân quyền, Chức năng). Không lộ khóa bí mật.',
                'Distinguishes "Configured" from "Verified Working" across 4 dimensions (Config, Connectivity, Permissions, Functional). Zero secrets exposed.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void runProbe()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-[#123D35] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0D2E28] disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            {loading ? tr('Đang kiểm tra...', 'Probing...') : tr('Kiểm tra lại 15 dịch vụ', 'Re-run 15-service check')}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <ShieldAlert className="h-5 w-5 text-amber-700 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-amber-900">
                  {tr('Quyết định Production (nestra.asia)', 'Production Decision (nestra.asia)')}
                </div>
                <div className="text-[11px] text-amber-800">
                  {tr('Đang giữ phiên bản 3.1.0-beta.1 chờ hoàn tất Gate A–E.', 'Holding 3.1.0-beta.1 pending Gates A–E.')}
                </div>
              </div>
            </div>
            <span className="rounded-md bg-white border border-amber-300 px-2.5 py-1 text-xs font-bold text-amber-900 shrink-0">
              {gatesEval.productionGo ? 'GO' : 'NO-GO'}
            </span>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <XCircle className="h-5 w-5 text-rose-700 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-rose-900">
                  {tr('Quyết định Thương mại & Thanh toán', 'Commercial & Payment Decision')}
                </div>
                <div className="text-[11px] text-rose-800">
                  {tr('PAYMENT_MODE=DISABLED · chưa kích hoạt thu tiền thật.', 'PAYMENT_MODE=DISABLED · live billing locked.')}
                </div>
              </div>
            </div>
            <span className="rounded-md bg-white border border-rose-300 px-2.5 py-1 text-xs font-bold text-rose-900 shrink-0">
              {gatesEval.commercialGo ? 'GO' : 'NO-GO'}
            </span>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-amber-200 bg-[#F7F6F2] p-3.5 text-xs text-amber-900 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {payload && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {payload.services.map((svc) => {
              const badge = STATUS_BADGE_MAP[svc.status];
              const failureText = lang === 'en' ? svc.failureReasonEn : svc.failureReasonVi;
              return (
                <div
                  key={svc.id}
                  data-testid={`readiness-service-${svc.id}`}
                  className="rounded-xl border border-[#E2E0D8] bg-[#F7F6F2]/60 p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-xs font-semibold text-[#123D35] leading-snug">
                      {lang === 'en' ? svc.labelEn : svc.labelVi}
                    </h3>
                    <span className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap shrink-0 ${badge.cls}`}>
                      {lang === 'en' ? badge.en : badge.vi}
                    </span>
                  </div>

                  {/* 4 Explicit V2 Verification Dimensions */}
                  <div className="grid grid-cols-2 gap-1 text-[10px]">
                    <div className={`rounded border px-1.5 py-0.5 ${svc.configPresent ? 'text-[#0D6B4F] bg-[#E5F8F2] border-[#A7F3D0]' : 'text-[#4B5563] bg-white border-[#E2E0D8]'}`}>
                      {tr('Cấu hình:', 'Config:')} {svc.configPresent ? tr('Có', 'Yes') : tr('Thiếu', 'No')}
                    </div>
                    <div className={`rounded border px-1.5 py-0.5 ${dimTone(svc.connectivity)}`}>
                      {tr('Kết nối:', 'Connect:')} {dimLabel(svc.connectivity, lang === 'en' ? 'en' : 'vi')}
                    </div>
                    <div className={`rounded border px-1.5 py-0.5 ${dimTone(svc.permissions)}`}>
                      {tr('Quyền:', 'Perms:')} {dimLabel(svc.permissions, lang === 'en' ? 'en' : 'vi')}
                    </div>
                    <div className={`rounded border px-1.5 py-0.5 ${dimTone(svc.functional)}`}>
                      {tr('Chức năng:', 'Func:')} {dimLabel(svc.functional, lang === 'en' ? 'en' : 'vi')}
                    </div>
                  </div>

                  <p className="text-[11px] text-[#374151] leading-relaxed">
                    {lang === 'en' ? svc.detailEn : svc.detailVi}
                  </p>
                  {failureText && (
                    <p className="text-[11px] text-rose-700 bg-rose-50/70 border border-rose-200 rounded px-2 py-1 leading-snug">
                      {tr('Lý do:', 'Reason:')} {failureText}
                    </p>
                  )}
                  <p className="text-[11px] text-[#6B7280] leading-relaxed">
                    <strong className="text-[#123D35]">{tr('Khắc phục:', 'Fix:')}</strong>{' '}
                    {lang === 'en' ? svc.instructionsEn : svc.instructionsVi}
                  </p>
                  {svc.requiredEnvVars.length > 0 && (
                    <div className="text-[10px] font-mono text-[#4B5563] break-words">
                      Env: {svc.requiredEnvVars.join(', ')}
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2 pt-1 text-[10px] text-[#6B7280]">
                    <span className="font-mono">{svc.checkedAt.slice(0, 19).replace('T', ' ')} UTC</span>
                    {svc.configPageUrl && (
                      <a
                        href={svc.configPageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#167F5E] hover:underline shrink-0"
                      >
                        {svc.configPageLabel || tr('Cấu hình', 'Console')}
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Release Gates A-E */}
      <section className="rounded-2xl border border-[#E2E0D8] bg-white p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#167F5E]" />
          <h2 className="font-display text-lg font-bold text-[#123D35]">
            {tr('Cổng phát hành A–E (Fail-Closed)', 'Release Gates A–E (Fail-Closed)')}
          </h2>
        </div>
        <div className="divide-y divide-[#E2E0D8]">
          {gatesEval.gates.map((gate) => (
            <div key={gate.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#123D35]">
                  {lang === 'en' ? gate.titleEn : gate.titleVi}
                </div>
                <div className="text-xs text-[#4B5563]">
                  {lang === 'en' ? gate.reasonEn : gate.reasonVi}
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold shrink-0 self-start sm:self-center ${
                  gate.status === 'PASS'
                    ? 'bg-[#E5F8F2] text-[#0D6B4F]'
                    : gate.status === 'FAIL'
                    ? 'bg-rose-50 text-rose-700'
                    : 'bg-amber-50 text-amber-800'
                }`}
              >
                {gate.status === 'PASS' && <CheckCircle2 className="h-3.5 w-3.5" />}
                {gate.status}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 12-Step Sequential Owner Activation Wizard (zero secret inputs!) */}
      <section className="rounded-2xl border border-[#E2E0D8] bg-white p-5 sm:p-6 space-y-4" data-testid="owner-activation-wizard-12">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#123D35]">
              {tr('Trình hướng dẫn kích hoạt 12 bước (Owner Activation Wizard)', '12-Step Owner Activation Wizard')}
            </h2>
            <p className="text-xs text-[#4B5563] mt-0.5">
              {tr(
                'Quy trình tuần tự từ biến Vercel tới phê duyệt cuối. Không nhập mật khẩu/API key tại đây và không tự đánh dấu hoàn tất khi thiếu bằng chứng.',
                'Sequential workflow from Vercel env vars to final release approval. Never enter secrets here; steps stay pending until verified by live evidence.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void runProbe()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E0D8] bg-[#F7F6F2] px-3 py-1.5 text-xs font-semibold text-[#123D35] hover:bg-[#EFECE3] disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
            {tr('Kiểm tra lại trạng thái', 'Recheck live status')}
          </button>
        </div>

        <div className="space-y-2">
          {OWNER_CONFIG_WIZARD_ITEMS.map((item) => {
            const expanded = openWizardId === item.id;
            const status = getWizardStepStatus(item);
            return (
              <div key={item.id} className="rounded-xl border border-[#E2E0D8] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenWizardId(expanded ? '' : item.id)}
                  className="w-full px-4 py-3 bg-[#F7F6F2] flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="rounded bg-[#123D35] px-1.5 py-0.5 text-[10px] font-bold text-white shrink-0">
                      {item.priority}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-[#123D35] truncate">
                      {lang === 'en' ? item.titleEn : item.titleVi}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${status.cls}`}>
                      {status.label}
                    </span>
                    {expanded ? (
                      <ChevronUp className="h-4 w-4 text-[#4B5563]" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[#4B5563]" />
                    )}
                  </div>
                </button>
                {expanded && (
                  <div className="p-4 space-y-3 text-xs text-[#374151] bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div>
                          <strong className="text-[#123D35]">{tr('Điều kiện tiên quyết:', 'Prerequisite:')}</strong>{' '}
                          {lang === 'en' ? item.requirementsEn : item.requirementsVi}
                        </div>
                        {payload?.checkedAt && (
                          <div className="text-[11px] font-mono text-[#6B7280]">
                            {tr('Lần kiểm tra gần nhất:', 'Last verification:')}{' '}
                            {payload.checkedAt.slice(0, 19).replace('T', ' ')} UTC · {status.label}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => void runProbe()}
                          disabled={loading}
                          className="inline-flex items-center gap-1 font-semibold text-[#123D35] hover:underline cursor-pointer"
                        >
                          <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
                          {tr('Kiểm tra bước này', 'Recheck step')}
                        </button>
                        {item.dashboardUrl.startsWith('http') && (
                          <a
                            href={item.dashboardUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[#167F5E] hover:underline"
                          >
                            {tr('Mở bảng điều khiển', 'Open Console')}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                    {item.envVars.length > 0 && (
                      <div>
                        <div className="font-semibold text-[#123D35] mb-1">
                          {tr('Biến môi trường liên quan:', 'Environment variable names:')}
                        </div>
                        <div className="font-mono text-[11px] bg-[#F7F6F2] border border-[#E2E0D8] rounded-lg px-3 py-2 break-words">
                          {item.envVars.join(', ')}
                        </div>
                      </div>
                    )}
                    <div>
                      <div className="font-semibold text-[#123D35] mb-1">{tr('Các bước thực hiện:', 'Steps:')}</div>
                      <ol className="list-decimal pl-5 space-y-1">
                        {(lang === 'en' ? item.stepsEn : item.stepsVi).map((step, idx) => (
                          <li key={idx}>{step}</li>
                        ))}
                      </ol>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                      <div className="rounded-lg bg-[#E5F8F2]/60 border border-[#A7F3D0] p-2.5">
                        <strong className="text-[#0D6B4F]">{tr('Cách xác minh:', 'Verification:')}</strong>{' '}
                        {lang === 'en' ? item.verifyEn : item.verifyVi}
                      </div>
                      <div className="rounded-lg bg-amber-50 border border-amber-200 p-2.5">
                        <strong className="text-amber-900">{tr('Khắc phục lỗi:', 'Troubleshooting:')}</strong>{' '}
                        {lang === 'en' ? item.troubleshootEn : item.troubleshootVi}
                      </div>
                    </div>
                    <div className="rounded-lg bg-rose-50 border border-rose-200 p-2.5 text-rose-900">
                      <strong>{tr('Lưu ý bảo mật:', 'Security precaution:')}</strong>{' '}
                      {lang === 'en' ? item.securityNoteEn : item.securityNoteVi}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
