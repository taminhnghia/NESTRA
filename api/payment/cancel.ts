import { createPayosSdkClient, getPayosEnvConfig } from '../_lib/payosService';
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
  if (!cfg.enabled || !cfg.configured) {
    res.status(503).json({
      error: 'Thanh toán thực hiện đang TẮT hoặc chưa cấu hình payOS.',
      code: 'PAYMENT_DISABLED',
    });
    return;
  }

  const auth = await verifySupabaseBearerToken(getHeader(req, 'authorization'));
  if (!auth.ok) {
    res.status(auth.status).json({ error: auth.error });
    return;
  }

  const orderCode = Number(req.body?.orderCode);
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 200) : 'User requested cancel';
  if (!Number.isInteger(orderCode) || orderCode <= 0) {
    res.status(400).json({ error: 'orderCode không hợp lệ.' });
    return;
  }

  const supabase = createServerSupabaseClient();
  const payos = createPayosSdkClient();
  if (!supabase || !payos) {
    res.status(503).json({ error: 'Dịch vụ thanh toán chưa sẵn sàng.' });
    return;
  }

  const { data: order, error: lookupErr } = await supabase
    .from('payment_orders')
    .select('id, user_id, status')
    .eq('order_code', orderCode)
    .maybeSingle();

  if (lookupErr) {
    res.status(500).json({ error: 'Không thể truy vấn đơn thanh toán.' });
    return;
  }
  if (!order) {
    res.status(404).json({ error: 'Không tìm thấy đơn hàng.' });
    return;
  }
  if (order.user_id !== auth.user.id) {
    res.status(403).json({ error: 'Không có quyền hủy đơn hàng của người dùng khác.' });
    return;
  }
  if (order.status === 'PAID_VERIFIED') {
    res.status(409).json({ error: 'Đơn hàng đã thanh toán — vui lòng tạo yêu cầu hoàn tiền.' });
    return;
  }

  await payos.paymentRequests.cancel(orderCode, reason);
  const { error: updateErr } = await supabase
    .from('payment_orders')
    .update({ status: 'CANCELLED', cancelled_at: new Date().toISOString() })
    .eq('id', order.id)
    .neq('status', 'PAID_VERIFIED');

  if (updateErr) {
    res.status(500).json({ error: 'Đã gửi hủy tới payOS nhưng cập nhật trạng thái database thất bại.' });
    return;
  }

  const { error: auditErr } = await supabase.from('payment_audit_logs').insert({
    payment_order_id: order.id,
    actor_user_id: auth.user.id,
    action: 'ORDER_CANCELLED',
    summary: `Cancelled payOS order ${orderCode}: ${reason}`,
  });

  if (auditErr) {
    res.status(500).json({ error: 'Đã hủy đơn nhưng ghi nhật ký kiểm toán thất bại.' });
    return;
  }

  res.status(200).json({ orderCode, status: 'CANCELLED' });
}
