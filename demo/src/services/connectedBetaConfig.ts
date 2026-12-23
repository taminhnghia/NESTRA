/**
 * Connected Beta Configuration & Readiness Validator (V3.2–V3.4 — ADR-001)
 *
 * Architectural Decision (ADR-001-BACKEND-ARCHITECTURE.md):
 *  - Primary relational database: PostgreSQL + Drizzle ORM (multi-tenant marketplace,
 *    listings, buildings, rooms, bookings, offers, commissions, audit logs).
 *  - Authentication / Identity only: Firebase Auth (JWT verification on backend API proxy).
 *  - Zero dual primary database writes.
 *
 * Operating Policy:
 *  - DEMO_LOCAL remains the zero-credential default on Vercel Beta.
 *  - Unknown VITE_DATA_MODE values are REJECTED as INVALID_CONFIG (never silently fallback to DEMO_LOCAL).
 *  - Never permits private secrets in VITE_ client variables.
 *  - Never allows demo role switching in connected mode.
 */

export type RuntimeArchitectureMode = 'DEMO_LOCAL' | 'CONNECTED_BETA' | 'UNKNOWN';
export type PrimaryBackendArchitecture = 'POSTGRES_DRIZZLE_WITH_FIREBASE_AUTH';

export type BackendReadinessStatus =
  | 'DEMO_LOCAL_ACTIVE'
  | 'NOT_CONFIGURED'
  | 'CONFIG_PRESENT'
  | 'HEALTHCHECK_PASSED'
  | 'AUTH_VERIFIED'
  | 'DATABASE_VERIFIED'
  | 'INTEGRATION_VERIFIED'
  | 'INVALID_CONFIG';

export interface ConnectedBetaVerificationFlags {
  healthcheckPassed?: boolean;
  authVerified?: boolean;
  databaseVerified?: boolean;
  integrationVerified?: boolean;
}

export interface ConnectedBetaValidationResult {
  requestedMode: RuntimeArchitectureMode;
  rawMode: string;
  status: BackendReadinessStatus;
  connectedModeAllowed: boolean;
  demoRoleSwitchAllowed: boolean;
  silentFallbackToDemoAllowed: false;
  primaryBackendArchitecture: PrimaryBackendArchitecture;
  databaseEngine: 'POSTGRESQL_DRIZZLE';
  authProvider: 'FIREBASE_AUTH_JWT';
  missingKeys: string[];
  forbiddenClientSecrets: string[];
  messageVi: string;
}

const REQUIRED_CONNECTED_KEYS = ['VITE_API_BASE_URL'] as const;

const FORBIDDEN_VITE_SECRET_PATTERNS = [
  'SECRET',
  'PRIVATE_KEY',
  'SERVICE_ROLE',
  'DATABASE_URL',
  'DB_PASSWORD',
  'STRIPE_SECRET',
  'WEBHOOK_SECRET',
  'ADMIN_PASSCODE',
  'JWT_SECRET',
] as const;

export function detectForbiddenClientEnvKeys(env: Record<string, string | undefined>): string[] {
  return Object.keys(env).filter((key) => {
    if (!key.startsWith('VITE_')) return false;
    const val = env[key];
    if (!val || !String(val).trim()) return false;
    const upper = key.toUpperCase();
    return FORBIDDEN_VITE_SECRET_PATTERNS.some((pat) => upper.includes(pat));
  });
}

const BASE_ARCH_FIELDS = {
  primaryBackendArchitecture: 'POSTGRES_DRIZZLE_WITH_FIREBASE_AUTH' as const,
  databaseEngine: 'POSTGRESQL_DRIZZLE' as const,
  authProvider: 'FIREBASE_AUTH_JWT' as const,
  silentFallbackToDemoAllowed: false as const,
};

export function validateConnectedBetaConfig(
  env: Record<string, string | undefined> = {},
  verification: ConnectedBetaVerificationFlags = {}
): ConnectedBetaValidationResult {
  const rawMode = (env.VITE_DATA_MODE === undefined || env.VITE_DATA_MODE === ''
    ? 'DEMO_LOCAL'
    : String(env.VITE_DATA_MODE)
  )
    .trim()
    .toUpperCase();

  let requestedMode: RuntimeArchitectureMode;
  if (rawMode === 'DEMO_LOCAL') {
    requestedMode = 'DEMO_LOCAL';
  } else if (rawMode === 'CONNECTED' || rawMode === 'CONNECTED_BETA') {
    requestedMode = 'CONNECTED_BETA';
  } else {
    requestedMode = 'UNKNOWN';
  }

  const forbiddenClientSecrets = detectForbiddenClientEnvKeys(env);
  const missingKeys = REQUIRED_CONNECTED_KEYS.filter((k) => !env[k]?.trim());

  if (forbiddenClientSecrets.length > 0) {
    return {
      ...BASE_ARCH_FIELDS,
      requestedMode,
      rawMode,
      status: 'INVALID_CONFIG',
      connectedModeAllowed: false,
      demoRoleSwitchAllowed: false,
      missingKeys: [...missingKeys],
      forbiddenClientSecrets,
      messageVi: `Cấu hình không hợp lệ: phát hiện khóa bí mật trong biến môi trường trình duyệt (${forbiddenClientSecrets.join(', ')}).`,
    };
  }

  if (requestedMode === 'UNKNOWN') {
    return {
      ...BASE_ARCH_FIELDS,
      requestedMode: 'UNKNOWN',
      rawMode,
      status: 'INVALID_CONFIG',
      connectedModeAllowed: false,
      demoRoleSwitchAllowed: false,
      missingKeys: [],
      forbiddenClientSecrets: [],
      messageVi: `Giá trị VITE_DATA_MODE="${rawMode}" không hợp lệ. Hệ thống từ chối fallback âm thầm sang DEMO_LOCAL.`,
    };
  }

  if (requestedMode === 'DEMO_LOCAL') {
    return {
      ...BASE_ARCH_FIELDS,
      requestedMode: 'DEMO_LOCAL',
      rawMode,
      status: 'DEMO_LOCAL_ACTIVE',
      connectedModeAllowed: false,
      demoRoleSwitchAllowed: true,
      missingKeys: [],
      forbiddenClientSecrets: [],
      messageVi: 'Đang chạy DEMO_LOCAL độc lập trên trình duyệt. Không yêu cầu API key hoặc database ngoài.',
    };
  }

  if (missingKeys.length > 0) {
    return {
      ...BASE_ARCH_FIELDS,
      requestedMode: 'CONNECTED_BETA',
      rawMode,
      status: 'NOT_CONFIGURED',
      connectedModeAllowed: false,
      demoRoleSwitchAllowed: false,
      missingKeys: [...missingKeys],
      forbiddenClientSecrets: [],
      messageVi: `CONNECTED_BETA chưa đủ cấu hình (${missingKeys.join(', ')}). Hệ thống KHÔNG tự động fallback sang DEMO_LOCAL.`,
    };
  }

  // Validate API base URL format safely (must be http/https or relative /api path)
  const apiUrl = env.VITE_API_BASE_URL!.trim();
  const isValidUrl = apiUrl.startsWith('/') || /^https?:\/\/[^/\s]+/i.test(apiUrl);
  if (!isValidUrl) {
    return {
      ...BASE_ARCH_FIELDS,
      requestedMode: 'CONNECTED_BETA',
      rawMode,
      status: 'INVALID_CONFIG',
      connectedModeAllowed: false,
      demoRoleSwitchAllowed: false,
      missingKeys: [],
      forbiddenClientSecrets: [],
      messageVi: 'VITE_API_BASE_URL không đúng định dạng URL hợp lệ.',
    };
  }

  let status: BackendReadinessStatus = 'CONFIG_PRESENT';
  if (verification.integrationVerified && verification.databaseVerified && verification.authVerified && verification.healthcheckPassed) {
    status = 'INTEGRATION_VERIFIED';
  } else if (verification.databaseVerified && verification.authVerified && verification.healthcheckPassed) {
    status = 'DATABASE_VERIFIED';
  } else if (verification.authVerified && verification.healthcheckPassed) {
    status = 'AUTH_VERIFIED';
  } else if (verification.healthcheckPassed) {
    status = 'HEALTHCHECK_PASSED';
  }

  return {
    ...BASE_ARCH_FIELDS,
    requestedMode: 'CONNECTED_BETA',
    rawMode,
    status,
    connectedModeAllowed: status !== 'CONFIG_PRESENT',
    demoRoleSwitchAllowed: false,
    missingKeys: [],
    forbiddenClientSecrets: [],
    messageVi:
      status === 'CONFIG_PRESENT'
        ? 'Đã có cấu hình backend proxy (POSTGRES_DRIZZLE_WITH_FIREBASE_AUTH) — đang chờ xác minh healthcheck/auth/database.'
        : `CONNECTED_BETA đạt trạng thái: ${status}.`,
  };
}

/**
 * ADR-002 (Mega Prompt 12): Vercel-First + Supabase Connected Beta Validator.
 * Strictly validates VITE_SUPABASE_URL + VITE_SUPABASE_PUBLISHABLE_KEY and blocks
 * any privileged server keys (SUPABASE_SECRET_KEY, DATABASE_URL, PAYOS_*) in VITE_*.
 */
export type SupabaseReadinessStatus =
  | 'DEMO_ONLY'
  | 'NOT_CONFIGURED'
  | 'CONFIG_PRESENT'
  | 'SCHEMA_PENDING'
  | 'CONNECTED'
  | 'DEGRADED'
  | 'ERROR';

export interface SupabaseConnectedValidationResult {
  requestedMode: 'DEMO_LOCAL' | 'CONNECTED_SUPABASE' | 'UNKNOWN';
  status: SupabaseReadinessStatus;
  architecture: 'VERCEL_WITH_SUPABASE_POSTGRES_AUTH';
  connectedAllowed: boolean;
  demoRoleSwitchAllowed: boolean;
  silentFallbackToDemoAllowed: false;
  missingKeys: string[];
  forbiddenClientKeys: string[];
  messageVi: string;
}

export function validateSupabaseConnectedConfig(
  env: Record<string, string | undefined> = {},
  probes: { authOk?: boolean; schemaReady?: boolean; storageOk?: boolean; networkError?: boolean } = {}
): SupabaseConnectedValidationResult {
  const rawMode = (env.VITE_DATA_MODE || 'DEMO_LOCAL').trim().toUpperCase();
  const forbiddenClientKeys = detectForbiddenClientEnvKeys(env).concat(
    Object.keys(env).filter((k) => {
      if (!k.startsWith('VITE_')) return false;
      const v = env[k];
      if (!v || !String(v).trim()) return false;
      const up = k.toUpperCase();
      return up.includes('PAYOS_') || up.includes('SUPABASE_SECRET');
    })
  );
  const uniqueForbidden = Array.from(new Set(forbiddenClientKeys));

  const base = {
    architecture: 'VERCEL_WITH_SUPABASE_POSTGRES_AUTH' as const,
    silentFallbackToDemoAllowed: false as const,
  };

  if (uniqueForbidden.length > 0) {
    return {
      ...base,
      requestedMode: rawMode === 'CONNECTED_SUPABASE' ? 'CONNECTED_SUPABASE' : rawMode === 'DEMO_LOCAL' ? 'DEMO_LOCAL' : 'UNKNOWN',
      status: 'ERROR',
      connectedAllowed: false,
      demoRoleSwitchAllowed: false,
      missingKeys: [],
      forbiddenClientKeys: uniqueForbidden,
      messageVi: `Phát hiện khóa bí mật trong biến môi trường frontend: ${uniqueForbidden.join(', ')}.`,
    };
  }

  if (rawMode === 'DEMO_LOCAL') {
    return {
      ...base,
      requestedMode: 'DEMO_LOCAL',
      status: 'DEMO_ONLY',
      connectedAllowed: false,
      demoRoleSwitchAllowed: true,
      missingKeys: [],
      forbiddenClientKeys: [],
      messageVi: 'Chế độ DEMO_LOCAL đang hoạt động (dữ liệu cục bộ, không cần biến môi trường).',
    };
  }

  if (rawMode !== 'CONNECTED_SUPABASE' && rawMode !== 'CONNECTED') {
    return {
      ...base,
      requestedMode: 'UNKNOWN',
      status: 'ERROR',
      connectedAllowed: false,
      demoRoleSwitchAllowed: false,
      missingKeys: [],
      forbiddenClientKeys: [],
      messageVi: `VITE_DATA_MODE="${rawMode}" không hợp lệ. Từ chối tự động chuyển sang DEMO_LOCAL.`,
    };
  }

  const missingKeys: string[] = [];
  if (!env.VITE_SUPABASE_URL?.trim()) missingKeys.push('VITE_SUPABASE_URL');
  if (!env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()) missingKeys.push('VITE_SUPABASE_PUBLISHABLE_KEY');

  if (missingKeys.length > 0) {
    return {
      ...base,
      requestedMode: 'CONNECTED_SUPABASE',
      status: 'NOT_CONFIGURED',
      connectedAllowed: false,
      demoRoleSwitchAllowed: false,
      missingKeys,
      forbiddenClientKeys: [],
      messageVi: `Thiếu cấu hình Supabase bắt buộc: ${missingKeys.join(', ')}.`,
    };
  }

  const pubKey = env.VITE_SUPABASE_PUBLISHABLE_KEY!.trim();
  const url = env.VITE_SUPABASE_URL!.trim();
  if (!/^https:\/\/[^/\s]+/i.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(url)) {
    return {
      ...base,
      requestedMode: 'CONNECTED_SUPABASE',
      status: 'ERROR',
      connectedAllowed: false,
      demoRoleSwitchAllowed: false,
      missingKeys: [],
      forbiddenClientKeys: [],
      messageVi: 'VITE_SUPABASE_URL phải bắt đầu bằng https:// (hoặc localhost khi dev).',
    };
  }
  if (pubKey.startsWith('sb_secret_') || pubKey.includes('service_role')) {
    return {
      ...base,
      requestedMode: 'CONNECTED_SUPABASE',
      status: 'ERROR',
      connectedAllowed: false,
      demoRoleSwitchAllowed: false,
      missingKeys: [],
      forbiddenClientKeys: ['VITE_SUPABASE_PUBLISHABLE_KEY'],
      messageVi: 'Tuyệt đối không đặt Supabase secret/service_role key vào VITE_SUPABASE_PUBLISHABLE_KEY.',
    };
  }

  if (probes.networkError) {
    return {
      ...base,
      requestedMode: 'CONNECTED_SUPABASE',
      status: 'ERROR',
      connectedAllowed: false,
      demoRoleSwitchAllowed: false,
      missingKeys: [],
      forbiddenClientKeys: [],
      messageVi: 'Không thể kết nối tới máy chủ Supabase.',
    };
  }

  if (probes.schemaReady === false) {
    return {
      ...base,
      requestedMode: 'CONNECTED_SUPABASE',
      status: 'SCHEMA_PENDING',
      connectedAllowed: false,
      demoRoleSwitchAllowed: false,
      missingKeys: [],
      forbiddenClientKeys: [],
      messageVi: 'Đã kết nối Supabase nhưng schema database chưa được chạy migration.',
    };
  }

  if (probes.authOk && probes.schemaReady) {
    const status: SupabaseReadinessStatus = probes.storageOk === false ? 'DEGRADED' : 'CONNECTED';
    return {
      ...base,
      requestedMode: 'CONNECTED_SUPABASE',
      status,
      connectedAllowed: true,
      demoRoleSwitchAllowed: false,
      missingKeys: [],
      forbiddenClientKeys: [],
      messageVi: status === 'CONNECTED' ? 'Supabase Auth, Database và Storage đã xác minh thành công.' : 'Database & Auth OK, Storage chưa sẵn sàng.',
    };
  }

  return {
    ...base,
    requestedMode: 'CONNECTED_SUPABASE',
    status: 'CONFIG_PRESENT',
    connectedAllowed: false,
    demoRoleSwitchAllowed: false,
    missingKeys: [],
    forbiddenClientKeys: [],
    messageVi: 'Đã phát hiện cấu hình Supabase public — đang chờ kiểm tra Auth/Schema/Storage thực tế.',
  };
}

