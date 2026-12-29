import {
  executeSupabaseCommand,
  resolveUnifiedCaller,
} from '../_lib/unifiedSupabaseService.js';

interface ApiReq {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
}

interface ApiRes {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => { json: (body: unknown) => void };
}

function hStr(headers: ApiReq['headers'], key: string): string | undefined {
  const raw = headers?.[key] ?? headers?.[key.toLowerCase()];
  return Array.isArray(raw) ? raw[0] : raw;
}

/**
 * Real Supabase-connected Atomic Command Gateway (all 18 unified commands).
 */
export default async function handler(req: ApiReq, res: ApiRes) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, code: 'METHOD_NOT_ALLOWED', error: 'Chỉ hỗ trợ phương thức POST.' });
    return;
  }

  const auth = await resolveUnifiedCaller(req.headers, { requireOrg: true });
  if (!auth.ok) {
    res.status(auth.status).json({ ok: false, code: auth.code, error: auth.error });
    return;
  }

  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const command = String(body.command || '').trim();
  const payload = body.payload && typeof body.payload === 'object' ? (body.payload as Record<string, unknown>) : body;
  const idempotencyKey =
    (typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()) ||
    hStr(req.headers, 'idempotency-key') ||
    undefined;

  const result = await executeSupabaseCommand(auth.caller, {
    command,
    payload,
    idempotencyKey,
  });
  res.status(result.status).json(result.body);
}
