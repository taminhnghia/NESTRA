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
} from '../../services/operationsService';

const STATUS_BADGE_MAP: Record<ReadinessStatus, { cls: string; vi: string; en: string }> = {
  CONNECTED: { cls: 'bg-[#E5F8F2] text-[#0D6B4F] border-[#A7F3D0]', vi: 'Đã kết nối', en: 'Connected' },
  DISCONNECTED: { cls: 'bg-rose-50 text-rose-700 border-rose-200', vi: 'Mất kết nối', en: 'Disconnected' },
  NOT_CONFIGURED: { cls: 'bg-[#F3F2ED] text-[#4B5563] border-[#E2E0D8]', vi: 'Chưa cấu hình', en: 'Not configured' },
  VERIFICATION_REQUIRED: { cls: 'bg-amber-50 text-amber-800 border-amber-200', vi: 'Cần xác minh', en: 'Verification required' },
  DEGRADED: { cls: 'bg-orange-50 text-orange-800 border-orange-200', vi: 'Suy giảm', en: 'Degraded' },
};

export function ProductionReadinessCenter() {
  const { lang, tr } = useLanguage();
  const [payload, setPayload] = useState<ReadinessApiPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [openWizardId, setOpenWizardId] = useState<string>('supabase_migrations');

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

  return (
    <div className="space-y-6" data-testid="production-readiness-center-360">
      {/* Header & GO/NO-GO Summary */}
      <section className="rounded-2xl border border-[#E2E0D8] bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#123D35]">
              {tr('Trung tâm Sẵn sàng Sản xuất (15 dịch vụ)', 'Production Readiness Center (15 Services)')}
            </h2>
            <p className="text-xs sm:text-sm text-[#4B5563] mt-1">
              {tr(
                'Báo cáo thực tế từ server, không hiển thị khóa bí mật và không mô phỏng kết nối thành công.',
                'Real server-side status with zero secret exposure and zero simulated connections.'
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
                  <p className="text-[11px] text-[#374151] leading-relaxed">
                    {lang === 'en' ? svc.detailEn : svc.detailVi}
                  </p>
                  <p className="text-[11px] text-[#6B7280] leading-relaxed">
                    <strong className="text-[#123D35]">{tr('Hướng dẫn:', 'Guide:')}</strong>{' '}
                    {lang === 'en' ? svc.instructionsEn : svc.instructionsVi}
                  </p>
                  {svc.requiredEnvVars.length > 0 && (
                    <div className="text-[10px] font-mono text-[#4B5563] break-words">
                      Env: {svc.requiredEnvVars.join(', ')}
                    </div>
                  )}
                  <div className="text-[10px] font-mono text-[#6B7280]">
                    {tr('Kiểm tra lúc:', 'Checked:')} {svc.checkedAt.slice(0, 19).replace('T', ' ')} UTC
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

      {/* Owner Configuration Wizard (no secret inputs!) */}
      <section className="rounded-2xl border border-[#E2E0D8] bg-white p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#123D35]">
            {tr('Hướng dẫn cấu hình cho Chủ dự án (Owner Configuration Wizard)', 'Owner Configuration Wizard')}
          </h2>
          <p className="text-xs text-[#4B5563] mt-0.5">
            {tr(
              'Không nhập mật khẩu hay API key tại đây. Mọi khóa bí mật chỉ được thiết lập trực tiếp trên Vercel / Supabase Dashboard.',
              'Never enter passwords or API keys here. Configure all secrets directly inside Vercel or Supabase Dashboards.'
            )}
          </p>
        </div>

        <div className="space-y-2.5">
          {OWNER_CONFIG_WIZARD_ITEMS.map((item) => {
            const expanded = openWizardId === item.id;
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
                    <span className="text-sm font-semibold text-[#123D35] truncate">
                      {lang === 'en' ? item.titleEn : item.titleVi}
                    </span>
                  </div>
                  {expanded ? (
                    <ChevronUp className="h-4 w-4 text-[#4B5563] shrink-0" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-[#4B5563] shrink-0" />
                  )}
                </button>
                {expanded && (
                  <div className="p-4 space-y-3 text-xs text-[#374151] bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <strong className="text-[#123D35]">{tr('Yêu cầu:', 'Prerequisite:')}</strong>{' '}
                        {lang === 'en' ? item.requirementsEn : item.requirementsVi}
                      </div>
                      <a
                        href={item.dashboardUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#167F5E] hover:underline"
                      >
                        {tr('Mở bảng điều khiển', 'Open Console')}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                    <div>
                      <div className="font-semibold text-[#123D35] mb-1">
                        {tr('Biến môi trường liên quan:', 'Environment variable names:')}
                      </div>
                      <div className="font-mono text-[11px] bg-[#F7F6F2] border border-[#E2E0D8] rounded-lg px-3 py-2 break-words">
                        {item.envVars.join(', ')}
                      </div>
                    </div>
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
