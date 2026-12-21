import { BRAND } from './brand';
import type { DataMode, SystemRuntimeStatus } from '../types/v16';

export type AppEnvMode = 'BETA' | 'STAGING' | 'PRODUCTION';
export type AuthRuntimeMode = 'DEMO' | 'FIREBASE';
export type PaymentRuntimeMode = 'SANDBOX' | 'LIVE';
export type AiRuntimeMode = 'LOCAL' | 'SERVER_PROXY';
export type NotificationRuntimeMode = 'IN_APP' | 'MULTI_CHANNEL';
export type MapRuntimeMode = 'LEAFLET' | 'GOOGLE_MAPS';
export type NestraProRuntimeMode = 'MOCK' | 'CONNECTED';
export type CommercialRuntimeMode = 'DISABLED' | 'ENABLED';

export interface OperatingModeConfig {
  APP_ENV: AppEnvMode;
  DATA_MODE: DataMode;
  AUTH_MODE: AuthRuntimeMode;
  PAYMENT_MODE: PaymentRuntimeMode;
  AI_MODE: AiRuntimeMode;
  NOTIFICATION_MODE: NotificationRuntimeMode;
  MAP_MODE: MapRuntimeMode;
  NESTRA_PRO_MODE: NestraProRuntimeMode;
  COMMERCIAL_MODE: CommercialRuntimeMode;
  ENABLE_SW: boolean;
  ALLOW_INDEXING: boolean;
}

const rawDataMode = (import.meta.env?.VITE_DATA_MODE as string | undefined)?.toUpperCase();
const rawAppEnv = (import.meta.env?.VITE_APP_ENV as string | undefined)?.toUpperCase();
const rawCommercial = (import.meta.env?.VITE_COMMERCIAL_MODE as string | undefined)?.toUpperCase();
const rawEnableSw = (import.meta.env?.VITE_ENABLE_SW as string | undefined)?.toLowerCase();
const envApiBaseUrl = (import.meta.env?.VITE_API_BASE_URL as string | undefined)?.trim() || '';

/**
 * Single centralized operating configuration for NESTRA.
 * IMPORTANT: Vercel production builds set NODE_ENV=production automatically.
 * NESTRA NEVER enables COMMERCIAL_MODE or live payments just because NODE_ENV=production.
 * Commercial Production requires explicit opt-in env flags + verified backend services.
 */
export function getOperatingMode(): OperatingModeConfig {
  const isConnected = rawDataMode === 'CONNECTED';
  const appEnv: AppEnvMode =
    rawAppEnv === 'PRODUCTION' ? 'PRODUCTION' : rawAppEnv === 'STAGING' ? 'STAGING' : 'BETA';
  const commercialEnabled = appEnv === 'PRODUCTION' && isConnected && rawCommercial === 'ENABLED';

  return {
    APP_ENV: appEnv,
    DATA_MODE: isConnected ? 'CONNECTED' : 'DEMO_LOCAL',
    AUTH_MODE: isConnected && isFirebaseClientConfigured() ? 'FIREBASE' : 'DEMO',
    PAYMENT_MODE: commercialEnabled ? 'LIVE' : 'SANDBOX',
    AI_MODE: isConnected && envApiBaseUrl ? 'SERVER_PROXY' : 'LOCAL',
    NOTIFICATION_MODE: 'IN_APP',
    MAP_MODE: 'LEAFLET',
    NESTRA_PRO_MODE: 'MOCK',
    COMMERCIAL_MODE: commercialEnabled ? 'ENABLED' : 'DISABLED',
    ENABLE_SW: rawEnableSw !== 'false',
    ALLOW_INDEXING: appEnv === 'PRODUCTION' && commercialEnabled,
  };
}

export function getDataMode(): DataMode {
  return getOperatingMode().DATA_MODE;
}

export function getApiBaseUrl(): string {
  return envApiBaseUrl;
}

export function isConnectedMode(): boolean {
  return getDataMode() === 'CONNECTED';
}

export function isBetaMode(): boolean {
  return getOperatingMode().APP_ENV === 'BETA';
}

export function isFirebaseClientConfigured(): boolean {
  return Boolean(import.meta.env?.VITE_FIREBASE_API_KEY && import.meta.env?.VITE_FIREBASE_PROJECT_ID);
}

/**
 * Returns non-secret runtime status metadata safe to render in Admin System Status.
 * Never exposes API keys, passwords, tokens, or connection strings.
 */
export function getClientRuntimeStatus(storageBackend: string = 'indexeddb'): SystemRuntimeStatus {
  const op = getOperatingMode();
  return {
    appVersion: BRAND.version,
    dataMode: op.DATA_MODE,
    authMode: op.AUTH_MODE === 'FIREBASE' ? 'FIREBASE_JWT' : 'DEMO_SWITCHER',
    databaseStatus:
      op.DATA_MODE === 'CONNECTED'
        ? envApiBaseUrl
          ? 'POSTGRESQL_CONFIGURED'
          : 'NOT_CONFIGURED'
        : 'LOCAL_STORAGE_IDB',
    storageStatus:
      op.DATA_MODE === 'CONNECTED'
        ? 'NOT_CONFIGURED'
        : storageBackend === 'indexeddb'
        ? 'BROWSER_LOCAL'
        : 'BROWSER_LOCAL',
    notificationsMode: 'IN_APP_DEMO_ONLY',
    aiMode: op.AI_MODE === 'SERVER_PROXY' ? 'SERVER_GEMINI_PROXY' : 'LOCAL_RULE_ENGINE',
    mapsMode: 'OSM_LEAFLET_HEURISTIC',
    nestraProSyncStatus: 'DECOUPLED_INTERFACE_ONLY',
    lastUpdatedAt: new Date().toISOString(),
  };
}

export interface PublicBuildMetadata {
  version: string;
  buildId: string;
  commitSha: string;
  buildTime: string;
  dataMode: string;
  appEnv: AppEnvMode;
}

declare const __NESTRA_BUILD_META__:
  | {
      version: string;
      buildId: string;
      commitSha: string;
      buildTime: string;
      dataMode: string;
    }
  | undefined;

/**
 * Safe public build metadata for comparing GitHub HEAD vs Vercel deployment.
 * Contains zero secrets or internal endpoints.
 */
export function getPublicBuildMetadata(): PublicBuildMetadata {
  const op = getOperatingMode();
  const injected = typeof __NESTRA_BUILD_META__ !== 'undefined' ? __NESTRA_BUILD_META__ : undefined;
  return {
    version: injected?.version || BRAND.version,
    buildId: injected?.buildId || `${BRAND.version}-runtime`,
    commitSha: injected?.commitSha || 'local',
    buildTime: injected?.buildTime || '',
    dataMode: injected?.dataMode || op.DATA_MODE,
    appEnv: op.APP_ENV,
  };
}
