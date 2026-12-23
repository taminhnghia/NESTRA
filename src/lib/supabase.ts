import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type SupabaseDataMode = 'DEMO_LOCAL' | 'CONNECTED_SUPABASE';

export type SupabaseConnectionStatus =
  | 'DISABLED'
  | 'DEMO_ONLY'
  | 'NOT_CONFIGURED'
  | 'CONFIG_PRESENT'
  | 'SCHEMA_PENDING'
  | 'CONNECTED'
  | 'DEGRADED'
  | 'ERROR';

export interface SupabaseEnvCheck {
  mode: SupabaseDataMode | 'INVALID';
  rawMode: string;
  urlConfigured: boolean;
  publishableKeyConfigured: boolean;
  forbiddenClientKeys: string[];
  isValidConfig: boolean;
  status: SupabaseConnectionStatus;
  errorMessage?: string;
}

const FORBIDDEN_BROWSER_KEY_PATTERNS = [
  'SECRET_KEY',
  'CLIENT_SECRET',
  'SERVICE_ROLE',
  'DATABASE_URL',
  'PAYOS_',
  'DB_PASSWORD',
  'WEBHOOK_SECRET',
  'PRIVATE_KEY',
] as const;

export function detectForbiddenBrowserKeys(env: Record<string, string | undefined>): string[] {
  return Object.keys(env).filter((key) => {
    if (!key.startsWith('VITE_')) return false;
    const val = env[key];
    if (!val || !String(val).trim()) return false;
    const upper = key.toUpperCase();
    return FORBIDDEN_BROWSER_KEY_PATTERNS.some((pattern) => upper.includes(pattern));
  });
}

function getRuntimeEnv(override?: Record<string, string | undefined>): Record<string, string | undefined> {
  if (override) return override;
  return (import.meta.env ?? {}) as Record<string, string | undefined>;
}

export function isValidSupabaseUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:') return true;
    // Allow plain HTTP only for local Supabase CLI development
    if (parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Validates Supabase client configuration strictly from public env vars.
 * Never embeds API keys, never accepts service_role / secret keys in VITE_*.
 * Never silently falls back to DEMO_LOCAL when CONNECTED_SUPABASE is invalid.
 */
export function inspectSupabaseEnv(override?: Record<string, string | undefined>): SupabaseEnvCheck {
  const env = getRuntimeEnv(override);
  const rawMode = (env.VITE_DATA_MODE || 'DEMO_LOCAL').trim().toUpperCase();
  const forbiddenClientKeys = detectForbiddenBrowserKeys(env);
  const url = (env.VITE_SUPABASE_URL || '').trim();
  const publishableKey = (env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();

  if (forbiddenClientKeys.length > 0) {
    return {
      mode: 'INVALID',
      rawMode,
      urlConfigured: Boolean(url),
      publishableKeyConfigured: Boolean(publishableKey),
      forbiddenClientKeys,
      isValidConfig: false,
      status: 'ERROR',
      errorMessage: `Phát hiện biến bí mật trong cấu hình trình duyệt (${forbiddenClientKeys.join(', ')}). Đã khóa kết nối Supabase.`,
    };
  }

  const isConnectedSupabase = rawMode === 'CONNECTED_SUPABASE' || rawMode === 'CONNECTED';
  if (!isConnectedSupabase && rawMode !== 'DEMO_LOCAL') {
    return {
      mode: 'INVALID',
      rawMode,
      urlConfigured: Boolean(url),
      publishableKeyConfigured: Boolean(publishableKey),
      forbiddenClientKeys: [],
      isValidConfig: false,
      status: 'ERROR',
      errorMessage: `Giá trị VITE_DATA_MODE="${rawMode}" không hợp lệ. Chỉ chấp nhận DEMO_LOCAL hoặc CONNECTED_SUPABASE.`,
    };
  }

  if (!isConnectedSupabase) {
    return {
      mode: 'DEMO_LOCAL',
      rawMode,
      urlConfigured: Boolean(url),
      publishableKeyConfigured: Boolean(publishableKey),
      forbiddenClientKeys: [],
      isValidConfig: Boolean(url && publishableKey && isValidSupabaseUrl(url)),
      status: url && publishableKey ? 'CONFIG_PRESENT' : 'DEMO_ONLY',
    };
  }

  if (!url || !publishableKey) {
    const missing: string[] = [];
    if (!url) missing.push('VITE_SUPABASE_URL');
    if (!publishableKey) missing.push('VITE_SUPABASE_PUBLISHABLE_KEY');
    return {
      mode: 'CONNECTED_SUPABASE',
      rawMode,
      urlConfigured: Boolean(url),
      publishableKeyConfigured: Boolean(publishableKey),
      forbiddenClientKeys: [],
      isValidConfig: false,
      status: 'NOT_CONFIGURED',
      errorMessage: `CONNECTED_SUPABASE thiếu biến môi trường bắt buộc: ${missing.join(', ')}. Hệ thống KHÔNG tự động chuyển về dữ liệu demo.`,
    };
  }

  if (!isValidSupabaseUrl(url)) {
    return {
      mode: 'CONNECTED_SUPABASE',
      rawMode,
      urlConfigured: true,
      publishableKeyConfigured: true,
      forbiddenClientKeys: [],
      isValidConfig: false,
      status: 'ERROR',
      errorMessage: 'VITE_SUPABASE_URL không hợp lệ (phải dùng https:// hoặc localhost trong môi trường phát triển).',
    };
  }

  // Defensive check: reject accidentally pasted secret/service keys in publishable slot
  if (publishableKey.startsWith('sb_secret_') || publishableKey.includes('service_role')) {
    return {
      mode: 'CONNECTED_SUPABASE',
      rawMode,
      urlConfigured: true,
      publishableKeyConfigured: true,
      forbiddenClientKeys: ['VITE_SUPABASE_PUBLISHABLE_KEY (looks like secret key)'],
      isValidConfig: false,
      status: 'ERROR',
      errorMessage: 'VITE_SUPABASE_PUBLISHABLE_KEY có dấu hiệu là secret key. Tuyệt đối không đặt khóa bí mật ở frontend.',
    };
  }

  return {
    mode: 'CONNECTED_SUPABASE',
    rawMode,
    urlConfigured: true,
    publishableKeyConfigured: true,
    forbiddenClientKeys: [],
    isValidConfig: true,
    status: 'CONFIG_PRESENT',
  };
}

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';

/**
 * Returns a singleton Supabase browser client ONLY when valid public config exists.
 * Never throws in DEMO_LOCAL; returns explicit null when not configured.
 */
export function getSupabaseClient(override?: Record<string, string | undefined>): SupabaseClient | null {
  const check = inspectSupabaseEnv(override);
  if (!check.isValidConfig) return null;

  const env = getRuntimeEnv(override);
  const url = (env.VITE_SUPABASE_URL || '').trim();
  const key = (env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();
  const sig = `${url}|${key.slice(0, 12)}`;

  if (cachedClient && cachedSignature === sig && !override) {
    return cachedClient;
  }

  const client = createClient(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
      storageKey: 'nestra-supabase-auth',
    },
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  });

  if (!override) {
    cachedClient = client;
    cachedSignature = sig;
  }
  return client;
}

/**
 * Strict getter for CONNECTED_SUPABASE operations.
 * Throws explicit configuration errors instead of returning demo data.
 */
export function requireSupabaseClient(): SupabaseClient {
  const check = inspectSupabaseEnv();
  if (!check.isValidConfig) {
    throw new Error(
      check.errorMessage ||
        'Supabase chưa được cấu hình (cần VITE_SUPABASE_URL và VITE_SUPABASE_PUBLISHABLE_KEY).'
    );
  }
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Không thể khởi tạo Supabase client.');
  }
  return client;
}

export function resetSupabaseClientCacheForTests(): void {
  cachedClient = null;
  cachedSignature = '';
}
