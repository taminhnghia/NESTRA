import {
  isValidEmailTemplateKey,
  renderEmailTemplate,
  type EmailTemplateKey,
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

function isValidSupabaseOrigin(rawUrl: string): boolean {
  if (!rawUrl) return false;
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const HAS_HEADER_INJECTION_RE = /[\r\n]/;

const SELF_SERVICE_TEMPLATES = new Set<EmailTemplateKey>(['welcome', 'customer_support']);

// Lightweight in-memory duplicate-send & test-email rate guard per warm serverless instance
const RECENT_IDEMPOTENCY_KEYS = new Map<string, number>();
const RECENT_RECIPIENT_TEMPLATE = new Map<string, number>();
const TEST_EMAIL_HISTORY = new Map<string, number[]>();
const DUPLICATE_WINDOW_MS = 60_000;
const TEST_EMAIL_HOUR_WINDOW_MS = 3_600_000;
const TEST_EMAIL_MAX_PER_HOUR = 5;
const MAX_CACHE_ENTRIES = 1000;

function pruneMap(map: Map<string, number>, nowMs: number): void {
  if (map.size < MAX_CACHE_ENTRIES) return;
  for (const [k, ts] of map) {
    if (nowMs - ts > DUPLICATE_WINDOW_MS) map.delete(k);
  }
}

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

async function writeEmailAuditLogs(params: {
  supabaseUrl: string;
  secretKey: string;
  actorUserId: string;
  templateKey: EmailTemplateKey;
  recipientEmail: string;
  subject: string;
  status: 'SENT' | 'FAILED' | 'DISABLED';
  providerMessageId: string | null;
  retryCount: number;
  lastError: string | null;
  isTestEmail: boolean;
}): Promise<void> {
  if (!params.secretKey || !isValidSupabaseOrigin(params.supabaseUrl)) return;
  const headers = {
    apikey: params.secretKey,
    Authorization: `Bearer ${params.secretKey}`,
    'Content-Type': 'application/json',
    Prefer: 'return=minimal',
  };
  try {
    await fetch(`${params.supabaseUrl}/rest/v1/email_delivery_logs`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        template_key: params.templateKey,
        recipient_email: params.recipientEmail,
        subject: params.subject.replace(/[\r\n]/g, ' ').slice(0, 200),
        provider: 'resend',
        provider_message_id: params.providerMessageId,
        status: params.status,
        retry_count: params.retryCount,
        last_error: params.lastError ? params.lastError.slice(0, 300) : null,
        related_entity_type: params.isTestEmail ? 'SUPER_ADMIN_TEST_EMAIL' : 'TRANSACTIONAL',
        created_by: params.actorUserId,
      }),
      signal: AbortSignal.timeout(4000),
    });
    if (params.isTestEmail) {
      await fetch(`${params.supabaseUrl}/rest/v1/security_audit_logs`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          actor_user_id: params.actorUserId,
          target_user_id: params.actorUserId,
          action: `TEST_EMAIL_${params.status}`,
          entity_type: 'email_delivery_logs',
          entity_id: params.providerMessageId,
          summary: `Super Admin test email (${params.templateKey}) -> ${params.status}`,
          metadata: { templateKey: params.templateKey, isTestEmail: true },
        }),
        signal: AbortSignal.timeout(4000),
      });
    }
  } catch {
    // Non-blocking audit logging; never leaks credentials or crashes send response
  }
}

/**
 * Reset in-memory duplicate & test-rate guards (exported for automated unit testing only).
 */
export function __resetEmailSendDedupeForTest(): void {
  RECENT_IDEMPOTENCY_KEYS.clear();
  RECENT_RECIPIENT_TEMPLATE.clear();
  TEST_EMAIL_HISTORY.clear();
}

/**
 * POST /api/email/send
 * Server-side Resend transactional email dispatcher.
 * - Strictly disabled in DEMO deployment profile.
 * - Validates Supabase URL, email header characters, template allowlist, and idempotency/cooldown.
 * - Supports authorized Super Admin test-email action (`isTestEmail: true`):
 *   restricted to active approved super_admin sending ONLY to their own verified email,
 *   rate-limited (60s cooldown & max 5/hour) and audit-logged.
 * - Bounded 1x retry on transient network / 429 / 5xx errors.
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

  const rawTo = typeof body.to === 'string' ? body.to.trim() : '';
  const to = rawTo.toLowerCase();
  const templateKey = body.templateKey;
  const lang = body.lang === 'en' ? 'en' : 'vi';
  const isTestEmail = body.isTestEmail === true;

  if (
    HAS_HEADER_INJECTION_RE.test(rawTo) ||
    !SIMPLE_EMAIL_RE.test(to) ||
    to.length > 254
  ) {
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

  if (HAS_HEADER_INJECTION_RE.test(resendFrom)) {
    res.status(500).json({
      ok: false,
      status: 'FAILED',
      code: 'INVALID_SENDER_CONFIG',
      error: 'Configured sender email header is invalid.',
    });
    return;
  }

  const supabaseUrl = (readEnv('SUPABASE_URL') || readEnv('VITE_SUPABASE_URL')).replace(/\/+$/, '');
  const publishableKey = readEnv('VITE_SUPABASE_PUBLISHABLE_KEY') || readEnv('SUPABASE_SECRET_KEY');
  const secretKey = readEnv('SUPABASE_SECRET_KEY');
  const authHeader = readHeader(req.headers, 'authorization');
  if (!authHeader.toLowerCase().startsWith('bearer ') || !isValidSupabaseOrigin(supabaseUrl) || !publishableKey) {
    res.status(401).json({
      ok: false,
      code: 'UNAUTHORIZED',
      error: 'Valid authenticated session is required to dispatch transactional email.',
    });
    return;
  }

  const token = authHeader.slice(7).trim();
  let callerUserId = '';
  let callerEmail = '';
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
    const authUser = (await authRes.json().catch(() => ({}))) as { id?: string; email?: string };
    callerUserId = typeof authUser.id === 'string' ? authUser.id : '';
    callerEmail = typeof authUser.email === 'string' ? authUser.email.trim().toLowerCase() : '';
    if (!callerUserId) {
      res.status(401).json({ ok: false, code: 'INVALID_SESSION', error: 'Authentication identity missing.' });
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

  let isActiveApprovedAdmin = false;
  let isActiveApprovedSuperAdmin = false;
  let isSuspended = false;
  if (secretKey) {
    try {
      const profRes = await fetch(
        `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(callerUserId)}&select=platform_role,role_approved,account_status&limit=1`,
        {
          method: 'GET',
          headers: {
            apikey: secretKey,
            Authorization: `Bearer ${secretKey}`,
          },
          signal: AbortSignal.timeout(4500),
        }
      );
      if (profRes.ok) {
        const rows = (await profRes.json().catch(() => [])) as Array<{
          platform_role?: string;
          role_approved?: boolean;
          account_status?: string;
        }>;
        const p = rows[0];
        if (p) {
          isSuspended = p.account_status === 'SUSPENDED';
          isActiveApprovedAdmin =
            !isSuspended &&
            p.role_approved === true &&
            (p.platform_role === 'admin' || p.platform_role === 'super_admin');
          isActiveApprovedSuperAdmin =
            !isSuspended &&
            p.role_approved === true &&
            p.platform_role === 'super_admin';
        }
      }
    } catch {
      isActiveApprovedAdmin = false;
      isActiveApprovedSuperAdmin = false;
    }
  }

  if (isSuspended) {
    res.status(403).json({
      ok: false,
      code: 'ACCOUNT_SUSPENDED',
      error: 'Suspended accounts cannot dispatch emails.',
    });
    return;
  }

  const isSelfRecipient = Boolean(callerEmail) && to === callerEmail;

  // Test email is strictly limited to active approved super_admin sending ONLY to their own verified email
  if (isTestEmail && (!isActiveApprovedSuperAdmin || !isSelfRecipient)) {
    res.status(403).json({
      ok: false,
      code: 'TEST_EMAIL_SUPER_ADMIN_ONLY',
      error: 'Test emails may only be sent by an active approved Super Admin to their own verified email address.',
    });
    return;
  }

  if (!isActiveApprovedAdmin && !(SELF_SERVICE_TEMPLATES.has(templateKey) && isSelfRecipient)) {
    res.status(403).json({
      ok: false,
      code: 'FORBIDDEN_EMAIL_DISPATCH',
      error: 'Only active approved administrators can send this email template or message other recipients.',
    });
    return;
  }

  const nowMs = Date.now();
  pruneMap(RECENT_IDEMPOTENCY_KEYS, nowMs);
  pruneMap(RECENT_RECIPIENT_TEMPLATE, nowMs);

  // Hourly rate limit specifically for Super Admin test emails
  if (isTestEmail) {
    const prevList = (TEST_EMAIL_HISTORY.get(callerUserId) || []).filter(
      (ts) => nowMs - ts < TEST_EMAIL_HOUR_WINDOW_MS
    );
    if (prevList.length >= TEST_EMAIL_MAX_PER_HOUR) {
      res.status(429).json({
        ok: false,
        status: 'RATE_LIMITED',
        code: 'TEST_EMAIL_RATE_LIMITED',
        error: `Test email limit reached (max ${TEST_EMAIL_MAX_PER_HOUR} per hour).`,
      });
      return;
    }
    TEST_EMAIL_HISTORY.set(callerUserId, prevList);
  }

  const idemHeader =
    readHeader(req.headers, 'idempotency-key') ||
    (typeof body.idempotencyKey === 'string' ? body.idempotencyKey.trim() : '');
  const safeIdemKey = idemHeader ? `${callerUserId}:${idemHeader.slice(0, 128)}` : '';
  const comboKey = `${callerUserId}:${to}:${templateKey}`;

  if (safeIdemKey) {
    const prev = RECENT_IDEMPOTENCY_KEYS.get(safeIdemKey);
    if (prev && nowMs - prev < DUPLICATE_WINDOW_MS) {
      res.status(409).json({
        ok: false,
        status: 'DUPLICATE',
        code: 'DUPLICATE_EMAIL_BLOCKED',
        error: 'Duplicate email request ignored within cooldown window.',
      });
      return;
    }
  } else {
    const prev = RECENT_RECIPIENT_TEMPLATE.get(comboKey);
    if (prev && nowMs - prev < DUPLICATE_WINDOW_MS) {
      res.status(409).json({
        ok: false,
        status: 'DUPLICATE',
        code: 'DUPLICATE_EMAIL_BLOCKED',
        error: 'Identical email already sent recently. Please wait before retrying.',
      });
      return;
    }
  }

  const rawVars = (body.variables && typeof body.variables === 'object' ? body.variables : {}) as EmailTemplateVariables;
  const rendered = renderEmailTemplate(templateKey, rawVars, lang);
  const subject = isTestEmail ? `[TEST] ${rendered.subject}` : rendered.subject;

  let attempts = 0;
  let lastStatus = 0;
  let lastErr: string | null = null;
  let messageId: string | null = null;

  while (attempts < 2) {
    attempts += 1;
    try {
      const providerRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
          ...(safeIdemKey ? { 'Idempotency-Key': safeIdemKey.slice(0, 128) } : {}),
        },
        body: JSON.stringify({
          from: resendFrom,
          to: [to],
          subject,
          html: rendered.html,
          text: rendered.text,
        }),
        signal: AbortSignal.timeout(8000),
      });

      lastStatus = providerRes.status;
      if (providerRes.ok) {
        const data = (await providerRes.json().catch(() => ({}))) as { id?: string };
        messageId = typeof data.id === 'string' ? data.id : null;
        lastErr = null;
        break;
      }

      lastErr = `Provider HTTP ${providerRes.status}`;
      const isTransient = providerRes.status === 429 || providerRes.status >= 500;
      if (!isTransient || attempts >= 2) break;
      await new Promise((r) => setTimeout(r, 250));
    } catch {
      lastErr = 'Network timeout contacting email provider';
      if (attempts >= 2) break;
      await new Promise((r) => setTimeout(r, 250));
    }
  }

  const retryCount = Math.max(0, attempts - 1);

  if (lastErr === null) {
    if (safeIdemKey) RECENT_IDEMPOTENCY_KEYS.set(safeIdemKey, nowMs);
    RECENT_RECIPIENT_TEMPLATE.set(comboKey, nowMs);
    if (isTestEmail) {
      const list = TEST_EMAIL_HISTORY.get(callerUserId) || [];
      TEST_EMAIL_HISTORY.set(callerUserId, [...list, nowMs]);
    }
    await writeEmailAuditLogs({
      supabaseUrl,
      secretKey,
      actorUserId: callerUserId,
      templateKey,
      recipientEmail: to,
      subject,
      status: 'SENT',
      providerMessageId: messageId,
      retryCount,
      lastError: null,
      isTestEmail,
    });
    res.status(200).json({
      ok: true,
      status: 'SENT',
      provider: 'resend',
      templateKey,
      isTestEmail,
      retryCount,
      messageId,
    });
    return;
  }

  await writeEmailAuditLogs({
    supabaseUrl,
    secretKey,
    actorUserId: callerUserId,
    templateKey,
    recipientEmail: to,
    subject,
    status: 'FAILED',
    providerMessageId: null,
    retryCount,
    lastError: lastErr,
    isTestEmail,
  });

  res.status(502).json({
    ok: false,
    status: 'FAILED',
    code: lastStatus > 0 ? 'PROVIDER_REJECTED' : 'PROVIDER_NETWORK_ERROR',
    retryCount,
    error: lastStatus > 0 ? `Email provider returned status ${lastStatus}.` : 'Failed to reach transactional email provider.',
  });
}
