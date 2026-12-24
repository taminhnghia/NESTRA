-- NESTRA Migration 021: Additive Remediation & Readiness Integrity
-- Target: Supabase PostgreSQL (execute AFTER migrations 001 -> 020)
-- Safety: Strictly additive & idempotent. Never drops tables, never resets production data,
--         never seeds fictional users/listings, never weakens RLS.
--
-- Remediates gaps identified during the 001-020 migration audit:
--   1. public.nestra_is_platform_admin() now blocks SUSPENDED admins on SELECT/admin policies.
--   2. Reconciles 018 admin policies & RPCs to require BOTH role_approved = true AND account_status <> 'SUSPENDED'.
--   3. Tightens Storage RLS (009) to block SUSPENDED accounts from mutations and add owner-scoped UPDATE on private-documents.
--   4. Fixes support_tickets update policy (011/020) & adds RPCs for admin workflow + customer CSAT.
--   5. Adds decision_note/updated_at on payment_refunds & strict status transition guards on nestra_review_payment_refund.
--   6. Adds CRLF/header-injection guard trigger & provider_message_id index on email_delivery_logs.
--   7. Adds read-only non-secret RPC nestra_verify_migration_state() for Production Readiness Center V2.

-- 1. Harden nestra_is_platform_admin() to block SUSPENDED administrators everywhere
CREATE OR REPLACE FUNCTION public.nestra_is_platform_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND platform_role IN ('admin', 'super_admin')
      AND role_approved = true
      AND coalesce(account_status, 'ACTIVE') <> 'SUSPENDED'
  );
$$;

-- 2. Harden 018 privilege-escalation guard trigger to require role_approved = true for admins
CREATE OR REPLACE FUNCTION public.nestra_guard_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_is_active_admin BOOLEAN := false;
BEGIN
  IF auth.uid() IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.platform_role IN ('admin', 'super_admin')
        AND p.role_approved = true
        AND coalesce(p.account_status, 'ACTIVE') <> 'SUSPENDED'
    ) INTO v_caller_is_active_admin;
  END IF;

  IF auth.uid() IS NOT NULL AND NOT v_caller_is_active_admin THEN
    IF OLD.account_status = 'SUSPENDED' THEN
      RAISE EXCEPTION 'Account is suspended: profile mutations are denied.';
    END IF;
    IF NEW.platform_role IS DISTINCT FROM OLD.platform_role THEN
      RAISE EXCEPTION 'Unauthorized role mutation: platform_role requires authorized approval.';
    END IF;
    IF NEW.role_approved IS DISTINCT FROM OLD.role_approved THEN
      RAISE EXCEPTION 'Unauthorized role approval mutation.';
    END IF;
    IF NEW.is_verified IS DISTINCT FROM OLD.is_verified THEN
      RAISE EXCEPTION 'Unauthorized verification mutation.';
    END IF;
    IF NEW.account_status IS DISTINCT FROM OLD.account_status
       AND NEW.account_status <> 'DELETION_REQUESTED' THEN
      RAISE EXCEPTION 'Unauthorized account_status mutation: requires administrator approval.';
    END IF;
    IF NEW.suspended_at IS DISTINCT FROM OLD.suspended_at
       OR NEW.suspension_reason IS DISTINCT FROM OLD.suspension_reason THEN
      RAISE EXCEPTION 'Unauthorized suspension mutation: requires administrator approval.';
    END IF;
  END IF;

  NEW.revision = OLD.revision + 1;
  RETURN NEW;
END;
$$;

-- Reconcile 018 SELECT policies so unapproved or suspended admin profiles cannot read privileged queues
DROP POLICY IF EXISTS role_apps_select_own_or_admin ON public.role_applications;
CREATE POLICY role_apps_select_own_or_admin ON public.role_applications
  FOR SELECT TO authenticated
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.platform_role IN ('admin', 'super_admin', 'moderator')
        AND p.role_approved = true
        AND coalesce(p.account_status, 'ACTIVE') <> 'SUSPENDED'
    )
  );

DROP POLICY IF EXISTS org_reqs_select_own_or_admin ON public.organization_requests;
CREATE POLICY org_reqs_select_own_or_admin ON public.organization_requests
  FOR SELECT TO authenticated
  USING (
    auth.uid() = requester_user_id
    OR public.nestra_is_platform_admin()
  );

DROP POLICY IF EXISTS sec_audit_select_own_or_admin ON public.security_audit_logs;
CREATE POLICY sec_audit_select_own_or_admin ON public.security_audit_logs
  FOR SELECT TO authenticated
  USING (
    auth.uid() = actor_user_id
    OR auth.uid() = target_user_id
    OR public.nestra_is_platform_admin()
  );

-- Reconcile 018 RPCs to require role_approved = true AND not SUSPENDED
CREATE OR REPLACE FUNCTION public.nestra_review_role_application(
  p_application_id UUID,
  p_decision TEXT,
  p_reviewer_note TEXT DEFAULT ''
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
  v_app RECORD;
  v_safe_decision TEXT;
BEGIN
  SELECT platform_role, account_status, role_approved
  INTO v_caller_role, v_caller_status, v_caller_approved
  FROM public.profiles
  WHERE id = auth.uid();

  IF v_caller_role IS NULL
     OR v_caller_role NOT IN ('admin', 'super_admin')
     OR v_caller_approved IS DISTINCT FROM true
     OR coalesce(v_caller_status, 'ACTIVE') = 'SUSPENDED' THEN
    RAISE EXCEPTION 'Unauthorized: only active approved admin or super_admin can review role applications.';
  END IF;

  v_safe_decision := upper(trim(coalesce(p_decision, '')));
  IF v_safe_decision NOT IN ('APPROVED', 'REJECTED', 'SUSPENDED') THEN
    RAISE EXCEPTION 'Invalid decision. Must be APPROVED, REJECTED, or SUSPENDED.';
  END IF;

  SELECT * INTO v_app FROM public.role_applications WHERE id = p_application_id;
  IF v_app IS NULL THEN
    RAISE EXCEPTION 'Role application not found.';
  END IF;

  IF v_app.user_id = auth.uid() THEN
    RAISE EXCEPTION 'Self-approval is strictly forbidden.';
  END IF;

  IF v_app.requested_role IN ('super_admin', 'admin', 'org_admin', 'moderator', 'iot_admin') THEN
    RAISE EXCEPTION 'Privileged roles cannot be granted via public role applications.';
  END IF;

  UPDATE public.role_applications
  SET
    status = v_safe_decision,
    reviewer_id = auth.uid(),
    reviewer_note = left(coalesce(p_reviewer_note, ''), 1000),
    reviewed_at = timezone('utc', now()),
    updated_at = timezone('utc', now())
  WHERE id = p_application_id;

  IF v_safe_decision = 'APPROVED' THEN
    UPDATE public.profiles
    SET
      platform_role = v_app.requested_role,
      role_approved = true,
      updated_at = timezone('utc', now())
    WHERE id = v_app.user_id
      AND coalesce(account_status, 'ACTIVE') <> 'SUSPENDED'
      AND platform_role NOT IN ('admin', 'super_admin', 'org_admin', 'moderator');
  ELSIF v_safe_decision = 'SUSPENDED' THEN
    UPDATE public.profiles
    SET
      role_approved = false,
      updated_at = timezone('utc', now())
    WHERE id = v_app.user_id
      AND platform_role = v_app.requested_role;
  END IF;

  INSERT INTO public.security_audit_logs (
    actor_user_id, target_user_id, action, entity_type, entity_id, summary, metadata
  ) VALUES (
    auth.uid(), v_app.user_id, 'ROLE_APPLICATION_' || v_safe_decision, 'role_applications',
    p_application_id::text,
    'Role application for ' || v_app.requested_role || ' marked ' || v_safe_decision,
    jsonb_build_object('requested_role', v_app.requested_role, 'note', left(coalesce(p_reviewer_note, ''), 500))
  );

  RETURN jsonb_build_object('ok', true, 'status', v_safe_decision, 'requestedRole', v_app.requested_role);
END;
$$;

REVOKE ALL ON FUNCTION public.nestra_review_role_application(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nestra_review_role_application(UUID, TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.nestra_admin_set_account_status(
  p_target_user_id UUID,
  p_status TEXT,
  p_reason TEXT DEFAULT ''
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
  v_target_role TEXT;
  v_safe_status TEXT;
BEGIN
  SELECT platform_role, account_status, role_approved
  INTO v_caller_role, v_caller_status, v_caller_approved
  FROM public.profiles
  WHERE id = auth.uid();

  IF v_caller_role IS NULL
     OR v_caller_role NOT IN ('admin', 'super_admin')
     OR v_caller_approved IS DISTINCT FROM true
     OR coalesce(v_caller_status, 'ACTIVE') = 'SUSPENDED' THEN
    RAISE EXCEPTION 'Unauthorized: only active approved admin or super_admin can modify account status.';
  END IF;

  v_safe_status := upper(trim(coalesce(p_status, '')));
  IF v_safe_status NOT IN ('ACTIVE', 'SUSPENDED') THEN
    RAISE EXCEPTION 'Invalid status. Must be ACTIVE or SUSPENDED.';
  END IF;

  IF p_target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Administrators cannot suspend or modify their own account status.';
  END IF;

  SELECT platform_role INTO v_target_role FROM public.profiles WHERE id = p_target_user_id;
  IF v_target_role IS NULL THEN
    RAISE EXCEPTION 'Target profile not found.';
  END IF;

  IF v_target_role = 'super_admin' AND v_caller_role <> 'super_admin' THEN
    RAISE EXCEPTION 'Only super_admin can modify a super_admin account.';
  END IF;

  IF v_safe_status = 'SUSPENDED' THEN
    UPDATE public.profiles
    SET
      account_status = 'SUSPENDED',
      suspended_at = timezone('utc', now()),
      suspension_reason = left(coalesce(p_reason, ''), 500),
      updated_at = timezone('utc', now())
    WHERE id = p_target_user_id;
  ELSE
    UPDATE public.profiles
    SET
      account_status = 'ACTIVE',
      suspended_at = NULL,
      suspension_reason = NULL,
      updated_at = timezone('utc', now())
    WHERE id = p_target_user_id;
  END IF;

  INSERT INTO public.security_audit_logs (
    actor_user_id, target_user_id, action, entity_type, entity_id, summary, metadata
  ) VALUES (
    auth.uid(), p_target_user_id, 'ACCOUNT_STATUS_' || v_safe_status, 'profiles',
    p_target_user_id::text, 'Account status set to ' || v_safe_status,
    jsonb_build_object('reason', left(coalesce(p_reason, ''), 500))
  );

  RETURN jsonb_build_object('ok', true, 'status', v_safe_status);
END;
$$;

REVOKE ALL ON FUNCTION public.nestra_admin_set_account_status(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nestra_admin_set_account_status(UUID, TEXT, TEXT) TO authenticated;

-- 3. Harden Storage RLS (009): block SUSPENDED accounts from mutations & add private UPDATE owner policy
DROP POLICY IF EXISTS nestra_public_images_write ON storage.objects;
CREATE POLICY nestra_public_images_write ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('listing-images', 'property-images', 'provider-images', 'product-images', 'avatars')
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.nestra_is_account_active(auth.uid())
  );

DROP POLICY IF EXISTS nestra_public_images_update ON storage.objects;
CREATE POLICY nestra_public_images_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id IN ('listing-images', 'property-images', 'provider-images', 'product-images', 'avatars')
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.nestra_is_account_active(auth.uid())
  );

DROP POLICY IF EXISTS nestra_public_images_delete ON storage.objects;
CREATE POLICY nestra_public_images_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id IN ('listing-images', 'property-images', 'provider-images', 'product-images', 'avatars')
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.nestra_is_account_active(auth.uid())
  );

DROP POLICY IF EXISTS nestra_private_docs_insert ON storage.objects;
CREATE POLICY nestra_private_docs_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'private-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.nestra_is_account_active(auth.uid())
  );

DROP POLICY IF EXISTS nestra_private_docs_update ON storage.objects;
CREATE POLICY nestra_private_docs_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'private-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.nestra_is_account_active(auth.uid())
  );

DROP POLICY IF EXISTS nestra_private_docs_delete ON storage.objects;
CREATE POLICY nestra_private_docs_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'private-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.nestra_is_account_active(auth.uid())
  );

-- 4. Fix support_tickets RLS so active approved admins/moderators can update customer tickets
DROP POLICY IF EXISTS support_tickets_self_all ON public.support_tickets;
DROP POLICY IF EXISTS support_tickets_select_own_or_admin ON public.support_tickets;
CREATE POLICY support_tickets_select_own_or_admin ON public.support_tickets
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.platform_role IN ('admin', 'super_admin', 'moderator')
        AND p.role_approved = true
        AND coalesce(p.account_status, 'ACTIVE') <> 'SUSPENDED'
    )
  );

DROP POLICY IF EXISTS support_tickets_insert_own ON public.support_tickets;
CREATE POLICY support_tickets_insert_own ON public.support_tickets
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND status = 'OPEN'
    AND assigned_to IS NULL
    AND public.nestra_is_account_active(auth.uid())
  );

DROP POLICY IF EXISTS support_tickets_update_admin_only ON public.support_tickets;
CREATE POLICY support_tickets_update_admin_only ON public.support_tickets
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.platform_role IN ('admin', 'super_admin', 'moderator')
        AND p.role_approved = true
        AND coalesce(p.account_status, 'ACTIVE') <> 'SUSPENDED'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.platform_role IN ('admin', 'super_admin', 'moderator')
        AND p.role_approved = true
        AND coalesce(p.account_status, 'ACTIVE') <> 'SUSPENDED'
    )
  );

CREATE OR REPLACE FUNCTION public.nestra_admin_update_support_ticket(
  p_ticket_id UUID,
  p_status TEXT DEFAULT NULL,
  p_priority TEXT DEFAULT NULL,
  p_assigned_to UUID DEFAULT NULL,
  p_sla_due_at TIMESTAMPTZ DEFAULT NULL,
  p_note TEXT DEFAULT NULL,
  p_is_internal BOOLEAN DEFAULT true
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
  v_ticket public.support_tickets%ROWTYPE;
  v_next_status TEXT;
  v_next_priority TEXT;
BEGIN
  SELECT platform_role, account_status, role_approved
  INTO v_caller_role, v_caller_status, v_caller_approved
  FROM public.profiles
  WHERE id = auth.uid();

  IF v_caller_role IS NULL
     OR v_caller_role NOT IN ('admin', 'super_admin', 'moderator')
     OR v_caller_approved IS DISTINCT FROM true
     OR coalesce(v_caller_status, 'ACTIVE') = 'SUSPENDED' THEN
    RAISE EXCEPTION 'Unauthorized: only active approved staff can update support tickets.';
  END IF;

  SELECT * INTO v_ticket FROM public.support_tickets WHERE id = p_ticket_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Support ticket not found.';
  END IF;

  v_next_status := coalesce(upper(trim(p_status)), v_ticket.status);
  IF v_next_status NOT IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED') THEN
    RAISE EXCEPTION 'Invalid support ticket status.';
  END IF;

  v_next_priority := coalesce(upper(trim(p_priority)), v_ticket.priority);
  IF v_next_priority NOT IN ('LOW', 'MEDIUM', 'HIGH', 'URGENT') THEN
    RAISE EXCEPTION 'Invalid support ticket priority.';
  END IF;

  UPDATE public.support_tickets
  SET
    status = v_next_status,
    priority = v_next_priority,
    assigned_to = coalesce(p_assigned_to, assigned_to),
    sla_due_at = coalesce(p_sla_due_at, sla_due_at),
    resolved_at = CASE
      WHEN v_next_status IN ('RESOLVED', 'CLOSED') AND resolved_at IS NULL THEN timezone('utc', now())
      WHEN v_next_status IN ('OPEN', 'IN_PROGRESS') THEN NULL
      ELSE resolved_at
    END,
    updated_at = timezone('utc', now())
  WHERE id = p_ticket_id;

  IF p_note IS NOT NULL AND length(trim(p_note)) > 0 THEN
    INSERT INTO public.support_ticket_notes (ticket_id, author_user_id, is_internal, body)
    VALUES (p_ticket_id, auth.uid(), coalesce(p_is_internal, true), left(trim(p_note), 4000));
  END IF;

  INSERT INTO public.security_audit_logs (
    actor_user_id, target_user_id, action, entity_type, entity_id, summary, metadata
  ) VALUES (
    auth.uid(), v_ticket.user_id, 'SUPPORT_TICKET_UPDATED', 'support_tickets',
    p_ticket_id::text,
    'Ticket updated to ' || v_next_status || ' (' || v_next_priority || ')',
    jsonb_build_object('status', v_next_status, 'priority', v_next_priority, 'assigned_to', p_assigned_to)
  );

  RETURN jsonb_build_object('ok', true, 'ticketId', p_ticket_id, 'status', v_next_status, 'priority', v_next_priority);
END;
$$;

REVOKE ALL ON FUNCTION public.nestra_admin_update_support_ticket(UUID, TEXT, TEXT, UUID, TIMESTAMPTZ, TEXT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nestra_admin_update_support_ticket(UUID, TEXT, TEXT, UUID, TIMESTAMPTZ, TEXT, BOOLEAN) TO authenticated;

CREATE OR REPLACE FUNCTION public.nestra_submit_support_csat(
  p_ticket_id UUID,
  p_rating SMALLINT,
  p_comment TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ticket public.support_tickets%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;
  IF NOT public.nestra_is_account_active(auth.uid()) THEN
    RAISE EXCEPTION 'Suspended accounts cannot submit CSAT.';
  END IF;
  IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'Satisfaction rating must be between 1 and 5.';
  END IF;

  SELECT * INTO v_ticket FROM public.support_tickets WHERE id = p_ticket_id FOR UPDATE;
  IF NOT FOUND OR v_ticket.user_id <> auth.uid() THEN
    RAISE EXCEPTION 'Support ticket not found or unauthorized.';
  END IF;
  IF v_ticket.status NOT IN ('RESOLVED', 'CLOSED') THEN
    RAISE EXCEPTION 'CSAT rating is only allowed after a ticket is resolved or closed.';
  END IF;

  UPDATE public.support_tickets
  SET
    satisfaction_rating = p_rating,
    satisfaction_comment = left(coalesce(trim(p_comment), ''), 1000),
    updated_at = timezone('utc', now())
  WHERE id = p_ticket_id;

  RETURN jsonb_build_object('ok', true, 'ticketId', p_ticket_id, 'rating', p_rating);
END;
$$;

REVOKE ALL ON FUNCTION public.nestra_submit_support_csat(UUID, SMALLINT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nestra_submit_support_csat(UUID, SMALLINT, TEXT) TO authenticated;

-- 5. Harden payment_refunds transitions & add audit columns
ALTER TABLE public.payment_refunds
  ADD COLUMN IF NOT EXISTS decision_note TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now());

DROP TRIGGER IF EXISTS trg_payment_refunds_updated_at ON public.payment_refunds;
CREATE TRIGGER trg_payment_refunds_updated_at
  BEFORE UPDATE ON public.payment_refunds
  FOR EACH ROW EXECUTE FUNCTION public.nestra_set_updated_at();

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
     OR coalesce(v_caller_status, 'ACTIVE') = 'SUSPENDED' THEN
    RAISE EXCEPTION 'Unauthorized: only active approved admin or super_admin can review refunds.';
  END IF;

  v_safe_decision := upper(trim(coalesce(p_decision, '')));
  IF v_safe_decision NOT IN ('APPROVED', 'REJECTED', 'COMPLETED_EXTERNAL') THEN
    RAISE EXCEPTION 'Invalid refund decision. Must be APPROVED, REJECTED, or COMPLETED_EXTERNAL.';
  END IF;

  SELECT * INTO v_refund FROM public.payment_refunds WHERE id = p_refund_id FOR UPDATE;
  IF v_refund IS NULL THEN
    RAISE EXCEPTION 'Refund request not found.';
  END IF;

  IF v_refund.requested_by = auth.uid() THEN
    RAISE EXCEPTION 'Self-approval of refund requests is strictly forbidden.';
  END IF;

  -- Enforce strict one-way refund state transitions
  IF v_refund.status = 'REQUESTED' AND v_safe_decision NOT IN ('APPROVED', 'REJECTED') THEN
    RAISE EXCEPTION 'A REQUESTED refund can only transition to APPROVED or REJECTED.';
  ELSIF v_refund.status = 'APPROVED' AND v_safe_decision <> 'COMPLETED_EXTERNAL' THEN
    RAISE EXCEPTION 'An APPROVED refund can only transition to COMPLETED_EXTERNAL.';
  ELSIF v_refund.status IN ('REJECTED', 'COMPLETED_EXTERNAL') THEN
    RAISE EXCEPTION 'Refund request is already finalized (%).', v_refund.status;
  END IF;

  UPDATE public.payment_refunds
  SET
    status = v_safe_decision,
    approved_by = coalesce(approved_by, auth.uid()),
    decision_note = left(coalesce(p_note, ''), 1000),
    updated_at = timezone('utc', now())
  WHERE id = p_refund_id;

  INSERT INTO public.payment_audit_logs (
    payment_order_id, actor_user_id, action, summary, metadata_json
  ) VALUES (
    v_refund.payment_order_id, auth.uid(), 'REFUND_' || v_safe_decision,
    'Refund request marked ' || v_safe_decision,
    jsonb_build_object('refund_id', p_refund_id, 'amount_vnd', v_refund.amount_vnd, 'note', left(coalesce(p_note, ''), 500))
  );

  INSERT INTO public.security_audit_logs (
    actor_user_id, target_user_id, action, entity_type, entity_id, summary, metadata
  ) VALUES (
    auth.uid(), v_refund.requested_by, 'REFUND_' || v_safe_decision, 'payment_refunds',
    p_refund_id::text,
    'Refund request (' || v_refund.amount_vnd || ' VND) marked ' || v_safe_decision,
    jsonb_build_object('payment_order_id', v_refund.payment_order_id, 'note', left(coalesce(p_note, ''), 500))
  );

  RETURN jsonb_build_object('ok', true, 'refundId', p_refund_id, 'status', v_safe_decision);
END;
$$;

REVOKE ALL ON FUNCTION public.nestra_review_payment_refund(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nestra_review_payment_refund(UUID, TEXT, TEXT) TO authenticated;

-- 6. Guard email_delivery_logs against CRLF injection & index provider_message_id
CREATE INDEX IF NOT EXISTS idx_email_delivery_logs_provider_msg
  ON public.email_delivery_logs(provider_message_id)
  WHERE provider_message_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.nestra_guard_email_log_headers()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.recipient_email ~ E'[\r\n]' OR NEW.subject ~ E'[\r\n]' THEN
    RAISE EXCEPTION 'Invalid newline character detected in email header field.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_email_logs_guard_headers ON public.email_delivery_logs;
CREATE TRIGGER trg_email_logs_guard_headers
  BEFORE INSERT OR UPDATE ON public.email_delivery_logs
  FOR EACH ROW EXECUTE FUNCTION public.nestra_guard_email_log_headers();

-- 7. Read-only, non-secret migration & RLS verification RPC for Production Readiness Center V2
CREATE OR REPLACE FUNCTION public.nestra_verify_migration_state()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_caller_role TEXT;
  v_caller_status TEXT;
  v_caller_approved BOOLEAN;
  v_is_service BOOLEAN := coalesce(current_setting('role', true), '') = 'service_role';
  v_required_tables TEXT[] := ARRAY[
    'roles', 'profiles', 'access_grants',
    'organizations', 'organization_members',
    'properties', 'buildings', 'rooms', 'listings',
    'appointments', 'support_tickets',
    'payment_orders', 'payment_transactions', 'payment_webhook_events',
    'payment_reconciliations', 'payment_refunds', 'payment_audit_logs',
    'payment_webhook_security_logs',
    'role_applications', 'organization_requests', 'security_audit_logs',
    'support_ticket_notes', 'email_delivery_logs'
  ];
  v_tbl TEXT;
  v_missing_tables TEXT[] := ARRAY[]::TEXT[];
  v_unprotected_rls TEXT[] := ARRAY[]::TEXT[];
  v_rls_enabled BOOLEAN;
  v_roles_count BIGINT := 0;
  v_has_super_admin BOOLEAN := false;
  v_fn_missing TEXT[] := ARRAY[]::TEXT[];
  v_required_fns TEXT[] := ARRAY[
    'nestra_is_platform_admin',
    'nestra_is_account_active',
    'nestra_process_payos_webhook',
    'nestra_review_role_application',
    'nestra_review_organization_request',
    'nestra_revoke_user_role',
    'nestra_review_payment_refund',
    'nestra_get_operations_snapshot',
    'nestra_admin_update_support_ticket',
    'nestra_submit_support_csat',
    'nestra_verify_migration_state'
  ];
  v_fn TEXT;
BEGIN
  IF NOT v_is_service THEN
    SELECT platform_role, account_status, role_approved
    INTO v_caller_role, v_caller_status, v_caller_approved
    FROM public.profiles
    WHERE id = auth.uid();

    IF v_caller_role IS NULL
       OR v_caller_role NOT IN ('admin', 'super_admin')
       OR v_caller_approved IS DISTINCT FROM true
       OR coalesce(v_caller_status, 'ACTIVE') = 'SUSPENDED' THEN
      RAISE EXCEPTION 'Unauthorized: admin or service_role required.';
    END IF;
  END IF;

  FOREACH v_tbl IN ARRAY v_required_tables LOOP
    SELECT c.relrowsecurity INTO v_rls_enabled
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = v_tbl;

    IF v_rls_enabled IS NULL THEN
      v_missing_tables := array_append(v_missing_tables, v_tbl);
    ELSIF v_rls_enabled IS NOT TRUE THEN
      v_unprotected_rls := array_append(v_unprotected_rls, v_tbl);
    END IF;
  END LOOP;

  FOREACH v_fn IN ARRAY v_required_fns LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = v_fn
    ) THEN
      v_fn_missing := array_append(v_fn_missing, v_fn);
    END IF;
  END LOOP;

  IF to_regclass('public.roles') IS NOT NULL THEN
    SELECT count(*) INTO v_roles_count FROM public.roles;
  END IF;

  IF to_regclass('public.profiles') IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.profiles
      WHERE platform_role = 'super_admin'
        AND role_approved = true
        AND coalesce(account_status, 'ACTIVE') <> 'SUSPENDED'
    ) INTO v_has_super_admin;
  END IF;

  RETURN jsonb_build_object(
    'migrationTarget', '021',
    'checkedAt', timezone('utc', now()),
    'missingTables', to_jsonb(v_missing_tables),
    'unprotectedRlsTables', to_jsonb(v_unprotected_rls),
    'missingFunctions', to_jsonb(v_fn_missing),
    'rolesCount', v_roles_count,
    'hasActiveSuperAdmin', v_has_super_admin
  );
END;
$$;

REVOKE ALL ON FUNCTION public.nestra_verify_migration_state() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nestra_verify_migration_state() TO authenticated, service_role;
