import crypto from 'node:crypto';
import type { PaymentOrderStatus } from './paymentCatalog.js';

export const PAYOS_SAMPLE_ORDER_CODE = 123;
export const PAYOS_SAMPLE_DESCRIPTION = 'VQRIO123';
export const PAYOS_SAMPLE_AMOUNT_VND = 3000;
export const PAYOS_SAMPLE_LINK_ID = '124c33293c43417ab7879e14c8d9eb18';

export interface PaymentOrderRecord {
  orderCode: number;
  amountVnd: number;
  currency: 'VND';
  status: PaymentOrderStatus;
  userId: string;
  paymentLinkId?: string;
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

export const ALLOWED_RPC_PROCESSING_STATUSES = [
  'PROCESSED',
  'DUPLICATE',
  'REJECTED_SIGNATURE',
  'REJECTED_STATUS',
  'AMOUNT_MISMATCH',
  'ORDER_EXPIRED',
  'ORDER_CANCELLED',
  'ORDER_NOT_FOUND',
] as const;

export const ALLOWED_RECONCILIATION_STATUSES = ['MATCHED', 'MISMATCH', 'MANUAL_REVIEW'] as const;
export const ALLOWED_ORDER_STATUSES = [
  'PENDING',
  'PAID_VERIFIED',
  'CANCELLED',
  'EXPIRED',
  'AMOUNT_MISMATCH',
  'FAILED',
] as const;

export type WebhookProcessingStatus = (typeof ALLOWED_WEBHOOK_PROCESSING_STATUSES)[number];
export type RpcProcessingStatus = (typeof ALLOWED_RPC_PROCESSING_STATUSES)[number];
export type ReconciliationStatus = (typeof ALLOWED_RECONCILIATION_STATUSES)[number];

export interface WebhookProcessResult {
  httpStatus: number;
  processingStatus: WebhookProcessingStatus;
  duplicate: boolean;
  reconciliationStatus?: ReconciliationStatus;
  nextOrderStatus?: PaymentOrderStatus;
  verificationRequired?: boolean;
  message: string;
}

/**
 * Strictly parses positive safe integers without coercing booleans, arrays, objects,
 * floats, scientific notation, or whitespace-padded strings.
 */
export function parseStrictPositiveSafeInt(raw: unknown): number | null {
  if (typeof raw === 'number') {
    if (!Number.isSafeInteger(raw) || raw <= 0) return null;
    return raw;
  }
  if (typeof raw === 'string') {
    if (!/^[1-9]\d{0,15}$/.test(raw)) return null;
    const parsed = Number(raw);
    if (!Number.isSafeInteger(parsed) || parsed <= 0) return null;
    return parsed;
  }
  return null;
}

export interface ValidatedWebhookFields {
  orderCode: number;
  amountVnd: number | null;
  currency: string;
  signedDataCode: string | null;
  unsignedEnvelopeCode: string | null;
  unsignedSuccess: boolean | null;
  reference: string;
  paymentLinkId: string;
  identifier: string;
}

/**
 * Shared validator invoked by BOTH the pure evaluator and HTTP webhook handler.
 * Never derives a missing signed transaction field (`data.code`) from unsigned envelope fields.
 */
export function validateVerifiedWebhookData(
  data: Record<string, unknown>,
  envelope?: { code?: unknown; success?: unknown }
): { ok: true; fields: ValidatedWebhookFields } | { ok: false; reason: string } {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, reason: 'Webhook data must be a plain JSON object.' };
  }

  const orderCode = parseStrictPositiveSafeInt(data.orderCode);
  if (orderCode === null) {
    return { ok: false, reason: 'orderCode must be a positive safe integer.' };
  }
  if (orderCode === PAYOS_SAMPLE_ORDER_CODE) {
    return { ok: false, reason: 'Reserved registration sample orderCode cannot mutate real orders.' };
  }

  const amountVnd =
    data.amount === undefined || data.amount === null ? null : parseStrictPositiveSafeInt(data.amount);
  const currency = typeof data.currency === 'string' ? data.currency.trim().toUpperCase() : '';
  if (!currency || currency.length > 8) {
    return { ok: false, reason: 'Missing or invalid currency inside signed webhook data.' };
  }

  const reference =
    typeof data.reference === 'string' && data.reference.trim().length <= 128
      ? data.reference.trim()
      : '';
  const paymentLinkId =
    typeof data.paymentLinkId === 'string' && data.paymentLinkId.trim().length <= 128
      ? data.paymentLinkId.trim()
      : '';
  const identifier = reference || paymentLinkId;
  if (!identifier) {
    return { ok: false, reason: 'Missing transaction reference or paymentLinkId inside signed webhook data.' };
  }

  // Signed transaction status comes strictly from `data.code` — NEVER from unsigned envelope fields
  const signedDataCode =
    typeof data.code === 'string' && data.code.trim().length > 0 && data.code.trim().length <= 16
      ? data.code.trim()
      : null;

  // Unsigned envelope metadata is supplementary only
  const unsignedEnvelopeCode =
    typeof envelope?.code === 'string' && envelope.code.trim().length > 0 && envelope.code.trim().length <= 16
      ? envelope.code.trim()
      : null;
  const unsignedSuccess = typeof envelope?.success === 'boolean' ? envelope.success : null;

  return {
    ok: true,
    fields: {
      orderCode,
      amountVnd,
      currency,
      signedDataCode,
      unsignedEnvelopeCode,
      unsignedSuccess,
      reference,
      paymentLinkId,
      identifier,
    },
  };
}

/**
 * Strictly validates RPC reconciliation output, forbidding `SAMPLE_VERIFIED`
 * and rejecting contradictory httpStatus / processingStatus / duplicate / state combinations.
 */
export function validateWebhookRpcResult(
  raw: unknown
):
  | {
      ok: true;
      value: {
        httpStatus: number;
        processingStatus: RpcProcessingStatus;
        duplicate: boolean;
        reconciliationStatus?: ReconciliationStatus;
        nextOrderStatus?: PaymentOrderStatus;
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
    !(ALLOWED_RPC_PROCESSING_STATUSES as readonly string[]).includes(obj.processingStatus)
  ) {
    return { ok: false, reason: 'RPC response has disallowed or unknown processingStatus.' };
  }
  if (typeof obj.duplicate !== 'boolean') {
    return { ok: false, reason: 'RPC response missing boolean duplicate flag.' };
  }

  const reconciliationStatus =
    obj.reconciliationStatus === undefined || obj.reconciliationStatus === null
      ? undefined
      : typeof obj.reconciliationStatus === 'string' &&
        (ALLOWED_RECONCILIATION_STATUSES as readonly string[]).includes(obj.reconciliationStatus)
      ? (obj.reconciliationStatus as ReconciliationStatus)
      : null;
  if (reconciliationStatus === null) {
    return { ok: false, reason: 'RPC response has invalid reconciliationStatus.' };
  }

  const nextOrderStatus =
    obj.nextOrderStatus === undefined || obj.nextOrderStatus === null
      ? undefined
      : typeof obj.nextOrderStatus === 'string' &&
        (ALLOWED_ORDER_STATUSES as readonly string[]).includes(obj.nextOrderStatus)
      ? (obj.nextOrderStatus as PaymentOrderStatus)
      : null;
  if (nextOrderStatus === null) {
    return { ok: false, reason: 'RPC response has invalid nextOrderStatus.' };
  }

  const status = obj.processingStatus as RpcProcessingStatus;
  const http = obj.httpStatus;
  const dup = obj.duplicate;

  // Enforce strict state consistency — no contradictory success/failure combinations
  const validMatrix: Record<RpcProcessingStatus, () => boolean> = {
    PROCESSED: () =>
      http === 200 &&
      dup === false &&
      (reconciliationStatus === undefined || reconciliationStatus === 'MATCHED') &&
      (nextOrderStatus === undefined || nextOrderStatus === 'PAID_VERIFIED'),
    DUPLICATE: () =>
      http === 200 &&
      dup === true &&
      (nextOrderStatus === undefined || nextOrderStatus === 'PAID_VERIFIED'),
    REJECTED_SIGNATURE: () => http === 401 && dup === false && nextOrderStatus === undefined,
    ORDER_NOT_FOUND: () => http === 404 && dup === false && nextOrderStatus === undefined,
    REJECTED_STATUS: () =>
      http === 422 &&
      dup === false &&
      (reconciliationStatus === undefined || reconciliationStatus === 'MANUAL_REVIEW') &&
      (nextOrderStatus === undefined || nextOrderStatus === 'FAILED'),
    AMOUNT_MISMATCH: () =>
      http === 409 &&
      dup === false &&
      (reconciliationStatus === undefined || reconciliationStatus === 'MISMATCH') &&
      (nextOrderStatus === undefined || nextOrderStatus === 'AMOUNT_MISMATCH'),
    ORDER_CANCELLED: () =>
      http === 409 &&
      dup === false &&
      (reconciliationStatus === undefined || reconciliationStatus === 'MANUAL_REVIEW') &&
      nextOrderStatus === undefined,
    ORDER_EXPIRED: () =>
      http === 409 &&
      dup === false &&
      (reconciliationStatus === undefined || reconciliationStatus === 'MANUAL_REVIEW') &&
      (nextOrderStatus === undefined || nextOrderStatus === 'EXPIRED'),
  };

  if (!validMatrix[status]()) {
    return { ok: false, reason: `Contradictory RPC response combination for ${status}.` };
  }

  return {
    ok: true,
    value: {
      httpStatus: http,
      processingStatus: status,
      duplicate: dup,
      reconciliationStatus,
      nextOrderStatus,
      message:
        typeof obj.message === 'string' && obj.message.trim()
          ? obj.message.trim().slice(0, 240)
          : 'Webhook processed.',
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
  if (!data || typeof data !== 'object' || Array.isArray(data) || !signature || typeof signature !== 'string' || !checksumKey) {
    return false;
  }
  const trimmedSig = signature.trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(trimmedSig)) return false;
  const expected = computePayosWebhookSignature(data, checksumKey);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(trimmedSig, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Strict validator for the official payOS webhook registration test sample.
 * MUST ONLY be invoked AFTER HMAC-SHA256 signature verification succeeds.
 */
export function isPayosSampleWebhookPayload(
  data: Record<string, unknown>,
  envelope?: { code?: unknown; success?: unknown }
): boolean {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  const orderCode = parseStrictPositiveSafeInt(data.orderCode);
  const amount = parseStrictPositiveSafeInt(data.amount);
  const description = typeof data.description === 'string' ? data.description.trim().toUpperCase() : '';
  const currency = typeof data.currency === 'string' ? data.currency.trim().toUpperCase() : '';
  const signedCodeOk = data.code === undefined || (typeof data.code === 'string' && data.code.trim() === '00');
  const envelopeOk =
    envelope === undefined ||
    ((envelope.code === undefined || (typeof envelope.code === 'string' && envelope.code.trim() === '00')) &&
      (envelope.success === undefined || envelope.success === true));

  const matchesCoreSample =
    orderCode === PAYOS_SAMPLE_ORDER_CODE &&
    description === PAYOS_SAMPLE_DESCRIPTION &&
    amount === PAYOS_SAMPLE_AMOUNT_VND &&
    currency === 'VND' &&
    signedCodeOk &&
    envelopeOk;

  if (!matchesCoreSample) return false;

  const paymentLinkId = typeof data.paymentLinkId === 'string' ? data.paymentLinkId.trim() : '';
  const reference = typeof data.reference === 'string' ? data.reference.trim() : '';
  if (paymentLinkId && paymentLinkId !== PAYOS_SAMPLE_LINK_ID) {
    return false;
  }
  if (reference && !/^TF\d{8,}/i.test(reference) && reference !== 'TF230204212323') {
    return false;
  }
  return true;
}

/**
 * Strictly validates and strips unnecessary/sensitive fields before storing webhook audit JSON.
 * Rejects nested objects, arrays, booleans, and oversized strings even under allowed field names.
 */
export function sanitizeWebhookPayloadForAudit(
  data: Record<string, unknown> | undefined
): Record<string, unknown> {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
  const minimized: Record<string, unknown> = {};

  const orderCode = parseStrictPositiveSafeInt(data.orderCode);
  if (orderCode !== null) minimized.orderCode = orderCode;

  const amount = parseStrictPositiveSafeInt(data.amount);
  if (amount !== null) minimized.amount = amount;

  const stringLimits: ReadonlyArray<[string, number]> = [
    ['currency', 8],
    ['code', 16],
    ['desc', 160],
    ['reference', 128],
    ['transactionDateTime', 64],
    ['paymentLinkId', 128],
  ];
  for (const [key, maxLen] of stringLimits) {
    const val = data[key];
    if (typeof val === 'string') {
      minimized[key] = val.trim().slice(0, maxLen);
    }
  }
  return minimized;
}

export function buildWebhookEventKey(
  orderCode: number,
  identifier: string | undefined,
  signature: string | undefined
): string {
  const ref = (identifier || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 96);
  const sig = (signature || '').trim().toLowerCase().slice(0, 32);
  return `payos:${Number.isSafeInteger(orderCode) && orderCode > 0 ? orderCode : 0}:${ref || sig || 'none'}`;
}

/**
 * Pure, testable webhook processor sharing `validateVerifiedWebhookData` with the HTTP route.
 * Never derives signed transaction status from unsigned envelope fields.
 */
export function evaluatePayosWebhookEvent(input: {
  payload: { code?: unknown; desc?: unknown; success?: unknown; data?: Record<string, unknown>; signature?: string };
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

  const validated = validateVerifiedWebhookData(data!, input.payload);
  if (!validated.ok) {
    return {
      httpStatus: 400,
      processingStatus: 'REJECTED_STATUS',
      duplicate: false,
      verificationRequired: false,
      message: validated.reason,
    };
  }

  const { orderCode, amountVnd, currency, signedDataCode, unsignedEnvelopeCode, unsignedSuccess, paymentLinkId, identifier } =
    validated.fields;
  const eventKey = buildWebhookEventKey(orderCode, identifier, signature);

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

  // Validate provider paymentLinkId identity when order tracks one
  if (
    input.existingOrder.paymentLinkId &&
    paymentLinkId &&
    input.existingOrder.paymentLinkId !== paymentLinkId
  ) {
    return {
      httpStatus: 409,
      processingStatus: 'REJECTED_STATUS',
      duplicate: false,
      reconciliationStatus: 'MANUAL_REVIEW',
      message: 'Webhook paymentLinkId does not match the recorded order.',
    };
  }

  // Signed transaction status MUST come from `data.code`; NEVER derive from unsigned envelope
  if (!signedDataCode) {
    return {
      httpStatus: 422,
      processingStatus: 'REJECTED_STATUS',
      duplicate: false,
      reconciliationStatus: 'MANUAL_REVIEW',
      verificationRequired: true,
      message: 'Missing signed transaction status (data.code); authoritative provider check required.',
    };
  }

  // Reject failed signed status or contradictory unsigned envelope failure
  if (signedDataCode !== '00' || unsignedSuccess === false || (unsignedEnvelopeCode !== null && unsignedEnvelopeCode !== '00')) {
    return {
      httpStatus: 422,
      processingStatus: 'REJECTED_STATUS',
      duplicate: false,
      reconciliationStatus: 'MANUAL_REVIEW',
      nextOrderStatus: 'FAILED',
      message: `Payment status not successful (dataCode=${signedDataCode}).`,
    };
  }

  if (amountVnd === null || amountVnd !== input.existingOrder.amountVnd || currency !== 'VND') {
    return {
      httpStatus: 409,
      processingStatus: 'AMOUNT_MISMATCH',
      duplicate: false,
      reconciliationStatus: 'MISMATCH',
      nextOrderStatus: 'AMOUNT_MISMATCH',
      message: `Amount/currency mismatch: expected ${input.existingOrder.amountVnd} VND, got ${String(amountVnd)} ${currency}.`,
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
