import { getPayosEnvConfig, resolveReturnUrlDisplayStatus } from '../_lib/payosService';
import { createServerSupabaseClient, verifySupabaseBearerToken } from '../_lib/supabaseServer';

interface ApiReq {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  query?: Record<string, string | string[] | undefined>;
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
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method Not Allowed. Use GET.' });
    return;
  }

  const cfg = getPayosEnvConfig();
  if (!cfg.enabled) {
    res.status(503).json({
      error: 'Thanh toán thực hiện đang TẮT (PAYMENT_MODE=DISABLED).',
      code: 'PAYMENT_DISABLED',
      ...resolveReturnUrlDisplayStatus(),
    });
    return;
  }

  const auth = await verifySupabaseBearerToken(getHeader(req, 'authorization'));
  if (!auth.ok) {
    res.status(auth.status).json({ error: auth.error });
    return;
  }

  const rawCode = req.query?.orderCode;
  const orderCode = Number(Array.isArray(rawCode) ? rawCode[0] : rawCode);
  if (!Number.isInteger(orderCode) || orderCode <= 0) {
    res.status(400).json({ error: 'orderCode không hợp lệ.' });
    return;
  }

  const supabase = createServerSupabaseClient();
  if (!supabase) {
    res.status(503).json({ error: 'Server Supabase chưa sẵn sàng.' });
    return;
  }

  const { data: order, error } = await supabase
    .from('payment_orders')
    .select('order_code, user_id, sku_code, amount_vnd, currency, status, paid_at, cancelled_at, created_at')
    .eq('order_code', orderCode)
    .maybeSingle();

  if (error || !order) {
    res.status(404).json({ error: 'Không tìm thấy đơn hàng thanh toán.' });
    return;
  }

  if (order.user_id !== auth.user.id) {
    res.status(403).json({ error: 'Không có quyền truy cập đơn hàng của người dùng khác.' });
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
  });
}
