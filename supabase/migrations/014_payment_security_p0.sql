-- NESTRA Migration 014: P0 Payment Webhook Security & Atomic Processing RPC
-- Additive, idempotent migration (NO DROP TABLE, NO TRUNCATE).
-- Fixes:
-- 1) Invalid signatures are logged in payment_webhook_security_logs (NEVER squatting event_key in payment_webhook_events).
-- 2) Atomic PostgreSQL transaction RPC locks payment_orders FOR UPDATE and prevents overwriting PAID_VERIFIED.
-- 3) Event reservation in payment_webhook_events happens INSIDE the transaction so DB errors roll back cleanly.
-- 4) Only service_role may execute nestra_process_payos_webhook.

-- 1. Dedicated security log table for invalid/malformed webhook deliveries
CREATE TABLE IF NOT EXISTS public.payment_webhook_security_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL DEFAULT 'PAYOS',
  order_code BIGINT,
  reason TEXT NOT NULL CHECK (reason IN ('INVALID_SIGNATURE', 'MALFORMED_PAYLOAD', 'REPLAY_SUSPECTED')),
  signature_prefix TEXT,
  source_hint TEXT,
  minimized_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  received_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_payment_webhook_sec_order_code
  ON public.payment_webhook_security_logs(order_code, received_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_webhook_sec_reason
  ON public.payment_webhook_security_logs(reason, received_at DESC);

ALTER TABLE public.payment_webhook_security_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS payment_webhook_sec_admin_read ON public.payment_webhook_security_logs;
CREATE POLICY payment_webhook_sec_admin_read
  ON public.payment_webhook_security_logs
  FOR SELECT TO authenticated
  USING (public.nestra_is_platform_admin());

-- Ensure NO client-side write policies exist on payment_webhook_security_logs
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.payment_webhook_security_logs FROM PUBLIC, anon, authenticated;

-- 2. Atomic payOS webhook processing RPC (called ONLY by Vercel server via service_role AFTER HMAC verification)
CREATE OR REPLACE FUNCTION public.nestra_process_payos_webhook(
  p_event_key TEXT,
  p_order_code BIGINT,
  p_reference TEXT,
  p_received_amount_vnd BIGINT,
  p_currency TEXT,
  p_envelope_code TEXT,
  p_data_code TEXT,
  p_success BOOLEAN,
  p_minimized_payload JSONB,
  p_now TIMESTAMPTZ DEFAULT timezone('utc', now())
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.payment_orders%ROWTYPE;
  v_existing_event public.payment_webhook_events%ROWTYPE;
  v_norm_currency TEXT := upper(coalesce(trim(p_currency), 'VND'));
  v_norm_env_code TEXT := coalesce(nullif(trim(p_envelope_code), ''), '00');
  v_norm_data_code TEXT := coalesce(nullif(trim(p_data_code), ''), '00');
  v_ref TEXT := coalesce(nullif(trim(p_reference), ''), p_event_key);
  v_status TEXT;
  v_http_status INTEGER;
  v_recon_status TEXT := NULL;
  v_next_order_status TEXT := NULL;
  v_message TEXT;
  v_duplicate BOOLEAN := false;
BEGIN
  IF coalesce(trim(p_event_key), '') = '' THEN
    RAISE EXCEPTION 'event_key is required';
  END IF;

  -- Check if this verified event was already committed (fast idempotency path)
  SELECT * INTO v_existing_event
  FROM public.payment_webhook_events
  WHERE event_key = p_event_key;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'httpStatus', 200,
      'processingStatus', 'DUPLICATE',
      'duplicate', true,
      'message', 'Duplicate webhook delivery acknowledged idempotently.'
    );
  END IF;

  -- Lock order row to prevent concurrent race conditions
  SELECT * INTO v_order
  FROM public.payment_orders
  WHERE order_code = p_order_code
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.payment_webhook_events (
      provider, event_key, order_code, signature_valid, is_sample, processing_status, payload_json
    ) VALUES (
      'PAYOS', p_event_key, p_order_code, true, false, 'ORDER_NOT_FOUND', coalesce(p_minimized_payload, '{}'::jsonb)
    )
    ON CONFLICT (event_key) DO NOTHING;

    RETURN jsonb_build_object(
      'httpStatus', 404,
      'processingStatus', 'ORDER_NOT_FOUND',
      'duplicate', false,
      'message', format('Order %s not found.', p_order_code)
    );
  END IF;

  -- NEVER let an older, failed, or duplicate webhook overwrite PAID_VERIFIED!
  IF v_order.status = 'PAID_VERIFIED' THEN
    INSERT INTO public.payment_webhook_events (
      provider, event_key, order_code, signature_valid, is_sample, processing_status, payload_json
    ) VALUES (
      'PAYOS', p_event_key, p_order_code, true, false, 'DUPLICATE', coalesce(p_minimized_payload, '{}'::jsonb)
    )
    ON CONFLICT (event_key) DO NOTHING;

    INSERT INTO public.payment_audit_logs (
      payment_order_id, actor_user_id, action, summary, metadata_json
    ) VALUES (
      v_order.id, NULL, 'WEBHOOK_DUPLICATE_PAID_PROTECTED',
      'Order already PAID_VERIFIED; webhook ignored without downgrading status.',
      jsonb_build_object('event_key', p_event_key, 'reference', v_ref)
    );

    RETURN jsonb_build_object(
      'httpStatus', 200,
      'processingStatus', 'DUPLICATE',
      'duplicate', true,
      'nextOrderStatus', 'PAID_VERIFIED',
      'message', 'Order already marked PAID_VERIFIED.'
    );
  END IF;

  -- Evaluate provider status code
  IF p_success IS FALSE OR v_norm_env_code <> '00' OR v_norm_data_code <> '00' THEN
    v_http_status := 422;
    v_status := 'REJECTED_STATUS';
    v_recon_status := 'MANUAL_REVIEW';
    v_next_order_status := 'FAILED';
    v_message := format('Payment status not successful (code=%s, dataCode=%s).', v_norm_env_code, v_norm_data_code);

  -- Evaluate exact integer VND amount and currency match
  ELSIF p_received_amount_vnd IS NULL OR p_received_amount_vnd <> v_order.amount_vnd OR v_norm_currency <> 'VND' THEN
    v_http_status := 409;
    v_status := 'AMOUNT_MISMATCH';
    v_recon_status := 'MISMATCH';
    v_next_order_status := 'AMOUNT_MISMATCH';
    v_message := format('Amount/currency mismatch: expected %s VND, got %s %s.', v_order.amount_vnd, coalesce(p_received_amount_vnd::text, 'null'), v_norm_currency);

  -- Protect cancelled orders from auto-activation
  ELSIF v_order.status = 'CANCELLED' THEN
    v_http_status := 409;
    v_status := 'ORDER_CANCELLED';
    v_recon_status := 'MANUAL_REVIEW';
    v_next_order_status := NULL;
    v_message := 'Payment arrived for a cancelled order — flagged for manual reconciliation.';

  -- Protect expired orders from auto-activation
  ELSIF v_order.status = 'EXPIRED' OR (v_order.expires_at IS NOT NULL AND v_order.expires_at < p_now) THEN
    v_http_status := 409;
    v_status := 'ORDER_EXPIRED';
    v_recon_status := 'MANUAL_REVIEW';
    v_next_order_status := 'EXPIRED';
    v_message := 'Payment arrived after order expiration — flagged for manual reconciliation.';

  -- Verified success!
  ELSE
    v_http_status := 200;
    v_status := 'PROCESSED';
    v_recon_status := 'MATCHED';
    v_next_order_status := 'PAID_VERIFIED';
    v_message := 'Webhook verified and reconciled atomically.';
  END IF;

  -- Reserve event_key atomically inside the SAME transaction as all mutations
  INSERT INTO public.payment_webhook_events (
    provider, event_key, order_code, signature_valid, is_sample, processing_status, payload_json
  ) VALUES (
    'PAYOS', p_event_key, p_order_code, true, false, v_status, coalesce(p_minimized_payload, '{}'::jsonb)
  );

  IF v_next_order_status IS NOT NULL THEN
    UPDATE public.payment_orders
    SET
      status = v_next_order_status,
      paid_at = CASE WHEN v_next_order_status = 'PAID_VERIFIED' THEN p_now ELSE paid_at END,
      updated_at = p_now
    WHERE id = v_order.id
      AND status <> 'PAID_VERIFIED';
  END IF;

  IF v_recon_status IS NOT NULL THEN
    INSERT INTO public.payment_reconciliations (
      payment_order_id, expected_amount_vnd, received_amount_vnd, status, note, reconciled_at
    ) VALUES (
      v_order.id, v_order.amount_vnd, coalesce(p_received_amount_vnd, 0), v_recon_status, v_message, p_now
    );
  END IF;

  IF v_next_order_status = 'PAID_VERIFIED' THEN
    INSERT INTO public.payment_transactions (
      payment_order_id, order_code, provider_reference, amount_vnd, direction, verified_by_webhook, raw_code
    ) VALUES (
      v_order.id, p_order_code, v_ref, v_order.amount_vnd, 'CHARGE', true, v_norm_env_code
    )
    ON CONFLICT (provider_reference, direction) DO NOTHING;
  END IF;

  INSERT INTO public.payment_audit_logs (
    payment_order_id, actor_user_id, action, summary, metadata_json
  ) VALUES (
    v_order.id, NULL, 'WEBHOOK_' || v_status, v_message,
    jsonb_build_object('event_key', p_event_key, 'reference', v_ref, 'reconciliation_status', v_recon_status)
  );

  RETURN jsonb_build_object(
    'httpStatus', v_http_status,
    'processingStatus', v_status,
    'duplicate', v_duplicate,
    'reconciliationStatus', v_recon_status,
    'nextOrderStatus', v_next_order_status,
    'message', v_message
  );

EXCEPTION
  WHEN unique_violation THEN
    -- Concurrent duplicate event delivery hit event_key UNIQUE constraint safely
    RETURN jsonb_build_object(
      'httpStatus', 200,
      'processingStatus', 'DUPLICATE',
      'duplicate', true,
      'message', 'Concurrent duplicate webhook delivery acknowledged idempotently.'
    );
END;
$$;

-- Strict least-privilege RPC grants: ONLY service_role may execute
REVOKE ALL ON FUNCTION public.nestra_process_payos_webhook(
  TEXT, BIGINT, TEXT, BIGINT, TEXT, TEXT, TEXT, BOOLEAN, JSONB, TIMESTAMPTZ
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.nestra_process_payos_webhook(
  TEXT, BIGINT, TEXT, BIGINT, TEXT, TEXT, TEXT, BOOLEAN, JSONB, TIMESTAMPTZ
) TO service_role;

-- Harden direct write privileges on payment ledger tables from anon/authenticated
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.payment_orders FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.payment_transactions FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.payment_webhook_events FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.payment_reconciliations FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.payment_audit_logs FROM PUBLIC, anon, authenticated;
