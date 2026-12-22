import { evaluatePayosWebhookEvent, getPayosEnvConfig, type PaymentOrderRecord } from '../_lib/payosService';
import { createServerSupabaseClient } from '../_lib/supabaseServer';

interface ApiReq {
  method?: string;
  body?: { code?: string; desc?: string; success?: boolean; data?: Record<string, unknown>; signature?: string };
}

interface ApiRes {
  status(code: number): ApiRes;
  json(payload: unknown): void;
}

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

  const payload = req.body || {};
  const orderCode = Number(payload.data?.orderCode);
  const supabase = createServerSupabaseClient();
  if (!supabase) {
    res.status(503).json({ error: 'Server Supabase chưa sẵn sàng để đối soát webhook.' });
    return;
  }

  let existingOrder: PaymentOrderRecord | null = null;
  let dbOrderId: string | null = null;
  if (Number.isFinite(orderCode) && orderCode > 0 && orderCode !== 123) {
    const { data: orderRow } = await supabase
      .from('payment_orders')
      .select('id, order_code, amount_vnd, currency, status, user_id, expires_at')
      .eq('order_code', orderCode)
      .maybeSingle();
    if (orderRow) {
      dbOrderId = orderRow.id;
      existingOrder = {
        orderCode: Number(orderRow.order_code),
        amountVnd: Number(orderRow.amount_vnd),
        currency: 'VND',
        status: orderRow.status as PaymentOrderRecord['status'],
        userId: orderRow.user_id,
        expiresAtIso: orderRow.expires_at || undefined,
      };
    }
  }

  const reference = String(payload.data?.reference || '');
  const eventKey = `payos:${orderCode || 0}:${reference || payload.signature || 'none'}`;
  const { data: dupRow } = await supabase
    .from('payment_webhook_events')
    .select('id')
    .eq('event_key', eventKey)
    .maybeSingle();

  const processedKeys = new Set<string>(dupRow ? [eventKey] : []);
  const result = evaluatePayosWebhookEvent({
    payload,
    checksumKey: cfg.checksumKey,
    existingOrder,
    processedEventKeys: processedKeys,
  });

  // Always audit webhook events (non-blocking if duplicate key conflict)
  await supabase.from('payment_webhook_events').upsert(
    {
      provider: 'PAYOS',
      event_key: eventKey,
      order_code: Number.isFinite(orderCode) ? orderCode : null,
      signature_valid: result.processingStatus !== 'REJECTED_SIGNATURE',
      is_sample: result.processingStatus === 'SAMPLE_VERIFIED',
      processing_status: result.processingStatus,
      payload_json: payload,
    },
    { onConflict: 'event_key', ignoreDuplicates: true }
  );

  if (dbOrderId) {
    await supabase.from('payment_audit_logs').insert({
      payment_order_id: dbOrderId,
      actor_user_id: null,
      action: `WEBHOOK_${result.processingStatus}`,
      summary: result.message,
    });
  }

  if (dbOrderId && result.nextOrderStatus && !result.duplicate) {
    await supabase
      .from('payment_orders')
      .update({
        status: result.nextOrderStatus,
        paid_at: result.nextOrderStatus === 'PAID_VERIFIED' ? new Date().toISOString() : null,
      })
      .eq('id', dbOrderId);

    if (result.reconciliationStatus) {
      await supabase.from('payment_reconciliations').insert({
        payment_order_id: dbOrderId,
        expected_amount_vnd: existingOrder!.amountVnd,
        received_amount_vnd: Number(payload.data?.amount || 0),
        status: result.reconciliationStatus,
        note: result.message,
      });
    }

    if (result.nextOrderStatus === 'PAID_VERIFIED') {
      await supabase.from('payment_transactions').upsert(
        {
          payment_order_id: dbOrderId,
          order_code: orderCode,
          provider_reference: reference || eventKey,
          amount_vnd: existingOrder!.amountVnd,
          direction: 'CHARGE',
          verified_by_webhook: true,
          raw_code: String(payload.code || '00'),
        },
        { onConflict: 'provider_reference,direction', ignoreDuplicates: true }
      );
    }
  }

  res.status(result.httpStatus).json({
    ok: result.httpStatus < 400,
    status: result.processingStatus,
    duplicate: result.duplicate,
    message: result.message,
  });
}
