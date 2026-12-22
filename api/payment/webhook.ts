import {
  buildWebhookEventKey,
  getPayosEnvConfig,
  isPayosSampleWebhookPayload,
  sanitizeWebhookPayloadForAudit,
  verifyPayosWebhookSignature,
} from '../_lib/payosService';
import { createServerSupabaseClient } from '../_lib/supabaseServer';

interface ApiReq {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: { code?: string; desc?: string; success?: boolean; data?: Record<string, unknown>; signature?: string };
}

interface ApiRes {
  status(code: number): ApiRes;
  json(payload: unknown): void;
}

function getHeader(req: ApiReq, name: string): string | undefined {
  const headers = req.headers || {};
  const val = headers[name.toLowerCase()] ?? headers[name];
  return Array.isArray(val) ? val[0] : val;
}

/**
 * P0 Hardened payOS Webhook Handler:
 * 1) Verifies HMAC-SHA256 signature FIRST before ANY lookup or idempotency reservation.
 * 2) Logs invalid signatures ONLY to payment_webhook_security_logs (cannot squat event_key).
 * 3) Handles sample payloads (orderCode 123 / VQRIO123) safely with ZERO DB order/revenue mutations.
 * 4) Executes verified deliveries via atomic PostgreSQL RPC `nestra_process_payos_webhook`.
 * 5) Stores strictly minimized payload fields (strips counter-account numbers/names).
 * 6) Checks EVERY Supabase error and returns HTTP 500 on failure (never fakes 200 OK).
 */
export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed. Use POST.' });
    return;
  }

  const cfg = getPayosEnvConfig();
  if (!cfg.configured) {
    res.status(503).json({
      error: 'Webhook payOS chưa được cấu hình (PAYMENT_MODE=DISABLED).',
      code: 'PAYMENT_NOT_CONFIGURED',
    });
    return;
  }

  const supabase = createServerSupabaseClient();
  if (!supabase) {
    res.status(503).json({ error: 'Server Supabase chưa sẵn sàng để đối soát webhook.' });
    return;
  }

  const payload = req.body || {};
  const data = payload.data && typeof payload.data === 'object' ? payload.data : undefined;
  const signature = typeof payload.signature === 'string' ? payload.signature : undefined;
  const orderCode = Number(data?.orderCode);
  const minimizedPayload = sanitizeWebhookPayloadForAudit(data);

  // STEP 1: Verify HMAC-SHA256 FIRST before touching payment_webhook_events or payment_orders!
  if (!verifyPayosWebhookSignature(data, signature, cfg.checksumKey)) {
    const sourceHint = (getHeader(req, 'x-forwarded-for') || '').split(',')[0].trim().slice(0, 64) || null;
    const { error: secLogErr } = await supabase.from('payment_webhook_security_logs').insert({
      provider: 'PAYOS',
      order_code: Number.isFinite(orderCode) && orderCode > 0 ? orderCode : null,
      reason: data ? 'INVALID_SIGNATURE' : 'MALFORMED_PAYLOAD',
      signature_prefix: signature ? signature.trim().toLowerCase().slice(0, 12) : null,
      source_hint: sourceHint,
      minimized_payload: minimizedPayload,
    });

    if (secLogErr) {
      // Do not leak DB details to caller; still reject unauthorized webhook with 401
      res.status(401).json({
        ok: false,
        status: 'REJECTED_SIGNATURE',
        duplicate: false,
        message: 'Invalid payOS webhook signature.',
      });
      return;
    }

    res.status(401).json({
      ok: false,
      status: 'REJECTED_SIGNATURE',
      duplicate: false,
      message: 'Invalid payOS webhook signature.',
    });
    return;
  }

  // STEP 2: Safely acknowledge payOS verification sample payload without creating fake orders/revenue
  if (isPayosSampleWebhookPayload(data!)) {
    res.status(200).json({
      ok: true,
      status: 'SAMPLE_VERIFIED',
      duplicate: false,
      message: 'Sample payOS webhook verified safely (no real order mutated).',
    });
    return;
  }

  if (!Number.isInteger(orderCode) || orderCode <= 0) {
    res.status(400).json({
      ok: false,
      status: 'MALFORMED_PAYLOAD',
      message: 'Invalid orderCode in verified webhook payload.',
    });
    return;
  }

  const reference = typeof data?.reference === 'string' ? data.reference.trim() : '';
  const eventKey = buildWebhookEventKey(orderCode, reference, signature);
  const receivedAmount = data?.amount === undefined || data?.amount === null ? null : Number(data.amount);
  const validIntegerAmount =
    receivedAmount !== null && Number.isInteger(receivedAmount) ? receivedAmount : null;

  // STEP 3: Execute atomic transactional RPC in PostgreSQL
  const { data: rpcResult, error: rpcErr } = await supabase.rpc('nestra_process_payos_webhook', {
    p_event_key: eventKey,
    p_order_code: orderCode,
    p_reference: reference || null,
    p_received_amount_vnd: validIntegerAmount,
    p_currency: String(data?.currency || 'VND'),
    p_envelope_code: payload.code ? String(payload.code) : '00',
    p_data_code: data?.code ? String(data.code) : '00',
    p_success: payload.success === undefined ? null : Boolean(payload.success),
    p_minimized_payload: {
      ...minimizedPayload,
      envelopeCode: payload.code ? String(payload.code) : '00',
      success: payload.success !== false,
    },
  });

  if (rpcErr || !rpcResult || typeof rpcResult !== 'object') {
    res.status(500).json({
      ok: false,
      status: 'DATABASE_ERROR',
      message: 'Failed to commit verified webhook transactionally.',
    });
    return;
  }

  const parsed = rpcResult as {
    httpStatus?: number;
    processingStatus?: string;
    duplicate?: boolean;
    message?: string;
  };
  const httpStatus = typeof parsed.httpStatus === 'number' ? parsed.httpStatus : 200;

  res.status(httpStatus).json({
    ok: httpStatus < 400,
    status: parsed.processingStatus || 'PROCESSED',
    duplicate: Boolean(parsed.duplicate),
    message: parsed.message || 'Webhook processed.',
  });
}
