import {
  isValidEmailTemplateKey,
  renderEmailTemplate,
  type EmailTemplateVariables,
} from '../_lib/emailTemplates.js';

interface ApiReq {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ApiRes {
  status(code: number): ApiRes;
  json(payload: unknown): void;
  setHeader?(name: string, value: string): void;
}

function readEnv(key: string): string {
  return (process.env[key] || '').trim();
}

function readHeader(headers: ApiReq['headers'], name: string): string {
  if (!headers) return '';
  const val = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(val)) return (val[0] || '').trim();
  return typeof val === 'string' ? val.trim() : '';
}

function isDemoProfileActive(): boolean {
  const server = readEnv('DEPLOYMENT_PROFILE').toUpperCase();
  const vite = readEnv('VITE_DEPLOYMENT_PROFILE').toUpperCase();
  const dataMode = readEnv('VITE_DATA_MODE').toUpperCase();
  return server === 'DEMO' || vite === 'DEMO' || dataMode === 'DEMO_LOCAL';
}

const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function parseBody(raw: unknown): Record<string, unknown> | null {
  if (!raw) return null;
  if (typeof raw === 'object' && !Array.isArray(raw)) return raw as Record<string, unknown>;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null;
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * POST /api/email/send
 * Server-side Resend transactional email dispatcher.
 * - Strictly disabled in DEMO deployment profile.
 * - Requires authenticated Supabase Bearer token to prevent open-relay abuse.
 * - Never exposes RESEND_API_KEY or raw provider errors.
 */
export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  res.setHeader?.('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.status(405).json({
      ok: false,
      code: 'METHOD_NOT_ALLOWED',
      error: 'Method Not Allowed. Use POST.',
    });
    return;
  }

  if (isDemoProfileActive()) {
    res.status(403).json({
      ok: false,
      status: 'DISABLED',
      code: 'EMAIL_DISABLED_IN_DEMO',
      error: 'Email delivery is strictly disabled in DEMO mode.',
    });
    return;
  }

  const body = parseBody(req.body);
  if (!body) {
    res.status(400).json({ ok: false, code: 'INVALID_BODY', error: 'Invalid JSON request body.' });
    return;
  }

  const to = typeof body.to === 'string' ? body.to.trim().toLowerCase() : '';
  const templateKey = body.templateKey;
  const lang = body.lang === 'en' ? 'en' : 'vi';

  if (!SIMPLE_EMAIL_RE.test(to) || to.length > 254) {
    res.status(400).json({ ok: false, code: 'INVALID_RECIPIENT', error: 'Invalid recipient email address.' });
    return;
  }

  if (!isValidEmailTemplateKey(templateKey)) {
    res.status(400).json({ ok: false, code: 'INVALID_TEMPLATE', error: 'Unsupported email template key.' });
    return;
  }

  const resendApiKey = readEnv('RESEND_API_KEY');
  const resendFrom = readEnv('RESEND_FROM_EMAIL');
  const missingVars: string[] = [];
  if (!resendApiKey) missingVars.push('RESEND_API_KEY');
  if (!resendFrom) missingVars.push('RESEND_FROM_EMAIL');

  if (missingVars.length > 0) {
    res.status(200).json({
      ok: false,
      status: 'NOT_CONFIGURED',
      code: 'EMAIL_NOT_CONFIGURED',
      missingVars,
      error: 'Transactional email provider (Resend) is not yet configured on server.',
    });
    return;
  }

  // Require verified Supabase user session to prevent open-relay abuse
  const supabaseUrl = (readEnv('SUPABASE_URL') || readEnv('VITE_SUPABASE_URL')).replace(/\/+$/, '');
  const publishableKey = readEnv('VITE_SUPABASE_PUBLISHABLE_KEY') || readEnv('SUPABASE_SECRET_KEY');
  const authHeader = readHeader(req.headers, 'authorization');
  if (!authHeader.toLowerCase().startsWith('bearer ') || !supabaseUrl || !publishableKey) {
    res.status(401).json({
      ok: false,
      code: 'UNAUTHORIZED',
      error: 'Valid authenticated session is required to dispatch transactional email.',
    });
    return;
  }

  const token = authHeader.slice(7).trim();
  try {
    const authRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: publishableKey,
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(5000),
    });
    if (!authRes.ok) {
      res.status(401).json({
        ok: false,
        code: 'INVALID_SESSION',
        error: 'Authentication token rejected.',
      });
      return;
    }
  } catch {
    res.status(503).json({
      ok: false,
      code: 'AUTH_CHECK_UNAVAILABLE',
      error: 'Unable to verify authentication session.',
    });
    return;
  }

  const rawVars = (body.variables && typeof body.variables === 'object' ? body.variables : {}) as EmailTemplateVariables;
  const rendered = renderEmailTemplate(templateKey, rawVars, lang);

  try {
    const providerRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: resendFrom,
        to: [to],
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!providerRes.ok) {
      res.status(502).json({
        ok: false,
        status: 'FAILED',
        code: 'PROVIDER_REJECTED',
        error: `Email provider returned status ${providerRes.status}.`,
      });
      return;
    }

    const data = (await providerRes.json().catch(() => ({}))) as { id?: string };
    res.status(200).json({
      ok: true,
      status: 'SENT',
      provider: 'resend',
      templateKey,
      messageId: typeof data.id === 'string' ? data.id : null,
    });
  } catch {
    res.status(502).json({
      ok: false,
      status: 'FAILED',
      code: 'PROVIDER_NETWORK_ERROR',
      error: 'Failed to reach transactional email provider.',
    });
  }
}
