import { verifySupabaseBearerToken } from '../_lib/supabaseServer.js';
import { ALL_18_COMMANDS } from '../../shared/unified/commandEngine.js';

interface ApiReq {
  method?: string;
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
 * Authenticated Atomic Command Gateway (18 unified business commands).
 * Live execution strictly requires verified Supabase auth + server DB migration 023.
 */
export default async function handler(req: ApiReq, res: ApiRes) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, code: 'METHOD_NOT_ALLOWED', error: 'Chỉ hỗ trợ phương thức POST.' });
    return;
  }

  const auth = await verifySupabaseBearerToken(getHeader(req.headers, 'authorization'));
  if (!auth.ok) {
    res.status(auth.status).json({ ok: false, error: auth.error });
    return;
  }

  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const command = String(body.command || '').trim().toUpperCase();
  if (!(ALL_18_COMMANDS as readonly string[]).includes(command)) {
    res.status(400).json({
      ok: false,
      code: 'UNKNOWN_COMMAND',
      error: `Lệnh không được hỗ trợ: ${command || '(trống)'}`,
      supported: ALL_18_COMMANDS,
    });
    return;
  }

  if (command.startsWith('PAYOS_') && (process.env.PAYMENT_MODE || 'DISABLED').toUpperCase() === 'DISABLED') {
    res.status(503).json({
      ok: false,
      code: 'PAYMENT_DISABLED',
      error: 'Thanh toán thật đang bị khóa (PAYMENT_MODE=DISABLED) chờ chủ sở hữu phê duyệt.',
    });
    return;
  }

  res.status(503).json({
    ok: false,
    code: 'DB_MIGRATION_REQUIRED',
    command,
    error: 'Cần cấu hình Supabase server và chạy SQL 001–023 để thực thi lệnh atomic trên dữ liệu thật.',
  });
}
