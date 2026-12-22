import crypto from 'node:crypto';
import { PayOS } from '@payos/node';

/**
 * Authoritative server-side pricing catalog (integer VND).
 * NEVER trust amount/price/currency sent from frontend requests.
 */
export interface ServerPaymentSku {
  skuCode: string;
  label: string;
  amountVnd: number;
  description: string;
}

export const SERVER_PAYMENT_CATALOG: Readonly<Record<string, ServerPaymentSku>> = Object.freeze({
  LISTING_FEE_STANDARD: {
    skuCode: 'LISTING_FEE_STANDARD',
    label: 'Phí đăng tin tiêu chuẩn',
    amountVnd: 20000,
    description: 'NESTRA TIN STD',
  },
  FEATURED_LISTING_7D: {
    skuCode: 'FEATURED_LISTING_7D',
    label: 'Tin nổi bật 7 ngày (có nhãn Tài trợ)',
    amountVnd: 79000,
    description: 'NESTRA VIP 7D',
  },
  ADVERTISING_SLOT_7D: {
    skuCode: 'ADVERTISING_SLOT_7D',
    label: 'Gói hiển thị quảng cáo khu vực 7 ngày',
    amountVnd: 199000,
    description: 'NESTRA ADS 7D',
  },
  PRO_LANDLORD_MONTHLY: {
    skuCode: 'PRO_LANDLORD_MONTHLY',
    label: 'Gói Chủ nhà Chuyên nghiệp (1 tháng)',
    amountVnd: 299000,
    description: 'NESTRA PRO LL 1M',
  },
  PRO_LANDLORD_ANNUAL: {
    skuCode: 'PRO_LANDLORD_ANNUAL',
    label: 'Gói Chủ nhà Chuyên nghiệp (12 tháng)',
    amountVnd: 2990000,
    description: 'NESTRA PRO LL 12M',
  },
  PRO_BROKER_MONTHLY: {
    skuCode: 'PRO_BROKER_MONTHLY',
    label: 'Gói Môi giới Chuyên nghiệp (1 tháng)',
    amountVnd: 399000,
    description: 'NESTRA PRO BR 1M',
  },
  OPERATOR_SUITE_MONTHLY: {
    skuCode: 'OPERATOR_SUITE_MONTHLY',
    label: 'Gói Đơn vị Vận hành (1 tháng)',
    amountVnd: 999000,
    description: 'NESTRA OPR 1M',
  },
  LIVING_SERVICE_BOOKING_FEE: {
    skuCode: 'LIVING_SERVICE_BOOKING_FEE',
    label: 'Phí đặt lịch dịch vụ đời sống (nền tảng)',
    amountVnd: 49000,
    description: 'NESTRA LIVING FEE',
  },
  LIVING_PRODUCT_ORDER_FEE: {
    skuCode: 'LIVING_PRODUCT_ORDER_FEE',
    label: 'Phí xử lý đơn sản phẩm đời sống',
    amountVnd: 29000,
    description: 'NESTRA PROD FEE',
  },
  PARTNER_SERVICE_FEE: {
    skuCode: 'PARTNER_SERVICE_FEE',
    label: 'Phí dịch vụ đối tác NESTRA',
    amountVnd: 149000,
    description: 'NESTRA PARTNER FEE',
  },
});

/**
 * Future NESTRA Pro bill categories — strictly DEFERRED.
 * Third-party rent, utility, parking, management, and deposit funds MUST NOT be collected
 * into NESTRA's default bank account without explicit legal/provider approval & direct merchant rails.
 */
export const NESTRA_PRO_DEFERRED_USE_CASES = Object.freeze([
  'RENT_INVOICE',
  'ELECTRICITY_BILL',
  'WATER_BILL',
  'PARKING_FEE',
  'BUILDING_MANAGEMENT_FEE',
  'RENTAL_DEPOSIT',
] as const);

export const DEFAULT_PAYMENT_EXPIRY_MINUTES = 15;

export function isDeferredThirdPartyRentalSku(skuCode: string): boolean {
  const normalized = (skuCode || '').trim().toUpperCase();
  return (NESTRA_PRO_DEFERRED_USE_CASES as readonly string[]).includes(normalized);
}

export function buildPaymentExpiry(nowMs: number = Date.now(), minutes: number = DEFAULT_PAYMENT_EXPIRY_MINUTES): {
  expiredAtUnix: number;
  expiresAtIso: string;
} {
  const safeMinutes = Math.max(5, Math.min(60, Math.round(minutes)));
  const expiresMs = nowMs + safeMinutes * 60_000;
  return {
    expiredAtUnix: Math.floor(expiresMs / 1000),
    expiresAtIso: new Date(expiresMs).toISOString(),
  };
}

export interface PayosEnvConfig {
  enabled: boolean;
  configured: boolean;
  clientId: string;
  apiKey: string;
  checksumKey: string;
  appBaseUrl: string;
  missingVars: string[];
  realPaymentEnabled: boolean;
  commercialEnabled: boolean;
  paymentMode: string;
}

export function getPayosEnvConfig(env: NodeJS.ProcessEnv = process.env): PayosEnvConfig {
  const realPaymentEnabled = env.REAL_PAYMENT_ENABLED === 'true';
  const commercialEnabled = env.COMMERCIAL_ENABLED === 'true';
  const paymentMode = (env.PAYMENT_MODE || 'DISABLED').trim().toUpperCase();
  const enabled = realPaymentEnabled && commercialEnabled && paymentMode !== 'DISABLED';

  const clientId = (env.PAYOS_CLIENT_ID || '').trim();
  const apiKey = (env.PAYOS_API_KEY || '').trim();
  const checksumKey = (env.PAYOS_CHECKSUM_KEY || '').trim();
  const appBaseUrl = (env.APP_BASE_URL || '').trim().replace(/\/+$/, '');

  const missingVars: string[] = [];
  if (!clientId) missingVars.push('PAYOS_CLIENT_ID');
  if (!apiKey) missingVars.push('PAYOS_API_KEY');
  if (!checksumKey) missingVars.push('PAYOS_CHECKSUM_KEY');
  if (!appBaseUrl) missingVars.push('APP_BASE_URL');

  return {
    enabled,
    configured: missingVars.length === 0,
    clientId,
    apiKey,
    checksumKey,
    appBaseUrl,
    missingVars,
    realPaymentEnabled,
    commercialEnabled,
    paymentMode,
  };
}

export function getServerPaymentHealthSnapshot(env: NodeJS.ProcessEnv = process.env): {
  officialDomain: string;
  fallbackDomain: string;
  payosConfigStatus: 'NOT_CONFIGURED' | 'CONFIG_PRESENT';
  paymentActivationStatus: 'DISABLED' | 'CONNECTED';
  webhookEndpoint: string;
  returnUrl: string;
  cancelUrl: string;
  missingVars: string[];
  flags: {
    REAL_DATABASE_ENABLED: boolean;
    REAL_AUTH_ENABLED: boolean;
    REAL_STORAGE_ENABLED: boolean;
    REAL_CHAT_ENABLED: boolean;
    REAL_PAYMENT_ENABLED: boolean;
    COMMERCIAL_ENABLED: boolean;
  };
  escrowOrAutoSplitEnabled: false;
  thirdPartyRentCollectionEnabled: false;
} {
  const cfg = getPayosEnvConfig(env);
  const officialDomain = 'https://nestra.asia';
  const fallbackDomain = 'https://nestra-jet-eight.vercel.app';
  const webhookBase = cfg.appBaseUrl || officialDomain;
  return {
    officialDomain,
    fallbackDomain,
    payosConfigStatus: cfg.configured ? 'CONFIG_PRESENT' : 'NOT_CONFIGURED',
    paymentActivationStatus: cfg.enabled && cfg.configured ? 'CONNECTED' : 'DISABLED',
    webhookEndpoint: `${webhookBase}/api/payment/webhook`,
    returnUrl: `${webhookBase}/payment/return`,
    cancelUrl: `${webhookBase}/payment/cancel`,
    missingVars: cfg.missingVars,
    flags: {
      REAL_DATABASE_ENABLED: env.REAL_DATABASE_ENABLED === 'true',
      REAL_AUTH_ENABLED: env.REAL_AUTH_ENABLED === 'true',
      REAL_STORAGE_ENABLED: env.REAL_STORAGE_ENABLED === 'true',
      REAL_CHAT_ENABLED: env.REAL_CHAT_ENABLED === 'true',
      REAL_PAYMENT_ENABLED: cfg.realPaymentEnabled,
      COMMERCIAL_ENABLED: cfg.commercialEnabled,
    },
    escrowOrAutoSplitEnabled: false,
    thirdPartyRentCollectionEnabled: false,
  };
}

export function createPayosSdkClient(env: NodeJS.ProcessEnv = process.env): PayOS | null {
  const cfg = getPayosEnvConfig(env);
  if (!cfg.configured) return null;
  return new PayOS({
    clientId: cfg.clientId,
    apiKey: cfg.apiKey,
    checksumKey: cfg.checksumKey,
  });
}

/**
 * Generates a unique positive integer orderCode safe for JavaScript Number.MAX_SAFE_INTEGER
 * and payOS orderCode constraints.
 */
export function generateOrderCode(nowMs: number = Date.now(), randomSuffix?: number): number {
  const rand = typeof randomSuffix === 'number' ? randomSuffix % 1000 : crypto.randomInt(0, 1000);
  // 13-digit ms timestamp sliced + 3 random digits -> fits cleanly inside safe integer range
  return Number(`${String(nowMs).slice(-10)}${String(rand).padStart(3, '0')}`);
}

export function resolveAuthoritativeAmount(skuCode: string): ServerPaymentSku | null {
  const key = (skuCode || '').trim().toUpperCase();
  if (isDeferredThirdPartyRentalSku(key)) return null;
  const sku = SERVER_PAYMENT_CATALOG[key];
  if (!sku || !Number.isInteger(sku.amountVnd) || sku.amountVnd <= 0) return null;
  return sku;
}

/**
 * Canonical sorted query-string HMAC-SHA256 builder per payOS webhook specification.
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
  if (!data || !signature || !checksumKey) return false;
  const expected = computePayosWebhookSignature(data, checksumKey);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature.trim().toLowerCase(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function isPayosSampleWebhookPayload(data: Record<string, unknown>): boolean {
  const orderCode = Number(data.orderCode);
  const description = String(data.description || '').toUpperCase();
  return orderCode === 123 || description === 'VQRIO123';
}

/**
 * Strips unnecessary/sensitive banking counter-account fields before storing webhook audit JSON.
 * Keeps strictly the minimal reconciliation fields required for ledger audit.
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

export interface PaymentOrderRecord {
  orderCode: number;
  amountVnd: number;
  currency: 'VND';
  status: 'PENDING' | 'PAID_VERIFIED' | 'CANCELLED' | 'EXPIRED' | 'AMOUNT_MISMATCH' | 'FAILED';
  userId: string;
  expiresAtIso?: string;
}

export interface WebhookProcessResult {
  httpStatus: number;
  processingStatus:
    | 'SAMPLE_VERIFIED'
    | 'PROCESSED'
    | 'DUPLICATE'
    | 'REJECTED_SIGNATURE'
    | 'REJECTED_STATUS'
    | 'AMOUNT_MISMATCH'
    | 'ORDER_EXPIRED'
    | 'ORDER_CANCELLED'
    | 'ORDER_NOT_FOUND';
  duplicate: boolean;
  reconciliationStatus?: 'MATCHED' | 'MISMATCH' | 'MANUAL_REVIEW';
  nextOrderStatus?: PaymentOrderRecord['status'];
  message: string;
}

/**
 * Pure, testable webhook processor enforcing:
 * 1) HMAC-SHA256 timing-safe verification
 * 2) Safe handling of payOS webhook registration sample payloads
 * 3) Order existence check
 * 4) Provider status code check (code === '00' && success !== false)
 * 5) Exact integer VND amount + currency match
 * 6) Expired / Cancelled order review protection
 * 7) Idempotent duplicate delivery handling
 * Never marks PAID from client returnUrl.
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

  if (isPayosSampleWebhookPayload(data!)) {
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

  const envelopeCode = input.payload?.code ? String(input.payload.code) : '00';
  const dataCode = data?.code ? String(data.code) : '00';
  if (input.payload?.success === false || envelopeCode !== '00' || dataCode !== '00') {
    return {
      httpStatus: 422,
      processingStatus: 'REJECTED_STATUS',
      duplicate: false,
      reconciliationStatus: 'MANUAL_REVIEW',
      nextOrderStatus: 'FAILED',
      message: `Payment status not successful (code=${envelopeCode}, dataCode=${dataCode}).`,
    };
  }

  const receivedAmount = Number(data!.amount);
  const currency = String(data!.currency || 'VND').toUpperCase();
  if (!Number.isInteger(receivedAmount) || receivedAmount !== input.existingOrder.amountVnd || currency !== 'VND') {
    return {
      httpStatus: 409,
      processingStatus: 'AMOUNT_MISMATCH',
      duplicate: false,
      reconciliationStatus: 'MISMATCH',
      nextOrderStatus: 'AMOUNT_MISMATCH',
      message: `Amount/currency mismatch: expected ${input.existingOrder.amountVnd} VND, got ${receivedAmount} ${currency}.`,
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

/**
 * Strictly forbids confirming payment from browser returnUrl redirects.
 */
export function resolveReturnUrlDisplayStatus(): {
  paidConfirmed: false;
  status: 'PENDING_SERVER_VERIFICATION';
  message: string;
} {
  return {
    paidConfirmed: false,
    status: 'PENDING_SERVER_VERIFICATION',
    message: 'Đang chờ xác minh từ webhook máy chủ payOS. KHÔNG đánh dấu PAID từ URL trả về.',
  };
}

export function validateRefundRequest(input: {
  orderStatus: PaymentOrderRecord['status'];
  orderAmountVnd: number;
  refundAmountVnd: number;
  requestedBy: string;
  approvedBy?: string;
  reason: string;
}): { ok: true } | { ok: false; error: string } {
  if (input.orderStatus !== 'PAID_VERIFIED') {
    return { ok: false, error: 'Chỉ hoàn tiền cho đơn hàng đã xác minh PAID_VERIFIED.' };
  }
  if (!Number.isInteger(input.refundAmountVnd) || input.refundAmountVnd <= 0) {
    return { ok: false, error: 'Số tiền hoàn phải là số nguyên VND > 0.' };
  }
  if (input.refundAmountVnd > input.orderAmountVnd) {
    return { ok: false, error: 'Số tiền hoàn vượt quá số tiền gốc của đơn hàng.' };
  }
  if (input.reason.trim().length < 5) {
    return { ok: false, error: 'Cần ghi rõ lý do hoàn tiền (tối thiểu 5 ký tự).' };
  }
  if (input.approvedBy && input.approvedBy === input.requestedBy) {
    return { ok: false, error: 'Người tạo yêu cầu không được tự phê duyệt hoàn tiền.' };
  }
  return { ok: true };
}
