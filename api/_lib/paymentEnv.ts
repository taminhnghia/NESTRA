/**
 * Isolated dependency-free server environment configuration module.
 * Reads strictly from process.env — ZERO external package imports.
 * Never returns or logs raw secrets, keys, checksums, or tokens.
 */

export interface PayosEnvConfig {
  enabled: boolean;
  configured: boolean;
  webhookConfigured: boolean;
  clientId: string;
  apiKey: string;
  checksumKey: string;
  appBaseUrl: string;
  missingVars: string[];
  realPaymentEnabled: boolean;
  commercialEnabled: boolean;
  paymentMode: string;
}

export interface ServerSupabaseEnv {
  url: string;
  secretKey: string;
  configured: boolean;
  missingVars: string[];
}

export function getPayosEnvConfig(env: NodeJS.ProcessEnv = process.env): PayosEnvConfig {
  const realPaymentEnabled = env.REAL_PAYMENT_ENABLED === 'true';
  const commercialEnabled = env.COMMERCIAL_ENABLED === 'true';
  const paymentMode = (env.PAYMENT_MODE || 'DISABLED').trim().toUpperCase();
  const enabled = realPaymentEnabled && commercialEnabled && paymentMode !== 'DISABLED';

  const clientId = (env.PAYOS_CLIENT_ID || '').trim();
  const apiKey = (env.PAYOS_API_KEY || '').trim();
  const checksumKey = (env.PAYOS_CHECKSUM_KEY || '').trim();
  const appBaseUrl = (env.APP_BASE_URL || '').trim().replace(/\/+$/, '');

  const missingVars: string[] = [];
  if (!clientId) missingVars.push('PAYOS_CLIENT_ID');
  if (!apiKey) missingVars.push('PAYOS_API_KEY');
  if (!checksumKey) missingVars.push('PAYOS_CHECKSUM_KEY');
  if (!appBaseUrl) missingVars.push('APP_BASE_URL');

  return {
    enabled,
    configured: missingVars.length === 0,
    webhookConfigured: Boolean(checksumKey),
    clientId,
    apiKey,
    checksumKey,
    appBaseUrl,
    missingVars,
    realPaymentEnabled,
    commercialEnabled,
    paymentMode,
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

export function getServerPaymentHealthSnapshot(env: NodeJS.ProcessEnv = process.env): {
  officialDomain: string;
  fallbackDomain: string;
  payosConfigStatus: 'NOT_CONFIGURED' | 'CONFIG_PRESENT';
  paymentActivationStatus: 'DISABLED' | 'CONNECTED';
  webhookEndpoint: string;
  returnUrl: string;
  cancelUrl: string;
  missingVars: string[];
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
  const webhookBase = cfg.appBaseUrl || officialDomain;

  return {
    officialDomain,
    fallbackDomain,
    payosConfigStatus: cfg.configured ? 'CONFIG_PRESENT' : 'NOT_CONFIGURED',
    paymentActivationStatus: cfg.enabled && cfg.configured ? 'CONNECTED' : 'DISABLED',
    webhookEndpoint: `${webhookBase}/api/payment/webhook`,
    returnUrl: `${webhookBase}/payment/return`,
    cancelUrl: `${webhookBase}/payment/cancel`,
    missingVars: cfg.missingVars,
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
