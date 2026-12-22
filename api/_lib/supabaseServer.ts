import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

export interface ServerSupabaseEnv {
  url: string;
  secretKey: string;
  configured: boolean;
}

export function getServerSupabaseEnv(env: NodeJS.ProcessEnv = process.env): ServerSupabaseEnv {
  const url = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').trim();
  const secretKey = (env.SUPABASE_SECRET_KEY || '').trim();
  return {
    url,
    secretKey,
    configured: Boolean(url && secretKey),
  };
}

/**
 * Server-only privileged Supabase client.
 * NEVER import this module inside src/ frontend bundles.
 */
export function createServerSupabaseClient(env: NodeJS.ProcessEnv = process.env): SupabaseClient | null {
  const cfg = getServerSupabaseEnv(env);
  if (!cfg.configured) return null;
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
  const client = createServerSupabaseClient(env);
  if (!client) {
    return { ok: false, status: 503, error: 'Server Supabase chưa được cấu hình (SUPABASE_SECRET_KEY).' };
  }
  const { data, error } = await client.auth.getUser(token);
  if (error || !data?.user) {
    return { ok: false, status: 401, error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' };
  }
  return { ok: true, user: data.user };
}
