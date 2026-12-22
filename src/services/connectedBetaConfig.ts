/**
 * Connected Beta Configuration & Readiness Validator (V3.2 — BATCH 16)
 * Keeps DEMO_LOCAL as the default operating mode with zero paid services required.
 * Enforces strict separation between DEMO_LOCAL and CONNECTED_BETA:
 *  - Never silently falls back to DEMO_LOCAL when CONNECTED_BETA fails.
 *  - Never permits private secrets in VITE_ client variables.
 *  - Never allows demo role switching in connected mode.
 */

export type RuntimeArchitectureMode = 'DEMO_LOCAL' | 'CONNECTED_BETA';
export type BackendReadinessStatus = 'DEMO_LOCAL_ACTIVE' | 'NOT_CONFIGURED' | 'CONFIGURED' | 'INVALID_CONFIG';

export interface ConnectedBetaValidationResult {
  requestedMode: RuntimeArchitectureMode;
  status: BackendReadinessStatus;
  connectedModeAllowed: boolean;
  demoRoleSwitchAllowed: boolean;
  silentFallbackToDemoAllowed: false;
  primaryBackendArchitecture: 'FIREBASE_OR_POSTGRES_API_PROXY';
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

export function validateConnectedBetaConfig(
  env: Record<string, string | undefined> = {}
): ConnectedBetaValidationResult {
  const rawMode = (env.VITE_DATA_MODE || 'DEMO_LOCAL').toUpperCase();
  const requestedMode: RuntimeArchitectureMode =
    rawMode === 'CONNECTED' || rawMode === 'CONNECTED_BETA' ? 'CONNECTED_BETA' : 'DEMO_LOCAL';

  const forbiddenClientSecrets = detectForbiddenClientEnvKeys(env);
  const missingKeys = REQUIRED_CONNECTED_KEYS.filter((k) => !env[k]?.trim());

  if (forbiddenClientSecrets.length > 0) {
    return {
      requestedMode,
      status: 'INVALID_CONFIG',
      connectedModeAllowed: false,
      demoRoleSwitchAllowed: false,
      silentFallbackToDemoAllowed: false,
      primaryBackendArchitecture: 'FIREBASE_OR_POSTGRES_API_PROXY',
      missingKeys,
      forbiddenClientSecrets,
      messageVi: `Cấu hình không hợp lệ: phát hiện khóa bí mật trong biến môi trường trình duyệt (${forbiddenClientSecrets.join(', ')}).`,
    };
  }

  if (requestedMode === 'DEMO_LOCAL') {
    return {
      requestedMode: 'DEMO_LOCAL',
      status: 'DEMO_LOCAL_ACTIVE',
      connectedModeAllowed: false,
      demoRoleSwitchAllowed: true,
      silentFallbackToDemoAllowed: false,
      primaryBackendArchitecture: 'FIREBASE_OR_POSTGRES_API_PROXY',
      missingKeys: [],
      forbiddenClientSecrets: [],
      messageVi: 'Đang chạy DEMO_LOCAL độc lập trên trình duyệt. Không yêu cầu API key hoặc database ngoài.',
    };
  }

  if (missingKeys.length > 0) {
    return {
      requestedMode: 'CONNECTED_BETA',
      status: 'NOT_CONFIGURED',
      connectedModeAllowed: false,
      demoRoleSwitchAllowed: false,
      silentFallbackToDemoAllowed: false,
      primaryBackendArchitecture: 'FIREBASE_OR_POSTGRES_API_PROXY',
      missingKeys: [...missingKeys],
      forbiddenClientSecrets: [],
      messageVi: `CONNECTED_BETA chưa đủ cấu hình (${missingKeys.join(', ')}). Hệ thống KHÔNG tự động fallback sang DEMO_LOCAL.`,
    };
  }

  return {
    requestedMode: 'CONNECTED_BETA',
    status: 'CONFIGURED',
    connectedModeAllowed: true,
    demoRoleSwitchAllowed: false,
    silentFallbackToDemoAllowed: false,
    primaryBackendArchitecture: 'FIREBASE_OR_POSTGRES_API_PROXY',
    missingKeys: [],
    forbiddenClientSecrets: [],
    messageVi: 'Đã phát hiện cấu hình backend proxy cho CONNECTED_BETA (cần xác thực healthcheck máy chủ).',
  };
}
