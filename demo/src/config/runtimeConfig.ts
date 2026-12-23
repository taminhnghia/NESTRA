import { BRAND } from './brand';
import type { DeploymentProfile } from './deploymentProfile';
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

/**
 * Standalone NESTRA DEMO runtime configuration (/demo).
 * Permanently locked to DEMO_LOCAL for safe training and customer exploration:
 * - Zero real Supabase / Firebase connections
 * - Zero real payments or emails
 * - Zero search engine indexing
 * - NESTRA-Pro strictly MOCK
 */
export function isSupabaseClientConfigured(): boolean {
  return false;
}

export function isFirebaseClientConfigured(): boolean {
  return false;
}

export function getOperatingMode(): OperatingModeConfig {
  const rawEnableSw = (import.meta.env?.VITE_ENABLE_SW as string | undefined)?.toLowerCase();
  return {
    DEPLOYMENT_PROFILE: 'DEMO',
    DEMO_MODE_ALLOWED: true,
    APP_ENV: 'BETA',
    DATA_MODE: 'DEMO_LOCAL',
    DATA_BACKEND: 'LOCAL_DEMO',
    AUTH_MODE: 'DEMO',
    STORAGE_MODE: 'LOCAL',
    CHAT_MODE: 'LOCAL',
    PAYMENT_MODE: 'DISABLED',
    AI_MODE: 'LOCAL',
    NOTIFICATION_MODE: 'IN_APP',
    MAP_MODE: 'LEAFLET',
    NESTRA_PRO_MODE: 'MOCK',
    IOT_MODE: 'DISABLED',
    CAMERA_MODE: 'DISABLED',
    COMMERCIAL_MODE: 'DISABLED',
    ENABLE_SW: rawEnableSw !== 'false',
    ALLOW_INDEXING: false,
  };
}

export function isDemoModeAllowed(): boolean {
  return true;
}

export function isOfficialDeployment(): boolean {
  return false;
}

export function getDataMode(): DataMode {
  return 'DEMO_LOCAL';
}

export function getApiBaseUrl(): string {
  return '';
}

export function isConnectedMode(): boolean {
  return false;
}

export function isBetaMode(): boolean {
  return true;
}

export function getClientRuntimeStatus(_storageBackend: string = 'indexeddb'): SystemRuntimeStatus {
  return {
    appVersion: `${BRAND.version}-demo`,
    dataMode: 'DEMO_LOCAL',
    authMode: 'DEMO_SWITCHER',
    databaseStatus: 'LOCAL_STORAGE_IDB',
    storageStatus: 'BROWSER_LOCAL',
    notificationsMode: 'IN_APP_DEMO_ONLY',
    aiMode: 'LOCAL_RULE_ENGINE',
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
      deploymentProfile?: string;
    }
  | undefined;

export function getPublicBuildMetadata(): PublicBuildMetadata {
  const injected = typeof __NESTRA_BUILD_META__ !== 'undefined' ? __NESTRA_BUILD_META__ : undefined;
  return {
    version: injected?.version || `${BRAND.version}-demo`,
    buildId: injected?.buildId || `${BRAND.version}-demo-runtime`,
    commitSha: injected?.commitSha || 'local',
    buildTime: injected?.buildTime || '',
    dataMode: 'DEMO_LOCAL',
    appEnv: 'BETA',
  };
}
