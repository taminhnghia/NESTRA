/**
 * Explicit Dual Deployment Profile Architecture (NESTRA V3.2)
 *
 * One shared codebase, two strictly isolated deployment profiles:
 *  - DEMO     -> https://demo.nestra.asia (DEMO_LOCAL, simulated data, role switcher, no real payments/emails/indexing)
 *  - OFFICIAL -> https://nestra.asia      (CONNECTED_SUPABASE, real auth/RLS, no demo switcher/seed, gated payments)
 *
 * Unknown/invalid VITE_DEPLOYMENT_PROFILE values FAIL CLOSED (never silently fall back to DEMO).
 * Frontend flags are UX guards only; server-side API routes & PostgreSQL RLS enforce real boundaries.
 */

export type DeploymentProfile = 'DEMO' | 'OFFICIAL';

export const DEMO_CANONICAL_ORIGIN = 'https://demo.nestra.asia' as const;
export const OFFICIAL_CANONICAL_ORIGIN = 'https://nestra.asia' as const;
export const FALLBACK_VERCEL_ORIGIN = 'https://nestra-jet-eight.vercel.app' as const;

export interface DeploymentProfileResolution {
  profile: DeploymentProfile | 'INVALID';
  rawProfile: string;
  isValid: boolean;
  canonicalOrigin: string;
  demoModeAllowed: boolean;
  demoAccountSwitcherAllowed: boolean;
  demoSeedInjectionAllowed: boolean;
  realAuthRequired: boolean;
  realPaymentAllowed: boolean;
  realEmailAllowed: boolean;
  searchIndexingAllowed: boolean;
  showPersistentDemoBanner: boolean;
  reason?: string;
}

function readRuntimeEnv(override?: Record<string, string | undefined>): Record<string, string | undefined> {
  if (override) return override;
  return (import.meta.env ?? {}) as Record<string, string | undefined>;
}

/**
 * Resolves the active deployment profile from env vars without silent fallback.
 */
export function resolveDeploymentProfile(
  override?: Record<string, string | undefined>
): DeploymentProfileResolution {
  const env = readRuntimeEnv(override);
  const rawServerProfile = (env.DEPLOYMENT_PROFILE || '').trim().toUpperCase();
  const rawViteProfile = (env.VITE_DEPLOYMENT_PROFILE || '').trim().toUpperCase();
  const rawProfile = rawServerProfile || rawViteProfile;
  const rawDataMode = (env.VITE_DATA_MODE || 'DEMO_LOCAL').trim().toUpperCase();
  const isConnectedDataMode = rawDataMode === 'CONNECTED_SUPABASE' || rawDataMode === 'CONNECTED';
  const isKnownDataMode = rawDataMode === 'DEMO_LOCAL' || isConnectedDataMode;

  // Reject conflicting server vs client profile declarations (fail closed)
  if (rawServerProfile && rawViteProfile && rawServerProfile !== rawViteProfile) {
    return {
      profile: 'INVALID',
      rawProfile: `${rawServerProfile}!=${rawViteProfile}`,
      isValid: false,
      canonicalOrigin: OFFICIAL_CANONICAL_ORIGIN,
      demoModeAllowed: false,
      demoAccountSwitcherAllowed: false,
      demoSeedInjectionAllowed: false,
      realAuthRequired: true,
      realPaymentAllowed: false,
      realEmailAllowed: false,
      searchIndexingAllowed: false,
      showPersistentDemoBanner: false,
      reason: `Mâu thuẫn cấu hình DEPLOYMENT_PROFILE="${rawServerProfile}" và VITE_DEPLOYMENT_PROFILE="${rawViteProfile}".`,
    };
  }

  // Reject unknown explicit profiles immediately (fail closed)
  if (rawProfile && rawProfile !== 'DEMO' && rawProfile !== 'OFFICIAL') {
    return {
      profile: 'INVALID',
      rawProfile,
      isValid: false,
      canonicalOrigin: OFFICIAL_CANONICAL_ORIGIN,
      demoModeAllowed: false,
      demoAccountSwitcherAllowed: false,
      demoSeedInjectionAllowed: false,
      realAuthRequired: true,
      realPaymentAllowed: false,
      realEmailAllowed: false,
      searchIndexingAllowed: false,
      showPersistentDemoBanner: false,
      reason: `VITE_DEPLOYMENT_PROFILE="${rawProfile}" không hợp lệ. Chỉ chấp nhận DEMO hoặc OFFICIAL.`,
    };
  }

  // Reject unknown data mode (fail closed)
  if (!isKnownDataMode) {
    return {
      profile: 'INVALID',
      rawProfile: rawProfile || 'UNKNOWN_DATA_MODE',
      isValid: false,
      canonicalOrigin: OFFICIAL_CANONICAL_ORIGIN,
      demoModeAllowed: false,
      demoAccountSwitcherAllowed: false,
      demoSeedInjectionAllowed: false,
      realAuthRequired: true,
      realPaymentAllowed: false,
      realEmailAllowed: false,
      searchIndexingAllowed: false,
      showPersistentDemoBanner: false,
      reason: `VITE_DATA_MODE="${rawDataMode}" không hợp lệ.`,
    };
  }

  // Prevent contradictory config: OFFICIAL must never run DEMO_LOCAL
  if (rawProfile === 'OFFICIAL' && !isConnectedDataMode) {
    return {
      profile: 'OFFICIAL',
      rawProfile,
      isValid: false,
      canonicalOrigin: OFFICIAL_CANONICAL_ORIGIN,
      demoModeAllowed: false,
      demoAccountSwitcherAllowed: false,
      demoSeedInjectionAllowed: false,
      realAuthRequired: true,
      realPaymentAllowed: false,
      realEmailAllowed: false,
      searchIndexingAllowed: false,
      showPersistentDemoBanner: false,
      reason: 'Hồ sơ OFFICIAL yêu cầu VITE_DATA_MODE=CONNECTED_SUPABASE; từ chối chạy DEMO_LOCAL hoặc chuyển đổi vai trò mẫu.',
    };
  }

  // Prevent contradictory config: DEMO must never run CONNECTED_SUPABASE
  if (rawProfile === 'DEMO' && isConnectedDataMode) {
    return {
      profile: 'DEMO',
      rawProfile,
      isValid: false,
      canonicalOrigin: DEMO_CANONICAL_ORIGIN,
      demoModeAllowed: false,
      demoAccountSwitcherAllowed: false,
      demoSeedInjectionAllowed: false,
      realAuthRequired: true,
      realPaymentAllowed: false,
      realEmailAllowed: false,
      searchIndexingAllowed: false,
      showPersistentDemoBanner: true,
      reason: 'Hồ sơ DEMO không được phép kết nối dữ liệu thật (CONNECTED_SUPABASE).',
    };
  }

  const profile: DeploymentProfile =
    rawProfile === 'OFFICIAL'
      ? 'OFFICIAL'
      : rawProfile === 'DEMO'
      ? 'DEMO'
      : isConnectedDataMode
      ? 'OFFICIAL'
      : 'DEMO';

  if (profile === 'OFFICIAL') {
    const appEnv = (env.VITE_APP_ENV || '').trim().toUpperCase();
    const commercialEnabled = appEnv === 'PRODUCTION' && env.VITE_COMMERCIAL_MODE?.trim().toUpperCase() === 'ENABLED';
    const indexingExplicit = env.VITE_ALLOW_INDEXING?.trim().toLowerCase() === 'true';

    return {
      profile: 'OFFICIAL',
      rawProfile: rawProfile || 'INFERRED_OFFICIAL',
      isValid: true,
      canonicalOrigin: OFFICIAL_CANONICAL_ORIGIN,
      demoModeAllowed: false,
      demoAccountSwitcherAllowed: false,
      demoSeedInjectionAllowed: false,
      realAuthRequired: true,
      realPaymentAllowed: commercialEnabled && env.VITE_PAYMENT_MODE?.trim().toUpperCase() === 'LIVE',
      realEmailAllowed: true,
      searchIndexingAllowed: appEnv === 'PRODUCTION' && commercialEnabled && indexingExplicit,
      showPersistentDemoBanner: false,
    };
  }

  return {
    profile: 'DEMO',
    rawProfile: rawProfile || 'INFERRED_DEMO',
    isValid: true,
    canonicalOrigin: DEMO_CANONICAL_ORIGIN,
    demoModeAllowed: true,
    demoAccountSwitcherAllowed: true,
    demoSeedInjectionAllowed: true,
    realAuthRequired: false,
    realPaymentAllowed: false,
    realEmailAllowed: false,
    searchIndexingAllowed: false,
    showPersistentDemoBanner: true,
  };
}

export function isDemoDeploymentAllowed(override?: Record<string, string | undefined>): boolean {
  return resolveDeploymentProfile(override).demoModeAllowed;
}

export function isOfficialDeployment(override?: Record<string, string | undefined>): boolean {
  return resolveDeploymentProfile(override).profile === 'OFFICIAL';
}

export function getCanonicalOriginForProfile(profile: DeploymentProfile): string {
  return profile === 'OFFICIAL' ? OFFICIAL_CANONICAL_ORIGIN : DEMO_CANONICAL_ORIGIN;
}

export interface DualDeploymentIsolationCheck {
  demoSafe: boolean;
  officialSafe: boolean;
  issues: string[];
}

/**
 * Verifies deployment environment separation invariants for tests & Readiness Center.
 */
export function evaluateDualDeploymentIsolation(
  env: Record<string, string | undefined>
): DualDeploymentIsolationCheck {
  const res = resolveDeploymentProfile(env);
  const issues: string[] = [];

  if (!res.isValid) {
    issues.push(res.reason || 'Invalid deployment profile configuration');
  }
  if (res.profile === 'DEMO') {
    if (env.SUPABASE_SECRET_KEY?.trim()) {
      issues.push('DEMO must never receive SUPABASE_SECRET_KEY');
    }
    if (env.DATABASE_URL?.trim()) {
      issues.push('DEMO must never receive DATABASE_URL');
    }
    if (env.REAL_PAYMENT_ENABLED === 'true') {
      issues.push('DEMO must never enable REAL_PAYMENT_ENABLED');
    }
    if (res.searchIndexingAllowed) {
      issues.push('DEMO must never allow search engine indexing');
    }
  }
  if (res.profile === 'OFFICIAL') {
    if (res.demoModeAllowed || res.demoAccountSwitcherAllowed || res.demoSeedInjectionAllowed) {
      issues.push('OFFICIAL must never enable demo mode, demo switcher, or demo seed injection');
    }
  }

  return {
    demoSafe: res.profile !== 'DEMO' || issues.length === 0,
    officialSafe: res.profile !== 'OFFICIAL' || issues.length === 0,
    issues,
  };
}
