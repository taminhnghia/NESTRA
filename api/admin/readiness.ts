/**
 * GET /api/admin/readiness
 * Non-secret 15-service Production Readiness probe for NESTRA OFFICIAL.
 * - ZERO secret values returned
 * - ZERO simulated connections (only reports CONNECTED when verified live or explicitly present)
 * - In DEMO mode, strictly isolates and reports external production services as disabled/not configured.
 */

export type ReadinessServiceStatus =
  | 'CONNECTED'
  | 'DISCONNECTED'
  | 'NOT_CONFIGURED'
  | 'VERIFICATION_REQUIRED'
  | 'DEGRADED';

export interface ReadinessServiceItem {
  id: string;
  labelVi: string;
  labelEn: string;
  status: ReadinessServiceStatus;
  checkedAt: string;
  detailVi: string;
  detailEn: string;
  instructionsVi: string;
  instructionsEn: string;
  requiredEnvVars: string[];
}

interface ApiReq {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
}

interface ApiRes {
  status(code: number): ApiRes;
  json(payload: unknown): void;
  setHeader?(name: string, value: string): void;
}

const BUILD_VERSION = '3.1.0-beta.1';

function readEnv(key: string): string {
  return (process.env[key] || '').trim();
}

function readHeader(headers: ApiReq['headers'], name: string): string {
  if (!headers) return '';
  const val = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(val)) return (val[0] || '').trim();
  return typeof val === 'string' ? val.trim() : '';
}

function isValidSupabaseOrigin(rawUrl: string): boolean {
  if (!rawUrl) return false;
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function verifyActiveAdminBearer(
  baseUrl: string,
  publishableKey: string,
  secretKey: string,
  authHeader: string
): Promise<boolean> {
  if (!authHeader.toLowerCase().startsWith('bearer ') || !baseUrl || !secretKey) return false;
  const token = authHeader.slice(7).trim();
  if (!token) return false;
  try {
    const userRes = await fetch(`${baseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: { apikey: publishableKey || secretKey, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(4000),
    });
    if (!userRes.ok) return false;
    const user = (await userRes.json().catch(() => ({}))) as { id?: string };
    if (!user.id) return false;
    const profRes = await fetch(
      `${baseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=platform_role,role_approved,account_status&limit=1`,
      {
        method: 'GET',
        headers: { apikey: secretKey, Authorization: `Bearer ${secretKey}` },
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!profRes.ok) return false;
    const rows = (await profRes.json().catch(() => [])) as Array<{
      platform_role?: string;
      role_approved?: boolean;
      account_status?: string;
    }>;
    const p = rows[0];
    return Boolean(
      p &&
        p.account_status !== 'SUSPENDED' &&
        p.role_approved === true &&
        (p.platform_role === 'admin' || p.platform_role === 'super_admin')
    );
  } catch {
    return false;
  }
}

function resolveProfile(): 'DEMO' | 'OFFICIAL' | 'INVALID' {
  const s = readEnv('DEPLOYMENT_PROFILE').toUpperCase();
  const v = readEnv('VITE_DEPLOYMENT_PROFILE').toUpperCase();
  const d = readEnv('VITE_DATA_MODE').toUpperCase();
  if (s && v && s !== v) return 'INVALID';
  const raw = s || v;
  if (raw === 'DEMO' || raw === 'OFFICIAL') return raw;
  if (raw && raw !== 'DEMO' && raw !== 'OFFICIAL') return 'INVALID';
  return d === 'DEMO_LOCAL' ? 'DEMO' : 'OFFICIAL';
}

async function probeSupabaseRest(
  baseUrl: string,
  secretKey: string,
  path: string
): Promise<'OK' | 'MISSING_TABLE' | 'DENIED' | 'FAILED'> {
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method: 'GET',
      headers: {
        apikey: secretKey,
        Authorization: `Bearer ${secretKey}`,
        Prefer: 'count=exact',
      },
      signal: AbortSignal.timeout(4500),
    });
    if (res.ok) return 'OK';
    if (res.status === 404) return 'MISSING_TABLE';
    if (res.status === 401 || res.status === 403) return 'DENIED';
    return 'FAILED';
  } catch {
    return 'FAILED';
  }
}

async function probeSupabaseAuthHealth(baseUrl: string, apiKey: string): Promise<'OK' | 'FAILED'> {
  try {
    const res = await fetch(`${baseUrl}/auth/v1/health`, {
      method: 'GET',
      headers: apiKey ? { apikey: apiKey } : undefined,
      signal: AbortSignal.timeout(4500),
    });
    return res.ok ? 'OK' : 'FAILED';
  } catch {
    return 'FAILED';
  }
}

export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  res.setHeader?.('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.status(405).json({
      service: 'NESTRA',
      status: 'METHOD_NOT_ALLOWED',
      error: 'Method Not Allowed. Use GET.',
    });
    return;
  }

  const checkedAt = new Date().toISOString();
  const profile = resolveProfile();
  const isDemo = profile === 'DEMO';

  const supabaseUrl = (readEnv('SUPABASE_URL') || readEnv('VITE_SUPABASE_URL')).replace(/\/+$/, '');
  const publishableKey = readEnv('VITE_SUPABASE_PUBLISHABLE_KEY');
  const secretKey = readEnv('SUPABASE_SECRET_KEY');
  const googleClientId = readEnv('VITE_GOOGLE_CLIENT_ID');
  const resendApiKey = readEnv('RESEND_API_KEY');
  const resendFrom = readEnv('RESEND_FROM_EMAIL');
  const payosClientId = readEnv('PAYOS_CLIENT_ID');
  const payosApiKey = readEnv('PAYOS_API_KEY');
  const payosChecksum = readEnv('PAYOS_CHECKSUM_KEY');
  const paymentMode = (readEnv('PAYMENT_MODE') || 'DISABLED').toUpperCase();
  const webhookVerifiedAt = readEnv('PAYOS_WEBHOOK_VERIFIED_AT');
  const appUrl = readEnv('APP_URL') || readEnv('APP_BASE_URL') || '';

  const validSupabaseUrl = isValidSupabaseOrigin(supabaseUrl);
  const authHeader = readHeader(req.headers, 'authorization');
  const hasLiveCreds = !isDemo && profile === 'OFFICIAL' && validSupabaseUrl && Boolean(secretKey);
  const callerAuthorizedForLiveProbe = hasLiveCreds
    ? await verifyActiveAdminBearer(supabaseUrl, publishableKey, secretKey, authHeader)
    : false;

  const canProbeDb = hasLiveCreds && callerAuthorizedForLiveProbe;
  const canProbeAuth = !isDemo && profile === 'OFFICIAL' && validSupabaseUrl && Boolean(publishableKey || secretKey) && (!secretKey || callerAuthorizedForLiveProbe);

  let dbStatus: ReadinessServiceStatus = isDemo
    ? 'NOT_CONFIGURED'
    : !validSupabaseUrl || !secretKey
    ? 'NOT_CONFIGURED'
    : !callerAuthorizedForLiveProbe
    ? 'VERIFICATION_REQUIRED'
    : 'DISCONNECTED';
  let migrationStatus: ReadinessServiceStatus = isDemo ? 'NOT_CONFIGURED' : 'VERIFICATION_REQUIRED';
  let rlsStatus: ReadinessServiceStatus = isDemo ? 'NOT_CONFIGURED' : 'VERIFICATION_REQUIRED';
  let authStatus: ReadinessServiceStatus = isDemo
    ? 'NOT_CONFIGURED'
    : !validSupabaseUrl || (!publishableKey && !secretKey)
    ? 'NOT_CONFIGURED'
    : secretKey && !callerAuthorizedForLiveProbe
    ? 'VERIFICATION_REQUIRED'
    : 'DISCONNECTED';
  let storageStatus: ReadinessServiceStatus = isDemo ? 'NOT_CONFIGURED' : 'VERIFICATION_REQUIRED';

  const missingMigrations: string[] = [];

  if (canProbeAuth) {
    const authProbe = await probeSupabaseAuthHealth(supabaseUrl, publishableKey || secretKey);
    authStatus = authProbe === 'OK' ? 'CONNECTED' : 'DISCONNECTED';
  }

  if (canProbeDb) {
    const [profilesProbe, roleAppsProbe, paymentProbe, opsProbe] = await Promise.all([
      probeSupabaseRest(supabaseUrl, secretKey, '/rest/v1/profiles?select=id&limit=1'),
      probeSupabaseRest(supabaseUrl, secretKey, '/rest/v1/role_applications?select=id&limit=1'),
      probeSupabaseRest(supabaseUrl, secretKey, '/rest/v1/payment_orders?select=id&limit=1'),
      probeSupabaseRest(supabaseUrl, secretKey, '/rest/v1/email_delivery_logs?select=id&limit=1'),
    ]);

    if (profilesProbe === 'OK') {
      dbStatus = 'CONNECTED';
      rlsStatus = 'VERIFICATION_REQUIRED';
    } else if (profilesProbe === 'DENIED') {
      dbStatus = 'DEGRADED';
      rlsStatus = 'VERIFICATION_REQUIRED';
    } else {
      dbStatus = profilesProbe === 'MISSING_TABLE' ? 'DEGRADED' : 'DISCONNECTED';
    }

    if (profilesProbe === 'MISSING_TABLE') missingMigrations.push('001');
    if (paymentProbe === 'MISSING_TABLE') missingMigrations.push('010');
    if (roleAppsProbe === 'MISSING_TABLE') missingMigrations.push('018');
    if (opsProbe === 'MISSING_TABLE') missingMigrations.push('020');

    migrationStatus =
      profilesProbe === 'OK' && roleAppsProbe === 'OK' && paymentProbe === 'OK' && opsProbe === 'OK'
        ? 'CONNECTED'
        : missingMigrations.length > 0
        ? 'DEGRADED'
        : 'VERIFICATION_REQUIRED';

    const storageProbe = await probeSupabaseRest(supabaseUrl, secretKey, '/storage/v1/bucket');
    storageStatus =
      storageProbe === 'OK'
        ? 'CONNECTED'
        : storageProbe === 'FAILED'
        ? 'DISCONNECTED'
        : 'VERIFICATION_REQUIRED';
  }

  const hasPayosKeys = Boolean(payosClientId && payosApiKey && payosChecksum);
  const payosStatus: ReadinessServiceStatus = isDemo
    ? 'NOT_CONFIGURED'
    : !hasPayosKeys
    ? 'NOT_CONFIGURED'
    : paymentMode === 'DISABLED'
    ? 'VERIFICATION_REQUIRED'
    : 'CONNECTED';

  const webhookStatus: ReadinessServiceStatus = isDemo
    ? 'NOT_CONFIGURED'
    : !hasPayosKeys
    ? 'NOT_CONFIGURED'
    : webhookVerifiedAt
    ? 'VERIFICATION_REQUIRED'
    : 'VERIFICATION_REQUIRED';

  const emailStatus: ReadinessServiceStatus = isDemo
    ? 'NOT_CONFIGURED'
    : resendApiKey && resendFrom
    ? 'VERIFICATION_REQUIRED'
    : 'NOT_CONFIGURED';

  const oauthStatus: ReadinessServiceStatus = isDemo
    ? 'NOT_CONFIGURED'
    : googleClientId
    ? 'VERIFICATION_REQUIRED'
    : 'NOT_CONFIGURED';

  const isHttpsDomain = appUrl.startsWith('https://');
  const domainStatus: ReadinessServiceStatus = isHttpsDomain ? 'VERIFICATION_REQUIRED' : 'NOT_CONFIGURED';

  const services: ReadinessServiceItem[] = [
    {
      id: 'database_connectivity',
      labelVi: 'Kết nối cơ sở dữ liệu (Supabase PostgreSQL)',
      labelEn: 'Database Connectivity (Supabase PostgreSQL)',
      status: dbStatus,
      checkedAt,
      detailVi: isDemo
        ? 'Tắt có chủ đích trong chế độ DEMO_LOCAL.'
        : dbStatus === 'CONNECTED'
        ? 'Đã xác minh kết nối REST trực tiếp tới bảng profiles.'
        : 'Chưa kết nối hoặc thiếu SUPABASE_SECRET_KEY / VITE_SUPABASE_URL.',
      detailEn: isDemo
        ? 'Intentionally disabled in DEMO_LOCAL mode.'
        : dbStatus === 'CONNECTED'
        ? 'Verified live REST reachability to profiles table.'
        : 'Disconnected or missing SUPABASE_SECRET_KEY / VITE_SUPABASE_URL.',
      instructionsVi: 'Thiết lập VITE_SUPABASE_URL và SUPABASE_SECRET_KEY trên Vercel Environment Variables.',
      instructionsEn: 'Configure VITE_SUPABASE_URL and SUPABASE_SECRET_KEY in Vercel Environment Variables.',
      requiredEnvVars: ['VITE_SUPABASE_URL', 'SUPABASE_SECRET_KEY'],
    },
    {
      id: 'database_migrations',
      labelVi: 'Trạng thái Migrations (001–020)',
      labelEn: 'Database Migration Status (001–020)',
      status: migrationStatus,
      checkedAt,
      detailVi:
        missingMigrations.length > 0
          ? `Thiếu nhóm bảng migration: ${missingMigrations.join(', ')}.`
          : migrationStatus === 'CONNECTED'
          ? 'Đã xác minh sự hiện diện của các bảng cốt lõi 001, 010, 018, 020.'
          : 'Cần xác minh SQL 001–020 trong Supabase SQL Editor.',
      detailEn:
        missingMigrations.length > 0
          ? `Missing table groups from migrations: ${missingMigrations.join(', ')}.`
          : migrationStatus === 'CONNECTED'
          ? 'Core tables from 001, 010, 018, 020 detected.'
          : 'Verify SQL migrations 001–020 in Supabase SQL Editor.',
      instructionsVi: 'Chạy lần lượt các tệp supabase/migrations/001 -> 020 (chỉ bổ sung, không reset dữ liệu).',
      instructionsEn: 'Execute supabase/migrations/001 -> 020 sequentially (additive only, never reset DB).',
      requiredEnvVars: ['SUPABASE_SECRET_KEY'],
    },
    {
      id: 'supabase_auth',
      labelVi: 'Supabase Authentication',
      labelEn: 'Supabase Authentication',
      status: authStatus,
      checkedAt,
      detailVi:
        authStatus === 'CONNECTED'
          ? 'Đã phản hồi /auth/v1/health thành công.'
          : isDemo
          ? 'Chế độ DEMO chỉ dùng tài khoản mẫu cục bộ.'
          : 'Chưa xác minh hoặc thiếu biến Supabase Auth.',
      detailEn:
        authStatus === 'CONNECTED'
          ? '/auth/v1/health responded OK.'
          : isDemo
          ? 'DEMO mode uses local fixtures only.'
          : 'Unverified or missing Supabase Auth configuration.',
      instructionsVi: 'Thiết lập Site URL (https://nestra.asia) và Redirect URLs (/auth/callback, /auth/reset-password) trong Supabase Auth.',
      instructionsEn: 'Configure Site URL (https://nestra.asia) and Redirect URLs in Supabase Auth settings.',
      requiredEnvVars: ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY'],
    },
    {
      id: 'row_level_security',
      labelVi: 'Bảo mật Row Level Security (RLS)',
      labelEn: 'Row Level Security (RLS)',
      status: rlsStatus,
      checkedAt,
      detailVi: isDemo
        ? 'Không áp dụng trên DEMO_LOCAL.'
        : 'Chính sách RLS đã khai báo trong SQL 011/016/018/019/020; cần chạy kiểm thử phân quyền thực tế trên DB thật.',
      detailEn: isDemo
        ? 'Not applicable in DEMO_LOCAL.'
        : 'RLS policies are defined in SQL 011/016/018/019/020; requires live role-isolation UAT.',
      instructionsVi: 'Kiểm tra truy cập chéo tenant, chặn tài khoản SUSPENDED và chặn tự nâng quyền admin trên Supabase.',
      instructionsEn: 'Verify cross-tenant isolation, SUSPENDED blocks, and self-approval denial on live Supabase.',
      requiredEnvVars: [],
    },
    {
      id: 'storage_connectivity',
      labelVi: 'Lưu trữ tệp (Supabase Storage)',
      labelEn: 'Storage Connectivity (Supabase Storage)',
      status: storageStatus,
      checkedAt,
      detailVi:
        storageStatus === 'CONNECTED'
          ? 'Đã xác minh Storage API hoạt động.'
          : isDemo
          ? 'DEMO chỉ nén và xem trước cục bộ.'
          : 'Cần chạy SQL 009 để tạo 5 bucket ảnh công khai và private-documents.',
      detailEn:
        storageStatus === 'CONNECTED'
          ? 'Storage API responded OK.'
          : isDemo
          ? 'DEMO uses local compressed previews only.'
          : 'Run SQL 009 to provision image buckets and private-documents.',
      instructionsVi: 'Chạy supabase/migrations/009_storage_policies.sql và thử tải ảnh thật.',
      instructionsEn: 'Apply supabase/migrations/009_storage_policies.sql and run a live upload smoke test.',
      requiredEnvVars: ['VITE_SUPABASE_URL', 'SUPABASE_SECRET_KEY'],
    },
    {
      id: 'email_delivery',
      labelVi: 'Gửi email giao dịch (Resend SMTP / API)',
      labelEn: 'Email Delivery (Resend SMTP / API)',
      status: emailStatus,
      checkedAt,
      detailVi: isDemo
        ? 'Tắt tuyệt đối trong DEMO.'
        : resendApiKey && resendFrom
        ? 'Đã có biến cấu hình Resend trên server; cần kiểm thử gửi email thật.'
        : 'Thiếu RESEND_API_KEY hoặc RESEND_FROM_EMAIL.',
      detailEn: isDemo
        ? 'Strictly disabled in DEMO.'
        : resendApiKey && resendFrom
        ? 'Resend env vars present; live send verification required.'
        : 'Missing RESEND_API_KEY or RESEND_FROM_EMAIL.',
      instructionsVi: 'Xác minh domain gửi trên Resend (SPF/DKIM/DMARC), nhập RESEND_API_KEY và cấu hình SMTP trong Supabase Auth.',
      instructionsEn: 'Verify sending domain on Resend (SPF/DKIM/DMARC), set RESEND_API_KEY, and configure Supabase SMTP.',
      requiredEnvVars: ['RESEND_API_KEY', 'RESEND_FROM_EMAIL'],
    },
    {
      id: 'google_oauth',
      labelVi: 'Đăng nhập Google OAuth PKCE & One Tap',
      labelEn: 'Google OAuth PKCE & One Tap',
      status: oauthStatus,
      checkedAt,
      detailVi: isDemo
        ? 'Tắt tuyệt đối trong DEMO.'
        : googleClientId
        ? 'Đã cấu hình VITE_GOOGLE_CLIENT_ID; cần kiểm thử đăng nhập thật trên https://nestra.asia.'
        : 'Chưa cấu hình VITE_GOOGLE_CLIENT_ID (vẫn có thể dùng PKCE qua Supabase nếu đã bật Provider).',
      detailEn: isDemo
        ? 'Strictly disabled in DEMO.'
        : googleClientId
        ? 'VITE_GOOGLE_CLIENT_ID is present; live login check required.'
        : 'VITE_GOOGLE_CLIENT_ID missing (PKCE works if enabled in Supabase Provider).',
      instructionsVi: 'Tạo OAuth Web Client trên Google Cloud Console, bật Google Provider trong Supabase và thêm Authorized Origins.',
      instructionsEn: 'Create a Google Web OAuth Client, enable Google Provider in Supabase, and register Authorized Origins.',
      requiredEnvVars: ['VITE_GOOGLE_CLIENT_ID'],
    },
    {
      id: 'payment_gateway',
      labelVi: 'Cổng thanh toán (payOS)',
      labelEn: 'Payment Gateway (payOS)',
      status: payosStatus,
      checkedAt,
      detailVi: isDemo
        ? 'Tắt tuyệt đối trong DEMO.'
        : !hasPayosKeys
        ? 'Chưa cấu hình bộ khóa payOS (an toàn mặc định).'
        : `PAYMENT_MODE=${paymentMode} — đang khóa kích hoạt thật chờ xác nhận chủ dự án.`,
      detailEn: isDemo
        ? 'Strictly disabled in DEMO.'
        : !hasPayosKeys
        ? 'payOS keys not configured (safe default).'
        : `PAYMENT_MODE=${paymentMode} — live payment locked pending owner approval.`,
      instructionsVi: 'Hoàn tất 6 bước xác minh payOS Sandbox và giữ PAYMENT_MODE=DISABLED cho tới khi nghiệm thu.',
      instructionsEn: 'Complete 6-stage payOS Sandbox verification and keep PAYMENT_MODE=DISABLED until approved.',
      requiredEnvVars: ['PAYOS_CLIENT_ID', 'PAYOS_API_KEY', 'PAYOS_CHECKSUM_KEY', 'PAYMENT_MODE'],
    },
    {
      id: 'webhook_connectivity',
      labelVi: 'Kết nối Webhook payOS',
      labelEn: 'Webhook Connectivity (payOS)',
      status: webhookStatus,
      checkedAt,
      detailVi: isDemo
        ? 'Tắt tuyệt đối trong DEMO.'
        : 'Endpoint /api/payment/webhook đã xác thực HMAC timing-safe; cần xác nhận trực tiếp từ bảng điều khiển payOS.',
      detailEn: isDemo
        ? 'Strictly disabled in DEMO.'
        : '/api/payment/webhook enforces timing-safe HMAC; requires live payOS dashboard verification.',
      instructionsVi: 'Đăng ký URL https://nestra.asia/api/payment/webhook trên payOS và lưu mốc PAYOS_WEBHOOK_VERIFIED_AT.',
      instructionsEn: 'Register https://nestra.asia/api/payment/webhook in payOS and record PAYOS_WEBHOOK_VERIFIED_AT.',
      requiredEnvVars: ['PAYOS_CHECKSUM_KEY', 'PAYOS_WEBHOOK_VERIFIED_AT'],
    },
    {
      id: 'domain_configuration',
      labelVi: 'Cấu hình tên miền (nestra.asia / demo.nestra.asia)',
      labelEn: 'Domain Configuration (nestra.asia / demo.nestra.asia)',
      status: domainStatus,
      checkedAt,
      detailVi: isHttpsDomain
        ? 'Đã cấu hình APP_URL HTTPS; cần xác minh DNS trực tiếp bên ngoài.'
        : 'Thiếu APP_URL/APP_BASE_URL HTTPS.',
      detailEn: isHttpsDomain
        ? 'HTTPS APP_URL is set; verify DNS resolution externally.'
        : 'Missing HTTPS APP_URL/APP_BASE_URL.',
      instructionsVi: 'Trỏ DNS hai Vercel Project riêng: root / -> nestra.asia và /demo -> demo.nestra.asia.',
      instructionsEn: 'Attach DNS across two separate Vercel projects: root / -> nestra.asia and /demo -> demo.nestra.asia.',
      requiredEnvVars: ['APP_URL', 'APP_BASE_URL'],
    },
    {
      id: 'ssl_tls',
      labelVi: 'Chứng chỉ SSL / TLS',
      labelEn: 'SSL / TLS Certificates',
      status: isHttpsDomain ? 'VERIFICATION_REQUIRED' : 'NOT_CONFIGURED',
      checkedAt,
      detailVi: 'Cần xác nhận chứng chỉ HTTPS hợp lệ trên trình duyệt cho cả nestra.asia và demo.nestra.asia.',
      detailEn: 'Confirm valid HTTPS certificates on both nestra.asia and demo.nestra.asia.',
      instructionsVi: 'Kiểm tra trạng thái Valid Configuration trong Vercel Domains.',
      instructionsEn: 'Verify Valid Configuration in Vercel Domains.',
      requiredEnvVars: [],
    },
    {
      id: 'application_health',
      labelVi: 'Sức khỏe ứng dụng (/api/health)',
      labelEn: 'Application Health (/api/health)',
      status: profile === 'INVALID' ? 'DEGRADED' : 'CONNECTED',
      checkedAt,
      detailVi: `Phiên bản v${BUILD_VERSION} · Profile=${profile}.`,
      detailEn: `Version v${BUILD_VERSION} · Profile=${profile}.`,
      instructionsVi: 'Đảm bảo DEPLOYMENT_PROFILE và VITE_DEPLOYMENT_PROFILE đồng bộ.',
      instructionsEn: 'Ensure DEPLOYMENT_PROFILE and VITE_DEPLOYMENT_PROFILE match.',
      requiredEnvVars: ['DEPLOYMENT_PROFILE', 'VITE_DEPLOYMENT_PROFILE'],
    },
    {
      id: 'background_jobs',
      labelVi: 'Tác vụ nền (Cron / Hàng đợi)',
      labelEn: 'Background Jobs (Cron / Queues)',
      status: 'NOT_CONFIGURED',
      checkedAt,
      detailVi: 'Chưa cấu hình Vercel Cron hoặc worker gửi lại email/đối soát tự động.',
      detailEn: 'No Vercel Cron or background worker is configured yet.',
      instructionsVi: 'Thiết lập Vercel Cron hoặc hàng đợi bên ngoài khi mở rộng quy mô thương mại.',
      instructionsEn: 'Add Vercel Cron or external queue workers prior to commercial scale.',
      requiredEnvVars: [],
    },
    {
      id: 'monitoring',
      labelVi: 'Giám sát lỗi & Cảnh báo vận hành',
      labelEn: 'Monitoring & Error Alerting',
      status: readEnv('SENTRY_DSN') ? 'VERIFICATION_REQUIRED' : 'NOT_CONFIGURED',
      checkedAt,
      detailVi: readEnv('SENTRY_DSN')
        ? 'Đã khai báo SENTRY_DSN trên server; cần xác minh gửi sự kiện thử nghiệm.'
        : 'Chưa kết nối công cụ giám sát lỗi tập trung (Sentry/Datadog/Vercel Log Drain).',
      detailEn: readEnv('SENTRY_DSN')
        ? 'SENTRY_DSN is set on server; verify test event delivery.'
        : 'Centralized error monitoring (Sentry/Datadog/Vercel Log Drain) is not connected.',
      instructionsVi: 'Bật Vercel Runtime Logs & Log Drains hoặc kết nối SENTRY_DSN server-side.',
      instructionsEn: 'Enable Vercel Runtime Logs/Log Drains or attach server-side SENTRY_DSN.',
      requiredEnvVars: ['SENTRY_DSN'],
    },
    {
      id: 'backup_readiness',
      labelVi: 'Sao lưu & Khôi phục thảm họa (PITR)',
      labelEn: 'Backup & Disaster Recovery Readiness',
      status: 'VERIFICATION_REQUIRED',
      checkedAt,
      detailVi: 'Đã có tài liệu BACKUP_AND_RECOVERY.md; cần xác minh lịch backup tự động trên Supabase Dashboard.',
      detailEn: 'BACKUP_AND_RECOVERY.md is ready; verify automated backup schedule on Supabase Dashboard.',
      instructionsVi: 'Bật Daily Backups / PITR trên Supabase và thử khôi phục định kỳ vào project staging.',
      instructionsEn: 'Enable Daily Backups / PITR in Supabase and run periodic restore drills.',
      requiredEnvVars: [],
    },
  ];

  const counts = {
    connected: services.filter((s) => s.status === 'CONNECTED').length,
    verificationRequired: services.filter((s) => s.status === 'VERIFICATION_REQUIRED').length,
    notConfigured: services.filter((s) => s.status === 'NOT_CONFIGURED').length,
    degraded: services.filter((s) => s.status === 'DEGRADED').length,
    disconnected: services.filter((s) => s.status === 'DISCONNECTED').length,
  };

  res.status(200).json({
    service: 'NESTRA',
    buildVersion: BUILD_VERSION,
    deploymentProfile: profile,
    checkedAt,
    counts,
    services,
  });
}
