import type { RealtimeChannel, Session, User } from '@supabase/supabase-js';
import {
  getSupabaseClient,
  inspectSupabaseEnv,
  requireSupabaseClient,
  type SupabaseConnectionStatus,
} from '../lib/supabase';

/**
 * Roles allowed to be requested during self-service registration.
 * Privileged roles (admin, super_admin, moderator, org_admin) NEVER come from frontend metadata;
 * they require authorized server/database approval.
 */
export const SELF_REGISTRATION_ROLES = [
  'seeker',
  'tenant',
  'property_owner',
  'landlord',
  'rental_operator',
  'broker',
  'agency_owner',
  'service_provider',
] as const;

export type SelfRegistrationRole = (typeof SELF_REGISTRATION_ROLES)[number];

export const PRIVILEGED_ROLES = ['admin', 'super_admin', 'org_admin', 'moderator'] as const;

export function sanitizeRequestedRegistrationRole(role: string | undefined): SelfRegistrationRole {
  const normalized = (role || 'seeker').trim().toLowerCase();
  if ((SELF_REGISTRATION_ROLES as readonly string[]).includes(normalized)) {
    return normalized as SelfRegistrationRole;
  }
  // Never allow self-registration as admin / super_admin / org_admin / moderator
  return 'seeker';
}

export const OFFICIAL_CANONICAL_DOMAIN = 'https://nestra.asia';
export const DEMO_CANONICAL_DOMAIN = 'https://demo.nestra.asia';
export const FALLBACK_VERCEL_DOMAIN = 'https://nestra-jet-eight.vercel.app';

export function isAllowedAuthOrigin(origin: string): boolean {
  const normalized = origin.trim().replace(/\/+$/, '');
  if (!normalized) return false;
  if (
    normalized === OFFICIAL_CANONICAL_DOMAIN ||
    normalized === DEMO_CANONICAL_DOMAIN ||
    normalized === FALLBACK_VERCEL_DOMAIN
  ) {
    return true;
  }
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalized)) return true;
  return false;
}

export function getAuthRedirectUrl(path: string = '/', originOverride?: string): string {
  const rawOrigin =
    originOverride ||
    (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '');
  const base = isAllowedAuthOrigin(rawOrigin) ? rawOrigin.replace(/\/+$/, '') : OFFICIAL_CANONICAL_DOMAIN;
  const safePath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${safePath}`;
}

export interface SupabaseAuthResult<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

export async function signUpWithEmail(input: {
  email: string;
  password: string;
  fullName: string;
  requestedRole?: string;
  phone?: string;
}): Promise<SupabaseAuthResult<{ user: User | null; session: Session | null; verificationRequired: boolean }>> {
  const email = input.email.trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return { ok: false, error: 'Email không hợp lệ.' };
  }
  if (!input.password || input.password.length < 8) {
    return { ok: false, error: 'Mật khẩu cần tối thiểu 8 ký tự.' };
  }
  if (!input.fullName.trim()) {
    return { ok: false, error: 'Vui lòng nhập họ và tên.' };
  }

  // Only pass sanitized non-privileged requested_role; server/DB enforces real role grants
  const safeRole = sanitizeRequestedRegistrationRole(input.requestedRole);

  try {
    const supabase = requireSupabaseClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password: input.password,
      options: {
        emailRedirectTo: getAuthRedirectUrl('/auth/callback'),
        data: {
          full_name: input.fullName.trim(),
          phone: input.phone?.trim() || null,
          requested_role: safeRole,
        },
      },
    });
    if (error) return { ok: false, error: error.message };
    return {
      ok: true,
      data: {
        user: data.user,
        session: data.session,
        verificationRequired: !data.session,
      },
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Không thể đăng ký tài khoản.' };
  }
}

export async function signInWithEmailPassword(
  email: string,
  password: string
): Promise<SupabaseAuthResult<{ user: User; session: Session }>> {
  if (!email.trim() || !password) {
    return { ok: false, error: 'Vui lòng nhập đầy đủ email và mật khẩu.' };
  }
  try {
    const supabase = requireSupabaseClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error || !data.user || !data.session) {
      return { ok: false, error: error?.message || 'Đăng nhập thất bại.' };
    }
    return { ok: true, data: { user: data.user, session: data.session } };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Không thể kết nối Supabase Auth.' };
  }
}

export async function signInWithGoogleOAuth(): Promise<SupabaseAuthResult<{ url?: string }>> {
  try {
    const supabase = requireSupabaseClient();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: getAuthRedirectUrl('/auth/callback'),
        queryParams: {
          prompt: 'select_account',
        },
      },
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: { url: data.url } };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Google OAuth chưa được kích hoạt trên Supabase.' };
  }
}

export async function sendPasswordReset(email: string): Promise<SupabaseAuthResult<true>> {
  if (!email.trim() || !email.includes('@')) {
    return { ok: false, error: 'Email không hợp lệ.' };
  }
  try {
    const supabase = requireSupabaseClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: getAuthRedirectUrl('/auth/reset-password'),
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Không thể gửi email đặt lại mật khẩu.' };
  }
}

export async function updatePassword(newPassword: string): Promise<SupabaseAuthResult<true>> {
  if (!newPassword || newPassword.length < 8) {
    return { ok: false, error: 'Mật khẩu mới cần tối thiểu 8 ký tự.' };
  }
  try {
    const supabase = requireSupabaseClient();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Không thể cập nhật mật khẩu.' };
  }
}

export async function signOutSupabase(): Promise<SupabaseAuthResult<true>> {
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      reg?.active?.postMessage({ type: 'CLEAR_RUNTIME_CACHE' });
    } catch {
      // Non-blocking cache cleanup
    }
  }
  const client = getSupabaseClient();
  if (!client) return { ok: true, data: true };
  const { error } = await client.auth.signOut();
  if (error) return { ok: false, error: error.message };
  return { ok: true, data: true };
}

export async function getCurrentSupabaseSession(): Promise<Session | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data } = await client.auth.getSession();
  return data.session ?? null;
}

// ==================================================
// STORAGE HELPERS (VALIDATION + PUBLIC/SIGNED URLS)
// ==================================================

export const PUBLIC_STORAGE_BUCKETS = [
  'listing-images',
  'property-images',
  'provider-images',
  'product-images',
  'avatars',
] as const;

export const PRIVATE_STORAGE_BUCKETS = ['private-documents'] as const;

export type AllowedStorageBucket =
  | (typeof PUBLIC_STORAGE_BUCKETS)[number]
  | (typeof PRIVATE_STORAGE_BUCKETS)[number];

const ALLOWED_IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
const ALLOWED_PRIVATE_MIME = [...ALLOWED_IMAGE_MIME, 'application/pdf'];
const MAX_PUBLIC_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_PRIVATE_DOC_BYTES = 10 * 1024 * 1024; // 10 MB

export function validateStorageUpload(input: {
  bucket: AllowedStorageBucket;
  mimeType: string;
  sizeBytes: number;
  ownerScopeId: string;
  fileName: string;
}): { ok: true; safePath: string; isPrivate: boolean } | { ok: false; error: string } {
  const isPrivate = (PRIVATE_STORAGE_BUCKETS as readonly string[]).includes(input.bucket);
  const allowedMimes = isPrivate ? ALLOWED_PRIVATE_MIME : ALLOWED_IMAGE_MIME;
  if (!allowedMimes.includes(input.mimeType.toLowerCase())) {
    return {
      ok: false,
      error: isPrivate
        ? 'Chỉ cho phép ảnh (JPG/PNG/WebP/AVIF) hoặc PDF cho tài liệu riêng tư.'
        : 'Chỉ cho phép ảnh định dạng JPG, PNG, WebP hoặc AVIF.',
    };
  }
  const maxBytes = isPrivate ? MAX_PRIVATE_DOC_BYTES : MAX_PUBLIC_IMAGE_BYTES;
  if (input.sizeBytes <= 0 || input.sizeBytes > maxBytes) {
    return {
      ok: false,
      error: `Dung lượng tệp phải từ 1 byte đến ${Math.round(maxBytes / (1024 * 1024))}MB.`,
    };
  }
  const cleanScope = input.ownerScopeId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleanScope) {
    return { ok: false, error: 'Thiếu phạm vi sở hữu (user/org id) cho đường dẫn lưu trữ.' };
  }
  const extMatch = input.fileName.toLowerCase().match(/\.(jpe?g|png|webp|avif|pdf)$/);
  const safeExt = extMatch ? extMatch[1] : input.mimeType === 'application/pdf' ? 'pdf' : 'webp';
  const baseName = input.fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48) || 'media';
  const safePath = `${cleanScope}/${Date.now()}-${baseName}.${safeExt}`;
  return { ok: true, safePath, isPrivate };
}

export async function uploadToSupabaseStorage(input: {
  bucket: AllowedStorageBucket;
  file: Blob & { name?: string };
  ownerScopeId: string;
  upsert?: boolean;
}): Promise<SupabaseAuthResult<{ path: string; publicUrl?: string; isPrivate: boolean }>> {
  const fileName = input.file.name || 'upload.bin';
  const check = validateStorageUpload({
    bucket: input.bucket,
    mimeType: input.file.type || 'application/octet-stream',
    sizeBytes: input.file.size,
    ownerScopeId: input.ownerScopeId,
    fileName,
  });
  if (!check.ok) return { ok: false, error: check.error };

  try {
    const supabase = requireSupabaseClient();
    const { data, error } = await supabase.storage.from(input.bucket).upload(check.safePath, input.file, {
      contentType: input.file.type,
      upsert: Boolean(input.upsert),
      cacheControl: check.isPrivate ? '0' : '3600',
    });
    if (error || !data) {
      return { ok: false, error: error?.message || 'Tải tệp lên Supabase Storage thất bại.' };
    }
    if (check.isPrivate) {
      return { ok: true, data: { path: data.path, isPrivate: true } };
    }
    const { data: pub } = supabase.storage.from(input.bucket).getPublicUrl(data.path);
    return { ok: true, data: { path: data.path, publicUrl: pub.publicUrl, isPrivate: false } };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi tải tệp lên.' };
  }
}

export async function createPrivateSignedUrl(
  path: string,
  expiresInSeconds: number = 300
): Promise<SupabaseAuthResult<{ signedUrl: string; expiresInSeconds: number }>> {
  const clamped = Math.max(60, Math.min(3600, Math.round(expiresInSeconds)));
  try {
    const supabase = requireSupabaseClient();
    const { data, error } = await supabase.storage.from('private-documents').createSignedUrl(path, clamped);
    if (error || !data?.signedUrl) {
      return { ok: false, error: error?.message || 'Không thể tạo liên kết tạm thời cho tài liệu riêng tư.' };
    }
    return { ok: true, data: { signedUrl: data.signedUrl, expiresInSeconds: clamped } };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi tạo signed URL.' };
  }
}

export async function deleteFromSupabaseStorage(
  bucket: AllowedStorageBucket,
  paths: string[]
): Promise<SupabaseAuthResult<true>> {
  if (paths.length === 0) return { ok: true, data: true };
  try {
    const supabase = requireSupabaseClient();
    const { error } = await supabase.storage.from(bucket).remove(paths);
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Không thể xóa tệp.' };
  }
}

// ==================================================
// REALTIME SUBSCRIPTION MANAGER (SCOPED & DEDUPED)
// ==================================================

const activeChannels = new Map<string, RealtimeChannel>();

export function subscribeScopedTableChanges(input: {
  channelKey: string;
  table:
    | 'messages'
    | 'appointments'
    | 'rental_offers'
    | 'notifications'
    | 'service_bookings'
    | 'room_availability';
  filter: string;
  onChange: (payload: { eventType: string; newRecord: Record<string, unknown>; oldRecord: Record<string, unknown> }) => void;
}): () => void {
  const supabase = getSupabaseClient();
  if (!supabase) return () => {};

  // Prevent duplicate subscriptions on re-render or reconnect
  const existing = activeChannels.get(input.channelKey);
  if (existing) {
    void supabase.removeChannel(existing);
    activeChannels.delete(input.channelKey);
  }

  const channel = supabase
    .channel(input.channelKey)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: input.table,
        filter: input.filter,
      },
      (payload) => {
        input.onChange({
          eventType: payload.eventType,
          newRecord: (payload.new || {}) as Record<string, unknown>,
          oldRecord: (payload.old || {}) as Record<string, unknown>,
        });
      }
    )
    .subscribe();

  activeChannels.set(input.channelKey, channel);

  return () => {
    const current = activeChannels.get(input.channelKey);
    if (current) {
      void supabase.removeChannel(current);
      activeChannels.delete(input.channelKey);
    }
  };
}

export async function cleanupAllRealtimeChannels(): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    activeChannels.clear();
    return;
  }
  const channels = Array.from(activeChannels.values());
  activeChannels.clear();
  await Promise.all(channels.map((ch) => supabase.removeChannel(ch)));
}

// ==================================================
// HONEST CONNECTION DIAGNOSTICS (NEVER FAKES CONNECTED)
// ==================================================

export interface SupabaseDiagnosticReport {
  checkedAt: string;
  overallStatus: SupabaseConnectionStatus;
  configStatus: SupabaseConnectionStatus;
  databaseStatus: SupabaseConnectionStatus;
  authStatus: SupabaseConnectionStatus;
  storageStatus: SupabaseConnectionStatus;
  realtimeStatus: SupabaseConnectionStatus;
  schemaTablesVerified: string[];
  schemaPendingTables: string[];
  errors: string[];
}

const CORE_SCHEMA_CHECK_TABLES = ['profiles', 'listings', 'appointments', 'conversations', 'notifications'] as const;

export async function runSupabaseDiagnostics(): Promise<SupabaseDiagnosticReport> {
  const checkedAt = new Date().toISOString();
  const envCheck = inspectSupabaseEnv();
  const errors: string[] = [];

  if (!envCheck.isValidConfig) {
    if (envCheck.errorMessage) errors.push(envCheck.errorMessage);
    return {
      checkedAt,
      overallStatus: envCheck.status,
      configStatus: envCheck.status,
      databaseStatus: envCheck.status === 'DEMO_ONLY' ? 'DEMO_ONLY' : envCheck.status,
      authStatus: envCheck.status === 'DEMO_ONLY' ? 'DEMO_ONLY' : envCheck.status,
      storageStatus: envCheck.status === 'DEMO_ONLY' ? 'DEMO_ONLY' : envCheck.status,
      realtimeStatus: envCheck.status === 'DEMO_ONLY' ? 'DEMO_ONLY' : envCheck.status,
      schemaTablesVerified: [],
      schemaPendingTables: [...CORE_SCHEMA_CHECK_TABLES],
      errors,
    };
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      checkedAt,
      overallStatus: 'ERROR',
      configStatus: 'ERROR',
      databaseStatus: 'ERROR',
      authStatus: 'ERROR',
      storageStatus: 'ERROR',
      realtimeStatus: 'ERROR',
      schemaTablesVerified: [],
      schemaPendingTables: [...CORE_SCHEMA_CHECK_TABLES],
      errors: ['Không thể khởi tạo Supabase client.'],
    };
  }

  // 1. Auth health probe
  let authStatus: SupabaseConnectionStatus = 'ERROR';
  try {
    const { error } = await supabase.auth.getSession();
    authStatus = error ? 'ERROR' : 'CONNECTED';
    if (error) errors.push(`Auth: ${error.message}`);
  } catch (err) {
    errors.push(`Auth: ${err instanceof Error ? err.message : 'Network error'}`);
  }

  // 2. Database schema probe (read-only head count, respects RLS)
  const verified: string[] = [];
  const pending: string[] = [];
  let dbNetworkError = false;
  for (const table of CORE_SCHEMA_CHECK_TABLES) {
    try {
      const { error } = await supabase.from(table).select('id', { count: 'exact', head: true });
      if (!error) {
        verified.push(table);
      } else if (error.code === '42P01' || error.code === 'PGRST205' || /relation .* does not exist/i.test(error.message)) {
        pending.push(table);
      } else if (error.code === '42501') {
        // Permission denied means table EXISTS and RLS is actively enforcing!
        verified.push(table);
      } else {
        dbNetworkError = true;
        errors.push(`DB(${table}): ${error.message}`);
      }
    } catch (err) {
      dbNetworkError = true;
      errors.push(`DB(${table}): ${err instanceof Error ? err.message : 'Network error'}`);
    }
  }

  const databaseStatus: SupabaseConnectionStatus =
    pending.length === CORE_SCHEMA_CHECK_TABLES.length
      ? 'SCHEMA_PENDING'
      : pending.length > 0
      ? 'DEGRADED'
      : dbNetworkError
      ? 'ERROR'
      : 'CONNECTED';

  // 3. Storage bucket probe (listBuckets is anon-restricted on Supabase, so handle gracefully)
  let storageStatus: SupabaseConnectionStatus = 'CONFIG_PRESENT';
  try {
    const { error } = await supabase.storage.from('listing-images').list('', { limit: 1 });
    if (!error) {
      storageStatus = 'CONNECTED';
    } else if (/bucket not found/i.test(error.message)) {
      storageStatus = 'SCHEMA_PENDING';
    } else {
      storageStatus = 'DEGRADED';
    }
  } catch {
    storageStatus = 'DEGRADED';
  }

  // 4. Realtime readiness (depends on config + DB schema presence)
  const realtimeStatus: SupabaseConnectionStatus =
    databaseStatus === 'CONNECTED' && authStatus === 'CONNECTED' ? 'CONFIG_PRESENT' : databaseStatus;

  const overallStatus: SupabaseConnectionStatus =
    authStatus === 'CONNECTED' && databaseStatus === 'CONNECTED'
      ? storageStatus === 'CONNECTED'
        ? 'CONNECTED'
        : 'DEGRADED'
      : databaseStatus === 'SCHEMA_PENDING'
      ? 'SCHEMA_PENDING'
      : dbNetworkError || authStatus === 'ERROR'
      ? 'ERROR'
      : 'DEGRADED';

  return {
    checkedAt,
    overallStatus,
    configStatus: 'CONFIG_PRESENT',
    databaseStatus,
    authStatus,
    storageStatus,
    realtimeStatus,
    schemaTablesVerified: verified,
    schemaPendingTables: pending,
    errors,
  };
}
