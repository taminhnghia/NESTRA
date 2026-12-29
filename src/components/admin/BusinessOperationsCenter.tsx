import { useCallback, useEffect, useState } from 'react';
import { BarChart3, Mail, RefreshCw, Send, ShieldCheck, TicketCheck, Wallet } from 'lucide-react';
import { useAppStore } from '../../contexts/AppStoreContext';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { isDemoModeAllowed } from '../../config/runtimeConfig';
import {
  adminReviewRefundRpc,
  adminUpdateSupportTicketRpc,
  fetchAdminSupportTickets,
  fetchEmailDeliveryLogs,
  fetchLiveOperationsSnapshot,
  fetchPaymentRefundRows,
  fetchSoftLaunchConfig,
  OPERATIONS_EMAIL_TEMPLATES,
  sendSuperAdminTestEmail,
  updateSoftLaunchConfig,
  type EmailDeliveryLogRow,
  type OperationsSnapshot,
  type RefundReviewRow,
  type SoftLaunchConfig,
  type SupportTicketAdminRow,
} from '../../services/operationsService';

function fmtMetric(val: number | null | undefined): string {
  if (typeof val !== 'number' || !Number.isFinite(val)) return '—';
  return val.toLocaleString('vi-VN');
}

export function BusinessOperationsCenter() {
  const { lang, tr } = useLanguage();
  const { db, showToast } = useAppStore();
  const { authUser } = useAuth();
  const demoMode = isDemoModeAllowed();

  const [loading, setLoading] = useState(false);
  const [snapshot, setSnapshot] = useState<OperationsSnapshot | null>(null);
  const [emailLogs, setEmailLogs] = useState<EmailDeliveryLogRow[]>([]);
  const [refunds, setRefunds] = useState<RefundReviewRow[]>([]);
  const [tickets, setTickets] = useState<SupportTicketAdminRow[]>([]);
  const [refundNote, setRefundNote] = useState('');
  const [ticketNote, setTicketNote] = useState('');
  const [errorNote, setErrorNote] = useState('');
  const [testTemplate, setTestTemplate] = useState('welcome');
  const [testBusy, setTestBusy] = useState(false);
  const [softLaunch, setSoftLaunch] = useState<SoftLaunchConfig | null>(null);
  const [softLaunchBusy, setSoftLaunchBusy] = useState(false);

  const loadAll = useCallback(async () => {
    setErrorNote('');
    if (demoMode) {
      setSnapshot({
        source: 'DEMO_LOCAL',
        capturedAt: new Date().toISOString(),
        users: { total: db.users.length, verified: db.users.length, suspended: 0 },
        organizations: { total: db.organizations.length, pendingRequests: 0 },
        inventory: {
          buildings: db.buildings.length,
          listingsTotal: db.listings.length,
          listingsPublished: db.listings.length,
        },
        bookings: { appointmentsTotal: db.appointments?.length || 0 },
        payments: {
          ordersTotal: db.payments.length,
          ordersPaid: db.payments.length,
          ordersPending: 0,
          paidRevenueVnd: db.payments.reduce((s, p) => s + (Number(p.amount) || 0), 0),
          pendingRefunds: 0,
        },
        support: { openTickets: (db.supportTickets || []).length, avgSatisfaction: null },
        email: { sentCount: 0, failedCount: 0 },
        security: { auditEvents7d: db.auditLogs.length },
      });
      setEmailLogs([]);
      setRefunds([]);
      setTickets([]);
      setSoftLaunch(null);
      return;
    }

    setLoading(true);
    try {
      const [snap, logsRes, refRes, tktRes, slRes] = await Promise.all([
        fetchLiveOperationsSnapshot(),
        fetchEmailDeliveryLogs(),
        fetchPaymentRefundRows(),
        fetchAdminSupportTickets(),
        fetchSoftLaunchConfig(),
      ]);
      setSnapshot(snap);
      if (snap.source === 'UNAVAILABLE' && snap.error) {
        setErrorNote(snap.error);
      }
      setEmailLogs(logsRes.ok ? logsRes.rows : []);
      setRefunds(refRes.ok ? refRes.rows : []);
      setTickets(tktRes.ok ? tktRes.rows : []);
      setSoftLaunch(slRes.ok ? slRes.config : null);
    } finally {
      setLoading(false);
    }
  }, [demoMode, db]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleRefundDecision = async (
    refundId: string,
    decision: 'APPROVED' | 'REJECTED' | 'COMPLETED_EXTERNAL'
  ) => {
    const res = await adminReviewRefundRpc(refundId, decision, refundNote.trim());
    if (!res.ok) {
      showToast(res.error || tr('Không thể cập nhật yêu cầu hoàn tiền.', 'Unable to update refund request.'), 'info');
      return;
    }
    showToast(tr('Đã ghi nhận quyết định hoàn tiền và lưu audit log.', 'Refund decision recorded with audit log.'), 'success');
    setRefundNote('');
    void loadAll();
  };

  const handleTicketUpdate = async (
    ticketId: string,
    status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED',
    priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
  ) => {
    const res = await adminUpdateSupportTicketRpc({
      ticketId,
      status,
      priority,
      note: ticketNote.trim(),
      isInternal: true,
    });
    if (!res.ok) {
      showToast(res.error || tr('Không thể cập nhật ticket (cần chạy SQL 021).', 'Unable to update ticket (ensure SQL 021 applied).'), 'info');
      return;
    }
    showToast(tr('Đã cập nhật ticket và ghi chú nội bộ.', 'Ticket and internal note updated.'), 'success');
    setTicketNote('');
    void loadAll();
  };

  const handleSendTestEmail = async () => {
    if (demoMode) return;
    const recipient = authUser?.email?.trim();
    if (!recipient) {
      showToast(
        tr('Cần đăng nhập tài khoản Super Admin đã xác minh để gửi email thử.', 'Sign in as a verified Super Admin to send a test email.'),
        'info'
      );
      return;
    }
    setTestBusy(true);
    try {
      const res = await sendSuperAdminTestEmail({
        recipientEmail: recipient,
        templateKey: testTemplate,
        lang: lang === 'en' ? 'en' : 'vi',
      });
      if (!res.ok) {
        showToast(res.error || tr('Gửi email thử thất bại.', 'Test email failed.'), 'info');
        return;
      }
      showToast(
        tr(`Đã gửi email thử (${testTemplate}) tới ${recipient}.`, `Test email (${testTemplate}) sent to ${recipient}.`),
        'success'
      );
      void loadAll();
    } finally {
      setTestBusy(false);
    }
  };

  const handleToggleSoftLaunchFlag = async (
    key: keyof Omit<SoftLaunchConfig, 'id' | 'updated_at' | 'notes'>
  ) => {
    if (demoMode || !softLaunch) return;
    setSoftLaunchBusy(true);
    try {
      const nextPatch = { ...softLaunch, [key]: !softLaunch[key] };
      const res = await updateSoftLaunchConfig(nextPatch);
      if (!res.ok) {
        showToast(
          res.error ||
            tr(
              'Chỉ Super Admin đang hoạt động mới có quyền đổi cấu hình Soft Launch (cần chạy SQL 022).',
              'Only an active Super Admin can update Soft Launch config (requires SQL 022).'
            ),
          'info'
        );
        return;
      }
      setSoftLaunch(nextPatch);
      showToast(tr('Đã cập nhật cấu hình Soft Launch.', 'Soft Launch configuration updated.'), 'success');
    } finally {
      setSoftLaunchBusy(false);
    }
  };

  const sourceBadge =
    snapshot?.source === 'SUPABASE_LIVE'
      ? { cls: 'bg-[#E5F8F2] text-[#0D6B4F] border-[#A7F3D0]', label: 'SUPABASE LIVE' }
      : snapshot?.source === 'DEMO_LOCAL'
      ? { cls: 'bg-amber-50 text-amber-800 border-amber-200', label: tr('DỮ LIỆU MẪU DEMO', 'DEMO SAMPLE DATA') }
      : { cls: 'bg-[#F3F2ED] text-[#4B5563] border-[#E2E0D8]', label: tr('CHƯA KHẢ DỤNG', 'UNAVAILABLE') };

  return (
    <div className="space-y-6" data-testid="business-operations-center">
      {/* KPI Header */}
      <section className="rounded-2xl border border-[#E2E0D8] bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <BarChart3 className="h-5 w-5 text-[#123D35]" />
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#123D35]">
                {tr('Trung tâm Vận hành Kinh doanh', 'Business Operations Center')}
              </h2>
              <span className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${sourceBadge.cls}`}>
                {sourceBadge.label}
              </span>
            </div>
            <p className="text-xs text-[#4B5563] mt-1">
              {tr(
                'Phân biệt rõ số liệu thật từ Supabase, dữ liệu mẫu DEMO và mục chưa khả dụng — tuyệt đối không tạo số liệu giả.',
                'Clearly separates live Supabase metrics, DEMO fixtures, and unavailable fields — zero fabricated metrics.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#123D35] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0D2E28] disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            {tr('Làm mới', 'Refresh')}
          </button>
        </div>

        {errorNote && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            {errorNote}
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-[#E2E0D8] bg-[#F7F6F2]/70 p-3.5">
            <div className="text-[11px] text-[#6B7280]">{tr('Tài khoản (Đã xác minh / Tạm khóa)', 'Accounts (Verified / Suspended)')}</div>
            <div className="mt-1 font-display text-xl font-bold text-[#123D35] tabular-nums">
              {fmtMetric(snapshot?.users?.total)}
            </div>
            <div className="text-[11px] text-[#4B5563] mt-0.5 tabular-nums">
              {fmtMetric(snapshot?.users?.verified)} / {fmtMetric(snapshot?.users?.suspended)}
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E0D8] bg-[#F7F6F2]/70 p-3.5">
            <div className="text-[11px] text-[#6B7280]">{tr('Tổ chức (Chờ duyệt)', 'Organizations (Pending)')}</div>
            <div className="mt-1 font-display text-xl font-bold text-[#123D35] tabular-nums">
              {fmtMetric(snapshot?.organizations?.total)}
            </div>
            <div className="text-[11px] text-[#4B5563] mt-0.5 tabular-nums">
              {tr('Chờ duyệt:', 'Pending:')} {fmtMetric(snapshot?.organizations?.pendingRequests)}
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E0D8] bg-[#F7F6F2]/70 p-3.5">
            <div className="text-[11px] text-[#6B7280]">{tr('Tin đăng (Đã xuất bản / Tổng)', 'Listings (Published / Total)')}</div>
            <div className="mt-1 font-display text-xl font-bold text-[#123D35] tabular-nums">
              {fmtMetric(snapshot?.inventory?.listingsPublished)} / {fmtMetric(snapshot?.inventory?.listingsTotal)}
            </div>
            <div className="text-[11px] text-[#4B5563] mt-0.5 tabular-nums">
              {tr('Tòa nhà:', 'Buildings:')} {fmtMetric(snapshot?.inventory?.buildings)}
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E0D8] bg-[#F7F6F2]/70 p-3.5">
            <div className="text-[11px] text-[#6B7280]">{tr('Lịch xem phòng', 'Viewing Appointments')}</div>
            <div className="mt-1 font-display text-xl font-bold text-[#123D35] tabular-nums">
              {fmtMetric(snapshot?.bookings?.appointmentsTotal)}
            </div>
            <div className="text-[11px] text-[#4B5563] mt-0.5">
              {tr('Dữ liệu thực tế từ hệ thống', 'System records')}
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E0D8] bg-[#F7F6F2]/70 p-3.5">
            <div className="text-[11px] text-[#6B7280] flex items-center gap-1">
              <Wallet className="h-3 w-3" /> {tr('Doanh thu đã xác minh', 'Verified Revenue')}
            </div>
            <div className="mt-1 font-display text-xl font-bold text-[#167F5E] tabular-nums">
              {snapshot?.payments ? `${fmtMetric(snapshot.payments.paidRevenueVnd)} đ` : '—'}
            </div>
            <div className="text-[11px] text-[#4B5563] mt-0.5 tabular-nums">
              {tr('Chờ xử lý:', 'Pending:')} {fmtMetric(snapshot?.payments?.ordersPending)} · {tr('Hoàn tiền:', 'Refunds:')} {fmtMetric(snapshot?.payments?.pendingRefunds)}
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E0D8] bg-[#F7F6F2]/70 p-3.5">
            <div className="text-[11px] text-[#6B7280] flex items-center gap-1">
              <TicketCheck className="h-3 w-3" /> {tr('Ticket hỗ trợ đang mở', 'Open Support Tickets')}
            </div>
            <div className="mt-1 font-display text-xl font-bold text-[#123D35] tabular-nums">
              {fmtMetric(snapshot?.support?.openTickets)}
            </div>
            <div className="text-[11px] text-[#4B5563] mt-0.5 tabular-nums">
              CSAT: {snapshot?.support?.avgSatisfaction ?? '—'}
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E0D8] bg-[#F7F6F2]/70 p-3.5">
            <div className="text-[11px] text-[#6B7280] flex items-center gap-1">
              <Mail className="h-3 w-3" /> {tr('Email (Đã gửi / Lỗi)', 'Email (Sent / Failed)')}
            </div>
            <div className="mt-1 font-display text-xl font-bold text-[#123D35] tabular-nums">
              {fmtMetric(snapshot?.email?.sentCount)} / {fmtMetric(snapshot?.email?.failedCount)}
            </div>
            <div className="text-[11px] text-[#4B5563] mt-0.5">
              {demoMode ? tr('Đã khóa trong DEMO', 'Locked in DEMO') : 'Resend API / SMTP'}
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E0D8] bg-[#F7F6F2]/70 p-3.5">
            <div className="text-[11px] text-[#6B7280] flex items-center gap-1">
              <ShieldCheck className="h-3 w-3" /> {tr('Sự kiện bảo mật (7 ngày)', 'Security Events (7d)')}
            </div>
            <div className="mt-1 font-display text-xl font-bold text-[#123D35] tabular-nums">
              {fmtMetric(snapshot?.security?.auditEvents7d)}
            </div>
            <div className="text-[11px] text-[#4B5563] mt-0.5">
              {tr('Từ nhật ký kiểm toán', 'From audit logs')}
            </div>
          </div>
        </div>
      </section>

      {/* First 30-Day Operations (real DB records only) */}
      <section className="rounded-2xl border border-[#E2E0D8] bg-white p-5 sm:p-6 space-y-3" data-testid="first-30-day-ops">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-[#123D35]">
            {tr('Giám sát 30 ngày đầu vận hành (Dữ liệu thật)', 'First 30-Day Operations (Live DB Records)')}
          </h3>
          <span className="text-[11px] text-[#6B7280]">
            {tr('Hiển thị "—" nếu chưa chạy SQL 022 hoặc chưa kết nối Supabase', 'Shows "—" when SQL 022 or Supabase is unavailable')}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
          {[
            { label: tr('Đăng ký mới (30n)', 'New accounts (30d)'), val: snapshot?.last30d?.newAccounts30d },
            { label: tr('Chủ nhà đã duyệt', 'Approved owners'), val: snapshot?.last30d?.approvedOwners },
            { label: tr('Yêu cầu / hỏi thuê (30n)', 'Inquiries (30d)'), val: snapshot?.last30d?.inquiries30d },
            { label: tr('Lịch xem (30n)', 'Appointments (30d)'), val: snapshot?.last30d?.appointments30d },
            { label: tr('Ticket hỗ trợ (30n)', 'Support tickets (30d)'), val: snapshot?.last30d?.supportTickets30d },
            { label: tr('Email lỗi (30n)', 'Email failures (30d)'), val: snapshot?.last30d?.emailFailed30d },
            { label: tr('Auth lỗi (30n)', 'Auth failures (30d)'), val: snapshot?.last30d?.authFailed30d },
            { label: tr('Upload lỗi (30n)', 'Upload failures (30d)'), val: snapshot?.last30d?.uploadFailed30d },
            { label: tr('Lỗi hệ thống (30n)', 'System errors (30d)'), val: snapshot?.last30d?.systemErrors30d },
          ].map((m) => (
            <div key={m.label} className="rounded-lg border border-[#E2E0D8] bg-[#F7F6F2]/60 px-3 py-2">
              <div className="text-[11px] text-[#6B7280] leading-snug">{m.label}</div>
              <div className="mt-0.5 font-display text-lg font-bold text-[#123D35] tabular-nums">{fmtMetric(m.val)}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Owner-Controlled Soft Launch Mode (never unlocks payments or commercial flags) */}
      <section className="rounded-2xl border border-[#E2E0D8] bg-white p-5 sm:p-6 space-y-3" data-testid="soft-launch-mode-panel">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-[#123D35]">
              {tr('Chế độ Soft Launch (Chủ sở hữu kiểm soát)', 'Soft Launch Mode (Owner-Controlled)')}
            </h3>
            <p className="text-xs text-[#4B5563] mt-0.5">
              {tr(
                'Điều khiển vận hành mềm cho đăng ký, chủ nhà, tin thật và hỗ trợ. Thanh toán thật và cờ thương mại luôn bị khóa ở server.',
                'Operational controls for signup, verified owners, listings, and support. Live payments and commercial flags remain server-locked.'
              )}
            </p>
          </div>
          <span className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-900">
            PAYMENT_MODE=DISABLED · COMMERCIAL_ENABLED=false
          </span>
        </div>
        {demoMode ? (
          <p className="text-xs text-[#6B7280]">
            {tr('Chế độ DEMO không kích hoạt cấu hình Soft Launch của Production.', 'DEMO mode never modifies production Soft Launch configuration.')}
          </p>
        ) : !softLaunch ? (
          <p className="text-xs text-[#6B7280]">
            {tr('Chưa đọc được bảng platform_soft_launch_config (cần chạy SQL 022 và đăng nhập Admin/Super Admin).', 'platform_soft_launch_config not yet available (apply SQL 022 and sign in as Admin/Super Admin).')}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
            {(
              [
                ['soft_launch_enabled', tr('Bật Soft Launch', 'Soft Launch active')],
                ['allow_public_registration', tr('Đăng ký công khai', 'Public signup')],
                ['allow_verified_owners', tr('Chủ nhà xác thực', 'Verified owners')],
                ['allow_real_listings', tr('Tin đăng thật', 'Approved listings')],
                ['allow_inquiries', tr('Hỏi thuê / liên hệ', 'Customer inquiries')],
                ['allow_appointments', tr('Đặt lịch xem phòng', 'Viewing appointments')],
                ['allow_support', tr('Trung tâm hỗ trợ', 'Customer support')],
              ] as Array<[keyof Omit<SoftLaunchConfig, 'id' | 'updated_at' | 'notes'>, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                disabled={softLaunchBusy}
                onClick={() => void handleToggleSoftLaunchFlag(key)}
                className={`rounded-lg border px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer disabled:opacity-60 ${
                  softLaunch[key]
                    ? 'border-[#A7F3D0] bg-[#E5F8F2] text-[#0D6B4F]'
                    : 'border-[#E2E0D8] bg-[#F7F6F2] text-[#4B5563]'
                }`}
              >
                <span className="font-semibold">{label}</span>
                <span className="text-[10px] font-bold">{softLaunch[key] ? 'ON' : 'OFF'}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Email Center (11 templates + Super Admin self-only test + logs) */}
      <section className="rounded-2xl border border-[#E2E0D8] bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#123D35]">
              {tr('Trung tâm Email & Thông báo (11 mẫu chuẩn)', 'Email & Notification Center (11 Templates)')}
            </h3>
            <p className="text-xs text-[#4B5563] mt-0.5">
              {demoMode
                ? tr('Chế độ DEMO đã khóa hoàn toàn việc gửi email thật.', 'DEMO mode strictly disables real outbound email.')
                : tr('Dùng chung Resend server-side (/api/email/send) và bảng email_delivery_logs (SQL 020–021).', 'Backed by server-side Resend (/api/email/send) and email_delivery_logs (SQL 020–021).')}
            </p>
          </div>
          {!demoMode && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={testTemplate}
                onChange={(e) => setTestTemplate(e.target.value)}
                className="h-9 rounded-lg border border-[#E2E0D8] bg-white px-2.5 text-xs"
              >
                {OPERATIONS_EMAIL_TEMPLATES.map((tpl) => (
                  <option key={tpl.key} value={tpl.key}>
                    {tpl.key}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={testBusy}
                onClick={() => void handleSendTestEmail()}
                data-testid="super-admin-test-email-btn"
                className="inline-flex items-center gap-1.5 h-9 rounded-lg bg-[#167F5E] hover:bg-[#123D35] disabled:opacity-60 px-3 text-xs font-semibold text-white cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                {testBusy
                  ? tr('Đang gửi...', 'Sending...')
                  : tr('Gửi email thử tới tôi (Super Admin)', 'Send test email to me')}
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {OPERATIONS_EMAIL_TEMPLATES.map((tpl) => (
            <div key={tpl.key} className="rounded-lg border border-[#E2E0D8] bg-[#F7F6F2]/60 px-3 py-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#123D35] truncate">
                  {lang === 'en' ? tpl.labelEn : tpl.labelVi}
                </div>
                <div className="text-[10px] font-mono text-[#6B7280]">{tpl.key}</div>
              </div>
              <span className="rounded bg-white border border-[#E2E0D8] px-1.5 py-0.5 text-[10px] font-semibold text-[#4B5563] shrink-0">
                {tpl.category}
              </span>
            </div>
          ))}
        </div>

        <div className="pt-2 border-t border-[#E2E0D8]">
          <div className="text-xs font-semibold text-[#123D35] mb-2">
            {tr(`Nhật ký gửi email gần đây (${emailLogs.length})`, `Recent email delivery logs (${emailLogs.length})`)}
          </div>
          {emailLogs.length === 0 ? (
            <p className="text-xs text-[#6B7280]">
              {tr('Chưa có bản ghi gửi email nào (hoặc chưa cấu hình Resend / SQL 020).', 'No delivery log entries yet (or Resend / SQL 020 not yet active).')}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-xs">
                <thead className="bg-[#F7F6F2] text-[#6B7280]">
                  <tr>
                    <th className="text-left px-3 py-2 font-semibold">{tr('Mẫu', 'Template')}</th>
                    <th className="text-left px-3 py-2 font-semibold">{tr('Người nhận', 'Recipient')}</th>
                    <th className="text-left px-3 py-2 font-semibold">{tr('Trạng thái', 'Status')}</th>
                    <th className="text-left px-3 py-2 font-semibold">{tr('Thử lại', 'Retries')}</th>
                    <th className="text-left px-3 py-2 font-semibold">{tr('Thời gian', 'Time')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E0D8]">
                  {emailLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="px-3 py-2 font-mono">{log.template_key}</td>
                      <td className="px-3 py-2">{log.recipient_email}</td>
                      <td className="px-3 py-2 font-semibold">{log.status}</td>
                      <td className="px-3 py-2 tabular-nums">{log.retry_count}</td>
                      <td className="px-3 py-2 font-mono text-[#6B7280]">{log.created_at.slice(0, 16).replace('T', ' ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Support Ticket Queue (SQL 020 + 021 RPC) */}
      <section className="rounded-2xl border border-[#E2E0D8] bg-white p-5 sm:p-6 space-y-3">
        <h3 className="font-display text-base font-bold text-[#123D35]">
          {tr('Hàng đợi Hỗ trợ khách hàng & Ghi chú nội bộ', 'Support Ticket Queue & Internal Notes')}
        </h3>
        <input
          type="text"
          value={ticketNote}
          onChange={(e) => setTicketNote(e.target.value)}
          placeholder={tr('Ghi chú nội bộ (chỉ nhân sự thấy, ẩn với khách hàng)...', 'Internal staff note (hidden from customers)...')}
          className="w-full h-9 rounded-lg border border-[#E2E0D8] px-3 text-xs"
        />
        {tickets.length === 0 ? (
          <p className="text-xs text-[#6B7280]">
            {demoMode
              ? tr('DEMO không hiển thị ticket mẫu như dữ liệu khách hàng thật.', 'DEMO does not display sample tickets as live customer records.')
              : tr('Chưa có yêu cầu hỗ trợ nào trên Supabase.', 'No support tickets recorded on Supabase yet.')}
          </p>
        ) : (
          <div className="divide-y divide-[#E2E0D8]">
            {tickets.map((tkt) => (
              <div key={tkt.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-[#123D35] truncate">{tkt.subject}</div>
                  <div className="text-[#4B5563]">
                    {tkt.category} · {tkt.priority} · {tkt.status}
                    {tkt.satisfaction_rating ? ` · CSAT ${tkt.satisfaction_rating}/5` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {tkt.status === 'OPEN' && (
                    <button
                      type="button"
                      onClick={() => void handleTicketUpdate(tkt.id, 'IN_PROGRESS', tkt.priority)}
                      className="rounded-md bg-amber-50 border border-amber-200 px-2 py-1 font-semibold text-amber-800 cursor-pointer"
                    >
                      {tr('Đang xử lý', 'In Progress')}
                    </button>
                  )}
                  {(tkt.status === 'OPEN' || tkt.status === 'IN_PROGRESS') && (
                    <button
                      type="button"
                      onClick={() => void handleTicketUpdate(tkt.id, 'RESOLVED', tkt.priority)}
                      className="rounded-md bg-[#E5F8F2] border border-[#A7F3D0] px-2 py-1 font-semibold text-[#0D6B4F] cursor-pointer"
                    >
                      {tr('Đã xử lý', 'Resolve')}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Refund Review Queue (reusing SQL 010 payment_refunds + SQL 021 strict transitions) */}
      <section className="rounded-2xl border border-[#E2E0D8] bg-white p-5 sm:p-6 space-y-3">
        <h3 className="font-display text-base font-bold text-[#123D35]">
          {tr('Duyệt yêu cầu hoàn tiền & Đối soát thủ công', 'Refund Request Review & Manual Reconciliation')}
        </h3>
        <input
          type="text"
          value={refundNote}
          onChange={(e) => setRefundNote(e.target.value)}
          placeholder={tr('Ghi chú lý do duyệt/từ chối (bắt buộc lưu audit log)...', 'Reviewer reason note (stored in audit log)...')}
          className="w-full h-9 rounded-lg border border-[#E2E0D8] px-3 text-xs"
        />
        {refunds.length === 0 ? (
          <p className="text-xs text-[#6B7280]">
            {tr('Chưa có yêu cầu hoàn tiền nào cần xử lý.', 'No refund requests pending review.')}
          </p>
        ) : (
          <div className="divide-y divide-[#E2E0D8]">
            {refunds.map((rf) => (
              <div key={rf.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-[#123D35]">
                    {fmtMetric(rf.amount_vnd)} VND · {rf.status}
                  </div>
                  <div className="text-[#4B5563]">{rf.reason}</div>
                </div>
                {rf.status === 'REQUESTED' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleRefundDecision(rf.id, 'APPROVED')}
                      className="rounded-md bg-[#E5F8F2] px-2.5 py-1 font-semibold text-[#0D6B4F] cursor-pointer"
                    >
                      {tr('Duyệt', 'Approve')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRefundDecision(rf.id, 'REJECTED')}
                      className="rounded-md bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 cursor-pointer"
                    >
                      {tr('Từ chối', 'Reject')}
                    </button>
                  </div>
                )}
                {rf.status === 'APPROVED' && (
                  <button
                    type="button"
                    onClick={() => void handleRefundDecision(rf.id, 'COMPLETED_EXTERNAL')}
                    className="rounded-md bg-[#F3F2ED] border border-[#E2E0D8] px-2.5 py-1 font-semibold text-[#123D35] cursor-pointer shrink-0"
                  >
                    {tr('Đã hoàn ngoài hệ thống', 'Mark Completed')}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
