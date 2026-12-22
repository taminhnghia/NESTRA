import {
  buildPaymentExpiry,
  createPayosSdkClient,
  generateOrderCode,
  getPayosEnvConfig,
  isDeferredThirdPartyRentalSku,
  resolveAuthoritativeAmount,
} from '../_lib/payosService';
import { createServerSupabaseClient, verifySupabaseBearerToken } from '../_lib/supabaseServer';

interface ApiReq {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: Record<string, unknown>;
}

interface ApiRes {
  status(code: number): ApiRes;
  json(payload: unknown): void;
}

function getHeader(req: ApiReq, name: string): string | undefined {
  const val = req.headers[name.toLowerCase()] ?? req.headers[name];
  return Array.isArray(val) ? val[0] : val;
}

export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed. Use POST.' });
    return;
  }

  const cfg = getPayosEnvConfig();
  if (!cfg.enabled) {
    res.status(503).json({
      error: 'Thanh toán thực hiện đang TẮT (PAYMENT_MODE=DISABLED / COMMERCIAL_MODE=DISABLED).',
      code: 'PAYMENT_DISABLED',
    });
    return;
  }
  if (!cfg.configured) {
    res.status(503).json({
      error: 'Cổng thanh toán payOS chưa đủ cấu hình biến môi trường server.',
      code: 'PAYMENT_NOT_CONFIGURED',
    });
    return;
  }

  const auth = await verifySupabaseBearerToken(getHeader(req, 'authorization'));
  if (!auth.ok) {
    res.status(auth.status).json({ error: auth.error });
    return;
  }

  const body = req.body || {};
  const skuCode = typeof body.skuCode === 'string' ? body.skuCode : '';
  const idempotencyKey =
    (typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()) ||
    getHeader(req, 'idempotency-key') ||
    '';

  if (!idempotencyKey) {
    res.status(400).json({ error: 'Thiếu idempotencyKey cho giao dịch thanh toán.' });
    return;
  }

  if (isDeferredThirdPartyRentalSku(skuCode)) {
    res.status(403).json({
      error: 'Không thu hộ tiền thuê/cọc/điện nước của bên thứ ba vào tài khoản nền tảng khi chưa được phê duyệt pháp lý.',
      code: 'THIRD_PARTY_FUNDS_DEFERRED',
    });
    return;
  }

  // Authoritative server pricing — strictly ignores any client-supplied amount!
  const sku = resolveAuthoritativeAmount(skuCode);
  if (!sku) {
    res.status(400).json({ error: 'Mã gói dịch vụ (skuCode) không hợp lệ.' });
    return;
  }

  const supabase = createServerSupabaseClient();
  const payos = createPayosSdkClient();
  if (!supabase || !payos) {
    res.status(503).json({ error: 'Dịch vụ backend thanh toán chưa sẵn sàng.' });
    return;
  }

  // Idempotency lookup
  const { data: existing, error: lookupErr } = await supabase
    .from('payment_orders')
    .select('id, order_code, amount_vnd, status, checkout_url, qr_code, expires_at')
    .eq('idempotency_key', idempotencyKey)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (lookupErr) {
    res.status(500).json({ error: 'Không thể kiểm tra khóa idempotency trên database.' });
    return;
  }

  if (existing) {
    res.status(200).json({
      orderCode: existing.order_code,
      amountVnd: existing.amount_vnd,
      status: existing.status,
      checkoutUrl: existing.checkout_url,
      qrCode: existing.qr_code,
      expiresAt: existing.expires_at,
      duplicate: true,
    });
    return;
  }

  const orderCode = generateOrderCode();
  const expiry = buildPaymentExpiry();
  const paymentLink = await payos.paymentRequests.create({
    orderCode,
    amount: sku.amountVnd,
    description: sku.description,
    expiredAt: expiry.expiredAtUnix,
    returnUrl: `${cfg.appBaseUrl}/payment/return?orderCode=${orderCode}`,
    cancelUrl: `${cfg.appBaseUrl}/payment/cancel?orderCode=${orderCode}`,
  });

  const { data: inserted, error: insertErr } = await supabase
    .from('payment_orders')
    .insert({
      order_code: orderCode,
      user_id: auth.user.id,
      provider: 'PAYOS',
      sku_code: sku.skuCode,
      amount_vnd: sku.amountVnd,
      currency: 'VND',
      description: sku.description,
      checkout_url: paymentLink.checkoutUrl,
      qr_code: paymentLink.qrCode,
      provider_payment_link_id: paymentLink.paymentLinkId,
      idempotency_key: idempotencyKey,
      expires_at: expiry.expiresAtIso,
      status: 'PENDING',
    })
    .select('id')
    .single();

  if (insertErr) {
    res.status(500).json({ error: 'Không thể lưu đơn thanh toán trên database.' });
    return;
  }

  const { error: auditErr } = await supabase.from('payment_audit_logs').insert({
    payment_order_id: inserted.id,
    actor_user_id: auth.user.id,
    action: 'ORDER_CREATED',
    summary: `Created payOS order ${orderCode} (${sku.skuCode}, ${sku.amountVnd} VND).`,
  });

  if (auditErr) {
    res.status(500).json({ error: 'Đã tạo đơn nhưng ghi nhật ký kiểm toán thất bại.' });
    return;
  }

  res.status(201).json({
    orderCode,
    amountVnd: sku.amountVnd,
    currency: 'VND',
    status: 'PENDING',
    checkoutUrl: paymentLink.checkoutUrl,
    qrCode: paymentLink.qrCode,
    expiresAt: expiry.expiresAtIso,
  });
}
