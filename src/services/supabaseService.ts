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
  captchaToken?: string;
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
  const captchaError = requireCaptchaTokenError(input.captchaToken);
  if (captchaError) return { ok: false, error: captchaError };

  // Only pass sanitized non-privileged requested_role; server/DB enforces real role grants
  const safeRole = sanitizeRequestedRegistrationRole(input.requestedRole);

  try {
    const supabase = requireSupabaseClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password: input.password,
      options: {
        emailRedirectTo: getAuthRedirectUrl('/auth/callback'),
        ...(input.captchaToken?.trim() ? { captchaToken: input.captchaToken.trim() } : {}),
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
  password: string,
  captchaToken?: string
): Promise<SupabaseAuthResult<{ user: User; session: Session }>> {
  if (!email.trim() || !password) {
    return { ok: false, error: 'Vui lòng nhập đầy đủ email và mật khẩu.' };
  }
  const captchaError = requireCaptchaTokenError(captchaToken);
  if (captchaError) return { ok: false, error: captchaError };
  try {
    const supabase = requireSupabaseClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
      ...(captchaToken?.trim() ? { options: { captchaToken: captchaToken.trim() } } : {}),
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

export function getGoogleClientId(override?: string): string {
  if (typeof override === 'string') return override.trim();
  const env = (import.meta.env ?? {}) as Record<string, string | undefined>;
  return (env.VITE_GOOGLE_CLIENT_ID || '').trim();
}

export function isValidGoogleClientId(clientId?: string): boolean {
  const clean = (clientId ?? '').trim();
  if (!clean || /\s/.test(clean)) return false;
  return /^[A-Za-z0-9-]+\.apps\.googleusercontent\.com$/i.test(clean);
}

export async function createGoogleOneTapNoncePair(): Promise<{
  rawNonce: string;
  hashedNonce: string;
}> {
  const bytes = new Uint8Array(32);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    throw new Error('Secure random generator unavailable.');
  }
  const rawNonce = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  const encoded = new TextEncoder().encode(rawNonce);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  const hashedNonce = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return { rawNonce, hashedNonce };
}

export async function signInWithGoogleIdToken(
  credential: string,
  rawNonce: string
): Promise<SupabaseAuthResult<{ userId: string; email: string }>> {
  const token = (credential || '').trim();
  const nonce = (rawNonce || '').trim();
  if (!token || !nonce) {
    return { ok: false, error: 'Thiếu mã xác thực Google ID hoặc nonce bảo mật.' };
  }
  try {
    const supabase = requireSupabaseClient();
    const { data, error } = await supabase.auth.signInWithIdToken({
      provider: 'google',
      token,
      nonce,
    });
    if (error || !data.user) {
      return { ok: false, error: error?.message || 'Đăng nhập Google 1 chạm không thành công.' };
    }
    return {
      ok: true,
      data: {
        userId: data.user.id,
        email: data.user.email || '',
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Google 1 chạm chưa được kích hoạt trên Supabase.',
    };
  }
}

export async function sendPasswordReset(
  email: string,
  captchaToken?: string
): Promise<SupabaseAuthResult<true>> {
  if (!email.trim() || !email.includes('@')) {
    return { ok: false, error: 'Email không hợp lệ.' };
  }
  const captchaError = requireCaptchaTokenError(captchaToken);
  if (captchaError) return { ok: false, error: captchaError };
  try {
    const supabase = requireSupabaseClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: getAuthRedirectUrl('/auth/reset-password'),
      ...(captchaToken?.trim() ? { captchaToken: captchaToken.trim() } : {}),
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

export function isValidSafeRedirectPath(rawPath: string | null | undefined): string {
  if (!rawPath) return '/';
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) return '/';
  if (/^\/(https?:|javascript:|data:)/i.test(trimmed)) return '/';
  return trimmed;
}

export function getCaptchaSiteKey(): string {
  try {
    return String((import.meta.env?.VITE_TURNSTILE_SITE_KEY as string | undefined) || '').trim();
  } catch {
    return '';
  }
}

/**
 * Returns an error string when CAPTCHA is configured (VITE_TURNSTILE_SITE_KEY)
 * and no verification token was supplied.
 */
export function requireCaptchaTokenError(
  captchaToken: string | undefined,
  lang: string = 'vi',
  siteKeyOverride?: string
): string | null {
  const siteKey = (siteKeyOverride ?? getCaptchaSiteKey()).trim();
  if (!siteKey) return null;
  if (!captchaToken || !captchaToken.trim()) {
    return lang === 'en'
      ? 'Please complete the CAPTCHA security verification before continuing.'
      : 'Vui lòng hoàn thành xác minh bảo mật (CAPTCHA) trước khi tiếp tục.';
  }
  return null;
}

const CLIENT_RATE_LIMIT_BUCKETS = new Map<string, number[]>();

/**
 * Lightweight client-side burst throttle (defense-in-depth alongside Supabase server rate limits).
 */
export function checkClientAuthRateLimit(
  actionKey: string,
  maxAttempts: number = 5,
  windowMs: number = 60_000
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const recent = (CLIENT_RATE_LIMIT_BUCKETS.get(actionKey) || []).filter((ts) => now - ts < windowMs);
  if (recent.length >= maxAttempts) {
    const oldest = recent[0];
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    CLIENT_RATE_LIMIT_BUCKETS.set(actionKey, recent);
    return { allowed: false, retryAfterSec };
  }
  recent.push(now);
  CLIENT_RATE_LIMIT_BUCKETS.set(actionKey, recent);
  return { allowed: true, retryAfterSec: 0 };
}

export function resetClientAuthRateLimitsForTests(): void {
  CLIENT_RATE_LIMIT_BUCKETS.clear();
}

export function localizeAuthError(rawError: string | undefined, lang: string = 'vi'): string {
  const msg = (rawError || '').trim();
  const lower = msg.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return lang === 'en'
      ? 'Email or password is incorrect. Please check and try again.'
      : 'Email hoặc mật khẩu chưa chính xác. Vui lòng kiểm tra lại.';
  }
  if (lower.includes('email not confirmed')) {
    return lang === 'en'
      ? 'Please verify your email address before signing in. You can resend the verification link below.'
      : 'Vui lòng xác thực email trước khi đăng nhập. Bạn có thể gửi lại email xác thực bên dưới.';
  }
  if (lower.includes('user already registered') || lower.includes('already exists')) {
    return lang === 'en'
      ? 'If this email is registered, try signing in or resetting your password.'
      : 'Email này đã có tài khoản trên hệ thống. Vui lòng đăng nhập hoặc dùng chức năng quên mật khẩu.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return lang === 'en'
      ? 'Too many requests in a short time. Please wait a minute and try again.'
      : 'Bạn thao tác quá nhanh. Vui lòng chờ khoảng 1 phút rồi thử lại.';
  }
  if (lower.includes('weak password') || lower.includes('password should be at least')) {
    return lang === 'en'
      ? 'Password must be at least 8 characters and avoid common patterns.'
      : 'Mật khẩu cần tối thiểu 8 ký tự và không quá dễ đoán.';
  }
  if (lower.includes('expired') || lower.includes('invalid token') || lower.includes('otp_expired')) {
    return lang === 'en'
      ? 'This verification link has expired or is invalid. Please request a new link.'
      : 'Liên kết xác thực đã hết hạn hoặc không hợp lệ. Vui lòng yêu cầu gửi lại liên kết mới.';
  }
  if (lower.includes('provider is not enabled')) {
    return lang === 'en'
      ? 'Google sign-in is not yet activated on this Supabase project.'
      : 'Đăng nhập Google chưa được kích hoạt trên dự án Supabase này.';
  }
  if (lower.includes('nonce')) {
    return lang === 'en'
      ? 'Google One Tap security check failed (nonce mismatch). Please try again or use the Google OAuth button below.'
      : 'Kiểm tra bảo mật Google 1 chạm chưa khớp (nonce). Vui lòng thử lại hoặc chọn đăng nhập Google bên dưới.';
  }
  if (lower.includes('unacceptable audience') || lower.includes('audience')) {
    return lang === 'en'
      ? 'Google Client ID is not registered in Supabase Auth. Please check the authorized Client ID list.'
      : 'Google Client ID chưa được thêm vào danh sách hợp lệ trên Supabase Auth. Vui lòng thử nút Google OAuth bên dưới.';
  }
  if (lower.includes('invalid jwt') || lower.includes('id_token')) {
    return lang === 'en'
      ? 'The Google ID token is invalid or expired. Please tap again to continue.'
      : 'Mã xác thực Google ID không hợp lệ hoặc đã hết hạn. Vui lòng chạm lại để tiếp tục.';
  }
  if (lower.includes('origin') && lower.includes('not allowed')) {
    return lang === 'en'
      ? 'This domain is not yet allowed in Google Cloud Authorized JavaScript Origins.'
      : 'Tên miền này chưa được phép trong Google Cloud Authorized JavaScript Origins.';
  }
  if (lower.includes('access_denied') || lower.includes('popup_closed')) {
    return lang === 'en'
      ? 'Google sign-in was canceled before completion.'
      : 'Bạn đã hủy đăng nhập Google trước khi hoàn tất.';
  }
  if (lower.includes('network') || lower.includes('failed to fetch')) {
    return lang === 'en'
      ? 'Network connection issue. Please check your internet and try again.'
      : 'Không thể kết nối máy chủ xác thực. Vui lòng kiểm tra mạng và thử lại.';
  }
  return msg || (lang === 'en' ? 'Authentication request failed.' : 'Yêu cầu xác thực chưa thành công.');
}

export async function resendVerificationEmail(
  email: string,
  captchaToken?: string
): Promise<SupabaseAuthResult<true>> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { ok: false, error: 'Email không hợp lệ.' };
  }
  const captchaError = requireCaptchaTokenError(captchaToken);
  if (captchaError) return { ok: false, error: captchaError };
  try {
    const supabase = requireSupabaseClient();
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: cleanEmail,
      options: {
        emailRedirectTo: getAuthRedirectUrl('/auth/callback'),
        ...(captchaToken?.trim() ? { captchaToken: captchaToken.trim() } : {}),
      },
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Không thể gửi lại email xác thực.' };
  }
}

export async function changeAuthenticatedPassword(
  currentPassword: string,
  newPassword: string,
  email?: string
): Promise<SupabaseAuthResult<true>> {
  if (!newPassword || newPassword.length < 8) {
    return { ok: false, error: 'Mật khẩu mới cần tối thiểu 8 ký tự.' };
  }
  try {
    const supabase = requireSupabaseClient();
    if (email && currentPassword) {
      const { error: verifyErr } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password: currentPassword,
      });
      if (verifyErr) {
        return { ok: false, error: 'Mật khẩu hiện tại chưa chính xác.' };
      }
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Không thể đổi mật khẩu.' };
  }
}

export async function signOutSupabase(scope: 'local' | 'global' = 'local'): Promise<SupabaseAuthResult<true>> {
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
  const { error } = await client.auth.signOut({ scope });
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
// ACCOUNT CENTER 360 & ROLE APPLICATIONS (SUPABASE)
// ==================================================

export async function fetchAccountProfileRow(userId: string): Promise<SupabaseAuthResult<Record<string, unknown> | null>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase chưa được cấu hình.' };
  try {
    const { data, error } = await client.from('profiles').select('*').eq('id', userId).maybeSingle();
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: (data as Record<string, unknown> | null) ?? null };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Không thể tải hồ sơ.' };
  }
}

/**
 * Client-side pre-flight guard for suspended accounts (defense-in-depth).
 * Authoritative enforcement lives in PostgreSQL RLS (RESTRICTIVE policies) and triggers.
 */
export function isAccountStatusSuspended(status: unknown): boolean {
  return String(status || '').trim().toUpperCase() === 'SUSPENDED';
}

async function assertCallerAccountActive(
  client: NonNullable<ReturnType<typeof getSupabaseClient>>,
  userId: string
): Promise<string | null> {
  const { data } = await client
    .from('profiles')
    .select('account_status')
    .eq('id', userId)
    .maybeSingle();
  if (data && isAccountStatusSuspended((data as { account_status?: string }).account_status)) {
    return 'Tài khoản đang bị tạm khóa nên không thể thực hiện thao tác này. Vui lòng liên hệ quản trị viên.';
  }
  return null;
}

export async function updateAccountProfileRow(
  userId: string,
  patch: Record<string, unknown>
): Promise<SupabaseAuthResult<true>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase chưa được cấu hình.' };
  // Never permit client-side privilege field mutation
  const forbiddenKeys = ['platform_role', 'role_approved', 'is_verified', 'account_status', 'suspended_at', 'suspension_reason'];
  const sanitized: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (!forbiddenKeys.includes(k)) sanitized[k] = v;
  }
  try {
    const suspendedErr = await assertCallerAccountActive(client, userId);
    if (suspendedErr) return { ok: false, error: suspendedErr };
    const { error } = await client.from('profiles').update(sanitized).eq('id', userId);
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Không thể cập nhật hồ sơ.' };
  }
}

export async function submitRoleApplicationRow(input: {
  userId: string;
  requestedRole: string;
  organizationName?: string;
  summary: string;
  supportingDocuments?: string[];
}): Promise<SupabaseAuthResult<Record<string, unknown>>> {
  if ((PRIVILEGED_ROLES as readonly string[]).includes(input.requestedRole.toLowerCase())) {
    return { ok: false, error: 'Không thể gửi yêu cầu cho vai trò đặc quyền.' };
  }
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase chưa được cấu hình.' };
  try {
    const suspendedErr = await assertCallerAccountActive(client, input.userId);
    if (suspendedErr) return { ok: false, error: suspendedErr };
    const { data, error } = await client
      .from('role_applications')
      .insert({
        user_id: input.userId,
        requested_role: input.requestedRole,
        organization_name: input.organizationName?.trim() || null,
        summary: input.summary.trim(),
        supporting_documents: input.supportingDocuments || [],
        status: 'PENDING',
      })
      .select('*')
      .single();
    if (error || !data) return { ok: false, error: error?.message || 'Không thể gửi yêu cầu vai trò.' };
    return { ok: true, data: data as Record<string, unknown> };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi gửi yêu cầu vai trò.' };
  }
}

export async function listRoleApplicationsRows(
  userId?: string
): Promise<SupabaseAuthResult<Record<string, unknown>[]>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase chưa được cấu hình.' };
  try {
    let q = client.from('role_applications').select('*').order('created_at', { ascending: false }).limit(100);
    if (userId) q = q.eq('user_id', userId);
    const { data, error } = await q;
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: (data as Record<string, unknown>[]) || [] };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Không thể tải danh sách yêu cầu vai trò.' };
  }
}

export async function submitOrganizationRequestRow(input: {
  requesterUserId: string;
  organizationName: string;
  organizationType: string;
  taxCode?: string;
  city?: string;
  phone?: string;
  note?: string;
}): Promise<SupabaseAuthResult<Record<string, unknown>>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase chưa được cấu hình.' };
  try {
    const suspendedErr = await assertCallerAccountActive(client, input.requesterUserId);
    if (suspendedErr) return { ok: false, error: suspendedErr };
    const { data, error } = await client
      .from('organization_requests')
      .insert({
        requester_user_id: input.requesterUserId,
        organization_name: input.organizationName.trim(),
        organization_type: input.organizationType,
        tax_code: input.taxCode?.trim() || null,
        city: input.city?.trim() || null,
        phone: input.phone?.trim() || null,
        note: input.note?.trim() || null,
        status: 'PENDING',
      })
      .select('*')
      .single();
    if (error || !data) return { ok: false, error: error?.message || 'Không thể gửi yêu cầu tổ chức.' };
    return { ok: true, data: data as Record<string, unknown> };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi gửi yêu cầu tổ chức.' };
  }
}

export async function listOrganizationRequestRows(
  userId?: string
): Promise<SupabaseAuthResult<Record<string, unknown>[]>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase chưa được cấu hình.' };
  try {
    let q = client.from('organization_requests').select('*').order('created_at', { ascending: false }).limit(100);
    if (userId) q = q.eq('requester_user_id', userId);
    const { data, error } = await q;
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: (data as Record<string, unknown>[]) || [] };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Không thể tải yêu cầu tổ chức.' };
  }
}

export async function listSecurityAuditRows(
  userId?: string
): Promise<SupabaseAuthResult<Record<string, unknown>[]>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase chưa được cấu hình.' };
  try {
    let q = client.from('security_audit_logs').select('*').order('created_at', { ascending: false }).limit(50);
    if (userId) {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
        return { ok: false, error: 'Định dạng userId không hợp lệ.' };
      }
      q = q.or(`actor_user_id.eq.${userId},target_user_id.eq.${userId}`);
    }
    const { data, error } = await q;
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: (data as Record<string, unknown>[]) || [] };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Không thể tải nhật ký bảo mật.' };
  }
}

export async function requestAccountDeletionRow(
  userId: string,
  reason: string
): Promise<SupabaseAuthResult<true>> {
  const clean = reason.trim();
  if (clean.length < 5) return { ok: false, error: 'Vui lòng nhập lý do tối thiểu 5 ký tự.' };
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase chưa được cấu hình.' };
  try {
    const suspendedErr = await assertCallerAccountActive(client, userId);
    if (suspendedErr) return { ok: false, error: suspendedErr };
    const { error } = await client
      .from('profiles')
      .update({
        account_status: 'DELETION_REQUESTED',
        deletion_requested_at: new Date().toISOString(),
        deletion_reason: clean.slice(0, 500),
      })
      .eq('id', userId);
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Không thể gửi yêu cầu xóa tài khoản.' };
  }
}

export async function adminReviewRoleApplicationRpc(
  applicationId: string,
  decision: 'APPROVED' | 'REJECTED' | 'SUSPENDED',
  reviewerNote: string
): Promise<SupabaseAuthResult<Record<string, unknown>>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase chưa được cấu hình.' };
  try {
    const { data, error } = await client.rpc('nestra_review_role_application', {
      p_application_id: applicationId,
      p_decision: decision,
      p_reviewer_note: reviewerNote,
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: (data as Record<string, unknown>) || {} };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Không thể xử lý yêu cầu vai trò.' };
  }
}

export async function adminListAllProfilesRows(): Promise<SupabaseAuthResult<Record<string, unknown>[]>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase chưa được cấu hình.' };
  try {
    const { data, error } = await client
      .from('profiles')
      .select('id,email,full_name,phone,platform_role,requested_role,role_approved,is_verified,account_status,onboarding_completed,created_at,updated_at')
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: (data as Record<string, unknown>[]) || [] };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Không thể tải danh bạ tài khoản.' };
  }
}

export async function adminUpdateUserAccountStatus(
  targetUserId: string,
  status: 'ACTIVE' | 'SUSPENDED',
  reason: string
): Promise<SupabaseAuthResult<true>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase chưa được cấu hình.' };
  try {
    const { error } = await client.rpc('nestra_admin_set_account_status', {
      p_target_user_id: targetUserId,
      p_status: status,
      p_reason: reason.slice(0, 500),
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Không thể cập nhật trạng thái tài khoản.' };
  }
}

export async function adminReviewOrganizationRequestRpc(
  requestId: string,
  decision: 'APPROVED' | 'REJECTED' | 'SUSPENDED',
  reviewerNote: string
): Promise<SupabaseAuthResult<Record<string, unknown>>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase chưa được cấu hình.' };
  try {
    const { data, error } = await client.rpc('nestra_review_organization_request', {
      p_request_id: requestId,
      p_decision: decision,
      p_reviewer_note: reviewerNote.slice(0, 1000),
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: (data as Record<string, unknown>) || {} };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Không thể xử lý yêu cầu tổ chức.' };
  }
}

export async function adminRevokeUserRoleRpc(
  targetUserId: string,
  reason: string
): Promise<SupabaseAuthResult<Record<string, unknown>>> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase chưa được cấu hình.' };
  try {
    const { data, error } = await client.rpc('nestra_revoke_user_role', {
      p_target_user_id: targetUserId,
      p_reason: reason.slice(0, 500),
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: (data as Record<string, unknown>) || {} };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Không thể thu hồi vai trò.' };
  }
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
  const safePaths = paths
    .map((p) => (p || '').trim())
    .filter((p) => p.length > 0 && !p.startsWith('/') && !p.includes('..'));
  if (safePaths.length === 0) return { ok: true, data: true };
  try {
    const supabase = requireSupabaseClient();
    const { error } = await supabase.storage.from(bucket).remove(safePaths);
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
