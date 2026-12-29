import { verifySupabaseBearerToken } from '../_lib/supabaseServer.js';
import { SAAS_PLANS } from '../../shared/unified/saasQuota.js';

interface ApiReq {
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
 * Authenticated SaaS quota/plan status endpoint.
 * Commercial pricing stays strictly null until owner approves launch pricing.
 */
export default async function handler(req: ApiReq, res: ApiRes) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const auth = await verifySupabaseBearerToken(getHeader(req.headers, 'authorization'));
  if (!auth.ok) {
    res.status(auth.status).json({ ok: false, error: auth.error });
    return;
  }

  res.status(200).json({
    ok: true,
    commercialEnabled: process.env.COMMERCIAL_ENABLED === 'true',
    plans: Object.values(SAAS_PLANS),
  });
}
