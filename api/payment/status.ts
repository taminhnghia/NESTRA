import { resolveReturnUrlDisplayStatus } from '../_lib/paymentCatalog.js';
import { getPayosEnvConfig } from '../_lib/paymentEnv.js';
import { parseStrictPositiveSafeInt } from '../_lib/payosWebhook.js';
import {
  classifySafeErrorCategory,
  createRequestId,
  logSafeServerEvent,
} from '../_lib/paymentLogger.js';
import {
  createServerSupabaseClientAsync,
  verifySupabaseBearerToken,
} from '../_lib/supabasePaymentPersistence.js';

interface ApiReq {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  query?: Record<string, string | string[] | undefined>;
}

interface ApiRes {
  status(code: number): ApiRes;
  json(payload: unknown): void;
  setHeader?(name: string, value: string): void;
}

function getHeader(req: ApiReq, name: string): string | undefined {
  const val = req.headers[name.toLowerCase()] ?? req.headers[name];
  return Array.isArray(val) ? val[0] : val;
}

export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  const requestId = createRequestId(getHeader(req, 'x-request-id') || getHeader(req, 'x-vercel-id'));
  res.setHeader?.('Cache-Control', 'no-store');
  res.setHeader?.('X-Request-Id', requestId);

  try {
    if (req.method !== 'GET') {
      res.status(405).json({ error: 'Method Not Allowed. Use GET.', code: 'METHOD_NOT_ALLOWED', requestId });
      return;
    }

    const cfg = getPayosEnvConfig();
    if (!cfg.enabled && !cfg.controlledLiveTestAllowed) {
      res.status(503).json({
        error: 'Thanh toán thực hiện đang TẮT (PAYMENT_MODE=DISABLED).',
        code: 'PAYMENT_DISABLED',
        requestId,
        ...resolveReturnUrlDisplayStatus(),
      });
      return;
    }

    const auth = await verifySupabaseBearerToken(getHeader(req, 'authorization'));
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error, requestId });
      return;
    }

    const rawCode = req.query?.orderCode;
    const orderCode = parseStrictPositiveSafeInt(Array.isArray(rawCode) ? rawCode[0] : rawCode);
    if (orderCode === null) {
      res.status(400).json({ error: 'orderCode không hợp lệ.', requestId });
      return;
    }

    const supabase = await createServerSupabaseClientAsync();
    if (!supabase) {
      res.status(503).json({ error: 'Server Supabase chưa sẵn sàng.', requestId });
      return;
    }

    const { data: order, error } = await supabase
      .from('payment_orders')
      .select('order_code, user_id, sku_code, amount_vnd, currency, status, paid_at, cancelled_at, created_at')
      .eq('order_code', orderCode)
      .maybeSingle();

    if (error || !order) {
      res.status(404).json({ error: 'Không tìm thấy đơn hàng thanh toán.', requestId });
      return;
    }

    if (order.user_id !== auth.user.id) {
      res.status(403).json({ error: 'Không có quyền truy cập đơn hàng của người dùng khác.', requestId });
      return;
    }

    res.status(200).json({
      orderCode: order.order_code,
      skuCode: order.sku_code,
      amountVnd: order.amount_vnd,
      currency: order.currency,
      status: order.status,
      paidConfirmed: order.status === 'PAID_VERIFIED',
      paidAt: order.paid_at,
      cancelledAt: order.cancelled_at,
      createdAt: order.created_at,
      requestId,
    });
  } catch (err) {
    const category = classifySafeErrorCategory(err);
    logSafeServerEvent('error', category, requestId, { route: '/api/payment/status' });
    res.status(500).json({ error: 'Internal server error while checking payment status.', code: category, requestId });
  }
}
