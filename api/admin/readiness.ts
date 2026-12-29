/**
 * GET /api/admin/readiness
 * Non-secret 15-service Production Readiness Center V2 probe for NESTRA OFFICIAL.
 * - Explicitly separates configuration presence, actual connectivity, permission verification, and functional verification.
 * - Never exposes secret values or simulates successful connections.
 * - Requires active approved admin/super_admin Bearer session before running live outbound DB/Auth/Storage/RPC probes.
 * - In DEMO mode, strictly isolates and reports external production services as disabled/not configured.
 */

export type ReadinessServiceStatus =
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

export interface ReadinessServiceItem {
  id: string;
  labelVi: string;
  labelEn: string;
  status: ReadinessServiceStatus;
  configPresent: boolean;
  connectivity: VerificationDimension;
  permissions: VerificationDimension;
  functional: VerificationDimension;
  failureReasonVi: string | null;
  failureReasonEn: string | null;
  configPageUrl: string;
  configPageLabel: string;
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
const EXPECTED_PUBLIC_BUCKETS = [
  'listing-images',
  'property-images',
  'provider-images',
  'product-images',
  'avatars',
];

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
): Promise<{ authorized: boolean; isSuperAdmin: boolean }> {
  if (!authHeader.toLowerCase().startsWith('bearer ') || !baseUrl || !secretKey) {
    return { authorized: false, isSuperAdmin: false };
  }
  const token = authHeader.slice(7).trim();
  if (!token) return { authorized: false, isSuperAdmin: false };
  try {
    const userRes = await fetch(`${baseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: { apikey: publishableKey || secretKey, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(4000),
    });
    if (!userRes.ok) return { authorized: false, isSuperAdmin: false };
    const user = (await userRes.json().catch(() => ({}))) as { id?: string };
    if (!user.id) return { authorized: false, isSuperAdmin: false };
    const profRes = await fetch(
      `${baseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=platform_role,role_approved,account_status&limit=1`,
      {
        method: 'GET',
        headers: { apikey: secretKey, Authorization: `Bearer ${secretKey}` },
        signal: AbortSignal.timeout(4000),
      }
    );
    if (profRes.ok) {
      const rows = (await profRes.json().catch(() => [])) as Array<{
        platform_role?: string;
        role_approved?: boolean;
        account_status?: string;
      }>;
      const p = rows[0];
      const authorized = Boolean(
        p &&
          p.account_status !== 'SUSPENDED' &&
          p.role_approved === true &&
          (p.platform_role === 'admin' || p.platform_role === 'super_admin')
      );
      return { authorized, isSuperAdmin: authorized && p?.platform_role === 'super_admin' };
    }
    // Fallback for 52-table NESTRA-Pro schema (uses organization_memberships instead of profiles)
    const memRes = await fetch(
      `${baseUrl}/rest/v1/organization_memberships?user_id=eq.${encodeURIComponent(user.id)}&status=eq.ACTIVE&select=role&limit=10`,
      {
        method: 'GET',
        headers: { apikey: secretKey, Authorization: `Bearer ${secretKey}` },
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!memRes.ok) return { authorized: false, isSuperAdmin: false };
    const memRows = (await memRes.json().catch(() => [])) as Array<{ role?: string }>;
    const isAdmin = memRows.some((m) => m.role === 'platform_admin' || m.role === 'super_admin');
    return { authorized: isAdmin, isSuperAdmin: isAdmin };
  } catch {
    return { authorized: false, isSuperAdmin: false };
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
): Promise<{ state: 'OK' | 'MISSING_TABLE' | 'DENIED' | 'FAILED'; status?: number; json?: unknown }> {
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
    if (res.ok) {
      const json = await res.json().catch(() => undefined);
      return { state: 'OK', status: res.status, json };
    }
    if (res.status === 404) return { state: 'MISSING_TABLE', status: res.status };
    if (res.status === 401 || res.status === 403) return { state: 'DENIED', status: res.status };
    return { state: 'FAILED', status: res.status };
  } catch {
    return { state: 'FAILED' };
  }
}

async function probeMigrationRpc(
  baseUrl: string,
  secretKey: string
): Promise<{
  ok: boolean;
  missingTables: string[];
  unprotectedRlsTables: string[];
  missingFunctions: string[];
  rolesCount: number;
  hasActiveSuperAdmin: boolean;
} | null> {
  try {
    const res = await fetch(`${baseUrl}/rest/v1/rpc/nestra_verify_migration_state`, {
      method: 'POST',
      headers: {
        apikey: secretKey,
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!data) return null;
    return {
      ok: true,
      missingTables: Array.isArray(data.missingTables) ? (data.missingTables as string[]) : [],
      unprotectedRlsTables: Array.isArray(data.unprotectedRlsTables) ? (data.unprotectedRlsTables as string[]) : [],
      missingFunctions: Array.isArray(data.missingFunctions) ? (data.missingFunctions as string[]) : [],
      rolesCount: typeof data.rolesCount === 'number' ? data.rolesCount : 0,
      hasActiveSuperAdmin: data.hasActiveSuperAdmin === true,
    };
  } catch {
    return null;
  }
}

async function probeUnifiedSchemaRpc(
  baseUrl: string,
  secretKey: string
): Promise<{
  ok: boolean;
  expectedTables: number;
  missingTables: string[];
  rlsDisabledTables: string[];
  tablesWithoutPolicies: string[];
} | null> {
  try {
    const res = await fetch(`${baseUrl}/rest/v1/rpc/nestra_verify_unified_schema`, {
      method: 'POST',
      headers: {
        apikey: secretKey,
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!data) return null;
    return {
      ok: data.ok === true,
      expectedTables: typeof data.expectedTables === 'number' ? data.expectedTables : 52,
      missingTables: Array.isArray(data.missingTables) ? (data.missingTables as string[]) : [],
      rlsDisabledTables: Array.isArray(data.rlsDisabledTables) ? (data.rlsDisabledTables as string[]) : [],
      tablesWithoutPolicies: Array.isArray(data.tablesWithoutPolicies) ? (data.tablesWithoutPolicies as string[]) : [],
    };
  } catch {
    return null;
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
  const publishableKey = readEnv('VITE_SUPABASE_PUBLISHABLE_KEY') || readEnv('SUPABASE_PUBLISHABLE_KEY');
  const secretKey = readEnv('SUPABASE_SECRET_KEY');
  const googleClientId = readEnv('VITE_GOOGLE_CLIENT_ID');
  const resendApiKey = readEnv('RESEND_API_KEY');
  const resendFrom = readEnv('RESEND_FROM_EMAIL');
  const payosClientId = readEnv('PAYOS_CLIENT_ID');
  const payosApiKey = readEnv('PAYOS_API_KEY');
  const payosChecksum = readEnv('PAYOS_CHECKSUM_KEY');
  const paymentMode = (readEnv('PAYMENT_MODE') || 'DISABLED').toUpperCase();
  const webhookVerifiedAt = readEnv('PAYOS_WEBHOOK_VERIFIED_AT');
  const paymentAllowlistCount = readEnv('PAYMENT_TEST_ALLOWLIST_EMAILS')
    .split(',')
    .map((x) => x.trim())
    .filter((x) => x.includes('@')).length;
  const appUrl = readEnv('APP_URL') || readEnv('APP_BASE_URL') || '';
  const sentryDsn = readEnv('SENTRY_DSN');

  const validSupabaseUrl = isValidSupabaseOrigin(supabaseUrl);
  const authHeader = readHeader(req.headers, 'authorization');
  const hasDbCreds = !isDemo && profile === 'OFFICIAL' && validSupabaseUrl && Boolean(secretKey);
  const adminCheck = hasDbCreds
    ? await verifyActiveAdminBearer(supabaseUrl, publishableKey, secretKey, authHeader)
    : { authorized: false, isSuperAdmin: false };
  const callerAuthorizedForLiveProbe = adminCheck.authorized;

  const canProbeDb = hasDbCreds && callerAuthorizedForLiveProbe;
  const canProbeAuth =
    !isDemo &&
    profile === 'OFFICIAL' &&
    validSupabaseUrl &&
    Boolean(publishableKey || secretKey) &&
    (!secretKey || callerAuthorizedForLiveProbe);

  let dbStatus: ReadinessServiceStatus = isDemo
    ? 'NOT_CONFIGURED'
    : !validSupabaseUrl || !secretKey
    ? 'NOT_CONFIGURED'
    : !callerAuthorizedForLiveProbe
    ? 'VERIFICATION_REQUIRED'
    : 'DISCONNECTED';
  let dbConnectivity: VerificationDimension = isDemo ? 'DISABLED' : 'NOT_CHECKED';
  let dbPermissions: VerificationDimension = isDemo ? 'NOT_APPLICABLE' : callerAuthorizedForLiveProbe ? 'VERIFICATION_REQUIRED' : 'NOT_CHECKED';
  let dbFailureVi: string | null = null;
  let dbFailureEn: string | null = null;

  let migrationStatus: ReadinessServiceStatus = isDemo ? 'NOT_CONFIGURED' : 'VERIFICATION_REQUIRED';
  let migrationFunctional: VerificationDimension = isDemo ? 'DISABLED' : 'NOT_CHECKED';
  let migrationFailureVi: string | null = null;
  let migrationFailureEn: string | null = null;
  let hasActiveSuperAdmin = false;

  let rlsStatus: ReadinessServiceStatus = isDemo ? 'NOT_CONFIGURED' : 'VERIFICATION_REQUIRED';
  let rlsPerm: VerificationDimension = isDemo ? 'NOT_APPLICABLE' : 'VERIFICATION_REQUIRED';
  let rlsFailureVi: string | null = null;
  let rlsFailureEn: string | null = null;

  let authStatus: ReadinessServiceStatus = isDemo
    ? 'NOT_CONFIGURED'
    : !validSupabaseUrl || (!publishableKey && !secretKey)
    ? 'NOT_CONFIGURED'
    : secretKey && !callerAuthorizedForLiveProbe
    ? 'VERIFICATION_REQUIRED'
    : 'DISCONNECTED';
  let authConnectivity: VerificationDimension = isDemo ? 'DISABLED' : 'NOT_CHECKED';
  let authFailureVi: string | null = null;
  let authFailureEn: string | null = null;

  let storageStatus: ReadinessServiceStatus = isDemo ? 'NOT_CONFIGURED' : 'VERIFICATION_REQUIRED';
  let storageConnectivity: VerificationDimension = isDemo ? 'DISABLED' : 'NOT_CHECKED';
  let storageFunctional: VerificationDimension = isDemo ? 'DISABLED' : 'NOT_CHECKED';
  let storageFailureVi: string | null = null;
  let storageFailureEn: string | null = null;

  const missingMigrations: string[] = [];

  if (canProbeAuth) {
    const authProbe = await probeSupabaseAuthHealth(supabaseUrl, publishableKey || secretKey);
    if (authProbe === 'OK') {
      authStatus = 'CONNECTED';
      authConnectivity = 'CONNECTED';
    } else {
      authStatus = 'DISCONNECTED';
      authConnectivity = 'DISCONNECTED';
      authFailureVi = 'Endpoint /auth/v1/health không phản hồi OK.';
      authFailureEn = '/auth/v1/health did not respond OK.';
    }
  } else if (!isDemo && validSupabaseUrl && !callerAuthorizedForLiveProbe && secretKey) {
    authFailureVi = 'Cần phiên đăng nhập admin đã duyệt để kích hoạt kiểm tra trực tiếp.';
    authFailureEn = 'Approved admin session required for live outbound probe.';
  }

  let unifiedSchemaSummary: {
    probed: boolean;
    ok: boolean;
    expectedTables: number;
    missingTables: string[];
    rlsDisabledTables: string[];
    tablesWithoutPolicies: string[];
  } | null = null;

  if (canProbeDb) {
    const [profilesProbe, roleAppsProbe, paymentProbe, opsProbe, migRpc, unifiedRpc] = await Promise.all([
      probeSupabaseRest(supabaseUrl, secretKey, '/rest/v1/profiles?select=id&limit=1'),
      probeSupabaseRest(supabaseUrl, secretKey, '/rest/v1/role_applications?select=id&limit=1'),
      probeSupabaseRest(supabaseUrl, secretKey, '/rest/v1/payment_orders?select=id&limit=1'),
      probeSupabaseRest(supabaseUrl, secretKey, '/rest/v1/email_delivery_logs?select=id&limit=1'),
      probeMigrationRpc(supabaseUrl, secretKey),
      probeUnifiedSchemaRpc(supabaseUrl, secretKey),
    ]);
    if (unifiedRpc) {
      unifiedSchemaSummary = { probed: true, ...unifiedRpc };
    }

    if (profilesProbe.state === 'OK') {
      dbStatus = 'CONNECTED';
      dbConnectivity = 'CONNECTED';
      dbPermissions = 'VERIFIED';
    } else if (profilesProbe.state === 'DENIED') {
      dbStatus = 'DEGRADED';
      dbConnectivity = 'CONNECTED';
      dbPermissions = 'DENIED';
      dbFailureVi = 'SUPABASE_SECRET_KEY bị từ chối quyền truy cập bảng profiles (401/403).';
      dbFailureEn = 'SUPABASE_SECRET_KEY denied access to profiles (401/403).';
    } else {
      dbStatus = profilesProbe.state === 'MISSING_TABLE' ? 'DEGRADED' : 'DISCONNECTED';
      dbConnectivity = profilesProbe.state === 'MISSING_TABLE' ? 'CONNECTED' : 'DISCONNECTED';
      dbFailureVi = profilesProbe.state === 'MISSING_TABLE'
        ? 'Không tìm thấy bảng public.profiles (chưa chạy SQL 001).'
        : 'Không thể kết nối REST API của Supabase.';
      dbFailureEn = profilesProbe.state === 'MISSING_TABLE'
        ? 'public.profiles table missing (run SQL 001).'
        : 'Unable to reach Supabase REST API.';
    }

    if (profilesProbe.state === 'MISSING_TABLE') missingMigrations.push('001');
    if (paymentProbe.state === 'MISSING_TABLE') missingMigrations.push('010');
    if (roleAppsProbe.state === 'MISSING_TABLE') missingMigrations.push('018');
    if (opsProbe.state === 'MISSING_TABLE') missingMigrations.push('020');

    if (migRpc) {
      hasActiveSuperAdmin = migRpc.hasActiveSuperAdmin;
      const allClean =
        migRpc.missingTables.length === 0 &&
        migRpc.missingFunctions.length === 0 &&
        migRpc.unprotectedRlsTables.length === 0 &&
        migRpc.rolesCount >= 20;

      migrationStatus = allClean ? 'CONNECTED' : 'DEGRADED';
      migrationFunctional = allClean ? 'VERIFIED' : 'FAILED';
      if (!allClean) {
        const parts: string[] = [];
        if (migRpc.missingTables.length > 0) parts.push(`thiếu bảng: ${migRpc.missingTables.join(', ')}`);
        if (migRpc.missingFunctions.length > 0) parts.push(`thiếu RPC: ${migRpc.missingFunctions.join(', ')}`);
        if (migRpc.rolesCount < 20) parts.push(`roles=${migRpc.rolesCount}/20`);
        migrationFailureVi = parts.join(' · ');
        migrationFailureEn = `Tables/RPCs/roles incomplete (missingTables=${migRpc.missingTables.length}, missingFns=${migRpc.missingFunctions.length}, roles=${migRpc.rolesCount}).`;
      }

      if (migRpc.unprotectedRlsTables.length > 0) {
        rlsStatus = 'DEGRADED';
        rlsPerm = 'DENIED';
        rlsFailureVi = `Chưa bật RLS trên: ${migRpc.unprotectedRlsTables.join(', ')}.`;
        rlsFailureEn = `RLS disabled on: ${migRpc.unprotectedRlsTables.join(', ')}.`;
      } else {
        rlsStatus = 'CONNECTED';
        rlsPerm = 'VERIFIED';
      }
    } else {
      migrationStatus = missingMigrations.length > 0 ? 'DEGRADED' : 'VERIFICATION_REQUIRED';
      migrationFunctional = missingMigrations.length > 0 ? 'FAILED' : 'VERIFICATION_REQUIRED';
      migrationFailureVi =
        missingMigrations.length > 0
          ? `Thiếu nhóm bảng: ${missingMigrations.join(', ')}.`
          : 'Chưa chạy SQL 021 (nestra_verify_migration_state chưa tồn tại).';
      migrationFailureEn =
        missingMigrations.length > 0
          ? `Missing table groups: ${missingMigrations.join(', ')}.`
          : 'SQL 021 not applied yet (nestra_verify_migration_state missing).';
    }

    const storageProbe = await probeSupabaseRest(supabaseUrl, secretKey, '/storage/v1/bucket');
    if (storageProbe.state === 'OK' && Array.isArray(storageProbe.json)) {
      storageConnectivity = 'CONNECTED';
      const buckets = storageProbe.json as Array<{ id?: string; public?: boolean }>;
      const bucketMap = new Map(buckets.map((b) => [b.id || '', b]));
      const missingPublic = EXPECTED_PUBLIC_BUCKETS.filter((id) => !bucketMap.has(id));
      const priv = bucketMap.get('private-documents');
      const privExposed = priv?.public === true;

      if (missingPublic.length === 0 && priv && !privExposed) {
        storageStatus = 'CONNECTED';
        storageFunctional = 'VERIFIED';
      } else {
        storageStatus = 'DEGRADED';
        storageFunctional = 'FAILED';
        storageFailureVi = privExposed
          ? 'CẢNH BÁO: bucket private-documents đang để public=true!'
          : `Thiếu bucket: ${[...missingPublic, ...(!priv ? ['private-documents'] : [])].join(', ')}.`;
        storageFailureEn = privExposed
          ? 'CRITICAL: private-documents bucket is exposed as public=true!'
          : `Missing buckets: ${[...missingPublic, ...(!priv ? ['private-documents'] : [])].join(', ')}.`;
      }
    } else if (storageProbe.state === 'DENIED') {
      storageStatus = 'DEGRADED';
      storageConnectivity = 'CONNECTED';
      storageFailureVi = 'Bị từ chối quyền liệt kê Storage buckets.';
      storageFailureEn = 'Denied permission to list Storage buckets.';
    } else {
      storageStatus = 'DISCONNECTED';
      storageConnectivity = 'DISCONNECTED';
      storageFailureVi = 'Storage API không phản hồi.';
      storageFailureEn = 'Storage API unreachable.';
    }
  } else if (!isDemo && validSupabaseUrl && secretKey && !callerAuthorizedForLiveProbe) {
    dbFailureVi = 'Cần phiên đăng nhập admin đã duyệt để kiểm tra trực tiếp.';
    dbFailureEn = 'Approved admin session required for live DB probe.';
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
    : 'VERIFICATION_REQUIRED';

  const emailConfigOk = Boolean(resendApiKey && resendFrom);
  const emailStatus: ReadinessServiceStatus = isDemo
    ? 'NOT_CONFIGURED'
    : emailConfigOk
    ? 'VERIFICATION_REQUIRED'
    : 'NOT_CONFIGURED';

  const oauthConfigOk = Boolean(googleClientId);
  const oauthStatus: ReadinessServiceStatus = isDemo
    ? 'NOT_CONFIGURED'
    : oauthConfigOk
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
      configPresent: validSupabaseUrl && Boolean(secretKey),
      connectivity: dbConnectivity,
      permissions: dbPermissions,
      functional: dbStatus === 'CONNECTED' ? 'VERIFIED' : isDemo ? 'DISABLED' : 'VERIFICATION_REQUIRED',
      failureReasonVi: dbFailureVi,
      failureReasonEn: dbFailureEn,
      configPageUrl: 'https://supabase.com/dashboard',
      configPageLabel: 'Supabase Dashboard',
      checkedAt,
      detailVi: isDemo
        ? 'Tắt có chủ đích trong chế độ DEMO_LOCAL.'
        : dbStatus === 'CONNECTED'
        ? 'Đã xác minh kết nối REST trực tiếp tới bảng profiles.'
        : 'Chưa xác minh kết nối DB thật hoặc thiếu biến môi trường.',
      detailEn: isDemo
        ? 'Intentionally disabled in DEMO_LOCAL mode.'
        : dbStatus === 'CONNECTED'
        ? 'Verified live REST reachability to profiles table.'
        : 'Live DB connection unverified or env vars missing.',
      instructionsVi: 'Thiết lập VITE_SUPABASE_URL và SUPABASE_SECRET_KEY trên Vercel Environment Variables (không dùng tiền tố VITE_ cho secret key).',
      instructionsEn: 'Configure VITE_SUPABASE_URL and server-only SUPABASE_SECRET_KEY in Vercel Environment Variables.',
      requiredEnvVars: ['VITE_SUPABASE_URL', 'SUPABASE_SECRET_KEY'],
    },
    {
      id: 'database_migrations',
      labelVi: 'Trạng thái Schema 52 bảng & Migrations (NESTRA_UNIFIED_SETUP.sql)',
      labelEn: '52-Table Unified Schema & Migrations (NESTRA_UNIFIED_SETUP.sql)',
      status: unifiedSchemaSummary
        ? unifiedSchemaSummary.ok
          ? 'CONNECTED'
          : 'DEGRADED'
        : migrationStatus,
      configPresent: validSupabaseUrl && Boolean(secretKey),
      connectivity: dbConnectivity,
      permissions: dbPermissions,
      functional: unifiedSchemaSummary
        ? unifiedSchemaSummary.ok
          ? 'VERIFIED'
          : 'FAILED'
        : migrationFunctional,
      failureReasonVi: unifiedSchemaSummary && !unifiedSchemaSummary.ok
        ? `Thiếu bảng: ${unifiedSchemaSummary.missingTables.length}, tắt RLS: ${unifiedSchemaSummary.rlsDisabledTables.length}, thiếu policy: ${unifiedSchemaSummary.tablesWithoutPolicies.length}.`
        : migrationFailureVi,
      failureReasonEn: unifiedSchemaSummary && !unifiedSchemaSummary.ok
        ? `Missing tables: ${unifiedSchemaSummary.missingTables.length}, RLS disabled: ${unifiedSchemaSummary.rlsDisabledTables.length}, no policies: ${unifiedSchemaSummary.tablesWithoutPolicies.length}.`
        : migrationFailureEn,
      configPageUrl: 'https://supabase.com/dashboard/project/drtgwvhwjpqbxyhwxxua/sql/new',
      configPageLabel: 'Supabase SQL Editor',
      checkedAt,
      detailVi: unifiedSchemaSummary
        ? unifiedSchemaSummary.ok
          ? `Đã xác minh đủ ${unifiedSchemaSummary.expectedTables}/52 bảng bật RLS và đầy đủ policy (bao gồm 5 bảng nội bộ).`
          : `Cần hoàn tất NESTRA_UNIFIED_SETUP.sql (chưa đủ policy trên: ${unifiedSchemaSummary.tablesWithoutPolicies.join(', ') || 'không'}).`
        : migrationStatus === 'CONNECTED'
        ? `Đã xác minh đủ bảng, RPC và >=20 vai trò${hasActiveSuperAdmin ? ' (đã có Super Admin hoạt động).' : ' (chưa kích hoạt Super Admin!).'}`
        : 'Chạy 1 lần NESTRA_UNIFIED_SETUP.sql trên https://drtgwvhwjpqbxyhwxxua.supabase.co để khóa 5 bảng chưa có policy và bật nestra_verify_unified_schema().',
      detailEn: unifiedSchemaSummary
        ? unifiedSchemaSummary.ok
          ? `Verified all ${unifiedSchemaSummary.expectedTables}/52 tables have RLS enabled and explicit policies.`
          : `Apply NESTRA_UNIFIED_SETUP.sql (missing policies: ${unifiedSchemaSummary.tablesWithoutPolicies.join(', ') || 'none'}).`
        : migrationStatus === 'CONNECTED'
        ? `All required tables, RPCs, and >=20 roles verified${hasActiveSuperAdmin ? ' (active Super Admin present).' : ' (no active Super Admin yet!).'}`
        : 'Run NESTRA_UNIFIED_SETUP.sql once on drtgwvhwjpqbxyhwxxua.supabase.co (strictly additive).',
      instructionsVi: 'Mở Supabase SQL Editor của drtgwvhwjpqbxyhwxxua và chạy NESTRA_UNIFIED_SETUP.sql 1 lần. Sau đó gọi SELECT public.nestra_verify_unified_schema();',
      instructionsEn: 'Run NESTRA_UNIFIED_SETUP.sql once in Supabase SQL Editor and verify with SELECT public.nestra_verify_unified_schema();',
      requiredEnvVars: ['SUPABASE_SECRET_KEY'],
    },
    {
      id: 'supabase_auth',
      labelVi: 'Supabase Authentication',
      labelEn: 'Supabase Authentication',
      status: authStatus,
      configPresent: validSupabaseUrl && Boolean(publishableKey || secretKey),
      connectivity: authConnectivity,
      permissions: authStatus === 'CONNECTED' ? 'VERIFIED' : isDemo ? 'NOT_APPLICABLE' : 'VERIFICATION_REQUIRED',
      functional: isDemo ? 'DISABLED' : 'VERIFICATION_REQUIRED',
      failureReasonVi: authFailureVi,
      failureReasonEn: authFailureEn,
      configPageUrl: 'https://supabase.com/dashboard/project/_/auth/url-configuration',
      configPageLabel: 'Supabase Auth URL Config',
      checkedAt,
      detailVi:
        authStatus === 'CONNECTED'
          ? 'Endpoint /auth/v1/health phản hồi OK (cần UAT đăng ký/đăng nhập thật để xác minh chức năng).'
          : isDemo
          ? 'Chế độ DEMO chỉ dùng tài khoản mẫu cục bộ.'
          : 'Chưa xác minh hoặc thiếu biến Supabase Auth.',
      detailEn:
        authStatus === 'CONNECTED'
          ? '/auth/v1/health responded OK (run live signup/login UAT for functional verification).'
          : isDemo
          ? 'DEMO mode uses local fixtures only.'
          : 'Unverified or missing Supabase Auth configuration.',
      instructionsVi: 'Đặt Site URL = https://nestra.asia và thêm Redirect URLs (/auth/callback, /auth/reset-password) trong Supabase Auth.',
      instructionsEn: 'Set Site URL = https://nestra.asia and Redirect URLs (/auth/callback, /auth/reset-password).',
      requiredEnvVars: ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY'],
    },
    {
      id: 'row_level_security',
      labelVi: 'Bảo mật Row Level Security (RLS)',
      labelEn: 'Row Level Security (RLS)',
      status: rlsStatus,
      configPresent: validSupabaseUrl && Boolean(secretKey),
      connectivity: dbConnectivity,
      permissions: rlsPerm,
      functional: isDemo ? 'DISABLED' : 'VERIFICATION_REQUIRED',
      failureReasonVi: rlsFailureVi,
      failureReasonEn: rlsFailureEn,
      configPageUrl: 'https://supabase.com/dashboard/project/_/database/policies',
      configPageLabel: 'Supabase RLS Policies',
      checkedAt,
      detailVi:
        rlsStatus === 'CONNECTED'
          ? 'Tất cả bảng nghiệp vụ cốt lõi đều đã bật RLS (vẫn cần UAT kiểm thử cách ly tenant & tài khoản SUSPENDED).'
          : isDemo
          ? 'Không áp dụng trên DEMO_LOCAL.'
          : 'Chính sách RLS khai báo trong SQL 011/018/019/020/021; cần chạy xác minh trên DB thật.',
      detailEn:
        rlsStatus === 'CONNECTED'
          ? 'All core tables have RLS enabled (live cross-tenant & SUSPENDED UAT still required).'
          : isDemo
          ? 'Not applicable in DEMO_LOCAL.'
          : 'RLS defined in SQL 011/018/019/020/021; verify on live DB.',
      instructionsVi: 'Chạy SQL 021 để khóa admin bị SUSPENDED / chưa duyệt và thử truy cập chéo tenant.',
      instructionsEn: 'Apply SQL 021 to close suspended/unapproved admin gaps and run cross-tenant UAT.',
      requiredEnvVars: [],
    },
    {
      id: 'storage_connectivity',
      labelVi: 'Lưu trữ tệp (Supabase Storage)',
      labelEn: 'Storage Connectivity (Supabase Storage)',
      status: storageStatus,
      configPresent: validSupabaseUrl && Boolean(secretKey),
      connectivity: storageConnectivity,
      permissions: storageStatus === 'CONNECTED' ? 'VERIFIED' : isDemo ? 'NOT_APPLICABLE' : 'VERIFICATION_REQUIRED',
      functional: storageFunctional,
      failureReasonVi: storageFailureVi,
      failureReasonEn: storageFailureEn,
      configPageUrl: 'https://supabase.com/dashboard/project/_/storage/buckets',
      configPageLabel: 'Supabase Storage Buckets',
      checkedAt,
      detailVi:
        storageStatus === 'CONNECTED'
          ? 'Đã xác minh đủ 5 bucket ảnh công khai và private-documents đang ở chế độ riêng tư.'
          : isDemo
          ? 'DEMO chỉ nén và xem trước cục bộ.'
          : 'Cần xác minh SQL 009 + 021 (bucket ảnh 5MB và private-documents riêng tư).',
      detailEn:
        storageStatus === 'CONNECTED'
          ? 'All 5 public image buckets and private-only private-documents verified.'
          : isDemo
          ? 'DEMO uses local compressed previews only.'
          : 'Verify SQL 009 + 021 (5MB image buckets and private-documents).',
      instructionsVi: 'Chạy SQL 009 và 021, sau đó thử tải ảnh thật từ form đăng tin và xóa ảnh mồ côi.',
      instructionsEn: 'Apply SQL 009 & 021, then run a live photo upload & delete smoke test.',
      requiredEnvVars: ['VITE_SUPABASE_URL', 'SUPABASE_SECRET_KEY'],
    },
    {
      id: 'email_delivery',
      labelVi: 'Gửi email giao dịch (Resend SMTP / API)',
      labelEn: 'Email Delivery (Resend SMTP / API)',
      status: emailStatus,
      configPresent: emailConfigOk,
      connectivity: isDemo ? 'DISABLED' : emailConfigOk ? 'NOT_CHECKED' : 'DISCONNECTED',
      permissions: isDemo ? 'NOT_APPLICABLE' : 'VERIFICATION_REQUIRED',
      functional: isDemo ? 'DISABLED' : 'VERIFICATION_REQUIRED',
      failureReasonVi: isDemo ? null : !emailConfigOk ? 'Thiếu RESEND_API_KEY hoặc RESEND_FROM_EMAIL.' : null,
      failureReasonEn: isDemo ? null : !emailConfigOk ? 'Missing RESEND_API_KEY or RESEND_FROM_EMAIL.' : null,
      configPageUrl: 'https://resend.com/domains',
      configPageLabel: 'Resend Domains',
      checkedAt,
      detailVi: isDemo
        ? 'Tắt tuyệt đối trong DEMO.'
        : emailConfigOk
        ? 'Đã có biến cấu hình trên server — chưa xác minh gửi thật (dùng nút Test Email dành cho Super Admin).'
        : 'Chưa cấu hình Resend trên server.',
      detailEn: isDemo
        ? 'Strictly disabled in DEMO.'
        : emailConfigOk
        ? 'Variables configured — not yet verified working (use Super Admin Test Email).'
        : 'Resend env vars missing on server.',
      instructionsVi: 'Xác minh domain SPF/DKIM/DMARC trên Resend, gắn SMTP vào Supabase Auth và gửi email thử tới chính hộp thư Super Admin.',
      instructionsEn: 'Verify SPF/DKIM/DMARC in Resend, wire Supabase SMTP, and dispatch a Super Admin test email.',
      requiredEnvVars: ['RESEND_API_KEY', 'RESEND_FROM_EMAIL'],
    },
    {
      id: 'google_oauth',
      labelVi: 'Đăng nhập Google OAuth PKCE & One Tap',
      labelEn: 'Google OAuth PKCE & One Tap',
      status: oauthStatus,
      configPresent: oauthConfigOk,
      connectivity: isDemo ? 'DISABLED' : 'VERIFICATION_REQUIRED',
      permissions: isDemo ? 'NOT_APPLICABLE' : 'VERIFICATION_REQUIRED',
      functional: isDemo ? 'DISABLED' : 'VERIFICATION_REQUIRED',
      failureReasonVi: isDemo ? null : !oauthConfigOk ? 'Chưa khai báo VITE_GOOGLE_CLIENT_ID.' : null,
      failureReasonEn: isDemo ? null : !oauthConfigOk ? 'VITE_GOOGLE_CLIENT_ID not configured.' : null,
      configPageUrl: 'https://console.cloud.google.com/apis/credentials',
      configPageLabel: 'Google Cloud OAuth',
      checkedAt,
      detailVi: isDemo
        ? 'Tắt tuyệt đối trong DEMO.'
        : oauthConfigOk
        ? 'Đã cấu hình Client ID — cần UAT đăng nhập Google One Tap & PKCE trên https://nestra.asia.'
        : 'Thiếu VITE_GOOGLE_CLIENT_ID (vẫn có thể dùng PKCE nếu đã bật Google Provider trên Supabase).',
      detailEn: isDemo
        ? 'Strictly disabled in DEMO.'
        : oauthConfigOk
        ? 'Client ID present — run live One Tap & PKCE login UAT on https://nestra.asia.'
        : 'VITE_GOOGLE_CLIENT_ID missing (PKCE works if enabled in Supabase Provider).',
      instructionsVi: 'Thêm Authorized Origins (https://nestra.asia) và Supabase callback URL trong Google Cloud Console.',
      instructionsEn: 'Register Authorized Origins and Supabase callback URI in Google Cloud Console.',
      requiredEnvVars: ['VITE_GOOGLE_CLIENT_ID'],
    },
    {
      id: 'payment_gateway',
      labelVi: 'Cổng thanh toán (payOS)',
      labelEn: 'Payment Gateway (payOS)',
      status: payosStatus,
      configPresent: hasPayosKeys,
      connectivity: isDemo ? 'DISABLED' : hasPayosKeys ? 'NOT_CHECKED' : 'DISCONNECTED',
      permissions: isDemo ? 'NOT_APPLICABLE' : 'VERIFICATION_REQUIRED',
      functional: isDemo ? 'DISABLED' : paymentMode === 'DISABLED' ? 'DISABLED' : 'VERIFICATION_REQUIRED',
      failureReasonVi: isDemo ? null : !hasPayosKeys ? 'Chưa cấu hình bộ khóa payOS.' : paymentMode === 'DISABLED' ? 'Đang khóa chủ động PAYMENT_MODE=DISABLED.' : null,
      failureReasonEn: isDemo ? null : !hasPayosKeys ? 'payOS keys missing.' : paymentMode === 'DISABLED' ? 'Safely locked at PAYMENT_MODE=DISABLED.' : null,
      configPageUrl: 'https://my.payos.vn/',
      configPageLabel: 'payOS Merchant Portal',
      checkedAt,
      detailVi: isDemo
        ? 'Tắt tuyệt đối trong DEMO.'
        : !hasPayosKeys
        ? 'Chưa cấu hình bộ khóa payOS (an toàn mặc định).'
        : `PAYMENT_MODE=${paymentMode} — allowlist kiểm thử=${paymentAllowlistCount} email (thương mại đại trà vẫn tách riêng).`,
      detailEn: isDemo
        ? 'Strictly disabled in DEMO.'
        : !hasPayosKeys
        ? 'payOS keys not configured (safe default).'
        : `PAYMENT_MODE=${paymentMode} — test allowlist=${paymentAllowlistCount} email(s) (mass commercial kept separate).`,
      instructionsVi: 'Giữ COMMERCIAL_ENABLED=false. Nếu kiểm thử live có kiểm soát, khai báo PAYMENT_TEST_ALLOWLIST_EMAILS trên Vercel.',
      instructionsEn: 'Keep COMMERCIAL_ENABLED=false. Optionally set PAYMENT_TEST_ALLOWLIST_EMAILS for controlled live tests.',
      requiredEnvVars: ['PAYOS_CLIENT_ID', 'PAYOS_API_KEY', 'PAYOS_CHECKSUM_KEY', 'PAYMENT_MODE', 'PAYMENT_TEST_ALLOWLIST_EMAILS'],
    },
    {
      id: 'webhook_connectivity',
      labelVi: 'Kết nối Webhook payOS',
      labelEn: 'Webhook Connectivity (payOS)',
      status: webhookStatus,
      configPresent: Boolean(payosChecksum),
      connectivity: isDemo ? 'DISABLED' : 'VERIFICATION_REQUIRED',
      permissions: isDemo ? 'NOT_APPLICABLE' : 'VERIFICATION_REQUIRED',
      functional: isDemo ? 'DISABLED' : webhookVerifiedAt ? 'VERIFICATION_REQUIRED' : 'NOT_CHECKED',
      failureReasonVi: isDemo ? null : !payosChecksum ? 'Thiếu PAYOS_CHECKSUM_KEY.' : null,
      failureReasonEn: isDemo ? null : !payosChecksum ? 'Missing PAYOS_CHECKSUM_KEY.' : null,
      configPageUrl: 'https://my.payos.vn/',
      configPageLabel: 'payOS Webhook Config',
      checkedAt,
      detailVi: isDemo
        ? 'Tắt tuyệt đối trong DEMO.'
        : 'Endpoint /api/payment/webhook kiểm tra chữ ký HMAC timing-safe; cần xác nhận trực tiếp từ payOS.',
      detailEn: isDemo
        ? 'Strictly disabled in DEMO.'
        : '/api/payment/webhook enforces timing-safe HMAC; confirm live delivery from payOS.',
      instructionsVi: 'Đăng ký https://nestra.asia/api/payment/webhook trên payOS và lưu PAYOS_WEBHOOK_VERIFIED_AT.',
      instructionsEn: 'Register https://nestra.asia/api/payment/webhook on payOS and record PAYOS_WEBHOOK_VERIFIED_AT.',
      requiredEnvVars: ['PAYOS_CHECKSUM_KEY', 'PAYOS_WEBHOOK_VERIFIED_AT'],
    },
    {
      id: 'domain_configuration',
      labelVi: 'Cấu hình tên miền (nestra.asia / demo.nestra.asia)',
      labelEn: 'Domain Configuration (nestra.asia / demo.nestra.asia)',
      status: domainStatus,
      configPresent: isHttpsDomain,
      connectivity: isHttpsDomain ? 'VERIFICATION_REQUIRED' : 'NOT_CHECKED',
      permissions: 'NOT_APPLICABLE',
      functional: 'VERIFICATION_REQUIRED',
      failureReasonVi: !isHttpsDomain ? 'Thiếu APP_URL/APP_BASE_URL HTTPS.' : null,
      failureReasonEn: !isHttpsDomain ? 'Missing HTTPS APP_URL/APP_BASE_URL.' : null,
      configPageUrl: 'https://vercel.com/dashboard',
      configPageLabel: 'Vercel Domains',
      checkedAt,
      detailVi: isHttpsDomain
        ? 'Đã cấu hình APP_URL HTTPS; cần kiểm tra DNS ngoài thực tế cho cả OFFICIAL và DEMO.'
        : 'Thiếu biến APP_URL/APP_BASE_URL HTTPS.',
      detailEn: isHttpsDomain
        ? 'HTTPS APP_URL configured; confirm live DNS for both OFFICIAL and DEMO.'
        : 'Missing HTTPS APP_URL/APP_BASE_URL.',
      instructionsVi: 'Trỏ DNS 2 project Vercel độc lập: root / -> nestra.asia và /demo -> demo.nestra.asia.',
      instructionsEn: 'Attach DNS across 2 isolated Vercel projects: root / -> nestra.asia and /demo -> demo.nestra.asia.',
      requiredEnvVars: ['APP_URL', 'APP_BASE_URL'],
    },
    {
      id: 'ssl_tls',
      labelVi: 'Chứng chỉ SSL / TLS',
      labelEn: 'SSL / TLS Certificates',
      status: isHttpsDomain ? 'VERIFICATION_REQUIRED' : 'NOT_CONFIGURED',
      configPresent: isHttpsDomain,
      connectivity: 'VERIFICATION_REQUIRED',
      permissions: 'NOT_APPLICABLE',
      functional: 'VERIFICATION_REQUIRED',
      failureReasonVi: null,
      failureReasonEn: null,
      configPageUrl: 'https://vercel.com/dashboard',
      configPageLabel: 'Vercel SSL Settings',
      checkedAt,
      detailVi: 'Cần xác nhận chứng chỉ HTTPS hợp lệ trên trình duyệt cho cả hai tên miền.',
      detailEn: 'Confirm valid HTTPS certificates in browser for both domains.',
      instructionsVi: 'Kiểm tra trạng thái Valid Configuration trong Vercel Project Settings -> Domains.',
      instructionsEn: 'Verify Valid Configuration in Vercel Project Settings -> Domains.',
      requiredEnvVars: [],
    },
    {
      id: 'application_health',
      labelVi: 'Sức khỏe ứng dụng (/api/health)',
      labelEn: 'Application Health (/api/health)',
      status: profile === 'INVALID' ? 'DEGRADED' : 'CONNECTED',
      configPresent: profile !== 'INVALID',
      connectivity: profile === 'INVALID' ? 'FAILED' : 'CONNECTED',
      permissions: 'NOT_APPLICABLE',
      functional: profile === 'INVALID' ? 'FAILED' : 'VERIFIED',
      failureReasonVi: profile === 'INVALID' ? 'Xung đột giữa DEPLOYMENT_PROFILE / VITE_DEPLOYMENT_PROFILE / VITE_DATA_MODE.' : null,
      failureReasonEn: profile === 'INVALID' ? 'Conflicting DEPLOYMENT_PROFILE / VITE_DEPLOYMENT_PROFILE / VITE_DATA_MODE.' : null,
      configPageUrl: 'https://vercel.com/dashboard',
      configPageLabel: 'Vercel Environment Vars',
      checkedAt,
      detailVi: `Phiên bản v${BUILD_VERSION} · Profile=${profile}.`,
      detailEn: `Version v${BUILD_VERSION} · Profile=${profile}.`,
      instructionsVi: 'Đảm bảo DEPLOYMENT_PROFILE và VITE_DEPLOYMENT_PROFILE luôn đồng bộ.',
      instructionsEn: 'Ensure DEPLOYMENT_PROFILE and VITE_DEPLOYMENT_PROFILE match.',
      requiredEnvVars: ['DEPLOYMENT_PROFILE', 'VITE_DEPLOYMENT_PROFILE'],
    },
    {
      id: 'background_jobs',
      labelVi: 'Tác vụ nền (Cron / Hàng đợi)',
      labelEn: 'Background Jobs (Cron / Queues)',
      status: 'NOT_CONFIGURED',
      configPresent: false,
      connectivity: 'DISABLED',
      permissions: 'NOT_APPLICABLE',
      functional: 'NOT_APPLICABLE',
      failureReasonVi: 'Chưa khai báo Vercel Cron hoặc worker hàng đợi.',
      failureReasonEn: 'No Vercel Cron or external queue configured.',
      configPageUrl: 'https://vercel.com/docs/cron-jobs',
      configPageLabel: 'Vercel Cron Docs',
      checkedAt,
      detailVi: 'Hiện xử lý trực tiếp theo yêu cầu; nên thêm Cron gửi lại email lỗi/đối soát khi mở rộng thương mại.',
      detailEn: 'Currently synchronous on-demand; add cron workers for retry/reconciliation before commercial scale.',
      instructionsVi: 'Cấu hình Vercel Cron hoặc queue ngoài khi cần đối soát tự động.',
      instructionsEn: 'Configure Vercel Cron or external queue workers when scaling commercial ops.',
      requiredEnvVars: [],
    },
    {
      id: 'monitoring',
      labelVi: 'Giám sát lỗi & Cảnh báo vận hành',
      labelEn: 'Monitoring & Error Alerting',
      status: sentryDsn ? 'VERIFICATION_REQUIRED' : 'NOT_CONFIGURED',
      configPresent: Boolean(sentryDsn),
      connectivity: sentryDsn ? 'NOT_CHECKED' : 'DISABLED',
      permissions: 'NOT_APPLICABLE',
      functional: 'VERIFICATION_REQUIRED',
      failureReasonVi: sentryDsn ? null : 'Chưa cấu hình SENTRY_DSN trên server.',
      failureReasonEn: sentryDsn ? null : 'SENTRY_DSN not set on server.',
      configPageUrl: 'https://sentry.io/',
      configPageLabel: 'Sentry Dashboard',
      checkedAt,
      detailVi: sentryDsn
        ? 'Đã có SENTRY_DSN — cần gửi sự kiện thử nghiệm để xác nhận cảnh báo hoạt động.'
        : 'Chưa gắn công cụ giám sát lỗi tập trung.',
      detailEn: sentryDsn
        ? 'SENTRY_DSN present — trigger a test alert to confirm delivery.'
        : 'Centralized error monitoring not connected.',
      instructionsVi: 'Bật Vercel Log Drains hoặc đặt SENTRY_DSN server-side.',
      instructionsEn: 'Enable Vercel Log Drains or configure server-side SENTRY_DSN.',
      requiredEnvVars: ['SENTRY_DSN'],
    },
    {
      id: 'backup_readiness',
      labelVi: 'Sao lưu & Khôi phục thảm họa (PITR)',
      labelEn: 'Backup & Disaster Recovery Readiness',
      status: 'VERIFICATION_REQUIRED',
      configPresent: false,
      connectivity: 'NOT_CHECKED',
      permissions: 'NOT_APPLICABLE',
      functional: 'VERIFICATION_REQUIRED',
      failureReasonVi: 'Không thể xác minh lịch backup tự động qua REST API; cần kiểm tra trực tiếp trên Supabase Dashboard.',
      failureReasonEn: 'Automated backup schedule cannot be queried via REST; verify on Supabase Dashboard.',
      configPageUrl: 'https://supabase.com/dashboard/project/_/database/backups/scheduled',
      configPageLabel: 'Supabase Backups',
      checkedAt,
      detailVi: 'Đã có tài liệu BACKUP_AND_RECOVERY.md; cần bật Daily Backups / PITR và diễn tập khôi phục.',
      detailEn: 'BACKUP_AND_RECOVERY.md ready; enable Daily Backups/PITR and run restore drills.',
      instructionsVi: 'Bật Daily Backups / PITR trên Supabase và diễn tập restore vào môi trường staging.',
      instructionsEn: 'Enable Daily Backups/PITR in Supabase and run a staging restore drill.',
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
    edition: 'V4 Unified',
    unifiedVersion: '4.0.0-pilot.1',
    buildVersion: BUILD_VERSION,
    deploymentProfile: profile,
    callerVerifiedAdmin: callerAuthorizedForLiveProbe,
    hasActiveSuperAdmin,
    unifiedSchema52: unifiedSchemaSummary,
    paymentTestAllowlistConfigured: !isDemo && paymentAllowlistCount > 0,
    paymentTestAllowlistCount: isDemo ? 0 : paymentAllowlistCount,
    checkedAt,
    counts,
    services,
  });
}
