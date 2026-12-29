import { verifySupabaseBearerToken } from '../_lib/supabaseServer.js';

interface ApiReq {
  query?: Record<string, string | string[] | undefined>;
  headers?: Record<string, string | string[] | undefined>;
}

interface ApiRes {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => { json: (body: unknown) => void };
}

function getHeader(headers: ApiReq['headers'], key: string): string | undefined {
  const raw = headers?.[key] ?? headers?.[key.toLowerCase()];
  return Array.isArray(raw) ? raw[0] : raw;
}

/**
 * Authenticated BI Reporting endpoint.
 * Refundable deposits are strictly excluded from recognized revenue and NOI.
 */
export default async function handler(req: ApiReq, res: ApiRes) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const auth = await verifySupabaseBearerToken(getHeader(req.headers, 'authorization'));
  if (!auth.ok) {
    res.status(auth.status).json({ ok: false, error: auth.error });
    return;
  }

  const orgId = getHeader(req.headers, 'x-organization-id')?.trim();
  if (!orgId) {
    res.status(400).json({ ok: false, code: 'ORG_HEADER_REQUIRED', error: 'Thiếu X-Organization-Id.' });
    return;
  }

  res.status(503).json({
    ok: false,
    code: 'DB_MIGRATION_REQUIRED',
    error: 'Báo cáo BI trực tiếp yêu cầu Supabase server và SQL 001–023 (không trả số liệu giả).',
  });
}
