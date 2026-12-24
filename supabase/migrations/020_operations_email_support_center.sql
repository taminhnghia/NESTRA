-- NESTRA Migration 020: Operations Center, Email Delivery Logs, Support SLA/Notes & Refund Review
-- Target: Supabase PostgreSQL (execute AFTER migrations 001 -> 019)
-- Safety: Strictly additive & idempotent. Never resets existing data, never seeds fake users, never weakens RLS.

-- 1. Extend public.support_tickets additively with priority, assignment, SLA & CSAT
ALTER TABLE public.support_tickets
  ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'MEDIUM'
    CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'URGENT')),
  ADD COLUMN IF NOT EXISTS assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS sla_due_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS satisfaction_rating SMALLINT
    CHECK (satisfaction_rating IS NULL OR (satisfaction_rating >= 1 AND satisfaction_rating <= 5)),
  ADD COLUMN IF NOT EXISTS satisfaction_comment TEXT,
  ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now());

CREATE INDEX IF NOT EXISTS idx_support_tickets_status_priority
  ON public.support_tickets(status, priority, created_at DESC);

DROP TRIGGER IF EXISTS trg_support_tickets_updated_at ON public.support_tickets;
CREATE TRIGGER trg_support_tickets_updated_at
  BEFORE UPDATE ON public.support_tickets
  FOR EACH ROW EXECUTE FUNCTION public.nestra_set_updated_at();

-- 2. Support ticket notes (internal staff notes strictly hidden from customers)
CREATE TABLE IF NOT EXISTS public.support_ticket_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  author_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_internal BOOLEAN NOT NULL DEFAULT false,
  body TEXT NOT NULL CHECK (char_length(body) >= 1 AND char_length(body) <= 4000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_support_ticket_notes_ticket
  ON public.support_ticket_notes(ticket_id, created_at ASC);

ALTER TABLE public.support_ticket_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ticket_notes_select_policy ON public.support_ticket_notes;
CREATE POLICY ticket_notes_select_policy ON public.support_ticket_notes
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.platform_role IN ('admin', 'super_admin', 'moderator')
        AND p.role_approved = true
        AND p.account_status <> 'SUSPENDED'
    )
    OR (
      is_internal = false
      AND EXISTS (
        SELECT 1 FROM public.support_tickets t
        WHERE t.id = ticket_id
          AND t.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS ticket_notes_insert_policy ON public.support_ticket_notes;
CREATE POLICY ticket_notes_insert_policy ON public.support_ticket_notes
  FOR INSERT TO authenticated
  WITH CHECK (
    author_user_id = auth.uid()
    AND public.nestra_is_account_active(auth.uid())
    AND (
      EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = auth.uid()
          AND p.platform_role IN ('admin', 'super_admin', 'moderator')
          AND p.role_approved = true
          AND p.account_status <> 'SUSPENDED'
      )
      OR (
        is_internal = false
        AND EXISTS (
          SELECT 1 FROM public.support_tickets t
          WHERE t.id = ticket_id
            AND t.user_id = auth.uid()
        )
      )
    )
  );

-- 3. Email delivery logs (Resend / transactional templates, zero secret storage)
CREATE TABLE IF NOT EXISTS public.email_delivery_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_key TEXT NOT NULL CHECK (
    template_key IN (
      'welcome',
      'email_verification',
      'password_reset',
      'org_approved',
      'org_rejected',
      'booking_confirmed',
      'booking_cancelled',
      'payment_confirmed',
      'payment_failed',
      'customer_support',
      'security_alert'
    )
  ),
  recipient_email TEXT NOT NULL,
  subject TEXT NOT NULL DEFAULT '',
  provider TEXT NOT NULL DEFAULT 'resend',
  provider_message_id TEXT,
  status TEXT NOT NULL DEFAULT 'QUEUED'
    CHECK (status IN ('QUEUED', 'SENT', 'FAILED', 'RETRYING', 'DISABLED')),
  retry_count SMALLINT NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
  last_error TEXT,
  related_entity_type TEXT,
  related_entity_id TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_email_delivery_logs_status_created
  ON public.email_delivery_logs(status, created_at DESC);

DROP TRIGGER IF EXISTS trg_email_delivery_logs_updated_at ON public.email_delivery_logs;
CREATE TRIGGER trg_email_delivery_logs_updated_at
  BEFORE UPDATE ON public.email_delivery_logs
  FOR EACH ROW EXECUTE FUNCTION public.nestra_set_updated_at();

ALTER TABLE public.email_delivery_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS email_logs_select_admin_only ON public.email_delivery_logs;
CREATE POLICY email_logs_select_admin_only ON public.email_delivery_logs
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.platform_role IN ('admin', 'super_admin')
        AND p.role_approved = true
        AND p.account_status <> 'SUSPENDED'
    )
  );

DROP POLICY IF EXISTS email_logs_update_admin_only ON public.email_delivery_logs;
CREATE POLICY email_logs_update_admin_only ON public.email_delivery_logs
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.platform_role IN ('admin', 'super_admin')
        AND p.role_approved = true
        AND p.account_status <> 'SUSPENDED'
    )
  );

DROP POLICY IF EXISTS email_logs_insert_admin_queue ON public.email_delivery_logs;
CREATE POLICY email_logs_insert_admin_queue ON public.email_delivery_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND status IN ('QUEUED', 'DISABLED')
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.platform_role IN ('admin', 'super_admin')
        AND p.role_approved = true
        AND p.account_status <> 'SUSPENDED'
    )
  );

-- 4. RESTRICTIVE policies: block SUSPENDED accounts from mutations on new & refund tables
DO $$
DECLARE
  v_tbl TEXT;
BEGIN
  FOREACH v_tbl IN ARRAY ARRAY[
    'support_ticket_notes',
    'email_delivery_logs',
    'payment_refunds'
  ] LOOP
    IF to_regclass('public.' || v_tbl) IS NOT NULL THEN
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'nestra_block_suspended_ins_' || v_tbl, v_tbl);
      EXECUTE format(
        'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.nestra_is_account_active(auth.uid()))',
        'nestra_block_suspended_ins_' || v_tbl,
        v_tbl
      );
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'nestra_block_suspended_upd_' || v_tbl, v_tbl);
      EXECUTE format(
        'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (public.nestra_is_account_active(auth.uid())) WITH CHECK (public.nestra_is_account_active(auth.uid()))',
        'nestra_block_suspended_upd_' || v_tbl,
        v_tbl
      );
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'nestra_block_suspended_del_' || v_tbl, v_tbl);
      EXECUTE format(
        'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING (public.nestra_is_account_active(auth.uid()))',
        'nestra_block_suspended_del_' || v_tbl,
        v_tbl
      );
    END IF;
  END LOOP;
END $$;

-- 5. RPC: Authorized refund request review (reuses public.payment_refunds from migration 010)
CREATE OR REPLACE FUNCTION public.nestra_review_payment_refund(
  p_refund_id UUID,
  p_decision TEXT,
  p_note TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role TEXT;
  v_caller_status TEXT;
  v_caller_approved BOOLEAN;
  v_refund RECORD;
  v_safe_decision TEXT;
BEGIN
  SELECT platform_role, account_status, role_approved
  INTO v_caller_role, v_caller_status, v_caller_approved
  FROM public.profiles
  WHERE id = auth.uid();

  IF v_caller_role IS NULL
     OR v_caller_role NOT IN ('admin', 'super_admin')
     OR v_caller_approved IS DISTINCT FROM true
     OR v_caller_status = 'SUSPENDED' THEN
    RAISE EXCEPTION 'Unauthorized: only active approved admin or super_admin can review refunds.';
  END IF;

  v_safe_decision := upper(trim(coalesce(p_decision, '')));
  IF v_safe_decision NOT IN ('APPROVED', 'REJECTED', 'COMPLETED_EXTERNAL') THEN
    RAISE EXCEPTION 'Invalid refund decision. Must be APPROVED, REJECTED, or COMPLETED_EXTERNAL.';
  END IF;

  SELECT * INTO v_refund FROM public.payment_refunds WHERE id = p_refund_id;
  IF v_refund IS NULL THEN
    RAISE EXCEPTION 'Refund request not found.';
  END IF;

  IF v_refund.requested_by = auth.uid() THEN
    RAISE EXCEPTION 'Self-approval of refund requests is strictly forbidden.';
  END IF;

  UPDATE public.payment_refunds
  SET
    status = v_safe_decision,
    approved_by = auth.uid()
  WHERE id = p_refund_id;

  INSERT INTO public.payment_audit_logs (
    payment_order_id,
    actor_user_id,
    action,
    summary,
    metadata_json
  ) VALUES (
    v_refund.payment_order_id,
    auth.uid(),
    'REFUND_' || v_safe_decision,
    'Refund request marked ' || v_safe_decision,
    jsonb_build_object(
      'refund_id', p_refund_id,
      'amount_vnd', v_refund.amount_vnd,
      'note', left(coalesce(p_note, ''), 500)
    )
  );

  INSERT INTO public.security_audit_logs (
    actor_user_id,
    target_user_id,
    action,
    entity_type,
    entity_id,
    summary,
    metadata
  ) VALUES (
    auth.uid(),
    v_refund.requested_by,
    'REFUND_' || v_safe_decision,
    'payment_refunds',
    p_refund_id::text,
    'Refund request (' || v_refund.amount_vnd || ' VND) marked ' || v_safe_decision,
    jsonb_build_object('payment_order_id', v_refund.payment_order_id, 'note', left(coalesce(p_note, ''), 500))
  );

  RETURN jsonb_build_object('ok', true, 'refundId', p_refund_id, 'status', v_safe_decision);
END;
$$;

REVOKE ALL ON FUNCTION public.nestra_review_payment_refund(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nestra_review_payment_refund(UUID, TEXT, TEXT) TO authenticated;

-- 6. RPC: Real-only Operations Center snapshot (strictly real DB counts, zero fabrication)
CREATE OR REPLACE FUNCTION public.nestra_get_operations_snapshot()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role TEXT;
  v_caller_status TEXT;
  v_caller_approved BOOLEAN;
  v_total_users BIGINT := 0;
  v_verified_users BIGINT := 0;
  v_suspended_users BIGINT := 0;
  v_total_orgs BIGINT := 0;
  v_pending_org_reqs BIGINT := 0;
  v_total_buildings BIGINT := 0;
  v_total_listings BIGINT := 0;
  v_published_listings BIGINT := 0;
  v_total_appointments BIGINT := 0;
  v_total_orders BIGINT := 0;
  v_paid_orders BIGINT := 0;
  v_paid_revenue_vnd BIGINT := 0;
  v_pending_orders BIGINT := 0;
  v_pending_refunds BIGINT := 0;
  v_open_tickets BIGINT := 0;
  v_avg_csat NUMERIC := NULL;
  v_email_sent BIGINT := 0;
  v_email_failed BIGINT := 0;
  v_security_events_7d BIGINT := 0;
BEGIN
  SELECT platform_role, account_status, role_approved
  INTO v_caller_role, v_caller_status, v_caller_approved
  FROM public.profiles
  WHERE id = auth.uid();

  IF v_caller_role IS NULL
     OR v_caller_role NOT IN ('admin', 'super_admin')
     OR v_caller_approved IS DISTINCT FROM true
     OR v_caller_status = 'SUSPENDED' THEN
    RAISE EXCEPTION 'Unauthorized: only active approved admin or super_admin can view operations snapshot.';
  END IF;

  SELECT
    count(*),
    count(*) FILTER (WHERE is_verified = true),
    count(*) FILTER (WHERE account_status = 'SUSPENDED')
  INTO v_total_users, v_verified_users, v_suspended_users
  FROM public.profiles;

  IF to_regclass('public.organizations') IS NOT NULL THEN
    SELECT count(*) INTO v_total_orgs FROM public.organizations;
  END IF;
  IF to_regclass('public.organization_requests') IS NOT NULL THEN
    SELECT count(*) INTO v_pending_org_reqs FROM public.organization_requests WHERE status = 'PENDING';
  END IF;
  IF to_regclass('public.buildings') IS NOT NULL THEN
    SELECT count(*) INTO v_total_buildings FROM public.buildings;
  END IF;
  IF to_regclass('public.listings') IS NOT NULL THEN
    SELECT count(*), count(*) FILTER (WHERE status = 'PUBLISHED')
    INTO v_total_listings, v_published_listings
    FROM public.listings;
  END IF;
  IF to_regclass('public.appointments') IS NOT NULL THEN
    SELECT count(*) INTO v_total_appointments FROM public.appointments;
  END IF;
  IF to_regclass('public.payment_orders') IS NOT NULL THEN
    SELECT
      count(*),
      count(*) FILTER (WHERE status = 'PAID_VERIFIED'),
      coalesce(sum(amount_vnd) FILTER (WHERE status = 'PAID_VERIFIED'), 0),
      count(*) FILTER (WHERE status = 'PENDING')
    INTO v_total_orders, v_paid_orders, v_paid_revenue_vnd, v_pending_orders
    FROM public.payment_orders;
  END IF;
  IF to_regclass('public.payment_refunds') IS NOT NULL THEN
    SELECT count(*) INTO v_pending_refunds FROM public.payment_refunds WHERE status = 'REQUESTED';
  END IF;
  IF to_regclass('public.support_tickets') IS NOT NULL THEN
    SELECT
      count(*) FILTER (WHERE status IN ('OPEN', 'IN_PROGRESS')),
      round(avg(satisfaction_rating)::numeric, 2)
    INTO v_open_tickets, v_avg_csat
    FROM public.support_tickets;
  END IF;
  IF to_regclass('public.email_delivery_logs') IS NOT NULL THEN
    SELECT
      count(*) FILTER (WHERE status = 'SENT'),
      count(*) FILTER (WHERE status = 'FAILED')
    INTO v_email_sent, v_email_failed
    FROM public.email_delivery_logs;
  END IF;
  IF to_regclass('public.security_audit_logs') IS NOT NULL THEN
    SELECT count(*) INTO v_security_events_7d
    FROM public.security_audit_logs
    WHERE created_at >= timezone('utc', now()) - interval '7 days';
  END IF;

  RETURN jsonb_build_object(
    'source', 'SUPABASE_LIVE',
    'capturedAt', timezone('utc', now()),
    'users', jsonb_build_object(
      'total', v_total_users,
      'verified', v_verified_users,
      'suspended', v_suspended_users
    ),
    'organizations', jsonb_build_object(
      'total', v_total_orgs,
      'pendingRequests', v_pending_org_reqs
    ),
    'inventory', jsonb_build_object(
      'buildings', v_total_buildings,
      'listingsTotal', v_total_listings,
      'listingsPublished', v_published_listings
    ),
    'bookings', jsonb_build_object(
      'appointmentsTotal', v_total_appointments
    ),
    'payments', jsonb_build_object(
      'ordersTotal', v_total_orders,
      'ordersPaid', v_paid_orders,
      'ordersPending', v_pending_orders,
      'paidRevenueVnd', v_paid_revenue_vnd,
      'pendingRefunds', v_pending_refunds
    ),
    'support', jsonb_build_object(
      'openTickets', v_open_tickets,
      'avgSatisfaction', v_avg_csat
    ),
    'email', jsonb_build_object(
      'sentCount', v_email_sent,
      'failedCount', v_email_failed
    ),
    'security', jsonb_build_object(
      'auditEvents7d', v_security_events_7d
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.nestra_get_operations_snapshot() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nestra_get_operations_snapshot() TO authenticated;
