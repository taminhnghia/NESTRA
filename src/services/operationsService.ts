import { getSupabaseClient } from '../lib/supabase';

export type ReadinessStatus =
  | 'CONNECTED'
  | 'DISCONNECTED'
  | 'NOT_CONFIGURED'
  | 'VERIFICATION_REQUIRED'
  | 'DEGRADED';

export interface ReadinessServiceRow {
  id: string;
  labelVi: string;
  labelEn: string;
  status: ReadinessStatus;
  checkedAt: string;
  detailVi: string;
  detailEn: string;
  instructionsVi: string;
  instructionsEn: string;
  requiredEnvVars: string[];
}

export interface ReadinessApiPayload {
  service: string;
  buildVersion: string;
  deploymentProfile: string;
  checkedAt: string;
  counts: {
    connected: number;
    verificationRequired: number;
    notConfigured: number;
    degraded: number;
    disconnected: number;
  };
  services: ReadinessServiceRow[];
}

export type ReleaseGateStatus = 'PASS' | 'FAIL' | 'PENDING';

export interface ReleaseGateResult {
  id: 'GATE_A' | 'GATE_B' | 'GATE_C' | 'GATE_D' | 'GATE_E';
  titleVi: string;
  titleEn: string;
  status: ReleaseGateStatus;
  reasonVi: string;
  reasonEn: string;
}

export interface ReleaseGatesEvaluation {
  gates: ReleaseGateResult[];
  productionGo: boolean;
  commercialGo: boolean;
}

export function evaluateReleaseGates(input: {
  unitTestsPassed: boolean;
  buildsPassed: boolean;
  e2ePassedInCi: boolean;
  supabaseAuthConnected: boolean;
  emailVerifiedLive: boolean;
  migrations001To020Verified: boolean;
  backupsVerified: boolean;
  payosEvidenceComplete: boolean;
  ownerSignedOffProduction: boolean;
  ownerSignedOffCommercial: boolean;
}): ReleaseGatesEvaluation {
  const gateAPass = input.unitTestsPassed && input.buildsPassed && input.e2ePassedInCi;
  const gateBPass = input.supabaseAuthConnected && input.emailVerifiedLive;
  const gateCPass = input.migrations001To020Verified && input.backupsVerified;
  const gateDPass = input.payosEvidenceComplete;
  const gateEPass =
    gateAPass &&
    gateBPass &&
    gateCPass &&
    input.ownerSignedOffProduction;

  const gates: ReleaseGateResult[] = [
    {
      id: 'GATE_A',
      titleVi: 'Gate A — Kỹ thuật, Build & Kiểm thử',
      titleEn: 'Gate A — Technical, Build & Testing',
      status: !input.unitTestsPassed || !input.buildsPassed ? 'FAIL' : input.e2ePassedInCi ? 'PASS' : 'PENDING',
      reasonVi: !input.unitTestsPassed || !input.buildsPassed
        ? 'Unit test hoặc build thất bại.'
        : input.e2ePassedInCi
        ? 'Đạt unit test, build độc lập và E2E trình duyệt.'
        : 'Unit test & build đạt; chờ kết quả Chromium E2E trên GitHub Actions.',
      reasonEn: !input.unitTestsPassed || !input.buildsPassed
        ? 'Unit tests or build failed.'
        : input.e2ePassedInCi
        ? 'Unit tests, independent builds, and browser E2E passed.'
        : 'Unit tests & builds passed; awaiting live Chromium E2E in GitHub Actions.',
    },
    {
      id: 'GATE_B',
      titleVi: 'Gate B — Tài khoản công khai & Xác thực',
      titleEn: 'Gate B — Public Accounts & Auth',
      status: gateBPass ? 'PASS' : 'PENDING',
      reasonVi: gateBPass
        ? 'Supabase Auth & Resend SMTP đã xác minh thật.'
        : 'Cần xác minh đăng ký, xác thực email (Resend), Google OAuth PKCE/One Tap trên nestra.asia.',
      reasonEn: gateBPass
        ? 'Supabase Auth & Resend SMTP verified live.'
        : 'Requires live signup, Resend email verification, and Google OAuth check on nestra.asia.',
    },
    {
      id: 'GATE_C',
      titleVi: 'Gate C — Vận hành, Migrations 001–020 & Sao lưu',
      titleEn: 'Gate C — Operations, Migrations 001–020 & Backups',
      status: gateCPass ? 'PASS' : 'PENDING',
      reasonVi: gateCPass
        ? 'Đã xác nhận SQL 001–020, RLS và lịch backup/PITR.'
        : 'Cần chạy SQL 019–020, kiểm thử RLS thực tế và xác nhận backup trên Supabase.',
      reasonEn: gateCPass
        ? 'SQL 001–020, RLS, and backups/PITR verified.'
        : 'Requires applying SQL 019–020, live RLS checks, and Supabase backup verification.',
    },
    {
      id: 'GATE_D',
      titleVi: 'Gate D — Thương mại & Cổng thanh toán payOS',
      titleEn: 'Gate D — Commercial & payOS Payment Gateway',
      status: gateDPass ? 'PASS' : 'PENDING',
      reasonVi: gateDPass
        ? 'Đủ bằng chứng 6 bước payOS Sandbox & đối soát webhook.'
        : 'Đang khóa PAYMENT_MODE=DISABLED cho tới khi hoàn tất 6 bước xác minh payOS Sandbox.',
      reasonEn: gateDPass
        ? '6-stage payOS Sandbox & webhook reconciliation verified.'
        : 'Locked at PAYMENT_MODE=DISABLED until all 6 payOS Sandbox evidence stages pass.',
    },
    {
      id: 'GATE_E',
      titleVi: 'Gate E — Phê duyệt cuối của Chủ dự án',
      titleEn: 'Gate E — Final Owner Approval',
      status: gateEPass ? 'PASS' : 'PENDING',
      reasonVi: gateEPass
        ? 'Chủ dự án đã ký duyệt go-live chính thức.'
        : 'Chưa có xác nhận go-live bằng văn bản/biến phê duyệt từ chủ dự án.',
      reasonEn: gateEPass
        ? 'Owner signed off on official production launch.'
        : 'Awaiting explicit owner approval after Gates A–C pass.',
    },
  ];

  const productionGo = gateAPass && gateBPass && gateCPass && input.ownerSignedOffProduction;
  const commercialGo = productionGo && gateDPass && input.ownerSignedOffCommercial;

  return { gates, productionGo, commercialGo };
}

export interface EmailTemplateDescriptor {
  key: string;
  labelVi: string;
  labelEn: string;
  category: 'AUTH' | 'ORGANIZATION' | 'BOOKING' | 'PAYMENT' | 'SUPPORT' | 'SECURITY';
}

export const OPERATIONS_EMAIL_TEMPLATES: EmailTemplateDescriptor[] = [
  { key: 'welcome', labelVi: 'Chào mừng thành viên mới', labelEn: 'Welcome Email', category: 'AUTH' },
  { key: 'email_verification', labelVi: 'Xác minh địa chỉ email', labelEn: 'Email Verification', category: 'AUTH' },
  { key: 'password_reset', labelVi: 'Khôi phục mật khẩu', labelEn: 'Password Reset', category: 'AUTH' },
  { key: 'org_approved', labelVi: 'Duyệt tổ chức / đối tác', labelEn: 'Organization Approved', category: 'ORGANIZATION' },
  { key: 'org_rejected', labelVi: 'Từ chối yêu cầu tổ chức', labelEn: 'Organization Rejected', category: 'ORGANIZATION' },
  { key: 'booking_confirmed', labelVi: 'Xác nhận lịch xem phòng', labelEn: 'Viewing Confirmed', category: 'BOOKING' },
  { key: 'booking_cancelled', labelVi: 'Hủy lịch xem phòng', labelEn: 'Viewing Cancelled', category: 'BOOKING' },
  { key: 'payment_confirmed', labelVi: 'Xác nhận thanh toán', labelEn: 'Payment Confirmed', category: 'PAYMENT' },
  { key: 'payment_failed', labelVi: 'Thanh toán không thành công', labelEn: 'Payment Failed', category: 'PAYMENT' },
  { key: 'customer_support', labelVi: 'Phản hồi hỗ trợ khách hàng', labelEn: 'Customer Support Reply', category: 'SUPPORT' },
  { key: 'security_alert', labelVi: 'Cảnh báo bảo mật tài khoản', labelEn: 'Security Alert', category: 'SECURITY' },
];

export interface OwnerWizardServiceGuide {
  id: string;
  titleVi: string;
  titleEn: string;
  priority: 'P0' | 'P1' | 'P2';
  dashboardUrl: string;
  requirementsVi: string;
  requirementsEn: string;
  envVars: string[];
  stepsVi: string[];
  stepsEn: string[];
  verifyVi: string;
  verifyEn: string;
  troubleshootVi: string;
  troubleshootEn: string;
  securityNoteVi: string;
  securityNoteEn: string;
}

export const OWNER_CONFIG_WIZARD_ITEMS: OwnerWizardServiceGuide[] = [
  {
    id: 'supabase_migrations',
    titleVi: '1. Supabase Database & Migrations (001–020)',
    titleEn: '1. Supabase Database & Migrations (001–020)',
    priority: 'P0',
    dashboardUrl: 'https://supabase.com/dashboard',
    requirementsVi: 'Tài khoản quản trị dự án Supabase Production của NESTRA.',
    requirementsEn: 'Owner access to NESTRA production Supabase project.',
    envVars: ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SECRET_KEY'],
    stepsVi: [
      'Mở SQL Editor trên Supabase Dashboard.',
      'Kiểm tra và chạy nối tiếp các tệp còn thiếu từ 001 -> 020 (chỉ bổ sung, tuyệt đối không DROP/reset dữ liệu).',
      'Xác nhận 5 bucket ảnh và 1 bucket private-documents đã được tạo từ SQL 009.',
      'Nâng quyền super_admin cho taminhnghia.com@gmail.com qua SQL 017 sau khi đã đăng nhập thật 1 lần.',
    ],
    stepsEn: [
      'Open SQL Editor in the Supabase Dashboard.',
      'Run missing additive migrations sequentially from 001 -> 020 (never drop or reset production data).',
      'Confirm the 5 image buckets and private-documents bucket exist from SQL 009.',
      'Promote taminhnghia.com@gmail.com via SQL 017 after first verified sign-in.',
    ],
    verifyVi: 'Nhấn "Kiểm tra lại 15 dịch vụ" ở Production Readiness Center và kiểm tra trạng thái DB / Migrations / Storage.',
    verifyEn: 'Click "Re-run 15-service check" in Production Readiness Center and confirm DB / Migrations / Storage.',
    troubleshootVi: 'Nếu lỗi relation does not exist, kiểm tra thứ tự chạy migration trước đó (ví dụ 018 trước 019 và 020).',
    troubleshootEn: 'If relation does not exist appears, run prerequisite migrations in strict numeric order.',
    securityNoteVi: 'Tuyệt đối không đặt SUPABASE_SECRET_KEY vào biến có tiền tố VITE_.',
    securityNoteEn: 'Never place SUPABASE_SECRET_KEY in any VITE_-prefixed variable.',
  },
  {
    id: 'resend_email',
    titleVi: '2. Resend SMTP & Email giao dịch (11 mẫu)',
    titleEn: '2. Resend SMTP & Transactional Email (11 Templates)',
    priority: 'P0',
    dashboardUrl: 'https://resend.com/domains',
    requirementsVi: 'Tài khoản Resend và quyền chỉnh sửa bản ghi DNS (SPF, DKIM, DMARC) của nestra.asia.',
    requirementsEn: 'Resend account and DNS access for nestra.asia (SPF, DKIM, DMARC).',
    envVars: ['RESEND_API_KEY', 'RESEND_FROM_EMAIL'],
    stepsVi: [
      'Thêm và xác minh tên miền gửi email trên Resend.',
      'Tạo API Key giới hạn quyền Sending Access và lưu vào Vercel Environment Variables (RESEND_API_KEY).',
      'Khai báo RESEND_FROM_EMAIL (ví dụ: no-reply@nestra.asia).',
      'Trong Supabase Auth -> SMTP Settings, cấu hình host smtp.resend.com port 465 để gửi mail xác thực/khôi phục mật khẩu.',
    ],
    stepsEn: [
      'Add and verify your sending domain in Resend.',
      'Create a Sending-only API key and add RESEND_API_KEY in Vercel Environment Variables.',
      'Set RESEND_FROM_EMAIL (e.g. no-reply@nestra.asia).',
      'Configure smtp.resend.com:465 in Supabase Auth -> SMTP Settings for verification and password reset emails.',
    ],
    verifyVi: 'Đăng ký thử một email thật trên https://nestra.asia/register và xác nhận email tới hộp thư chính.',
    verifyEn: 'Register with a real inbox on https://nestra.asia/register and confirm inbox delivery.',
    troubleshootVi: 'Nếu email vào Spam hoặc lỗi 403, kiểm tra trạng thái Verified của DNS SPF/DKIM trên Resend.',
    troubleshootEn: 'If emails land in spam or return 403, verify SPF/DKIM DNS status in Resend.',
    securityNoteVi: 'Không bao giờ gửi email thật từ dự án DEMO. Endpoint /api/email/send tự khóa khi DEPLOYMENT_PROFILE=DEMO.',
    securityNoteEn: 'Never send real email from DEMO. /api/email/send is hard-locked under DEPLOYMENT_PROFILE=DEMO.',
  },
  {
    id: 'google_oauth',
    titleVi: '3. Google OAuth PKCE & Google One Tap ID',
    titleEn: '3. Google OAuth PKCE & Google One Tap ID',
    priority: 'P1',
    dashboardUrl: 'https://console.cloud.google.com/apis/credentials',
    requirementsVi: 'Google Cloud Project với OAuth Consent Screen đã cấu hình.',
    requirementsEn: 'Google Cloud Project with configured OAuth Consent Screen.',
    envVars: ['VITE_GOOGLE_CLIENT_ID'],
    stepsVi: [
      'Tạo OAuth 2.0 Client ID loại Web Application.',
      'Thêm Authorized JavaScript origins: https://nestra.asia và https://nestra-jet-eight.vercel.app.',
      'Thêm Authorized redirect URI từ Supabase Auth Google Provider callback URL.',
      'Dán Client ID (chỉ Client ID, KHÔNG phải Client Secret) vào VITE_GOOGLE_CLIENT_ID trên Vercel OFFICIAL.',
    ],
    stepsEn: [
      'Create a Web Application OAuth 2.0 Client ID.',
      'Add Authorized JavaScript origins: https://nestra.asia and https://nestra-jet-eight.vercel.app.',
      'Add the Supabase Auth Google Provider callback URL to Authorized redirect URIs.',
      'Set only the public Client ID in VITE_GOOGLE_CLIENT_ID on Vercel OFFICIAL.',
    ],
    verifyVi: 'Mở https://nestra.asia/login và kiểm tra cả Google One Tap lẫn nút Google PKCE.',
    verifyEn: 'Open https://nestra.asia/login and test both Google One Tap and PKCE button.',
    troubleshootVi: 'Nếu lỗi origin_mismatch, kiểm tra dấu gạch chéo cuối URL và đợi 2–5 phút để Google cập nhật.',
    troubleshootEn: 'On origin_mismatch, verify exact origin without trailing slash and allow propagation.',
    securityNoteVi: 'Tuyệt đối không lưu Google Client Secret ở frontend hoặc dự án DEMO.',
    securityNoteEn: 'Never place Google Client Secret in frontend env vars or the DEMO project.',
  },
  {
    id: 'payos_sandbox',
    titleVi: '4. Cổng thanh toán payOS (6 bước Sandbox trước khi mở thật)',
    titleEn: '4. payOS Payment Gateway (6-Stage Sandbox Verification)',
    priority: 'P1',
    dashboardUrl: 'https://my.payos.vn/',
    requirementsVi: 'Tài khoản merchant payOS đã xác minh doanh nghiệp/cá nhân.',
    requirementsEn: 'Verified payOS merchant account.',
    envVars: ['PAYOS_CLIENT_ID', 'PAYOS_API_KEY', 'PAYOS_CHECKSUM_KEY', 'PAYMENT_MODE'],
    stepsVi: [
      'Giữ PAYMENT_MODE=DISABLED và REAL_PAYMENT_ENABLED=false trong giai đoạn kiểm thử.',
      'Nhập 3 khóa server-only vào Vercel OFFICIAL (không bao giờ dùng tiền tố VITE_).',
      'Đăng ký Webhook URL: https://nestra.asia/api/payment/webhook.',
      'Thực hiện đủ 6 bước đối soát (auth, webhook sample, reconciliation, giao dịch nhỏ có kiểm soát, phê duyệt).',
    ],
    stepsEn: [
      'Keep PAYMENT_MODE=DISABLED and REAL_PAYMENT_ENABLED=false during verification.',
      'Add server-only keys in Vercel OFFICIAL (never VITE_-prefixed).',
      'Register Webhook URL: https://nestra.asia/api/payment/webhook.',
      'Complete all 6 evidence stages before requesting commercial activation.',
    ],
    verifyVi: 'Mở /api/payment/health và kiểm tra 6 mốc readinessEvidence.',
    verifyEn: 'Check /api/payment/health and confirm all 6 readinessEvidence stages.',
    troubleshootVi: 'Nếu webhook lỗi chữ ký, kiểm tra PAYOS_CHECKSUM_KEY khớp đúng kênh thanh toán.',
    troubleshootEn: 'On signature mismatch, confirm PAYOS_CHECKSUM_KEY matches the active payment channel.',
    securityNoteVi: 'Không bao giờ đánh dấu đơn đã thanh toán từ URL redirect phía trình duyệt.',
    securityNoteEn: 'Never mark an order paid from a frontend redirect URL.',
  },
  {
    id: 'domains_backup',
    titleVi: '5. Tên miền, SSL, Sao lưu PITR & Giám sát',
    titleEn: '5. Domains, SSL, PITR Backups & Monitoring',
    priority: 'P2',
    dashboardUrl: 'https://vercel.com/dashboard',
    requirementsVi: 'Hai Vercel Project tách biệt: root / và /demo.',
    requirementsEn: 'Two isolated Vercel projects: root / and /demo.',
    envVars: ['APP_URL', 'APP_BASE_URL', 'DEPLOYMENT_PROFILE', 'VITE_DEPLOYMENT_PROFILE', 'SENTRY_DSN'],
    stepsVi: [
      'Đảm bảo nestra.asia trỏ vào project root (DEPLOYMENT_PROFILE=OFFICIAL).',
      'Đảm bảo demo.nestra.asia trỏ vào project Root Directory=demo (DEPLOYMENT_PROFILE=DEMO).',
      'Bật Daily Backups / PITR trên Supabase Dashboard và kiểm tra thử quy trình restore.',
      'Bật Vercel Runtime Logs hoặc gắn SENTRY_DSN server-side để nhận cảnh báo lỗi.',
    ],
    stepsEn: [
      'Point nestra.asia to the root project (DEPLOYMENT_PROFILE=OFFICIAL).',
      'Point demo.nestra.asia to Root Directory=demo (DEPLOYMENT_PROFILE=DEMO).',
      'Enable Daily Backups / PITR on Supabase and test restore drills.',
      'Enable Vercel Runtime Logs or attach server-side SENTRY_DSN for error alerts.',
    ],
    verifyVi: 'Gọi https://nestra.asia/api/health và https://demo.nestra.asia/api/health xác nhận hai profile độc lập.',
    verifyEn: 'Verify https://nestra.asia/api/health and https://demo.nestra.asia/api/health report isolated profiles.',
    troubleshootVi: 'Nếu /api/health báo MISCONFIGURED, kiểm tra mâu thuẫn giữa DEPLOYMENT_PROFILE và VITE_DATA_MODE.',
    troubleshootEn: 'If /api/health returns MISCONFIGURED, align DEPLOYMENT_PROFILE and VITE_DATA_MODE.',
    securityNoteVi: 'Giữ VITE_ALLOW_INDEXING=false ở DEMO mãi mãi và ở OFFICIAL cho tới khi chủ dự án duyệt.',
    securityNoteEn: 'Keep VITE_ALLOW_INDEXING=false permanently on DEMO and on OFFICIAL until owner sign-off.',
  },
];

export interface OperationsSnapshot {
  source: 'SUPABASE_LIVE' | 'DEMO_LOCAL' | 'UNAVAILABLE';
  capturedAt: string;
  users: { total: number; verified: number; suspended: number } | null;
  organizations: { total: number; pendingRequests: number } | null;
  inventory: { buildings: number; listingsTotal: number; listingsPublished: number } | null;
  bookings: { appointmentsTotal: number } | null;
  payments: {
    ordersTotal: number;
    ordersPaid: number;
    ordersPending: number;
    paidRevenueVnd: number;
    pendingRefunds: number;
  } | null;
  support: { openTickets: number; avgSatisfaction: number | null } | null;
  email: { sentCount: number; failedCount: number } | null;
  security: { auditEvents7d: number } | null;
  error?: string;
}

export async function fetchLiveOperationsSnapshot(): Promise<OperationsSnapshot> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      source: 'UNAVAILABLE',
      capturedAt: new Date().toISOString(),
      users: null,
      organizations: null,
      inventory: null,
      bookings: null,
      payments: null,
      support: null,
      email: null,
      security: null,
      error: 'Supabase client is not configured.',
    };
  }
  const { data, error } = await supabase.rpc('nestra_get_operations_snapshot');
  if (error || !data || typeof data !== 'object') {
    return {
      source: 'UNAVAILABLE',
      capturedAt: new Date().toISOString(),
      users: null,
      organizations: null,
      inventory: null,
      bookings: null,
      payments: null,
      support: null,
      email: null,
      security: null,
      error: error?.message || 'Unable to load operations snapshot (ensure SQL 020 is applied).',
    };
  }
  return data as OperationsSnapshot;
}

export interface EmailDeliveryLogRow {
  id: string;
  template_key: string;
  recipient_email: string;
  subject: string;
  status: 'QUEUED' | 'SENT' | 'FAILED' | 'RETRYING' | 'DISABLED';
  retry_count: number;
  last_error: string | null;
  created_at: string;
}

export async function fetchEmailDeliveryLogs(): Promise<{ ok: boolean; rows: EmailDeliveryLogRow[]; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, rows: [], error: 'Supabase not configured' };
  const { data, error } = await supabase
    .from('email_delivery_logs')
    .select('id, template_key, recipient_email, subject, status, retry_count, last_error, created_at')
    .order('created_at', { ascending: false })
    .limit(25);
  if (error) return { ok: false, rows: [], error: error.message };
  return { ok: true, rows: (data || []) as EmailDeliveryLogRow[] };
}

export interface RefundReviewRow {
  id: string;
  payment_order_id: string;
  requested_by: string;
  amount_vnd: number;
  reason: string;
  status: 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'COMPLETED_EXTERNAL';
  created_at: string;
}

export async function fetchPaymentRefundRows(): Promise<{ ok: boolean; rows: RefundReviewRow[]; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, rows: [], error: 'Supabase not configured' };
  const { data, error } = await supabase
    .from('payment_refunds')
    .select('id, payment_order_id, requested_by, amount_vnd, reason, status, created_at')
    .order('created_at', { ascending: false })
    .limit(25);
  if (error) return { ok: false, rows: [], error: error.message };
  return { ok: true, rows: (data || []) as RefundReviewRow[] };
}

export async function adminReviewRefundRpc(
  refundId: string,
  decision: 'APPROVED' | 'REJECTED' | 'COMPLETED_EXTERNAL',
  note: string
): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, error: 'Supabase not configured' };
  const { error } = await supabase.rpc('nestra_review_payment_refund', {
    p_refund_id: refundId,
    p_decision: decision,
    p_note: note,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
