-- NESTRA Migration 022: Owner-Controlled Soft Launch Config & First 30-Day Operations Snapshot
-- Target: Supabase PostgreSQL (execute AFTER migrations 001 -> 021)
-- Safety: Strictly additive & idempotent. Never drops tables, never resets production data,
--         never seeds fictional listings/users, and NEVER stores payment or commercial activation flags.

-- 1. Single-row owner-controlled Soft Launch operational config
CREATE TABLE IF NOT EXISTS public.platform_soft_launch_config (
  id TEXT PRIMARY KEY CHECK (id = 'global'),
  soft_launch_enabled BOOLEAN NOT NULL DEFAULT false,
  allow_public_registration BOOLEAN NOT NULL DEFAULT true,
  allow_verified_owners BOOLEAN NOT NULL DEFAULT true,
  allow_real_listings BOOLEAN NOT NULL DEFAULT true,
  allow_inquiries BOOLEAN NOT NULL DEFAULT true,
  allow_appointments BOOLEAN NOT NULL DEFAULT true,
  allow_support BOOLEAN NOT NULL DEFAULT true,
  notes TEXT NOT NULL DEFAULT '',
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

INSERT INTO public.platform_soft_launch_config (id)
VALUES ('global')
ON CONFLICT (id) DO NOTHING;

DROP TRIGGER IF EXISTS trg_soft_launch_config_updated_at ON public.platform_soft_launch_config;
CREATE TRIGGER trg_soft_launch_config_updated_at
  BEFORE UPDATE ON public.platform_soft_launch_config
  FOR EACH ROW EXECUTE FUNCTION public.nestra_set_updated_at();

ALTER TABLE public.platform_soft_launch_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS soft_launch_select_admin ON public.platform_soft_launch_config;
CREATE POLICY soft_launch_select_admin ON public.platform_soft_launch_config
  FOR SELECT TO authenticated
  USING (public.nestra_is_platform_admin());

DROP POLICY IF EXISTS soft_launch_update_super_admin ON public.platform_soft_launch_config;
CREATE POLICY soft_launch_update_super_admin ON public.platform_soft_launch_config
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.platform_role = 'super_admin'
        AND p.role_approved = true
        AND coalesce(p.account_status, 'ACTIVE') <> 'SUSPENDED'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.platform_role = 'super_admin'
        AND p.role_approved = true
        AND coalesce(p.account_status, 'ACTIVE') <> 'SUSPENDED'
    )
  );

DROP POLICY IF EXISTS nestra_block_suspended_upd_soft_launch ON public.platform_soft_launch_config;
CREATE POLICY nestra_block_suspended_upd_soft_launch ON public.platform_soft_launch_config
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.nestra_is_account_active(auth.uid()))
  WITH CHECK (public.nestra_is_account_active(auth.uid()));

-- 2. Upgrade nestra_get_operations_snapshot() with NULL-safe SUSPENDED check & real First 30-Day metrics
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
  v_since_30d TIMESTAMPTZ := timezone('utc', now()) - interval '30 days';
  v_total_users BIGINT := 0;
  v_verified_users BIGINT := 0;
  v_suspended_users BIGINT := 0;
  v_new_accounts_30d BIGINT := 0;
  v_approved_owners BIGINT := 0;
  v_total_orgs BIGINT := 0;
  v_pending_org_reqs BIGINT := 0;
  v_total_buildings BIGINT := 0;
  v_total_listings BIGINT := 0;
  v_published_listings BIGINT := 0;
  v_total_appointments BIGINT := 0;
  v_appointments_30d BIGINT := 0;
  v_inquiries_30d BIGINT := 0;
  v_total_orders BIGINT := 0;
  v_paid_orders BIGINT := 0;
  v_paid_revenue_vnd BIGINT := 0;
  v_pending_orders BIGINT := 0;
  v_pending_refunds BIGINT := 0;
  v_open_tickets BIGINT := 0;
  v_tickets_30d BIGINT := 0;
  v_avg_csat NUMERIC := NULL;
  v_email_sent BIGINT := 0;
  v_email_failed BIGINT := 0;
  v_email_failed_30d BIGINT := 0;
  v_security_events_7d BIGINT := 0;
  v_auth_failed_30d BIGINT := 0;
  v_upload_failed_30d BIGINT := 0;
  v_system_errors_30d BIGINT := 0;
BEGIN
  SELECT platform_role, account_status, role_approved
  INTO v_caller_role, v_caller_status, v_caller_approved
  FROM public.profiles
  WHERE id = auth.uid();

  IF v_caller_role IS NULL
     OR v_caller_role NOT IN ('admin', 'super_admin')
     OR v_caller_approved IS DISTINCT FROM true
     OR coalesce(v_caller_status, 'ACTIVE') = 'SUSPENDED' THEN
    RAISE EXCEPTION 'Unauthorized: only active approved admin or super_admin can view operations snapshot.';
  END IF;

  SELECT
    count(*),
    count(*) FILTER (WHERE is_verified = true),
    count(*) FILTER (WHERE account_status = 'SUSPENDED'),
    count(*) FILTER (WHERE created_at >= v_since_30d),
    count(*) FILTER (
      WHERE platform_role IN ('landlord', 'rental_operator', 'property_manager')
        AND role_approved = true
        AND coalesce(account_status, 'ACTIVE') <> 'SUSPENDED'
    )
  INTO v_total_users, v_verified_users, v_suspended_users, v_new_accounts_30d, v_approved_owners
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
    SELECT count(*), count(*) FILTER (WHERE created_at >= v_since_30d)
    INTO v_total_appointments, v_appointments_30d
    FROM public.appointments;
  END IF;
  IF to_regclass('public.rental_requests') IS NOT NULL THEN
    SELECT count(*) INTO v_inquiries_30d
    FROM public.rental_requests
    WHERE created_at >= v_since_30d;
  ELSIF to_regclass('public.inquiries') IS NOT NULL THEN
    SELECT count(*) INTO v_inquiries_30d
    FROM public.inquiries
    WHERE created_at >= v_since_30d;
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
      count(*) FILTER (WHERE created_at >= v_since_30d),
      round(avg(satisfaction_rating)::numeric, 2)
    INTO v_open_tickets, v_tickets_30d, v_avg_csat
    FROM public.support_tickets;
  END IF;
  IF to_regclass('public.email_delivery_logs') IS NOT NULL THEN
    SELECT
      count(*) FILTER (WHERE status = 'SENT'),
      count(*) FILTER (WHERE status = 'FAILED'),
      count(*) FILTER (WHERE status = 'FAILED' AND created_at >= v_since_30d)
    INTO v_email_sent, v_email_failed, v_email_failed_30d
    FROM public.email_delivery_logs;
  END IF;
  IF to_regclass('public.security_audit_logs') IS NOT NULL THEN
    SELECT
      count(*) FILTER (WHERE created_at >= timezone('utc', now()) - interval '7 days'),
      count(*) FILTER (WHERE created_at >= v_since_30d AND action ILIKE 'AUTH_FAIL%'),
      count(*) FILTER (WHERE created_at >= v_since_30d AND action ILIKE 'UPLOAD_FAIL%'),
      count(*) FILTER (WHERE created_at >= v_since_30d AND (action ILIKE 'SYSTEM_ERROR%' OR action ILIKE 'ERROR_%'))
    INTO v_security_events_7d, v_auth_failed_30d, v_upload_failed_30d, v_system_errors_30d
    FROM public.security_audit_logs;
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
    ),
    'last30d', jsonb_build_object(
      'newAccounts30d', v_new_accounts_30d,
      'approvedOwners', v_approved_owners,
      'inquiries30d', v_inquiries_30d,
      'appointments30d', v_appointments_30d,
      'supportTickets30d', v_tickets_30d,
      'emailFailed30d', v_email_failed_30d,
      'authFailed30d', v_auth_failed_30d,
      'uploadFailed30d', v_upload_failed_30d,
      'systemErrors30d', v_system_errors_30d
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.nestra_get_operations_snapshot() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nestra_get_operations_snapshot() TO authenticated;

-- 3. Extend nestra_verify_migration_state() read-only RPC to include migration 022 verification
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
    'support_ticket_notes', 'email_delivery_logs', 'platform_soft_launch_config'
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
    'migrationTarget', '022',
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
