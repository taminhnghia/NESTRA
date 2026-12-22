import { getPayosEnvConfig, getServerSupabaseEnvConfig } from '../_lib/paymentEnv.js';
import {
  classifySafeErrorCategory,
  createRequestId,
  logSafeServerEvent,
} from '../_lib/paymentLogger.js';
import {
  buildWebhookEventKey,
  isPayosSampleWebhookPayload,
  sanitizeWebhookPayloadForAudit,
  validateWebhookRpcResult,
  verifyPayosWebhookSignature,
} from '../_lib/payosWebhook.js';
import { createServerSupabaseClientAsync } from '../_lib/supabasePaymentPersistence.js';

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

function getHeader(req: ApiReq, name: string): string | undefined {
  const headers = req.headers || {};
  const val = headers[name.toLowerCase()] ?? headers[name];
  return Array.isArray(val) ? val[0] : val;
}

/**
 * P0 Hardened payOS Webhook Handler — strict 8-step execution order:
 * 1) Validate HTTP method (POST only).
 * 2) Validate request body structure (JSON object with object `data` and string `signature`).
 * 3) Check required webhook configuration (PAYOS_CHECKSUM_KEY).
 * 4) Verify payOS HMAC-SHA256 signature timing-safely BEFORE any DB lookup or sample shortcut.
 * 5) Recognize the official signed registration sample using strict multi-field validation.
 * 6) Acknowledge verified sample with HTTP 200 and ZERO database initialization/mutations.
 * 7) Initialize Supabase lazily ONLY for real verified business events requiring persistence.
 * 8) Process verified payment events atomically via `nestra_process_payos_webhook` RPC.
 */
export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  const requestId = createRequestId(getHeader(req, 'x-request-id') || getHeader(req, 'x-vercel-id'));
  res.setHeader?.('Cache-Control', 'no-store');
  res.setHeader?.('X-Request-Id', requestId);

  try {
    // 1. Validate HTTP method
    if (req.method !== 'POST') {
      res.status(405).json({
        ok: false,
        code: 'METHOD_NOT_ALLOWED',
        requestId,
        error: 'Method Not Allowed. Use POST.',
      });
      return;
    }

    // 2. Validate request structure
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({
        ok: false,
        status: 'MALFORMED_PAYLOAD',
        requestId,
        error: 'Webhook request body must be a JSON object.',
      });
      return;
    }

    const payload = req.body as {
      code?: string;
      desc?: string;
      success?: boolean;
      data?: Record<string, unknown>;
      signature?: string;
    };
    const data =
      payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)
        ? payload.data
        : undefined;
    const signature = typeof payload.signature === 'string' ? payload.signature : undefined;

    if (!data || !signature) {
      res.status(400).json({
        ok: false,
        status: 'MALFORMED_PAYLOAD',
        requestId,
        error: 'Missing required webhook data or signature.',
      });
      return;
    }

    // 3. Check required webhook configuration (checksum key)
    const cfg = getPayosEnvConfig();
    if (!cfg.webhookConfigured) {
      logSafeServerEvent('warn', 'WEBHOOK_NOT_CONFIGURED', requestId, {
        missingChecksumKey: true,
      });
      res.status(503).json({
        ok: false,
        code: 'PAYMENT_NOT_CONFIGURED',
        requestId,
        error: 'Webhook payOS chưa được cấu hình (missing PAYOS_CHECKSUM_KEY).',
      });
      return;
    }

    const orderCode = Number(data.orderCode);
    const minimizedPayload = sanitizeWebhookPayloadForAudit(data);

    // 4. Verify payOS HMAC-SHA256 signature FIRST
    if (!verifyPayosWebhookSignature(data, signature, cfg.checksumKey)) {
      logSafeServerEvent('warn', 'WEBHOOK_INVALID_SIGNATURE', requestId, {
        orderCode: Number.isFinite(orderCode) ? orderCode : null,
      });

      // Best-effort security log ONLY if Supabase is already configured; never fail open
      if (getServerSupabaseEnvConfig().configured) {
        try {
          const sb = await createServerSupabaseClientAsync();
          if (sb) {
            const sourceHint = (getHeader(req, 'x-forwarded-for') || '').split(',')[0].trim().slice(0, 64) || null;
            await sb.from('payment_webhook_security_logs').insert({
              provider: 'PAYOS',
              order_code: Number.isFinite(orderCode) && orderCode > 0 ? orderCode : null,
              reason: 'INVALID_SIGNATURE',
              signature_prefix: signature.trim().toLowerCase().slice(0, 12),
              source_hint: sourceHint,
              minimized_payload: minimizedPayload,
            });
          }
        } catch {
          logSafeServerEvent('warn', 'WEBHOOK_SECURITY_LOG_FAILED', requestId);
        }
      }

      res.status(401).json({
        ok: false,
        status: 'REJECTED_SIGNATURE',
        duplicate: false,
        requestId,
        message: 'Invalid payOS webhook signature.',
      });
      return;
    }

    // 5 & 6. Recognize official signed registration sample strictly — ZERO DB mutations/init
    if (isPayosSampleWebhookPayload(data, payload)) {
      logSafeServerEvent('info', 'WEBHOOK_SAMPLE_VERIFIED', requestId);
      res.status(200).json({
        ok: true,
        status: 'SAMPLE_VERIFIED',
        duplicate: false,
        requestId,
        message: 'Sample payOS webhook verified safely (no real order mutated).',
      });
      return;
    }

    if (!Number.isInteger(orderCode) || orderCode <= 0) {
      res.status(400).json({
        ok: false,
        status: 'MALFORMED_PAYLOAD',
        requestId,
        message: 'Invalid orderCode in verified webhook payload.',
      });
      return;
    }

    // 7. Lazily initialize Supabase ONLY for real verified business events
    const supabase = await createServerSupabaseClientAsync();
    if (!supabase) {
      logSafeServerEvent('error', 'WEBHOOK_SUPABASE_UNAVAILABLE', requestId, { orderCode });
      res.status(503).json({
        ok: false,
        code: 'SUPABASE_NOT_CONFIGURED',
        requestId,
        error: 'Server Supabase chưa sẵn sàng để đối soát webhook.',
      });
      return;
    }

    const reference = typeof data.reference === 'string' ? data.reference.trim() : '';
    const paymentLinkId = typeof data.paymentLinkId === 'string' ? data.paymentLinkId.trim() : '';
    const currency = typeof data.currency === 'string' ? data.currency.trim().toUpperCase() : '';
    const envelopeCode = typeof payload.code === 'string' ? payload.code.trim() : '';
    const hasExplicitDataCode = data.code !== undefined && data.code !== null;
    const dataCode = hasExplicitDataCode
      ? typeof data.code === 'string'
        ? data.code.trim()
        : 'INVALID'
      : '';
    const explicitSuccess = typeof payload.success === 'boolean' ? payload.success : null;

    const receivedAmount = data.amount === undefined || data.amount === null ? null : Number(data.amount);
    const validIntegerAmount =
      receivedAmount !== null && Number.isInteger(receivedAmount) ? receivedAmount : null;

    // Require explicit signed envelope status/currency/identifier fields — never default missing code/success to '00'/true
    if (!envelopeCode || explicitSuccess === null || !currency || (!reference && !paymentLinkId)) {
      logSafeServerEvent('warn', 'WEBHOOK_MISSING_SIGNED_FIELDS', requestId, { orderCode });
      res.status(400).json({
        ok: false,
        status: 'MALFORMED_PAYLOAD',
        requestId,
        message: 'Verified webhook payload is missing required transaction fields.',
      });
      return;
    }

    const eventKey = buildWebhookEventKey(orderCode, reference || paymentLinkId, signature);

    // 8. Process verified payment event atomically via PostgreSQL RPC
    const { data: rpcResult, error: rpcErr } = await supabase.rpc('nestra_process_payos_webhook', {
      p_event_key: eventKey,
      p_order_code: orderCode,
      p_reference: reference || paymentLinkId || null,
      p_received_amount_vnd: validIntegerAmount,
      p_currency: currency,
      p_envelope_code: envelopeCode,
      p_data_code: dataCode || (envelopeCode === '00' && explicitSuccess ? '00' : 'MISSING'),
      p_success: explicitSuccess,
      p_minimized_payload: {
        ...minimizedPayload,
        envelopeCode,
        success: explicitSuccess,
      },
    });

    if (rpcErr) {
      logSafeServerEvent('error', 'WEBHOOK_DB_ERROR', requestId, { orderCode });
      res.status(500).json({
        ok: false,
        status: 'DATABASE_ERROR',
        requestId,
        message: 'Failed to commit verified webhook transactionally.',
      });
      return;
    }

    const validatedRpc = validateWebhookRpcResult(rpcResult);
    if (!validatedRpc.ok) {
      logSafeServerEvent('error', 'WEBHOOK_MALFORMED_RPC_RESPONSE', requestId, { orderCode });
      res.status(500).json({
        ok: false,
        status: 'DATABASE_ERROR',
        requestId,
        message: 'Webhook reconciliation returned an unexpected response.',
      });
      return;
    }

    res.status(validatedRpc.value.httpStatus).json({
      ok: validatedRpc.value.httpStatus < 400,
      status: validatedRpc.value.processingStatus,
      duplicate: validatedRpc.value.duplicate,
      requestId,
      message: validatedRpc.value.message,
    });
  } catch (err) {
    const category = classifySafeErrorCategory(err);
    logSafeServerEvent('error', category, requestId, { route: '/api/payment/webhook' });
    res.status(500).json({
      ok: false,
      code: category,
      requestId,
      error: 'Internal error while processing payOS webhook.',
    });
  }
}
