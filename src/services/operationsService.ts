import { getSupabaseClient } from '../lib/supabase';

export type ReadinessStatus =
  | 'CONNECTED'
  | 'DISCONNECTED'
  | 'NOT_CONFIGURED'
  | 'VERIFICATION_REQUIRED'
  | 'DEGRADED';

export type VerificationDimension =
  | 'VERIFIED'
  | 'CONNECTED'
  | 'DISCONNECTED'
  | 'DENIED'
  | 'FAILED'
  | 'VERIFICATION_REQUIRED'
  | 'NOT_CHECKED'
  | 'NOT_APPLICABLE'
  | 'DISABLED';

export interface ReadinessServiceRow {
  id: string;
  labelVi: string;
  labelEn: string;
  status: ReadinessStatus;
  configPresent?: boolean;
  connectivity?: VerificationDimension;
  permissions?: VerificationDimension;
  functional?: VerificationDimension;
  failureReasonVi?: string | null;
  failureReasonEn?: string | null;
  configPageUrl?: string;
  configPageLabel?: string;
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
  callerVerifiedAdmin?: boolean;
  hasActiveSuperAdmin?: boolean;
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
      titleVi: 'Gate C — Vận hành, Migrations 001–023 & Sao lưu',
      titleEn: 'Gate C — Operations, Migrations 001–023 & Backups',
      status: gateCPass ? 'PASS' : 'PENDING',
      reasonVi: gateCPass
        ? 'Đã xác nhận SQL 001–023, RLS và lịch backup/PITR.'
        : 'Cần chạy SQL 016–023, kiểm thử RLS thực tế và xác nhận backup trên Supabase.',
      reasonEn: gateCPass
        ? 'SQL 001–023, RLS, and backups/PITR verified.'
        : 'Requires applying SQL 016–023, live RLS checks, and Supabase backup verification.',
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
  stepNumber: number;
  linkedServiceId?: string;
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

/**
 * 12-Step Sequential Owner Activation Wizard (never stores secrets, never marks complete without evidence).
 */
export const OWNER_CONFIG_WIZARD_ITEMS: OwnerWizardServiceGuide[] = [
  {
    id: 'vercel_env',
    stepNumber: 1,
    linkedServiceId: 'application_health',
    titleVi: 'Bước 1: Biến môi trường Vercel (OFFICIAL vs DEMO)',
    titleEn: 'Step 1: Vercel Environment Variables (OFFICIAL vs DEMO)',
    priority: 'P0',
    dashboardUrl: 'https://vercel.com/dashboard',
    requirementsVi: 'Hai Vercel Project độc lập: root / (OFFICIAL) và /demo (DEMO).',
    requirementsEn: 'Two isolated Vercel projects: root / (OFFICIAL) and /demo (DEMO).',
    envVars: ['DEPLOYMENT_PROFILE', 'VITE_DEPLOYMENT_PROFILE', 'VITE_DATA_MODE', 'VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SECRET_KEY', 'APP_URL'],
    stepsVi: [
      'Trên project OFFICIAL, đặt DEPLOYMENT_PROFILE=OFFICIAL, VITE_DEPLOYMENT_PROFILE=OFFICIAL, VITE_DATA_MODE=CONNECTED_SUPABASE.',
      'Giữ PAYMENT_MODE=DISABLED, REAL_PAYMENT_ENABLED=false, COMMERCIAL_ENABLED=false, VITE_ALLOW_INDEXING=false.',
      'Nhập SUPABASE_SECRET_KEY chỉ ở server (không dùng tiền tố VITE_).',
    ],
    stepsEn: [
      'In OFFICIAL, set DEPLOYMENT_PROFILE=OFFICIAL, VITE_DEPLOYMENT_PROFILE=OFFICIAL, VITE_DATA_MODE=CONNECTED_SUPABASE.',
      'Keep PAYMENT_MODE=DISABLED, REAL_PAYMENT_ENABLED=false, COMMERCIAL_ENABLED=false, VITE_ALLOW_INDEXING=false.',
      'Add SUPABASE_SECRET_KEY server-side only (never VITE_-prefixed).',
    ],
    verifyVi: 'Mở https://nestra.asia/api/health xác nhận status=OK và profile=OFFICIAL.',
    verifyEn: 'Confirm https://nestra.asia/api/health returns status=OK and profile=OFFICIAL.',
    troubleshootVi: 'Nếu trả về MISCONFIGURED, kiểm tra mâu thuẫn giữa DEPLOYMENT_PROFILE và VITE_DATA_MODE.',
    troubleshootEn: 'If MISCONFIGURED appears, align DEPLOYMENT_PROFILE and VITE_DATA_MODE.',
    securityNoteVi: 'Tuyệt đối không gắn SUPABASE_SECRET_KEY vào project DEMO hoặc biến VITE_.',
    securityNoteEn: 'Never attach SUPABASE_SECRET_KEY to DEMO or any VITE_ variable.',
  },
  {
    id: 'supabase_migrations',
    stepNumber: 2,
    linkedServiceId: 'database_migrations',
    titleVi: 'Bước 2: Migrations cơ sở dữ liệu Supabase (001–021)',
    titleEn: 'Step 2: Supabase Database Migrations (001–021)',
    priority: 'P0',
    dashboardUrl: 'https://supabase.com/dashboard/project/_/sql/new',
    requirementsVi: 'Quyền quản trị dự án Supabase Production của NESTRA.',
    requirementsEn: 'Owner access to the production Supabase project.',
    envVars: ['VITE_SUPABASE_URL', 'SUPABASE_SECRET_KEY'],
    stepsVi: [
      'Mở Supabase SQL Editor (không reset hay DROP dữ liệu đang có).',
      'Chạy nối tiếp các tệp còn thiếu từ 016 -> 021 (đảm bảo 001–015 đã tồn tại).',
      'Xác nhận 5 bucket ảnh công khai và private-documents (public=false) đã tạo.',
    ],
    stepsEn: [
      'Open Supabase SQL Editor (never reset or drop existing data).',
      'Apply missing additive scripts sequentially from 016 -> 021 (after 001–015).',
      'Confirm the 5 public image buckets and private-documents (public=false) exist.',
    ],
    verifyVi: 'Bấm "Kiểm tra lại" ở Production Readiness Center để chạy RPC nestra_verify_migration_state.',
    verifyEn: 'Re-run Production Readiness probe to execute nestra_verify_migration_state.',
    troubleshootVi: 'Nếu lỗi thiếu bảng/hàm, chạy lại đúng thứ tự số tăng dần từ tệp bị bỏ sót.',
    troubleshootEn: 'On missing relation/function, apply prerequisite migrations in ascending order.',
    securityNoteVi: 'Sao lưu snapshot DB trước khi thực thi migration trên Production.',
    securityNoteEn: 'Capture a DB snapshot before running migrations on production.',
  },
  {
    id: 'super_admin_activation',
    stepNumber: 3,
    linkedServiceId: 'database_migrations',
    titleVi: 'Bước 3: Kích hoạt Super Admin chính thức',
    titleEn: 'Step 3: Super Admin Activation',
    priority: 'P0',
    dashboardUrl: 'https://supabase.com/dashboard/project/_/sql/new',
    requirementsVi: 'Tài khoản taminhnghia.com@gmail.com đã đăng nhập thật và xác minh email 1 lần trên nestra.asia.',
    requirementsEn: 'Verified account taminhnghia.com@gmail.com signed in at least once on nestra.asia.',
    envVars: [],
    stepsVi: [
      'Đăng ký / đăng nhập trên https://nestra.asia bằng email đã xác minh taminhnghia.com@gmail.com.',
      'Chạy supabase/migrations/017_official_super_admin_bootstrap.sql trên SQL Editor.',
      'Đăng xuất và đăng nhập lại để nhận quyền super_admin.',
    ],
    stepsEn: [
      'Sign in once on https://nestra.asia with verified taminhnghia.com@gmail.com.',
      'Execute supabase/migrations/017_official_super_admin_bootstrap.sql in SQL Editor.',
      'Sign out and back in to refresh your active super_admin session.',
    ],
    verifyVi: 'Mở tab Readiness V2 và xác nhận hasActiveSuperAdmin=true.',
    verifyEn: 'Check Readiness V2 for hasActiveSuperAdmin=true.',
    troubleshootVi: 'Nếu hiện thông báo not found yet, kiểm tra cột email_confirmed_at trong auth.users.',
    troubleshootEn: 'If not found yet appears, verify email_confirmed_at is non-null in auth.users.',
    securityNoteVi: 'Không bao giờ cấp quyền super_admin từ metadata phía trình duyệt.',
    securityNoteEn: 'Never escalate super_admin from client-editable metadata.',
  },
  {
    id: 'google_oauth',
    stepNumber: 4,
    linkedServiceId: 'google_oauth',
    titleVi: 'Bước 4: Google OAuth PKCE & Google One Tap',
    titleEn: 'Step 4: Google OAuth PKCE & Google One Tap',
    priority: 'P1',
    dashboardUrl: 'https://console.cloud.google.com/apis/credentials',
    requirementsVi: 'Google Cloud Project có OAuth Consent Screen đã xuất bản.',
    requirementsEn: 'Google Cloud Project with configured OAuth Consent Screen.',
    envVars: ['VITE_GOOGLE_CLIENT_ID'],
    stepsVi: [
      'Tạo Web OAuth 2.0 Client ID và thêm Authorized Origins: https://nestra.asia, https://nestra-jet-eight.vercel.app.',
      'Thêm callback URI của Supabase Auth vào Authorized redirect URIs.',
      'Bật Google Provider trong Supabase Auth và lưu VITE_GOOGLE_CLIENT_ID trên Vercel OFFICIAL.',
    ],
    stepsEn: [
      'Create a Web OAuth 2.0 Client ID with Authorized Origins https://nestra.asia and fallback domain.',
      'Add your Supabase Auth callback URL to Authorized redirect URIs.',
      'Enable Google Provider in Supabase Auth and set VITE_GOOGLE_CLIENT_ID in Vercel OFFICIAL.',
    ],
    verifyVi: 'Thử đăng nhập cả Google One Tap và nút Google PKCE trên máy tính lẫn điện thoại.',
    verifyEn: 'Test both Google One Tap and PKCE button on desktop and mobile.',
    troubleshootVi: 'Nếu gặp origin_mismatch, kiểm tra lại origin không có dấu / cuối và đợi vài phút.',
    troubleshootEn: 'On origin_mismatch, confirm exact origin without trailing slash.',
    securityNoteVi: 'Chỉ đặt Client ID (công khai) vào biến VITE_; giữ Client Secret trong Supabase Auth.',
    securityNoteEn: 'Only expose the public Client ID in VITE_; keep Client Secret inside Supabase Auth.',
  },
  {
    id: 'resend_domain',
    stepNumber: 5,
    linkedServiceId: 'email_delivery',
    titleVi: 'Bước 5: Xác minh tên miền gửi email trên Resend',
    titleEn: 'Step 5: Resend Domain Verification',
    priority: 'P0',
    dashboardUrl: 'https://resend.com/domains',
    requirementsVi: 'Tài khoản Resend và quyền quản trị DNS cho nestra.asia.',
    requirementsEn: 'Resend account and DNS control for nestra.asia.',
    envVars: ['RESEND_API_KEY', 'RESEND_FROM_EMAIL'],
    stepsVi: [
      'Thêm domain nestra.asia trên Resend và khai báo đầy đủ bản ghi DNS SPF, DKIM, DMARC.',
      'Tạo API Key quyền Sending Access và lưu vào RESEND_API_KEY trên Vercel OFFICIAL.',
      'Đặt RESEND_FROM_EMAIL=no-reply@nestra.asia (hoặc địa chỉ đã xác minh).',
    ],
    stepsEn: [
      'Add nestra.asia on Resend and publish SPF, DKIM, and DMARC DNS records.',
      'Create a Sending-only API key and save it as RESEND_API_KEY in Vercel OFFICIAL.',
      'Set RESEND_FROM_EMAIL to a verified sender address.',
    ],
    verifyVi: 'Xác nhận trạng thái domain Verified màu xanh trên Resend Dashboard.',
    verifyEn: 'Confirm green Verified status on Resend Domains.',
    troubleshootVi: 'Nếu DNS chưa nhận, kiểm tra trùng tên record và đợi tối đa 15–30 phút.',
    troubleshootEn: 'If DNS fails verification, check for duplicate records and propagation delay.',
    securityNoteVi: 'Không dùng tài khoản gửi chung cá nhân hoặc API key full-access.',
    securityNoteEn: 'Avoid personal senders or full-access provider keys.',
  },
  {
    id: 'supabase_smtp',
    stepNumber: 6,
    linkedServiceId: 'supabase_auth',
    titleVi: 'Bước 6: Cấu hình SMTP trong Supabase Auth',
    titleEn: 'Step 6: Supabase Auth SMTP Setup',
    priority: 'P0',
    dashboardUrl: 'https://supabase.com/dashboard/project/_/auth/smtp',
    requirementsVi: 'Đã hoàn tất Bước 5 (Resend domain Verified + API key).',
    requirementsEn: 'Step 5 complete (verified Resend domain and API key).',
    envVars: [],
    stepsVi: [
      'Vào Supabase Auth -> SMTP Settings -> bật Custom SMTP.',
      'Nhập Host: smtp.resend.com, Port: 465, User: resend, Password: RESEND_API_KEY.',
      'Đặt Sender email khớp RESEND_FROM_EMAIL và Sender name: NESTRA.',
    ],
    stepsEn: [
      'Open Supabase Auth -> SMTP Settings -> enable Custom SMTP.',
      'Set Host: smtp.resend.com, Port: 465, User: resend, Password: RESEND_API_KEY.',
      'Match Sender email with RESEND_FROM_EMAIL and Sender name: NESTRA.',
    ],
    verifyVi: 'Gửi thử email xác minh & quên mật khẩu trên https://nestra.asia/register và /forgot-password.',
    verifyEn: 'Trigger signup verification and password reset emails on live domain.',
    troubleshootVi: 'Nếu không nhận thư, kiểm tra Authentication -> Logs trên Supabase.',
    troubleshootEn: 'If undelivered, inspect Supabase Authentication -> Logs.',
    securityNoteVi: 'Không tắt xác nhận email (Confirm email) trên Production.',
    securityNoteEn: 'Keep email confirmation enabled on production.',
  },
  {
    id: 'transactional_email_verify',
    stepNumber: 7,
    linkedServiceId: 'email_delivery',
    titleVi: 'Bước 7: Xác minh gửi email giao dịch (Super Admin Test)',
    titleEn: 'Step 7: Transactional Email Verification',
    priority: 'P0',
    dashboardUrl: '/admin',
    requirementsVi: 'Đã hoàn tất Bước 3, 5, 6 và đăng nhập bằng quyền Super Admin.',
    requirementsEn: 'Steps 3, 5, 6 complete; signed in as Super Admin.',
    envVars: ['RESEND_API_KEY', 'RESEND_FROM_EMAIL'],
    stepsVi: [
      'Mở Admin Portal -> tab Vận hành & Email.',
      'Chọn 1 mẫu từ 11 mẫu song ngữ và bấm "Gửi email thử tới Super Admin".',
      'Xác nhận email vào hộp thư chính và xuất hiện trong bảng email_delivery_logs.',
    ],
    stepsEn: [
      'Open Admin Portal -> Operations & Email tab.',
      'Select any of the 11 bilingual templates and click "Send test email to my Super Admin address".',
      'Confirm inbox delivery and a SENT row in email_delivery_logs.',
    ],
    verifyVi: 'Kiểm tra log SENT và 0 lỗi tại bảng email_delivery_logs.',
    verifyEn: 'Verify SENT status and zero failures in email_delivery_logs.',
    troubleshootVi: 'Nếu bị chặn 429, đợi 60 giây hoặc tối đa 5 email thử mỗi giờ.',
    troubleshootEn: 'On HTTP 429, respect the 60s cooldown (max 5 test emails/hour).',
    securityNoteVi: 'Chức năng test chỉ gửi tới chính email Super Admin đang đăng nhập.',
    securityNoteEn: 'Test dispatch is hard-locked to the signed-in Super Admin email only.',
  },
  {
    id: 'demo_deploy_dns',
    stepNumber: 8,
    linkedServiceId: 'domain_configuration',
    titleVi: 'Bước 8: Triển khai Demo độc lập & DNS demo.nestra.asia',
    titleEn: 'Step 8: Isolated Demo Deployment & DNS',
    priority: 'P1',
    dashboardUrl: 'https://vercel.com/dashboard',
    requirementsVi: 'Thư mục /demo giữ nguyên bản đóng băng (DEMO_FROZEN.json).',
    requirementsEn: 'Frozen /demo directory unchanged (DEMO_FROZEN.json).',
    envVars: ['DEPLOYMENT_PROFILE', 'VITE_DEPLOYMENT_PROFILE', 'VITE_DATA_MODE'],
    stepsVi: [
      'Tạo Vercel Project riêng với Root Directory = demo.',
      'Khóa biến: DEPLOYMENT_PROFILE=DEMO, VITE_DATA_MODE=DEMO_LOCAL, PAYMENT_MODE=DISABLED, VITE_ALLOW_INDEXING=false.',
      'Trỏ DNS demo.nestra.asia vào project Demo và xác nhận SSL Valid.',
    ],
    stepsEn: [
      'Create a separate Vercel project with Root Directory = demo.',
      'Lock DEPLOYMENT_PROFILE=DEMO, VITE_DATA_MODE=DEMO_LOCAL, PAYMENT_MODE=DISABLED, VITE_ALLOW_INDEXING=false.',
      'Bind demo.nestra.asia and verify valid SSL certificate.',
    ],
    verifyVi: 'Kiểm tra https://demo.nestra.asia/api/health trả profile=DEMO và không có kết nối Supabase thật.',
    verifyEn: 'Confirm https://demo.nestra.asia/api/health returns profile=DEMO with zero production creds.',
    troubleshootVi: 'Chạy bun scripts/check-demo-drift.ts --strict nếu build cảnh báo sai lệch.',
    troubleshootEn: 'Run bun scripts/check-demo-drift.ts --strict if drift warnings occur.',
    securityNoteVi: 'Cấm vĩnh viễn đồng bộ auth thật hoặc bật SEO indexing trên demo.nestra.asia.',
    securityNoteEn: 'Never propagate real auth or enable indexing on demo.nestra.asia.',
  },
  {
    id: 'backup_monitoring',
    stepNumber: 9,
    linkedServiceId: 'backup_readiness',
    titleVi: 'Bước 9: Sao lưu PITR & Giám sát lỗi (Sentry / Logs)',
    titleEn: 'Step 9: Backups/PITR & Monitoring',
    priority: 'P1',
    dashboardUrl: 'https://supabase.com/dashboard/project/_/database/backups/scheduled',
    requirementsVi: 'Gói Supabase hỗ trợ backup tự động và tài khoản Sentry / Vercel Log Drain.',
    requirementsEn: 'Supabase backup plan and Sentry or Vercel Log Drain access.',
    envVars: ['SENTRY_DSN'],
    stepsVi: [
      'Bật Daily Backups (hoặc PITR) trên Supabase Dashboard.',
      'Thiết lập SENTRY_DSN trên server hoặc Vercel Log Drains để nhận cảnh báo lỗi.',
      'Ghi nhận ngày diễn tập khôi phục staging gần nhất trong BACKUP_AND_RECOVERY.md.',
    ],
    stepsEn: [
      'Enable Daily Backups (or PITR) in Supabase Dashboard.',
      'Attach server-side SENTRY_DSN or Vercel Log Drains.',
      'Record your latest staging restore drill date in BACKUP_AND_RECOVERY.md.',
    ],
    verifyVi: 'Gửi 1 sự kiện lỗi thử nghiệm tới Sentry và xác nhận lịch backup hiển thị Active.',
    verifyEn: 'Verify a test event in Sentry and Active backup status in Supabase.',
    troubleshootVi: 'Không lưu khóa Sentry private DSN vào biến VITE_.',
    troubleshootEn: 'Keep Sentry server DSN server-side only.',
    securityNoteVi: 'Đảm bảo dữ liệu backup được mã hóa và phân quyền truy cập tối thiểu.',
    securityNoteEn: 'Restrict backup access to authorized owners only.',
  },
  {
    id: 'live_uat',
    stepNumber: 10,
    linkedServiceId: 'row_level_security',
    titleVi: 'Bước 10: Nghiệm thu thực tế (Live UAT) & Chromium E2E',
    titleEn: 'Step 10: Live UAT & GitHub Actions Chromium E2E',
    priority: 'P0',
    dashboardUrl: 'https://github.com/taminhnghia/NESTRA/actions',
    requirementsVi: 'Hoàn tất Bước 1–9.',
    requirementsEn: 'Steps 1–9 complete.',
    envVars: [],
    stepsVi: [
      'Chạy lại GitHub Actions workflow cho cả Root và /demo bao gồm trọn bộ Playwright Chromium E2E.',
      'Thực hiện checklist UAT_CHECKLIST.md (đăng ký, tải ảnh, tạo tin, gửi hỗ trợ, khóa tài khoản SUSPENDED, cách ly tenant).',
      'Xác nhận 0 lỗi P0/P1 còn tồn đọng.',
    ],
    stepsEn: [
      'Run GitHub Actions CI for both root and /demo including full Playwright Chromium E2E.',
      'Execute UAT_CHECKLIST.md (signup, photo upload, listings, support ticket, SUSPENDED blocks, tenant isolation).',
      'Confirm zero open P0/P1 defects.',
    ],
    verifyVi: 'Tất cả job CI xanh và biên bản UAT có dấu thời gian thực.',
    verifyEn: 'All CI jobs green with timestamped UAT sign-off.',
    troubleshootVi: 'Không đánh dấu PASS cho kịch bản chưa chạy trên trình duyệt thật.',
    troubleshootEn: 'Never mark unexecuted browser scenarios as PASS.',
    securityNoteVi: 'Xóa sạch dữ liệu kiểm thử tạm sau UAT bằng thao tác an toàn.',
    securityNoteEn: 'Clean up temporary UAT accounts safely after verification.',
  },
  {
    id: 'payos_sandbox',
    stepNumber: 11,
    linkedServiceId: 'payment_gateway',
    titleVi: 'Bước 11: Xác minh payOS (6 bước Sandbox trước khi mở tiền thật)',
    titleEn: 'Step 11: payOS Verification (6 Sandbox Evidence Stages)',
    priority: 'P1',
    dashboardUrl: 'https://my.payos.vn/',
    requirementsVi: 'Tài khoản merchant payOS đã xác minh pháp lý.',
    requirementsEn: 'Verified payOS merchant account.',
    envVars: ['PAYOS_CLIENT_ID', 'PAYOS_API_KEY', 'PAYOS_CHECKSUM_KEY', 'PAYMENT_MODE', 'PAYOS_WEBHOOK_VERIFIED_AT'],
    stepsVi: [
      'Giữ PAYMENT_MODE=DISABLED và REAL_PAYMENT_ENABLED=false trong khi kiểm tra.',
      'Đăng ký Webhook URL: https://nestra.asia/api/payment/webhook.',
      'Hoàn tất đủ 6 bước đối soát (auth, sample webhook, mismatch, duplicate, atomic DB, refund).',
    ],
    stepsEn: [
      'Keep PAYMENT_MODE=DISABLED and REAL_PAYMENT_ENABLED=false during checks.',
      'Register Webhook URL: https://nestra.asia/api/payment/webhook.',
      'Complete all 6 evidence stages before requesting commercial billing approval.',
    ],
    verifyVi: 'Gọi /api/payment/health xác nhận đủ 6 mốc bằng chứng chưa hết hạn.',
    verifyEn: 'Verify /api/payment/health reports all 6 fresh evidence stages.',
    troubleshootVi: 'Kiểm tra PAYOS_CHECKSUM_KEY đúng kênh nếu webhook từ chối chữ ký.',
    troubleshootEn: 'Confirm PAYOS_CHECKSUM_KEY matches the channel on signature rejection.',
    securityNoteVi: 'Tuyệt đối không cập nhật PAID từ URL redirect phía client.',
    securityNoteEn: 'Never mark orders paid from client-side redirect URLs.',
  },
  {
    id: 'owner_release_approval',
    stepNumber: 12,
    linkedServiceId: 'application_health',
    titleVi: 'Bước 12: Phê duyệt phát hành chính thức (V3.2.0 Stable)',
    titleEn: 'Step 12: Final Owner Release Approval (V3.2.0 Stable)',
    priority: 'P0',
    dashboardUrl: 'https://github.com/taminhnghia/NESTRA/releases',
    requirementsVi: 'Gates A, B, C đều PASS cho Production; thêm Gate D PASS cho Thương mại.',
    requirementsEn: 'Gates A, B, C PASS for Production; plus Gate D PASS for Commercial.',
    envVars: ['REAL_PAYMENT_ENABLED', 'COMMERCIAL_ENABLED', 'VITE_ALLOW_INDEXING'],
    stepsVi: [
      'Tách biệt quyết định mở vận hành Production (3.2.0) và quyết định bật thu tiền thật.',
      'Ký duyệt trực tiếp trong OWNER_ACTIONS.md trước khi nâng phiên bản từ 3.1.0-beta.1 lên 3.2.0.',
      'Chỉ mở VITE_ALLOW_INDEXING=true sau khi xác nhận tên miền & SEO hợp lệ.',
    ],
    stepsEn: [
      'Keep Production Go-Live approval separate from live payment approval.',
      'Sign off in OWNER_ACTIONS.md before bumping version from 3.1.0-beta.1 to 3.2.0.',
      'Flip VITE_ALLOW_INDEXING=true only after domain and SEO review.',
    ],
    verifyVi: 'Tất cả trạng thái trên Readiness Center V2 khớp thực tế, 0 lỗi nghiêm trọng.',
    verifyEn: 'All Readiness Center V2 statuses verified live with zero critical defects.',
    troubleshootVi: 'Nếu có bất kỳ dịch vụ bắt buộc nào DEGRADED/DISCONNECTED, giữ nguyên bản 3.1.0-beta.1.',
    troubleshootEn: 'If any mandatory service is DEGRADED/DISCONNECTED, hold at 3.1.0-beta.1.',
    securityNoteVi: 'Không bao giờ tự động bật cờ thanh toán hoặc thương mại hóa.',
    securityNoteEn: 'Never automatically enable real payment or commercial flags.',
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
  last30d?: {
    newAccounts30d: number;
    approvedOwners: number;
    inquiries30d: number;
    appointments30d: number;
    supportTickets30d: number;
    emailFailed30d: number;
    authFailed30d: number;
    uploadFailed30d: number;
    systemErrors30d: number;
  } | null;
  error?: string;
}

export interface SoftLaunchConfig {
  id: 'global';
  soft_launch_enabled: boolean;
  allow_public_registration: boolean;
  allow_verified_owners: boolean;
  allow_real_listings: boolean;
  allow_inquiries: boolean;
  allow_appointments: boolean;
  allow_support: boolean;
  notes: string;
  updated_at?: string;
}

export async function fetchSoftLaunchConfig(): Promise<{
  ok: boolean;
  config: SoftLaunchConfig | null;
  error?: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, config: null, error: 'Supabase not configured' };
  const { data, error } = await supabase
    .from('platform_soft_launch_config')
    .select(
      'id, soft_launch_enabled, allow_public_registration, allow_verified_owners, allow_real_listings, allow_inquiries, allow_appointments, allow_support, notes, updated_at'
    )
    .eq('id', 'global')
    .maybeSingle();
  if (error) return { ok: false, config: null, error: error.message };
  return { ok: true, config: (data as SoftLaunchConfig) || null };
}

export async function updateSoftLaunchConfig(
  patch: Partial<Omit<SoftLaunchConfig, 'id' | 'updated_at'>>
): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, error: 'Supabase not configured' };
  const { error } = await supabase
    .from('platform_soft_launch_config')
    .update({
      soft_launch_enabled: patch.soft_launch_enabled,
      allow_public_registration: patch.allow_public_registration,
      allow_verified_owners: patch.allow_verified_owners,
      allow_real_listings: patch.allow_real_listings,
      allow_inquiries: patch.allow_inquiries,
      allow_appointments: patch.allow_appointments,
      allow_support: patch.allow_support,
      notes: typeof patch.notes === 'string' ? patch.notes.slice(0, 1000) : undefined,
    })
    .eq('id', 'global');
  if (error) return { ok: false, error: error.message };
  return { ok: true };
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
      error: error?.message || 'Unable to load operations snapshot (ensure SQL 020–021 are applied).',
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

export async function sendSuperAdminTestEmail(params: {
  recipientEmail: string;
  templateKey: string;
  lang: string;
}): Promise<{ ok: boolean; status?: string; messageId?: string | null; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, error: 'Supabase not configured' };
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) return { ok: false, error: 'Vui lòng đăng nhập Super Admin trước khi gửi thử.' };

  try {
    const res = await fetch('/api/email/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'Idempotency-Key': `test-${Date.now()}`,
      },
      body: JSON.stringify({
        to: params.recipientEmail,
        templateKey: params.templateKey,
        lang: params.lang,
        isTestEmail: true,
        variables: {
          recipientName: 'Super Admin',
          referenceCode: `TEST-${String(Date.now()).slice(-6)}`,
          actionUrl: 'https://nestra.asia/admin',
          note: 'Email kiểm thử cấu hình Resend từ Operations Center.',
        },
      }),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      status?: string;
      messageId?: string | null;
      error?: string;
    };
    if (!res.ok || !payload.ok) {
      return { ok: false, status: payload.status, error: payload.error || `HTTP ${res.status}` };
    }
    return { ok: true, status: payload.status || 'SENT', messageId: payload.messageId ?? null };
  } catch {
    return { ok: false, error: 'Không thể kết nối endpoint /api/email/send.' };
  }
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

export interface SupportTicketAdminRow {
  id: string;
  user_id: string;
  category: string;
  subject: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  assigned_to: string | null;
  sla_due_at: string | null;
  satisfaction_rating: number | null;
  created_at: string;
}

export async function fetchAdminSupportTickets(): Promise<{
  ok: boolean;
  rows: SupportTicketAdminRow[];
  error?: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, rows: [], error: 'Supabase not configured' };
  const { data, error } = await supabase
    .from('support_tickets')
    .select('id, user_id, category, subject, status, priority, assigned_to, sla_due_at, satisfaction_rating, created_at')
    .order('created_at', { ascending: false })
    .limit(25);
  if (error) return { ok: false, rows: [], error: error.message };
  return { ok: true, rows: (data || []) as SupportTicketAdminRow[] };
}

export async function adminUpdateSupportTicketRpc(params: {
  ticketId: string;
  status?: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  note?: string;
  isInternal?: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, error: 'Supabase not configured' };
  const { error } = await supabase.rpc('nestra_admin_update_support_ticket', {
    p_ticket_id: params.ticketId,
    p_status: params.status ?? null,
    p_priority: params.priority ?? null,
    p_assigned_to: null,
    p_sla_due_at: null,
    p_note: params.note?.trim() || null,
    p_is_internal: params.isInternal ?? true,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
