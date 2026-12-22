import crypto from 'node:crypto';
import type { PaymentOrderStatus } from './paymentCatalog.js';

export interface PaymentOrderRecord {
  orderCode: number;
  amountVnd: number;
  currency: 'VND';
  status: PaymentOrderStatus;
  userId: string;
  expiresAtIso?: string;
}

export const ALLOWED_WEBHOOK_PROCESSING_STATUSES = [
  'SAMPLE_VERIFIED',
  'PROCESSED',
  'DUPLICATE',
  'REJECTED_SIGNATURE',
  'REJECTED_STATUS',
  'AMOUNT_MISMATCH',
  'ORDER_EXPIRED',
  'ORDER_CANCELLED',
  'ORDER_NOT_FOUND',
] as const;

export type WebhookProcessingStatus = (typeof ALLOWED_WEBHOOK_PROCESSING_STATUSES)[number];

export interface WebhookProcessResult {
  httpStatus: number;
  processingStatus: WebhookProcessingStatus;
  duplicate: boolean;
  reconciliationStatus?: 'MATCHED' | 'MISMATCH' | 'MANUAL_REVIEW';
  nextOrderStatus?: PaymentOrderStatus;
  message: string;
}

export function validateWebhookRpcResult(
  raw: unknown
):
  | {
      ok: true;
      value: {
        httpStatus: number;
        processingStatus: WebhookProcessingStatus;
        duplicate: boolean;
        message: string;
      };
    }
  | { ok: false; reason: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, reason: 'RPC response is not a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.httpStatus !== 'number' ||
    !Number.isInteger(obj.httpStatus) ||
    obj.httpStatus < 200 ||
    obj.httpStatus > 599
  ) {
    return { ok: false, reason: 'RPC response has invalid httpStatus.' };
  }
  if (
    typeof obj.processingStatus !== 'string' ||
    !(ALLOWED_WEBHOOK_PROCESSING_STATUSES as readonly string[]).includes(obj.processingStatus)
  ) {
    return { ok: false, reason: 'RPC response has unknown processingStatus.' };
  }
  if (typeof obj.duplicate !== 'boolean') {
    return { ok: false, reason: 'RPC response missing boolean duplicate flag.' };
  }
  return {
    ok: true,
    value: {
      httpStatus: obj.httpStatus,
      processingStatus: obj.processingStatus as WebhookProcessingStatus,
      duplicate: obj.duplicate,
      message: typeof obj.message === 'string' && obj.message.trim() ? obj.message : 'Webhook processed.',
    },
  };
}

/**
 * Canonical sorted query-string HMAC-SHA256 builder per payOS webhook specification.
 * Pure Node crypto — zero external SDK imports.
 */
export function computePayosWebhookSignature(
  data: Record<string, unknown>,
  checksumKey: string
): string {
  const sortedKeys = Object.keys(data).sort();
  const query = sortedKeys
    .map((key) => {
      const rawVal = data[key];
      let val: string;
      if (rawVal === null || rawVal === undefined || rawVal === 'null' || rawVal === 'undefined') {
        val = '';
      } else if (Array.isArray(rawVal)) {
        val = JSON.stringify(rawVal);
      } else if (typeof rawVal === 'object') {
        val = JSON.stringify(rawVal);
      } else {
        val = String(rawVal);
      }
      return `${key}=${val}`;
    })
    .join('&');
  return crypto.createHmac('sha256', checksumKey).update(query).digest('hex');
}

export function verifyPayosWebhookSignature(
  data: Record<string, unknown> | undefined,
  signature: string | undefined,
  checksumKey: string
): boolean {
  if (!data || typeof data !== 'object' || !signature || typeof signature !== 'string' || !checksumKey) {
    return false;
  }
  const expected = computePayosWebhookSignature(data, checksumKey);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature.trim().toLowerCase(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Strict validator for the official payOS webhook registration test sample.
 * MUST ONLY be invoked AFTER HMAC-SHA256 signature verification succeeds.
 * Never classifies a payload solely by `orderCode === 123` OR `description === 'VQRIO123'`.
 */
export function isPayosSampleWebhookPayload(
  data: Record<string, unknown>,
  envelope?: { code?: unknown; success?: unknown }
): boolean {
  if (!data || typeof data !== 'object') return false;
  const orderCode = Number(data.orderCode);
  const description = typeof data.description === 'string' ? data.description.trim().toUpperCase() : '';
  const amount = Number(data.amount);
  const currency = typeof data.currency === 'string' ? data.currency.trim().toUpperCase() : '';
  const envelopeOk =
    envelope === undefined ||
    ((envelope.code === undefined || String(envelope.code) === '00') &&
      (envelope.success === undefined || envelope.success === true));

  const matchesCoreSample =
    orderCode === 123 &&
    description === 'VQRIO123' &&
    amount === 3000 &&
    currency === 'VND' &&
    envelopeOk;

  if (!matchesCoreSample) return false;

  // Guard against real orders reusing sample strings with an official payment link/reference if not matching payOS sample format
  const paymentLinkId = typeof data.paymentLinkId === 'string' ? data.paymentLinkId.trim() : '';
  const reference = typeof data.reference === 'string' ? data.reference.trim() : '';
  if (paymentLinkId && paymentLinkId !== '124c33293c43417ab7879e14c8d9eb18') {
    return false;
  }
  if (reference && !/^TF\d{8,}/i.test(reference) && reference.length > 0 && reference !== 'TF230204212323') {
    return false;
  }
  return true;
}

/**
 * Strips unnecessary/sensitive banking counter-account fields before storing webhook audit JSON.
 */
export function sanitizeWebhookPayloadForAudit(
  data: Record<string, unknown> | undefined
): Record<string, unknown> {
  if (!data || typeof data !== 'object') return {};
  const allowedKeys = [
    'orderCode',
    'amount',
    'currency',
    'code',
    'desc',
    'reference',
    'transactionDateTime',
    'paymentLinkId',
  ] as const;
  const minimized: Record<string, unknown> = {};
  for (const key of allowedKeys) {
    if (key in data && data[key] !== undefined) {
      minimized[key] = data[key];
    }
  }
  return minimized;
}

export function buildWebhookEventKey(
  orderCode: number,
  reference: string | undefined,
  signature: string | undefined
): string {
  const ref = (reference || '').trim();
  const sig = (signature || '').trim().toLowerCase().slice(0, 32);
  return `payos:${Number.isFinite(orderCode) ? orderCode : 0}:${ref || sig || 'none'}`;
}

/**
 * Pure, testable webhook processor enforcing HMAC-SHA256 verification,
 * strict sample payload recognition, status checks, amount/currency matching,
 * expiration/cancel review, and idempotency.
 */
export function evaluatePayosWebhookEvent(input: {
  payload: { code?: string; desc?: string; success?: boolean; data?: Record<string, unknown>; signature?: string };
  checksumKey: string;
  existingOrder?: PaymentOrderRecord | null;
  processedEventKeys: Set<string>;
  nowIso?: string;
}): WebhookProcessResult {
  const data = input.payload?.data;
  const signature = input.payload?.signature;

  if (!verifyPayosWebhookSignature(data, signature, input.checksumKey)) {
    return {
      httpStatus: 401,
      processingStatus: 'REJECTED_SIGNATURE',
      duplicate: false,
      message: 'Invalid payOS webhook signature.',
    };
  }

  if (isPayosSampleWebhookPayload(data!, input.payload)) {
    return {
      httpStatus: 200,
      processingStatus: 'SAMPLE_VERIFIED',
      duplicate: false,
      message: 'Sample payOS webhook verified safely (no real order mutated).',
    };
  }

  const orderCode = Number(data!.orderCode);
  const reference = String(data!.reference || '');
  const eventKey = `payos:${orderCode}:${reference || signature}`;

  if (input.processedEventKeys.has(eventKey)) {
    return {
      httpStatus: 200,
      processingStatus: 'DUPLICATE',
      duplicate: true,
      message: 'Duplicate webhook delivery acknowledged idempotently.',
    };
  }

  if (!input.existingOrder || input.existingOrder.orderCode !== orderCode) {
    return {
      httpStatus: 404,
      processingStatus: 'ORDER_NOT_FOUND',
      duplicate: false,
      message: `Order ${orderCode} not found.`,
    };
  }

  if (input.existingOrder.status === 'PAID_VERIFIED') {
    return {
      httpStatus: 200,
      processingStatus: 'DUPLICATE',
      duplicate: true,
      nextOrderStatus: 'PAID_VERIFIED',
      message: 'Order already marked PAID_VERIFIED.',
    };
  }

  // Never default missing envelope code or success flag to success
  const envelopeCode = typeof input.payload?.code === 'string' ? input.payload.code.trim() : '';
  const hasExplicitDataCode = data?.code !== undefined && data?.code !== null;
  const dataCode = hasExplicitDataCode
    ? typeof data?.code === 'string'
      ? data.code.trim()
      : 'INVALID'
    : '00';
  const isSuccessTrue = input.payload?.success === true;

  if (!isSuccessTrue || envelopeCode !== '00' || dataCode !== '00') {
    return {
      httpStatus: 422,
      processingStatus: 'REJECTED_STATUS',
      duplicate: false,
      reconciliationStatus: 'MANUAL_REVIEW',
      nextOrderStatus: 'FAILED',
      message: `Payment status not explicitly successful (code=${envelopeCode || 'MISSING'}, dataCode=${dataCode}, success=${String(input.payload?.success)}).`,
    };
  }

  const receivedAmount =
    data!.amount === undefined || data!.amount === null ? Number.NaN : Number(data!.amount);
  const currency = typeof data!.currency === 'string' ? data!.currency.trim().toUpperCase() : '';
  if (!Number.isInteger(receivedAmount) || receivedAmount !== input.existingOrder.amountVnd || currency !== 'VND') {
    return {
      httpStatus: 409,
      processingStatus: 'AMOUNT_MISMATCH',
      duplicate: false,
      reconciliationStatus: 'MISMATCH',
      nextOrderStatus: 'AMOUNT_MISMATCH',
      message: `Amount/currency mismatch: expected ${input.existingOrder.amountVnd} VND, got ${receivedAmount} ${currency || 'MISSING'}.`,
    };
  }

  if (input.existingOrder.status === 'CANCELLED') {
    return {
      httpStatus: 409,
      processingStatus: 'ORDER_CANCELLED',
      duplicate: false,
      reconciliationStatus: 'MANUAL_REVIEW',
      message: 'Payment arrived for a cancelled order — flagged for manual reconciliation.',
    };
  }

  const nowIso = input.nowIso || new Date().toISOString();
  if (
    input.existingOrder.status === 'EXPIRED' ||
    (input.existingOrder.expiresAtIso && input.existingOrder.expiresAtIso < nowIso)
  ) {
    return {
      httpStatus: 409,
      processingStatus: 'ORDER_EXPIRED',
      duplicate: false,
      reconciliationStatus: 'MANUAL_REVIEW',
      nextOrderStatus: 'EXPIRED',
      message: 'Payment arrived after order expiration — flagged for manual reconciliation.',
    };
  }

  return {
    httpStatus: 200,
    processingStatus: 'PROCESSED',
    duplicate: false,
    reconciliationStatus: 'MATCHED',
    nextOrderStatus: 'PAID_VERIFIED',
    message: 'Webhook verified and reconciled.',
  };
}
