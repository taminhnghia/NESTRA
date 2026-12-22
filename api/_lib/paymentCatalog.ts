import crypto from 'node:crypto';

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

export function buildPaymentExpiry(
  nowMs: number = Date.now(),
  minutes: number = DEFAULT_PAYMENT_EXPIRY_MINUTES
): {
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

export function generateOrderCode(nowMs: number = Date.now(), randomSuffix?: number): number {
  const rand = typeof randomSuffix === 'number' ? randomSuffix % 1000 : crypto.randomInt(0, 1000);
  return Number(`${String(nowMs).slice(-10)}${String(rand).padStart(3, '0')}`);
}

export function resolveAuthoritativeAmount(skuCode: string): ServerPaymentSku | null {
  const key = (skuCode || '').trim().toUpperCase();
  if (isDeferredThirdPartyRentalSku(key)) return null;
  const sku = SERVER_PAYMENT_CATALOG[key];
  if (!sku || !Number.isInteger(sku.amountVnd) || sku.amountVnd <= 0) return null;
  return sku;
}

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

export type PaymentOrderStatus =
  | 'PENDING'
  | 'PAID_VERIFIED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'AMOUNT_MISMATCH'
  | 'FAILED';

export function validateRefundRequest(input: {
  orderStatus: PaymentOrderStatus;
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
