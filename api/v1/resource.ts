import {
  ALL_29_RESOURCES,
} from '../../shared/unified/businessResourceRouter.js';
import { DomainError } from '../../shared/unified/types.js';
import {
  executeSupabaseResourceRequest,
  resolveUnifiedCaller,
} from '../_lib/unifiedSupabaseService.js';

interface ApiReq {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
}

interface ApiRes {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => { json: (body: unknown) => void };
}

function qStr(val: string | string[] | undefined): string {
  return String(Array.isArray(val) ? val[0] : val || '').trim();
}

/**
 * Real Supabase-connected Business Resource Gateway (all 29 canonical resources).
 */
export default async function handler(req: ApiReq, res: ApiRes) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const resource = qStr(req.query?.resource);
  const auth = await resolveUnifiedCaller(req.headers, { requireOrg: Boolean(resource) });
  if (!auth.ok) {
    res.status(auth.status).json({ ok: false, code: auth.code, error: auth.error });
    return;
  }

  if (!resource) {
    res.status(200).json({ ok: true, count: ALL_29_RESOURCES.length, resources: ALL_29_RESOURCES });
    return;
  }

  try {
    const result = await executeSupabaseResourceRequest(auth.caller, {
      method: req.method || 'GET',
      resource,
      id: qStr(req.query?.id) || undefined,
      search: qStr(req.query?.search) || undefined,
      limit: qStr(req.query?.limit) ? Number(qStr(req.query?.limit)) : undefined,
      offset: qStr(req.query?.offset) ? Number(qStr(req.query?.offset)) : undefined,
      body: req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : undefined,
    });
    res.status(result.status).json(result.body);
  } catch (err) {
    if (err instanceof DomainError) {
      res.status(err.status).json({ ok: false, code: err.code, error: err.message });
      return;
    }
    res.status(500).json({ ok: false, code: 'RESOURCE_ERROR', error: 'Không thể xử lý yêu cầu tài nguyên.' });
  }
}
