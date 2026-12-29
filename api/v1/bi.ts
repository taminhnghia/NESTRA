import {
  computeSupabaseBIReport,
  resolveUnifiedCaller,
} from '../_lib/unifiedSupabaseService.js';

interface ApiReq {
  query?: Record<string, string | string[] | undefined>;
  headers?: Record<string, string | string[] | undefined>;
}

interface ApiRes {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => { json: (body: unknown) => void };
}

/**
 * Real Supabase-connected BI Reporting endpoint.
 * Refundable deposits are strictly excluded from recognized revenue & NOI.
 */
export default async function handler(req: ApiReq, res: ApiRes) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const auth = await resolveUnifiedCaller(req.headers, { requireOrg: true });
  if (!auth.ok) {
    res.status(auth.status).json({ ok: false, code: auth.code, error: auth.error });
    return;
  }

  const rawPeriod = req.query?.period;
  const period = String(Array.isArray(rawPeriod) ? rawPeriod[0] : rawPeriod || '').trim() || undefined;
  const result = await computeSupabaseBIReport(auth.caller, period);
  res.status(result.status).json(result.body);
}
