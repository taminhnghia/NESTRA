/**
 * Isolated dependency-free server environment & evidence-based readiness module.
 * Reads strictly from process.env — ZERO external package imports.
 * Never returns or logs raw secrets, keys, checksums, or tokens.
 */

export const ALLOWED_PAYMENT_MODES = ['DISABLED', 'MOCK', 'SANDBOX', 'LIVE'] as const;
export type AllowedPaymentMode = (typeof ALLOWED_PAYMENT_MODES)[number];

export const APPROVED_APP_BASE_ORIGINS = [
  'https://nestra.asia',
  'https://nestra-jet-eight.vercel.app',
] as const;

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
  deploymentEnv: string;
  deploymentId: string | null;
}

export interface ServerSupabaseEnv {
  url: string;
  secretKey: string;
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

function isValidIsoTimestamp(raw: string | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || Number.isNaN(Date.parse(trimmed))) return null;
  return new Date(trimmed).toISOString();
}

export function getPayosEnvConfig(env: NodeJS.ProcessEnv = process.env): PayosEnvConfig {
  const realPaymentEnabled = env.REAL_PAYMENT_ENABLED === 'true';
  const commercialEnabled = env.COMMERCIAL_ENABLED === 'true';
  const rawPaymentMode = (env.PAYMENT_MODE || 'DISABLED').trim().toUpperCase();
  const paymentModeValid = (ALLOWED_PAYMENT_MODES as readonly string[]).includes(rawPaymentMode);

  // Unknown payment modes or legacy aliases are strictly rejected and treated as DISABLED
  const paymentMode: AllowedPaymentMode = paymentModeValid
    ? (rawPaymentMode as AllowedPaymentMode)
    : 'DISABLED';

  // MOCK never initiates real provider links; SANDBOX is not assumed fund-safe
  const enabled =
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

  const liveLinkCreationAllowed =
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
    deploymentEnv,
    deploymentId,
  };
}

export function getServerSupabaseEnvConfig(env: NodeJS.ProcessEnv = process.env): ServerSupabaseEnv {
  const url = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').trim();
  const secretKey = (env.SUPABASE_SECRET_KEY || '').trim();
  const missingVars: string[] = [];
  if (!url) missingVars.push('VITE_SUPABASE_URL');
  if (!secretKey) missingVars.push('SUPABASE_SECRET_KEY');

  return {
    url,
    secretKey,
    configured: missingVars.length === 0,
    missingVars,
  };
}

export function evaluatePaymentReadinessEvidence(
  env: NodeJS.ProcessEnv,
  cfg: PayosEnvConfig,
  webhookEndpoint: string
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
  const approvalRef = (env.PAYOS_ACTIVATION_APPROVAL_REF || '').trim().slice(0, 64) || null;

  const envMatches = Boolean(evidenceEnv && evidenceEnv === cfg.deploymentEnv);
  const webhookMatches = Boolean(evidenceWebhook && evidenceWebhook === webhookEndpoint);
  const contextValid = cfg.configured && cfg.appBaseUrlApproved && envMatches && webhookMatches;

  const staleReason = !cfg.configured || !cfg.appBaseUrlApproved
    ? 'Missing config or unapproved APP_BASE_URL'
    : !envMatches
    ? 'Evidence environment does not match current deployment'
    : !webhookMatches
    ? 'Evidence webhook URL does not match current endpoint'
    : undefined;

  const makeRecord = (
    stage: ReadinessEvidenceRecord['stage'],
    rawTimestamp: string | undefined,
    method: string,
    extraOk: boolean = true
  ): ReadinessEvidenceRecord => {
    const ts = isValidIsoTimestamp(rawTimestamp);
    const hasEvidence = Boolean(ts && extraOk);
    const stale = hasEvidence && !contextValid;
    return {
      stage,
      verified: hasEvidence && !stale,
      stale,
      verifiedAt: ts,
      environment: evidenceEnv || cfg.deploymentEnv,
      deploymentId: evidenceDeploymentId,
      method,
      approvalRef: stage === 'OWNER_ACTIVATION_APPROVED' ? approvalRef : null,
      reason: stale ? staleReason : hasEvidence ? undefined : 'No verification evidence recorded',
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

  const authRecord = makeRecord('PROVIDER_AUTH_VERIFIED', env.PAYOS_AUTH_VERIFIED_AT, 'PROVIDER_API_CHECK');
  const webhookRecord = makeRecord('WEBHOOK_REGISTRATION_VERIFIED', env.PAYOS_WEBHOOK_VERIFIED_AT, 'SIGNED_SAMPLE_WEBHOOK');
  const reconRecord = makeRecord('RECONCILIATION_VERIFIED', env.PAYOS_RECONCILIATION_VERIFIED_AT, 'ATOMIC_RPC_CHECK');
  const txRecord = makeRecord('CONTROLLED_TRANSACTION_VERIFIED', env.PAYOS_CONTROLLED_TX_VERIFIED_AT, 'CONTROLLED_LOW_VALUE_TX');
  const approvalRecord = makeRecord(
    'OWNER_ACTIVATION_APPROVED',
    env.PAYOS_ACTIVATION_APPROVED_AT,
    'OWNER_APPROVAL_REF',
    Boolean(approvalRef)
  );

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

export function getServerPaymentHealthSnapshot(env: NodeJS.ProcessEnv = process.env): {
  officialDomain: string;
  fallbackDomain: string;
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
  const officialDomain = 'https://nestra.asia';
  const fallbackDomain = 'https://nestra-jet-eight.vercel.app';
  const webhookBase = cfg.appBaseUrlApproved ? cfg.appBaseUrl : officialDomain;
  const webhookEndpoint = `${webhookBase}/api/payment/webhook`;
  const ev = evaluatePaymentReadinessEvidence(env, cfg, webhookEndpoint);

  return {
    officialDomain,
    fallbackDomain,
    payosConfigStatus: cfg.configured ? 'CONFIG_PRESENT' : 'NOT_CONFIGURED',
    paymentActivationStatus: ev.readinessStatus === 'DISABLED' || ev.readinessStatus === 'NOT_CONFIGURED' ? 'DISABLED' : 'CONFIG_PRESENT',
    paymentReadinessStatus: ev.readinessStatus,
    paymentMode: cfg.paymentMode,
    paymentModeValid: cfg.paymentModeValid,
    appBaseUrlApproved: cfg.appBaseUrlApproved,
    webhookEndpoint,
    returnUrl: `${webhookBase}/payment/return`,
    cancelUrl: `${webhookBase}/payment/cancel`,
    missingVars: cfg.missingVars,
    webhookVerified: ev.webhookVerified,
    reconciliationVerified: ev.reconciliationVerified,
    paymentTested: ev.paymentTested,
    paymentActivated: ev.liveApproved,
    readinessEvidence: ev.evidence,
    paymentModeIsolation: {
      automatedTestingMode: 'MOCK',
      providerSandboxGuaranteed: false,
      liveLinkCreationAllowed: ev.liveApproved,
    },
    flags: {
      REAL_DATABASE_ENABLED: env.REAL_DATABASE_ENABLED === 'true',
      REAL_AUTH_ENABLED: env.REAL_AUTH_ENABLED === 'true',
      REAL_STORAGE_ENABLED: env.REAL_STORAGE_ENABLED === 'true',
      REAL_CHAT_ENABLED: env.REAL_CHAT_ENABLED === 'true',
      REAL_PAYMENT_ENABLED: cfg.realPaymentEnabled,
      COMMERCIAL_ENABLED: cfg.commercialEnabled,
    },
    escrowOrAutoSplitEnabled: false,
    thirdPartyRentCollectionEnabled: false,
  };
}
