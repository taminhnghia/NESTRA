/**
 * Isolated dependency-free server environment & evidence-based readiness module.
 * Reads strictly from process.env — ZERO external package imports.
 * Never returns or logs raw secrets, keys, checksums, or tokens.
 */

export const ALLOWED_PAYMENT_MODES = ['DISABLED', 'MOCK', 'SANDBOX', 'LIVE'] as const;
export type AllowedPaymentMode = (typeof ALLOWED_PAYMENT_MODES)[number];
export type ServerDeploymentProfile = 'DEMO' | 'OFFICIAL';

export const APPROVED_APP_BASE_ORIGINS = [
  'https://nestra.asia',
  'https://nestra-jet-eight.vercel.app',
] as const;

export const DEMO_APP_BASE_ORIGINS = ['https://demo.nestra.asia'] as const;

export function resolveServerDeploymentProfile(env: NodeJS.ProcessEnv = process.env): ServerDeploymentProfile {
  const raw = (env.DEPLOYMENT_PROFILE || env.VITE_DEPLOYMENT_PROFILE || '').trim().toUpperCase();
  if (raw === 'DEMO') return 'DEMO';
  if (raw === 'OFFICIAL') return 'OFFICIAL';
  const baseUrl = (env.APP_BASE_URL || '').trim().replace(/\/+$/, '').toLowerCase();
  if ((DEMO_APP_BASE_ORIGINS as readonly string[]).includes(baseUrl)) return 'DEMO';
  return 'OFFICIAL';
}

export type PaymentReadinessStatus =
  | 'DISABLED'
  | 'NOT_CONFIGURED'
  | 'CONFIG_PRESENT'
  | 'WEBHOOK_VERIFIED'
  | 'TRANSACTION_TESTED'
  | 'LIVE_APPROVED';

export interface ReadinessEvidenceRecord {
  stage:
    | 'CONFIG_PRESENT'
    | 'PROVIDER_AUTH_VERIFIED'
    | 'WEBHOOK_REGISTRATION_VERIFIED'
    | 'RECONCILIATION_VERIFIED'
    | 'CONTROLLED_TRANSACTION_VERIFIED'
    | 'OWNER_ACTIVATION_APPROVED';
  verified: boolean;
  stale: boolean;
  verifiedAt: string | null;
  environment: string;
  deploymentId: string | null;
  method: string;
  approvalRef: string | null;
  reason?: string;
}

export interface PayosEnvConfig {
  enabled: boolean;
  liveLinkCreationAllowed: boolean;
  configured: boolean;
  webhookConfigured: boolean;
  clientId: string;
  apiKey: string;
  checksumKey: string;
  appBaseUrl: string;
  appBaseUrlApproved: boolean;
  missingVars: string[];
  realPaymentEnabled: boolean;
  commercialEnabled: boolean;
  paymentMode: AllowedPaymentMode;
  paymentModeValid: boolean;
  deploymentProfile: ServerDeploymentProfile;
  realEmailAllowed: boolean;
  deploymentEnv: string;
  deploymentId: string | null;
  testAllowlistCount: number;
  controlledLiveTestAllowed: boolean;
}

const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parsePaymentTestAllowlist(env: NodeJS.ProcessEnv = process.env): string[] {
  const raw = (env.PAYMENT_TEST_ALLOWLIST_EMAILS || '').trim();
  if (!raw) return [];
  const seen = new Set<string>();
  for (const part of raw.split(',')) {
    const email = part.trim().toLowerCase();
    if (email && SIMPLE_EMAIL_RE.test(email)) {
      seen.add(email);
    }
  }
  return Array.from(seen);
}

export function isPaymentTestUserAllowed(
  email: string | null | undefined,
  env: NodeJS.ProcessEnv = process.env
): boolean {
  if (!email || typeof email !== 'string') return false;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  return parsePaymentTestAllowlist(env).includes(normalized);
}

export interface ServerSupabaseEnv {
  url: string;
  secretKey: string;
  publishableKeyConfigured: boolean;
  secretKeyMisconfigured: boolean;
  configured: boolean;
  missingVars: string[];
}

export function isApprovedAppBaseUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password || parsed.search || parsed.hash) return false;
    if (parsed.pathname !== '/' && parsed.pathname !== '') return false;
    return (APPROVED_APP_BASE_ORIGINS as readonly string[]).includes(parsed.origin);
  } catch {
    return false;
  }
}

const STRICT_ISO_UTC_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
const MAX_FUTURE_CLOCK_SKEW_MS = 5 * 60 * 1000;
const SAFE_REF_RE = /^[A-Za-z0-9._:-]{4,64}$/;

function parseStrictEvidenceTimestamp(
  raw: string | undefined,
  nowMs: number
): { iso: string | null; ms: number | null; error?: string } {
  if (!raw || typeof raw !== 'string') return { iso: null, ms: null };
  const trimmed = raw.trim();
  if (!trimmed) return { iso: null, ms: null };
  if (!STRICT_ISO_UTC_RE.test(trimmed)) {
    return { iso: null, ms: null, error: 'Malformed timestamp (strict ISO-8601 UTC required)' };
  }
  const ms = Date.parse(trimmed);
  if (Number.isNaN(ms)) {
    return { iso: null, ms: null, error: 'Invalid calendar timestamp' };
  }
  if (ms > nowMs + MAX_FUTURE_CLOCK_SKEW_MS) {
    return { iso: new Date(ms).toISOString(), ms, error: 'Evidence timestamp is in the future' };
  }
  return { iso: new Date(ms).toISOString(), ms };
}

export function getPayosEnvConfig(env: NodeJS.ProcessEnv = process.env): PayosEnvConfig {
  const deploymentProfile = resolveServerDeploymentProfile(env);
  const isDemoProfile = deploymentProfile === 'DEMO';
  const realPaymentEnabled = !isDemoProfile && env.REAL_PAYMENT_ENABLED === 'true';
  const commercialEnabled = !isDemoProfile && env.COMMERCIAL_ENABLED === 'true';
  const rawPaymentMode = (env.PAYMENT_MODE || 'DISABLED').trim().toUpperCase();
  const paymentModeValid = (ALLOWED_PAYMENT_MODES as readonly string[]).includes(rawPaymentMode);

  // DEMO profile ALWAYS hard-locks payments & emails server-side even if keys exist
  const paymentMode: AllowedPaymentMode = isDemoProfile
    ? 'DISABLED'
    : paymentModeValid
    ? (rawPaymentMode as AllowedPaymentMode)
    : 'DISABLED';

  // MOCK never initiates real provider links; SANDBOX is not assumed fund-safe
  const enabled =
    !isDemoProfile &&
    realPaymentEnabled &&
    commercialEnabled &&
    paymentModeValid &&
    (paymentMode === 'SANDBOX' || paymentMode === 'LIVE');

  const clientId = (env.PAYOS_CLIENT_ID || '').trim();
  const apiKey = (env.PAYOS_API_KEY || '').trim();
  const checksumKey = (env.PAYOS_CHECKSUM_KEY || '').trim();
  const appBaseUrl = (env.APP_BASE_URL || '').trim().replace(/\/+$/, '');
  const appBaseUrlApproved = Boolean(appBaseUrl && isApprovedAppBaseUrl(appBaseUrl));

  const missingVars: string[] = [];
  if (!clientId) missingVars.push('PAYOS_CLIENT_ID');
  if (!apiKey) missingVars.push('PAYOS_API_KEY');
  if (!checksumKey) missingVars.push('PAYOS_CHECKSUM_KEY');
  if (!appBaseUrl) missingVars.push('APP_BASE_URL');

  const deploymentEnv = (env.VERCEL_ENV || env.APP_ENV || 'local').trim().toLowerCase();
  const rawDeployId = (env.VERCEL_DEPLOYMENT_ID || env.VERCEL_GIT_COMMIT_SHA || '').trim();
  const deploymentId = rawDeployId ? rawDeployId.slice(0, 48) : null;

  const testAllowlist = isDemoProfile ? [] : parsePaymentTestAllowlist(env);
  const controlledLiveTestAllowed =
    !isDemoProfile &&
    paymentMode === 'LIVE' &&
    realPaymentEnabled &&
    !commercialEnabled &&
    testAllowlist.length > 0 &&
    missingVars.length === 0 &&
    appBaseUrlApproved;

  const liveLinkCreationAllowed =
    !isDemoProfile &&
    paymentMode === 'LIVE' &&
    realPaymentEnabled &&
    commercialEnabled &&
    missingVars.length === 0 &&
    appBaseUrlApproved;

  return {
    enabled,
    liveLinkCreationAllowed,
    configured: missingVars.length === 0,
    webhookConfigured: Boolean(checksumKey),
    clientId,
    apiKey,
    checksumKey,
    appBaseUrl,
    appBaseUrlApproved,
    missingVars,
    realPaymentEnabled,
    commercialEnabled,
    paymentMode,
    paymentModeValid,
    deploymentProfile,
    realEmailAllowed: !isDemoProfile,
    deploymentEnv,
    deploymentId,
    testAllowlistCount: testAllowlist.length,
    controlledLiveTestAllowed,
  };
}

export function getServerSupabaseEnvConfig(env: NodeJS.ProcessEnv = process.env): ServerSupabaseEnv {
  const url = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').trim();
  const publishableKey = (env.VITE_SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_PUBLISHABLE_KEY || '').trim();
  const secretKey = (env.SUPABASE_SECRET_KEY || '').trim();
  const secretKeyMisconfigured = Boolean(
    secretKey && (secretKey.startsWith('sb_publishable_') || secretKey === publishableKey)
  );
  const missingVars: string[] = [];
  if (!url) missingVars.push('VITE_SUPABASE_URL');
  if (!secretKey) missingVars.push('SUPABASE_SECRET_KEY');

  return {
    url,
    secretKey: secretKeyMisconfigured ? '' : secretKey,
    publishableKeyConfigured: Boolean(publishableKey && !publishableKey.startsWith('sb_secret_')),
    secretKeyMisconfigured,
    configured: missingVars.length === 0 && !secretKeyMisconfigured,
    missingVars,
  };
}

export function evaluatePaymentReadinessEvidence(
  env: NodeJS.ProcessEnv,
  cfg: PayosEnvConfig,
  webhookEndpoint: string,
  nowMs: number = Date.now()
): {
  readinessStatus: PaymentReadinessStatus;
  webhookVerified: boolean;
  reconciliationVerified: boolean;
  paymentTested: boolean;
  liveApproved: boolean;
  evidence: ReadinessEvidenceRecord[];
} {
  const evidenceEnv = (env.PAYOS_EVIDENCE_ENV || '').trim().toLowerCase();
  const evidenceWebhook = (env.PAYOS_EVIDENCE_WEBHOOK_URL || '').trim().replace(/\/+$/, '');
  const evidenceDeploymentId = (env.PAYOS_EVIDENCE_DEPLOYMENT_ID || '').trim().slice(0, 48) || null;
  const rawTxRef = (env.PAYOS_CONTROLLED_TX_REF || '').trim();
  const controlledTxRef = SAFE_REF_RE.test(rawTxRef) ? rawTxRef : null;
  const rawApprovalRef = (env.PAYOS_ACTIVATION_APPROVAL_REF || '').trim();
  const approvalRef = SAFE_REF_RE.test(rawApprovalRef) ? rawApprovalRef : null;

  const envMatches = Boolean(evidenceEnv && evidenceEnv === cfg.deploymentEnv);
  const webhookMatches = Boolean(evidenceWebhook && evidenceWebhook === webhookEndpoint);
  const deploymentMatches = !cfg.deploymentId || Boolean(evidenceDeploymentId && evidenceDeploymentId === cfg.deploymentId);
  const contextValid =
    cfg.configured && cfg.appBaseUrlApproved && envMatches && webhookMatches && deploymentMatches;

  const staleReason = !cfg.configured || !cfg.appBaseUrlApproved
    ? 'Missing config or unapproved APP_BASE_URL'
    : !envMatches
    ? 'Evidence environment does not match current deployment'
    : !webhookMatches
    ? 'Evidence webhook URL does not match current endpoint'
    : !deploymentMatches
    ? 'Evidence deployment ID does not match active deployment'
    : undefined;

  const makeRecord = (
    stage: ReadinessEvidenceRecord['stage'],
    rawTimestamp: string | undefined,
    method: string,
    extraOk: boolean = true,
    extraMissingReason?: string
  ): { record: ReadinessEvidenceRecord; ms: number | null } => {
    const parsed = parseStrictEvidenceTimestamp(rawTimestamp, nowMs);
    if (parsed.error) {
      return {
        record: {
          stage,
          verified: false,
          stale: true,
          verifiedAt: parsed.iso,
          environment: evidenceEnv || cfg.deploymentEnv,
          deploymentId: evidenceDeploymentId,
          method,
          approvalRef: stage === 'OWNER_ACTIVATION_APPROVED' ? approvalRef : null,
          reason: parsed.error,
        },
        ms: parsed.ms,
      };
    }

    const hasTimestamp = Boolean(parsed.iso);
    const hasEvidence = hasTimestamp && extraOk;
    const stale = hasEvidence && !contextValid;
    const reason = stale
      ? staleReason
      : hasTimestamp && !extraOk
      ? extraMissingReason || 'Supporting verification reference missing or malformed'
      : hasEvidence
      ? undefined
      : 'No verification evidence recorded';

    return {
      record: {
        stage,
        verified: hasEvidence && !stale,
        stale,
        verifiedAt: parsed.iso,
        environment: evidenceEnv || cfg.deploymentEnv,
        deploymentId: evidenceDeploymentId,
        method,
        approvalRef: stage === 'OWNER_ACTIVATION_APPROVED' ? approvalRef : null,
        reason,
      },
      ms: parsed.ms,
    };
  };

  const configRecord: ReadinessEvidenceRecord = {
    stage: 'CONFIG_PRESENT',
    verified: cfg.configured && cfg.appBaseUrlApproved,
    stale: false,
    verifiedAt: null,
    environment: cfg.deploymentEnv,
    deploymentId: cfg.deploymentId,
    method: 'ENV_CHECK',
    approvalRef: null,
    reason:
      cfg.configured && cfg.appBaseUrlApproved
        ? undefined
        : !cfg.configured
        ? `Missing: ${cfg.missingVars.join(', ')}`
        : 'APP_BASE_URL not approved HTTPS origin',
  };

  const authBuilt = makeRecord('PROVIDER_AUTH_VERIFIED', env.PAYOS_AUTH_VERIFIED_AT, 'PROVIDER_API_CHECK');
  const webhookBuilt = makeRecord('WEBHOOK_REGISTRATION_VERIFIED', env.PAYOS_WEBHOOK_VERIFIED_AT, 'SIGNED_SAMPLE_WEBHOOK');
  const reconBuilt = makeRecord('RECONCILIATION_VERIFIED', env.PAYOS_RECONCILIATION_VERIFIED_AT, 'ATOMIC_RPC_CHECK');
  const txBuilt = makeRecord(
    'CONTROLLED_TRANSACTION_VERIFIED',
    env.PAYOS_CONTROLLED_TX_VERIFIED_AT,
    'CONTROLLED_LOW_VALUE_TX',
    Boolean(controlledTxRef),
    'Timestamp alone is insufficient; PAYOS_CONTROLLED_TX_REF is required'
  );
  const approvalBuilt = makeRecord(
    'OWNER_ACTIVATION_APPROVED',
    env.PAYOS_ACTIVATION_APPROVED_AT,
    'OWNER_APPROVAL_REF',
    Boolean(approvalRef),
    'Valid PAYOS_ACTIVATION_APPROVAL_REF is required'
  );

  // Enforce chronological order across sequential verification stages
  const ordered = [authBuilt, webhookBuilt, reconBuilt, txBuilt, approvalBuilt];
  let prevMs: number | null = null;
  for (const item of ordered) {
    if (item.record.verified && item.ms !== null) {
      if (prevMs !== null && item.ms < prevMs) {
        item.record.verified = false;
        item.record.stale = true;
        item.record.reason = 'Evidence timestamp precedes an earlier verification stage';
      } else {
        prevMs = item.ms;
      }
    }
  }

  const authRecord = authBuilt.record;
  const webhookRecord = webhookBuilt.record;
  const reconRecord = reconBuilt.record;
  const txRecord = txBuilt.record;
  const approvalRecord = approvalBuilt.record;

  const evidence: ReadinessEvidenceRecord[] = [
    configRecord,
    authRecord,
    webhookRecord,
    reconRecord,
    txRecord,
    approvalRecord,
  ];

  const webhookVerified = webhookRecord.verified;
  const reconciliationVerified = reconRecord.verified;
  const paymentTested = txRecord.verified;
  const allVerified = evidence.every((e) => e.verified);
  const liveApproved = allVerified && cfg.liveLinkCreationAllowed;

  let readinessStatus: PaymentReadinessStatus = 'DISABLED';
  if (!cfg.enabled) {
    readinessStatus = 'DISABLED';
  } else if (!configRecord.verified) {
    readinessStatus = 'NOT_CONFIGURED';
  } else if (liveApproved) {
    readinessStatus = 'LIVE_APPROVED';
  } else if (paymentTested && reconciliationVerified && webhookVerified) {
    readinessStatus = 'TRANSACTION_TESTED';
  } else if (webhookVerified) {
    readinessStatus = 'WEBHOOK_VERIFIED';
  } else {
    readinessStatus = 'CONFIG_PRESENT';
  }

  return {
    readinessStatus,
    webhookVerified,
    reconciliationVerified,
    paymentTested,
    liveApproved,
    evidence,
  };
}

export function getServerPaymentHealthSnapshot(
  env: NodeJS.ProcessEnv = process.env,
  nowMs: number = Date.now()
): {
  deploymentProfile: ServerDeploymentProfile;
  officialDomain: string;
  demoDomain: string;
  fallbackDomain: string;
  realEmailAllowed: boolean;
  payosConfigStatus: 'NOT_CONFIGURED' | 'CONFIG_PRESENT';
  paymentActivationStatus: 'DISABLED' | 'CONFIG_PRESENT';
  paymentReadinessStatus: PaymentReadinessStatus;
  paymentMode: AllowedPaymentMode;
  paymentModeValid: boolean;
  appBaseUrlApproved: boolean;
  webhookEndpoint: string;
  returnUrl: string;
  cancelUrl: string;
  missingVars: string[];
  webhookVerified: boolean;
  reconciliationVerified: boolean;
  paymentTested: boolean;
  paymentActivated: boolean;
  readinessEvidence: ReadinessEvidenceRecord[];
  paymentModeIsolation: {
    automatedTestingMode: 'MOCK';
    providerSandboxGuaranteed: false;
    liveLinkCreationAllowed: boolean;
    controlledLiveTestAllowed: boolean;
    testAllowlistConfigured: boolean;
    testAllowlistCount: number;
  };
  flags: {
    REAL_DATABASE_ENABLED: boolean;
    REAL_AUTH_ENABLED: boolean;
    REAL_STORAGE_ENABLED: boolean;
    REAL_CHAT_ENABLED: boolean;
    REAL_PAYMENT_ENABLED: boolean;
    COMMERCIAL_ENABLED: boolean;
  };
  escrowOrAutoSplitEnabled: false;
  thirdPartyRentCollectionEnabled: false;
} {
  const cfg = getPayosEnvConfig(env);
  const isDemoProfile = cfg.deploymentProfile === 'DEMO';
  const officialDomain = 'https://nestra.asia';
  const demoDomain = 'https://demo.nestra.asia';
  const fallbackDomain = 'https://nestra-jet-eight.vercel.app';
  const webhookBase = isDemoProfile ? demoDomain : cfg.appBaseUrlApproved ? cfg.appBaseUrl : officialDomain;
  const webhookEndpoint = `${webhookBase}/api/payment/webhook`;
  const ev = evaluatePaymentReadinessEvidence(env, cfg, webhookEndpoint, nowMs);

  return {
    deploymentProfile: cfg.deploymentProfile,
    officialDomain,
    demoDomain,
    fallbackDomain,
    realEmailAllowed: cfg.realEmailAllowed,
    payosConfigStatus: cfg.configured ? 'CONFIG_PRESENT' : 'NOT_CONFIGURED',
    paymentActivationStatus:
      isDemoProfile || ev.readinessStatus === 'DISABLED' || ev.readinessStatus === 'NOT_CONFIGURED'
        ? 'DISABLED'
        : 'CONFIG_PRESENT',
    paymentReadinessStatus: isDemoProfile ? 'DISABLED' : ev.readinessStatus,
    paymentMode: cfg.paymentMode,
    paymentModeValid: cfg.paymentModeValid,
    appBaseUrlApproved: cfg.appBaseUrlApproved,
    webhookEndpoint,
    returnUrl: `${webhookBase}/payment/return`,
    cancelUrl: `${webhookBase}/payment/cancel`,
    missingVars: cfg.missingVars,
    webhookVerified: isDemoProfile ? false : ev.webhookVerified,
    reconciliationVerified: isDemoProfile ? false : ev.reconciliationVerified,
    paymentTested: isDemoProfile ? false : ev.paymentTested,
    paymentActivated: isDemoProfile ? false : ev.liveApproved,
    readinessEvidence: ev.evidence,
    paymentModeIsolation: {
      automatedTestingMode: 'MOCK',
      providerSandboxGuaranteed: false,
      liveLinkCreationAllowed: isDemoProfile ? false : ev.liveApproved,
      controlledLiveTestAllowed: isDemoProfile ? false : cfg.controlledLiveTestAllowed,
      testAllowlistConfigured: !isDemoProfile && cfg.testAllowlistCount > 0,
      testAllowlistCount: isDemoProfile ? 0 : cfg.testAllowlistCount,
    },
    flags: {
      REAL_DATABASE_ENABLED: !isDemoProfile && env.REAL_DATABASE_ENABLED === 'true',
      REAL_AUTH_ENABLED: !isDemoProfile && env.REAL_AUTH_ENABLED === 'true',
      REAL_STORAGE_ENABLED: !isDemoProfile && env.REAL_STORAGE_ENABLED === 'true',
      REAL_CHAT_ENABLED: !isDemoProfile && env.REAL_CHAT_ENABLED === 'true',
      REAL_PAYMENT_ENABLED: cfg.realPaymentEnabled,
      COMMERCIAL_ENABLED: cfg.commercialEnabled,
    },
    escrowOrAutoSplitEnabled: false,
    thirdPartyRentCollectionEnabled: false,
  };
}
