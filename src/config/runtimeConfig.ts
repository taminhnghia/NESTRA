import { BRAND } from './brand';
import {
  resolveDeploymentProfile,
  type DeploymentProfile,
} from './deploymentProfile';
import type { DataMode, SystemRuntimeStatus } from '../types/v16';

export type AppEnvMode = 'BETA' | 'STAGING' | 'PRODUCTION';
export type AuthRuntimeMode = 'DEMO' | 'FIREBASE' | 'SUPABASE';
export type PaymentRuntimeMode = 'DISABLED' | 'SANDBOX' | 'LIVE';
export type AiRuntimeMode = 'LOCAL' | 'SERVER_PROXY';
export type NotificationRuntimeMode = 'IN_APP' | 'MULTI_CHANNEL';
export type MapRuntimeMode = 'LEAFLET' | 'GOOGLE_MAPS';
export type NestraProRuntimeMode = 'MOCK' | 'CONNECTED';
export type StorageRuntimeMode = 'LOCAL' | 'CONNECTED' | 'SUPABASE';
export type ChatRuntimeMode = 'LOCAL' | 'CONNECTED' | 'SUPABASE';
export type IotRuntimeMode = 'DISABLED' | 'CONNECTED';
export type CameraRuntimeMode = 'DISABLED' | 'CONNECTED';
export type CommercialRuntimeMode = 'DISABLED' | 'ENABLED';

export interface OperatingModeConfig {
  DEPLOYMENT_PROFILE: DeploymentProfile;
  DEMO_MODE_ALLOWED: boolean;
  APP_ENV: AppEnvMode;
  DATA_MODE: DataMode;
  DATA_BACKEND: 'LOCAL_DEMO' | 'CONNECTED_SUPABASE' | 'CONNECTED_API';
  AUTH_MODE: AuthRuntimeMode;
  STORAGE_MODE: StorageRuntimeMode;
  CHAT_MODE: ChatRuntimeMode;
  PAYMENT_MODE: PaymentRuntimeMode;
  AI_MODE: AiRuntimeMode;
  NOTIFICATION_MODE: NotificationRuntimeMode;
  MAP_MODE: MapRuntimeMode;
  NESTRA_PRO_MODE: NestraProRuntimeMode;
  IOT_MODE: IotRuntimeMode;
  CAMERA_MODE: CameraRuntimeMode;
  COMMERCIAL_MODE: CommercialRuntimeMode;
  ENABLE_SW: boolean;
  ALLOW_INDEXING: boolean;
}

const rawDataMode = (import.meta.env?.VITE_DATA_MODE as string | undefined)?.toUpperCase();
const rawAppEnv = (import.meta.env?.VITE_APP_ENV as string | undefined)?.toUpperCase();
const rawCommercial = (import.meta.env?.VITE_COMMERCIAL_MODE as string | undefined)?.toUpperCase();
const rawPaymentMode = (import.meta.env?.VITE_PAYMENT_MODE as string | undefined)?.toUpperCase();
const rawAllowIndexing = (import.meta.env?.VITE_ALLOW_INDEXING as string | undefined)?.toLowerCase();
const rawEnableSw = (import.meta.env?.VITE_ENABLE_SW as string | undefined)?.toLowerCase();
const envApiBaseUrl = (import.meta.env?.VITE_API_BASE_URL as string | undefined)?.trim() || '';

export function isSupabaseClientConfigured(): boolean {
  const url = (import.meta.env?.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
  const key = (import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() || '';
  return Boolean(url && key && !key.startsWith('sb_secret_'));
}

/**
 * Single centralized operating configuration for NESTRA (Vercel-First / Serverless-First).
 * IMPORTANT: Vercel production builds set NODE_ENV=production automatically.
 * NESTRA NEVER enables COMMERCIAL_MODE or live payments just because NODE_ENV=production.
 * Commercial Production requires explicit opt-in env flags + verified server-side services.
 */
export function getOperatingMode(): OperatingModeConfig {
  const isConnectedSupabase = rawDataMode === 'CONNECTED_SUPABASE';
  const isConnectedLegacy = rawDataMode === 'CONNECTED';
  const isConnected = isConnectedSupabase || isConnectedLegacy;
  const supabaseReady = isSupabaseClientConfigured();
  const appEnv: AppEnvMode =
    rawAppEnv === 'PRODUCTION' ? 'PRODUCTION' : rawAppEnv === 'STAGING' ? 'STAGING' : 'BETA';
  const commercialEnabled = appEnv === 'PRODUCTION' && isConnected && rawCommercial === 'ENABLED';

  const authMode: AuthRuntimeMode =
    isConnectedSupabase || (isConnected && supabaseReady)
      ? 'SUPABASE'
      : isConnected && isFirebaseClientConfigured()
      ? 'FIREBASE'
      : 'DEMO';

  const storageMode: StorageRuntimeMode =
    isConnectedSupabase && supabaseReady
      ? 'SUPABASE'
      : isConnected && envApiBaseUrl
      ? 'CONNECTED'
      : 'LOCAL';

  const chatMode: ChatRuntimeMode =
    isConnectedSupabase && supabaseReady
      ? 'SUPABASE'
      : isConnected && envApiBaseUrl
      ? 'CONNECTED'
      : 'LOCAL';

  const profileResolution = resolveDeploymentProfile();
  const effectiveProfile: DeploymentProfile =
    profileResolution.profile === 'OFFICIAL' || isConnected ? 'OFFICIAL' : 'DEMO';
  const demoModeAllowed = !isConnected && profileResolution.demoModeAllowed;

  return {
    DEPLOYMENT_PROFILE: effectiveProfile,
    DEMO_MODE_ALLOWED: demoModeAllowed,
    APP_ENV: appEnv,
    DATA_MODE: isConnected ? 'CONNECTED' : 'DEMO_LOCAL',
    DATA_BACKEND: isConnectedSupabase ? 'CONNECTED_SUPABASE' : isConnectedLegacy ? 'CONNECTED_API' : 'LOCAL_DEMO',
    AUTH_MODE: authMode,
    STORAGE_MODE: storageMode,
    CHAT_MODE: chatMode,
    PAYMENT_MODE:
      commercialEnabled && effectiveProfile === 'OFFICIAL'
        ? 'LIVE'
        : rawPaymentMode === 'DISABLED'
        ? 'DISABLED'
        : 'SANDBOX',
    AI_MODE: isConnected && envApiBaseUrl ? 'SERVER_PROXY' : 'LOCAL',
    NOTIFICATION_MODE: 'IN_APP',
    MAP_MODE: 'LEAFLET',
    NESTRA_PRO_MODE: 'MOCK',
    IOT_MODE: 'DISABLED',
    CAMERA_MODE: 'DISABLED',
    COMMERCIAL_MODE: commercialEnabled && effectiveProfile === 'OFFICIAL' ? 'ENABLED' : 'DISABLED',
    ENABLE_SW: rawEnableSw !== 'false',
    ALLOW_INDEXING:
      effectiveProfile === 'OFFICIAL' &&
      appEnv === 'PRODUCTION' &&
      commercialEnabled &&
      rawAllowIndexing !== 'false',
  };
}

export function isDemoModeAllowed(): boolean {
  return getOperatingMode().DEMO_MODE_ALLOWED;
}

export function isOfficialDeployment(): boolean {
  return getOperatingMode().DEPLOYMENT_PROFILE === 'OFFICIAL';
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
    authMode:
      op.AUTH_MODE === 'SUPABASE'
        ? 'SUPABASE_AUTH'
        : op.AUTH_MODE === 'FIREBASE'
        ? 'FIREBASE_JWT'
        : 'DEMO_SWITCHER',
    databaseStatus:
      op.DATA_BACKEND === 'CONNECTED_SUPABASE'
        ? isSupabaseClientConfigured()
          ? 'POSTGRESQL_CONFIGURED'
          : 'NOT_CONFIGURED'
        : op.DATA_MODE === 'CONNECTED'
        ? envApiBaseUrl
          ? 'POSTGRESQL_CONFIGURED'
          : 'NOT_CONFIGURED'
        : 'LOCAL_STORAGE_IDB',
    storageStatus:
      op.STORAGE_MODE === 'SUPABASE'
        ? 'CLOUD_OBJECT_STORAGE'
        : op.DATA_MODE === 'CONNECTED'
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
