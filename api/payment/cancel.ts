import { getPayosEnvConfig } from '../_lib/paymentEnv.js';
import {
  classifySafeErrorCategory,
  createRequestId,
  logSafeServerEvent,
} from '../_lib/paymentLogger.js';
import { createPayosSdkClientAsync } from '../_lib/payosClient.js';
import { parseStrictPositiveSafeInt } from '../_lib/payosWebhook.js';
import {
  createServerSupabaseClientAsync,
  verifySupabaseBearerToken,
} from '../_lib/supabasePaymentPersistence.js';

interface ApiReq {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: Record<string, unknown>;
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
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method Not Allowed. Use POST.', code: 'METHOD_NOT_ALLOWED', requestId });
      return;
    }

    const cfg = getPayosEnvConfig();
    if ((!cfg.enabled && !cfg.controlledLiveTestAllowed) || !cfg.configured) {
      res.status(503).json({
        error: 'Thanh toán thực hiện đang TẮT hoặc chưa cấu hình payOS.',
        code: 'PAYMENT_DISABLED',
        requestId,
      });
      return;
    }

    const auth = await verifySupabaseBearerToken(getHeader(req, 'authorization'));
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error, requestId });
      return;
    }

    const orderCode = parseStrictPositiveSafeInt(req.body?.orderCode);
    const reason =
      typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 200) : 'User requested cancel';
    if (orderCode === null) {
      res.status(400).json({ error: 'orderCode không hợp lệ.', requestId });
      return;
    }

    const [supabase, payos] = await Promise.all([
      createServerSupabaseClientAsync(),
      createPayosSdkClientAsync(),
    ]);
    if (!supabase || !payos) {
      res.status(503).json({ error: 'Dịch vụ thanh toán chưa sẵn sàng.', requestId });
      return;
    }

    const { data: order, error: lookupErr } = await supabase
      .from('payment_orders')
      .select('id, user_id, status')
      .eq('order_code', orderCode)
      .maybeSingle();

    if (lookupErr) {
      res.status(500).json({ error: 'Không thể truy vấn đơn thanh toán.', requestId });
      return;
    }
    if (!order) {
      res.status(404).json({ error: 'Không tìm thấy đơn hàng.', requestId });
      return;
    }
    if (order.user_id !== auth.user.id) {
      res.status(403).json({ error: 'Không có quyền hủy đơn hàng của người dùng khác.', requestId });
      return;
    }
    if (order.status === 'PAID_VERIFIED') {
      res.status(409).json({ error: 'Đơn hàng đã thanh toán — vui lòng tạo yêu cầu hoàn tiền.', requestId });
      return;
    }

    await payos.paymentRequests.cancel(orderCode, reason);
    const { error: updateErr } = await supabase
      .from('payment_orders')
      .update({ status: 'CANCELLED', cancelled_at: new Date().toISOString() })
      .eq('id', order.id)
      .neq('status', 'PAID_VERIFIED');

    if (updateErr) {
      res.status(500).json({
        error: 'Đã gửi hủy tới payOS nhưng cập nhật trạng thái database thất bại.',
        requestId,
      });
      return;
    }

    const { error: auditErr } = await supabase.from('payment_audit_logs').insert({
      payment_order_id: order.id,
      actor_user_id: auth.user.id,
      action: 'ORDER_CANCELLED',
      summary: `Cancelled payOS order ${orderCode}: ${reason}`,
    });

    if (auditErr) {
      res.status(500).json({ error: 'Đã hủy đơn nhưng ghi nhật ký kiểm toán thất bại.', requestId });
      return;
    }

    res.status(200).json({ orderCode, status: 'CANCELLED', requestId });
  } catch (err) {
    const category = classifySafeErrorCategory(err);
    logSafeServerEvent('error', category, requestId, { route: '/api/payment/cancel' });
    res.status(500).json({ error: 'Internal server error while cancelling payment order.', code: category, requestId });
  }
}
