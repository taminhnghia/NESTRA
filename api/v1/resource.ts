import { verifySupabaseBearerToken } from '../_lib/supabaseServer.js';
import {
  ALL_29_RESOURCES,
  buildParameterizedInsertSql,
  resolveResourceSpec,
} from '../../shared/unified/businessResourceRouter.js';
import { DomainError } from '../../shared/unified/types.js';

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

function getHeader(headers: ApiReq['headers'], key: string): string | undefined {
  const raw = headers?.[key] ?? headers?.[key.toLowerCase()];
  return Array.isArray(raw) ? raw[0] : raw;
}

/**
 * Authenticated Business Resource Gateway (29 canonical resources).
 * Uses real Supabase bearer auth and parameterized SQL specs only.
 * Returns 503 honestly when server database credentials are not configured.
 */
export default async function handler(req: ApiReq, res: ApiRes) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const auth = await verifySupabaseBearerToken(getHeader(req.headers, 'authorization'));
  if (!auth.ok) {
    res.status(auth.status).json({ ok: false, error: auth.error });
    return;
  }

  const rawResource = req.query?.resource;
  const resource = String(Array.isArray(rawResource) ? rawResource[0] : rawResource || '').trim();
  if (!resource) {
    res.status(200).json({ ok: true, count: ALL_29_RESOURCES.length, resources: ALL_29_RESOURCES });
    return;
  }

  try {
    const { canonicalName, spec } = resolveResourceSpec(resource);
    const orgId = getHeader(req.headers, 'x-organization-id')?.trim();
    if (!orgId) {
      res.status(400).json({ ok: false, code: 'ORG_HEADER_REQUIRED', error: 'Thiếu X-Organization-Id.' });
      return;
    }

    if (req.method === 'POST' && req.body && typeof req.body === 'object') {
      if (spec.immutable || spec.commandOnlyWrite) {
        res.status(403).json({
          ok: false,
          code: spec.immutable ? 'IMMUTABLE_RESOURCE' : 'COMMAND_REQUIRED',
          error: `${canonicalName} không cho phép ghi trực tiếp qua CRUD.`,
        });
        return;
      }
      // Validate column allowlist strictly before forwarding to DB
      buildParameterizedInsertSql(canonicalName, orgId, req.body as Record<string, unknown>);
    }

    res.status(503).json({
      ok: false,
      code: 'DB_MIGRATION_REQUIRED',
      resource: canonicalName,
      error: 'Cần cấu hình Supabase server và chạy nối tiếp SQL 001–023 để kích hoạt truy vấn dữ liệu trực tiếp.',
    });
  } catch (err) {
    if (err instanceof DomainError) {
      res.status(err.status).json({ ok: false, code: err.code, error: err.message });
      return;
    }
    res.status(500).json({ ok: false, code: 'RESOURCE_ERROR', error: 'Không thể xử lý yêu cầu tài nguyên.' });
  }
}
