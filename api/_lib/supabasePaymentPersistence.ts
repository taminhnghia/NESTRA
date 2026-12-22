import type { SupabaseClient, User } from '@supabase/supabase-js';
import { getServerSupabaseEnvConfig } from './paymentEnv.js';

/**
 * Lazy server-only Supabase persistence & bearer verification module.
 * Dynamically imports `@supabase/supabase-js` ONLY when a real DB or Auth call is needed.
 * NEVER import this module inside src/ frontend bundles.
 */
export async function createServerSupabaseClientAsync(
  env: NodeJS.ProcessEnv = process.env
): Promise<SupabaseClient | null> {
  const cfg = getServerSupabaseEnvConfig(env);
  if (!cfg.configured) return null;

  const { createClient } = await import('@supabase/supabase-js');
  return createClient(cfg.url, cfg.secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function verifySupabaseBearerToken(
  authorizationHeader: string | undefined,
  env: NodeJS.ProcessEnv = process.env
): Promise<{ ok: true; user: User } | { ok: false; status: number; error: string }> {
  if (!authorizationHeader || !authorizationHeader.toLowerCase().startsWith('bearer ')) {
    return { ok: false, status: 401, error: 'Thiếu Bearer token xác thực.' };
  }
  const token = authorizationHeader.slice(7).trim();
  if (!token) {
    return { ok: false, status: 401, error: 'Token xác thực trống.' };
  }
  const client = await createServerSupabaseClientAsync(env);
  if (!client) {
    return { ok: false, status: 503, error: 'Server Supabase chưa được cấu hình (SUPABASE_SECRET_KEY).' };
  }
  const { data, error } = await client.auth.getUser(token);
  if (error || !data?.user) {
    return { ok: false, status: 401, error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' };
  }
  return { ok: true, user: data.user };
}
