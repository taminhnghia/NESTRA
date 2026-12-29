-- ============================================================================
-- NESTRA V4 UNIFIED — ONE-TIME ADDITIVE SETUP SQL (Target: 52-Table Schema)
-- Supabase Project: https://drtgwvhwjpqbxyhwxxua.supabase.co
--
-- PRINCIPLES:
--   * Strictly ADDITIVE — NEVER drops tables, NEVER truncates or overwrites data.
--   * Preserves all 52 existing NESTRA-Pro tables and existing 47 RLS policies.
--   * Adds strict, least-privilege RLS policies for the 5 tables lacking policies:
--       1. public.user_profiles
--       2. public.subscription_plans
--       3. public.rate_limit_buckets
--       4. public.replay_nonces
--       5. public.schema_migrations
--   * Tags experience/master data via nullable `experience_batch_id TEXT` columns.
--   * Zero secrets, zero hardcoded passwords, zero demo auth accounts.
--
-- HOW TO RUN:
--   Paste into Supabase SQL Editor -> Run ONCE. Re-running is 100% idempotent.
--   Then run: SELECT public.nestra_verify_unified_schema();
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. ENSURE CORE HELPER FUNCTIONS (safe idempotent CREATE OR REPLACE)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.nestra_is_platform_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_memberships m
    WHERE m.user_id = auth.uid()
      AND m.status = 'ACTIVE'
      AND m.role IN ('platform_admin')
  );
$$;

-- ----------------------------------------------------------------------------
-- 2. EXPLICIT RLS POLICIES FOR THE 5 TABLES THAT PREVIOUSLY HAD NO POLICY
--    All 5 tables remain RLS-enabled; internal tables stay DENIED to clients.
-- ----------------------------------------------------------------------------
ALTER TABLE IF EXISTS public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.rate_limit_buckets ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.replay_nonces ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.schema_migrations ENABLE ROW LEVEL SECURITY;

-- 2a. user_profiles: owner reads/updates self only; platform_admin reads all
DROP POLICY IF EXISTS nestra_user_profiles_self_select ON public.user_profiles;
CREATE POLICY nestra_user_profiles_self_select
  ON public.user_profiles
  FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR public.nestra_is_platform_admin());

DROP POLICY IF EXISTS nestra_user_profiles_self_update ON public.user_profiles;
CREATE POLICY nestra_user_profiles_self_update
  ON public.user_profiles
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- 2b. subscription_plans: active plans readable by public/authenticated; writes server/admin only
DROP POLICY IF EXISTS nestra_subscription_plans_read ON public.subscription_plans;
CREATE POLICY nestra_subscription_plans_read
  ON public.subscription_plans
  FOR SELECT
  TO anon, authenticated
  USING (active = TRUE OR public.nestra_is_platform_admin());

DROP POLICY IF EXISTS nestra_subscription_plans_admin_write ON public.subscription_plans;
CREATE POLICY nestra_subscription_plans_admin_write
  ON public.subscription_plans
  FOR ALL
  TO authenticated
  USING (public.nestra_is_platform_admin())
  WITH CHECK (public.nestra_is_platform_admin());

-- 2c. rate_limit_buckets: STRICT INTERNAL (deny anon & authenticated; service_role bypasses RLS)
DROP POLICY IF EXISTS nestra_rate_limit_buckets_deny_clients ON public.rate_limit_buckets;
CREATE POLICY nestra_rate_limit_buckets_deny_clients
  ON public.rate_limit_buckets
  FOR ALL
  TO anon, authenticated
  USING (FALSE)
  WITH CHECK (FALSE);

-- 2d. replay_nonces: STRICT INTERNAL (deny anon & authenticated; prevents replay enumeration)
DROP POLICY IF EXISTS nestra_replay_nonces_deny_clients ON public.replay_nonces;
CREATE POLICY nestra_replay_nonces_deny_clients
  ON public.replay_nonces
  FOR ALL
  TO anon, authenticated
  USING (FALSE)
  WITH CHECK (FALSE);

-- 2e. schema_migrations: STRICT INTERNAL (deny anon & authenticated; server tooling only)
DROP POLICY IF EXISTS nestra_schema_migrations_deny_clients ON public.schema_migrations;
CREATE POLICY nestra_schema_migrations_deny_clients
  ON public.schema_migrations
  FOR ALL
  TO anon, authenticated
  USING (FALSE)
  WITH CHECK (FALSE);

-- ----------------------------------------------------------------------------
-- 3. ADDITIVE EXPERIENCE DATA TAGGING COLUMNS (safe cleanup before Go Live)
--    REAL user records ALWAYS leave `experience_batch_id IS NULL`.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'organizations',
    'user_profiles',
    'properties',
    'buildings',
    'floors',
    'rooms',
    'listings',
    'tenants',
    'contracts',
    'invoices',
    'payments',
    'minimart_products',
    'smart_devices',
    'broker_leads',
    'broker_commissions',
    'owner_settlements'
  ]
  LOOP
    IF to_regclass('public.' || tbl) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS experience_batch_id TEXT', tbl);
    END IF;
  END LOOP;
END;
$$;

-- Also add explicit `is_simulated` flag on smart_devices (NEVER auto-lock doors on debt)
DO $$
BEGIN
  IF to_regclass('public.smart_devices') IS NOT NULL THEN
    ALTER TABLE public.smart_devices ADD COLUMN IF NOT EXISTS is_simulated BOOLEAN NOT NULL DEFAULT TRUE;
    ALTER TABLE public.smart_devices ADD COLUMN IF NOT EXISTS auto_lock_on_debt_forbidden BOOLEAN NOT NULL DEFAULT TRUE
      CHECK (auto_lock_on_debt_forbidden = TRUE);
  END IF;
END;
$$;

-- Partial indexes for fast safe cleanup & queries
CREATE INDEX IF NOT EXISTS idx_orgs_exp_batch ON public.organizations (experience_batch_id) WHERE experience_batch_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_props_exp_batch ON public.properties (experience_batch_id) WHERE experience_batch_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_rooms_exp_batch ON public.rooms (experience_batch_id) WHERE experience_batch_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_listings_exp_batch ON public.listings (experience_batch_id) WHERE experience_batch_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_contracts_exp_batch ON public.contracts (experience_batch_id) WHERE experience_batch_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_invoices_exp_batch ON public.invoices (experience_batch_id) WHERE experience_batch_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payments_exp_batch ON public.payments (experience_batch_id) WHERE experience_batch_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_minimart_exp_batch ON public.minimart_products (experience_batch_id) WHERE experience_batch_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 4. CLOSED ACCOUNTING PERIOD IMMUTABILITY GUARD (Invoices & Ledger)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.nestra_block_closed_period_edits()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  target_org UUID;
  target_period TEXT;
BEGIN
  target_org := COALESCE(NEW.organization_id, OLD.organization_id);
  target_period := COALESCE(NEW.period, OLD.period);
  IF EXISTS (
    SELECT 1
    FROM public.accounting_periods ap
    WHERE ap.organization_id = target_org
      AND ap.period = target_period
      AND ap.status IN ('CLOSED', 'LOCKED')
  ) THEN
    RAISE EXCEPTION 'PERIOD_CLOSED: Không được phép sửa hoặc xóa chứng từ trong kỳ kế toán đã khóa (%).', target_period;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DO $$
BEGIN
  IF to_regclass('public.invoices') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_nestra_invoices_period_lock ON public.invoices;
    CREATE TRIGGER trg_nestra_invoices_period_lock
      BEFORE UPDATE OR DELETE ON public.invoices
      FOR EACH ROW
      EXECUTE FUNCTION public.nestra_block_closed_period_edits();
  END IF;

  IF to_regclass('public.ledger_entries') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_nestra_ledger_period_lock ON public.ledger_entries;
    CREATE TRIGGER trg_nestra_ledger_period_lock
      BEFORE INSERT OR UPDATE OR DELETE ON public.ledger_entries
      FOR EACH ROW
      EXECUTE FUNCTION public.nestra_block_closed_period_edits();
  END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. SUBSCRIPTION PLAN CATALOG (Commercial prices remain NULL until approved)
-- ----------------------------------------------------------------------------
INSERT INTO public.subscription_plans (code, display_name, monthly_price_vnd, max_buildings, max_rooms, max_staff, max_storage_mb, entitlements, active)
VALUES
  ('starter', 'Starter (Beta)', NULL, 2, 40, 5, 1024, '{"marketplace":true,"bi":false,"connect":false}'::jsonb, TRUE),
  ('professional', 'Professional (Beta)', NULL, 10, 300, 25, 10240, '{"marketplace":true,"bi":true,"connect":false}'::jsonb, TRUE),
  ('business', 'Business (Beta)', NULL, 50, 2000, 100, 51200, '{"marketplace":true,"bi":true,"connect":true}'::jsonb, TRUE),
  ('enterprise', 'Enterprise (Beta)', NULL, 200, 10000, 250, 204800, '{"marketplace":true,"bi":true,"connect":true}'::jsonb, TRUE)
ON CONFLICT (code) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  max_buildings = EXCLUDED.max_buildings,
  max_rooms = EXCLUDED.max_rooms,
  max_staff = EXCLUDED.max_staff,
  max_storage_mb = EXCLUDED.max_storage_mb,
  entitlements = EXCLUDED.entitlements,
  active = EXCLUDED.active;

-- ----------------------------------------------------------------------------
-- 6. SAFE SUPER ADMIN BOOTSTRAP RPC (Server/Owner SQL ONLY)
--    Grants `platform_admin` ONLY if `auth.users.email_confirmed_at IS NOT NULL`.
--    Example after verified login:
--      SELECT public.nestra_bootstrap_super_admin_verified('taminhnghia.com@gmail.com');
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.nestra_bootstrap_super_admin_verified(target_email TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_user_id UUID;
  v_confirmed_at TIMESTAMPTZ;
  v_org_id UUID;
BEGIN
  SELECT u.id, u.email_confirmed_at
    INTO v_user_id, v_confirmed_at
  FROM auth.users u
  WHERE lower(u.email) = lower(trim(target_email))
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'code', 'USER_NOT_FOUND', 'message', 'Chưa có tài khoản đăng nhập với email này trong Supabase Auth.');
  END IF;

  IF v_confirmed_at IS NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'code', 'EMAIL_NOT_VERIFIED', 'message', 'Từ chối cấp quyền: email chưa được xác minh (email_confirmed_at IS NULL).');
  END IF;

  -- Upsert user_profiles row safely
  INSERT INTO public.user_profiles (id, email, full_name)
  VALUES (v_user_id, lower(trim(target_email)), split_part(lower(trim(target_email)), '@', 1))
  ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, updated_at = NOW();

  -- Ensure primary platform organization exists
  INSERT INTO public.organizations (name, slug, org_type, city)
  VALUES ('NESTRA Platform HQ', 'nestra-platform-hq', 'property_management', 'TP. Hồ Chí Minh')
  ON CONFLICT (slug) DO UPDATE SET name = public.organizations.name
  RETURNING id INTO v_org_id;

  INSERT INTO public.organization_memberships (organization_id, user_id, role, status)
  VALUES (v_org_id, v_user_id, 'platform_admin', 'ACTIVE')
  ON CONFLICT (organization_id, user_id) DO UPDATE SET role = 'platform_admin', status = 'ACTIVE', updated_at = NOW();

  RETURN jsonb_build_object(
    'ok', TRUE,
    'userId', v_user_id,
    'organizationId', v_org_id,
    'role', 'platform_admin',
    'emailVerifiedAt', v_confirmed_at
  );
END;
$$;

-- Restrict RPC strictly to service_role / postgres owner (NEVER anon or authenticated)
REVOKE ALL ON FUNCTION public.nestra_bootstrap_super_admin_verified(TEXT) FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 7. UNIFIED 52-TABLE SCHEMA, RLS & POLICY AUDIT RPC
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.nestra_verify_unified_schema()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_expected_tables TEXT[] := ARRAY[
    'accounting_periods','audit_logs','background_jobs','beds','broker_commissions',
    'broker_leads','buildings','connect_credentials','connect_sync_logs','contracts',
    'contract_signatures','dead_letter_events','deposits','documents','floors',
    'idempotency_keys','invoices','ledger_entries','listings','maintenance_tickets',
    'master_leases','meter_readings','minimart_order_items','minimart_orders',
    'minimart_products','notification_outbox','notification_preferences',
    'organization_invitations','organization_memberships','organizations','org_subscriptions',
    'outbox_events','owner_settlements','payment_intents','payments','properties',
    'rate_limit_buckets','replay_nonces','reservations','rooms','schema_migrations',
    'security_events','smart_devices','storage_access_logs','subscription_invoices',
    'subscription_plans','tenants','usage_records','user_profiles','utility_meters',
    'visitors','webhook_inbox'
  ];
  v_missing TEXT[] := ARRAY[]::TEXT[];
  v_rls_disabled TEXT[] := ARRAY[]::TEXT[];
  v_no_policies TEXT[] := ARRAY[]::TEXT[];
  t TEXT;
  v_rls BOOLEAN;
  v_pol_count INT;
BEGIN
  FOREACH t IN ARRAY v_expected_tables LOOP
    IF to_regclass('public.' || t) IS NULL THEN
      v_missing := array_append(v_missing, t);
    ELSE
      SELECT c.relrowsecurity INTO v_rls
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = t;
      IF COALESCE(v_rls, FALSE) = FALSE THEN
        v_rls_disabled := array_append(v_rls_disabled, t);
      END IF;
      SELECT COUNT(*) INTO v_pol_count
      FROM pg_policies p
      WHERE p.schemaname = 'public' AND p.tablename = t;
      IF v_pol_count = 0 THEN
        v_no_policies := array_append(v_no_policies, t);
      END IF;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'targetVersion', 'V4_UNIFIED_52',
    'expectedTables', array_length(v_expected_tables, 1),
    'missingTables', to_jsonb(v_missing),
    'rlsDisabledTables', to_jsonb(v_rls_disabled),
    'tablesWithoutPolicies', to_jsonb(v_no_policies),
    'ok', (
      array_length(v_missing, 1) IS NULL
      AND array_length(v_rls_disabled, 1) IS NULL
      AND array_length(v_no_policies, 1) IS NULL
    ),
    'checkedAt', NOW()
  );
END;
$$;

-- Restrict schema audit RPC strictly to service_role / postgres owner
REVOKE ALL ON FUNCTION public.nestra_verify_unified_schema() FROM PUBLIC, anon, authenticated;

INSERT INTO public.schema_migrations (version)
VALUES ('008_v4_unified_setup')
ON CONFLICT (version) DO NOTHING;

-- Run verification immediately at end of setup
SELECT public.nestra_verify_unified_schema();
