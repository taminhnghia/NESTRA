/**
 * Standalone NESTRA DEMO Deployment Profile (/demo)
 *
 * This folder is permanently locked to DEMO (training & customer sandbox).
 * Even if OFFICIAL or CONNECTED_SUPABASE env vars are accidentally set,
 * /demo NEVER enables real auth, real payments, real emails, or search indexing.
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

export function resolveDeploymentProfile(
  _override?: Record<string, string | undefined>
): DeploymentProfileResolution {
  return {
    profile: 'DEMO',
    rawProfile: 'STANDALONE_DEMO_LOCKED',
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

export function isDemoDeploymentAllowed(): boolean {
  return true;
}

export function isOfficialDeployment(): boolean {
  return false;
}

export function getCanonicalOriginForProfile(_profile: DeploymentProfile): string {
  return DEMO_CANONICAL_ORIGIN;
}

export interface DualDeploymentIsolationCheck {
  demoSafe: boolean;
  officialSafe: boolean;
  issues: string[];
}

export function evaluateDualDeploymentIsolation(
  env: Record<string, string | undefined>
): DualDeploymentIsolationCheck {
  const issues: string[] = [];
  if (env.SUPABASE_SECRET_KEY?.trim()) {
    issues.push('DEMO must never receive SUPABASE_SECRET_KEY');
  }
  if (env.DATABASE_URL?.trim()) {
    issues.push('DEMO must never receive DATABASE_URL');
  }
  if (env.REAL_PAYMENT_ENABLED === 'true') {
    issues.push('DEMO must never enable REAL_PAYMENT_ENABLED');
  }
  return {
    demoSafe: issues.length === 0,
    officialSafe: true,
    issues,
  };
}
