-- ============================================================================
-- NESTRA V4 UNIFIED — HARDENED ONE-TIME ADDITIVE SETUP SQL (52-Table Schema)
-- Supabase Project: https://drtgwvhwjpqbxyhwxxua.supabase.co
--
-- SAFETY & HARDENING GUARANTEES:
--   1. Wrapped in a single atomic transaction (`BEGIN; ... COMMIT;`) — any
--      error rolls back every single change cleanly.
--   2. Strictly ADDITIVE — preserves all 52 existing NESTRA-Pro tables and
--      never drops tables, truncates data, or overwrites existing rows.
--   3. Locks down `user_profiles` with column-level UPDATE grants + trigger
--      guard blocking modification of id/email/mfa_enabled/last_sign_in_at/
--      deleted_at/created_at/experience_batch_id by clients.
--   4. Hardens ALL SECURITY DEFINER and trigger functions with explicit
--      `SET search_path = public, pg_temp` (or `public, auth, pg_temp`) and
--      least-privilege `REVOKE ALL` / `GRANT EXECUTE`.
--   5. Restricts Super Admin bootstrap RPC strictly to verified email
--      `taminhnghia.com@gmail.com` (`email_confirmed_at IS NOT NULL`) and
--      `service_role` / DB owner only.
--   6. Fixes payOS webhook idempotency to BLOCK reusing the same
--      `provider_reference` across multiple orders (returns 409 MANUAL_REVIEW).
--   7. Checks closed accounting periods against BOTH `OLD` and `NEW` rows on
--      `INSERT`, `UPDATE`, and `DELETE` for both `invoices` and `ledger_entries`.
--   8. Preserves existing `subscription_plans` rows (`ON CONFLICT DO NOTHING`).
--   9. Zero secrets, zero hardcoded passwords, zero demo auth accounts.
--
-- HOW TO RUN:
--   1. Run `NESTRA_UNIFIED_PREFLIGHT.sql` (read-only).
--   2. Run this file (`NESTRA_UNIFIED_SETUP.sql`) ONCE in Supabase SQL Editor.
--   3. Run `NESTRA_UNIFIED_VERIFY.sql` (read-only).
-- ============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. CORE HELPER FUNCTION (hardened search_path & least-privilege grants)
--    Checks `organization_memberships.role = 'platform_admin'` (matches
--    NESTRA-Pro migration 001 CHECK constraint verbatim).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.nestra_is_platform_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_memberships m
    WHERE m.user_id = auth.uid()
      AND m.status = 'ACTIVE'
      AND m.role = 'platform_admin'
  );
$$;

REVOKE ALL ON FUNCTION public.nestra_is_platform_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nestra_is_platform_admin() TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. EXPLICIT RLS, POLICIES & TABLE/COLUMN GRANTS FOR THE 5 TABLES
--    THAT PREVIOUSLY HAD NO POLICY
-- ----------------------------------------------------------------------------
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limit_buckets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.replay_nonces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schema_migrations ENABLE ROW LEVEL SECURITY;

-- 2a. user_profiles: strict self read/update ONLY on safe non-admin columns
CREATE OR REPLACE FUNCTION public.nestra_guard_user_profile_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  -- Always enforce immutable identity & server-managed attributes for non-service callers
  IF current_user IN ('anon', 'authenticated')
     OR session_user IN ('anon', 'authenticated')
     OR COALESCE(current_setting('role', true), '') IN ('anon', 'authenticated')
     OR COALESCE(current_setting('request.jwt.claim.role', true), '') IN ('anon', 'authenticated')
     OR COALESCE(auth.role(), '') IN ('anon', 'authenticated') THEN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.email IS DISTINCT FROM OLD.email
       OR NEW.mfa_enabled IS DISTINCT FROM OLD.mfa_enabled
       OR NEW.last_sign_in_at IS DISTINCT FROM OLD.last_sign_in_at
       OR NEW.deleted_at IS DISTINCT FROM OLD.deleted_at
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'FORBIDDEN_PROFILE_FIELD: Không được phép tự sửa các trường định danh hoặc bảo mật.';
    END IF;
    IF to_jsonb(NEW)->'experience_batch_id' IS DISTINCT FROM to_jsonb(OLD)->'experience_batch_id' THEN
      RAISE EXCEPTION 'FORBIDDEN_PROFILE_FIELD: Không được phép tự sửa experience_batch_id.';
    END IF;
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.nestra_guard_user_profile_update() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_nestra_guard_user_profile_update ON public.user_profiles;
CREATE TRIGGER trg_nestra_guard_user_profile_update
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.nestra_guard_user_profile_update();

REVOKE ALL ON TABLE public.user_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.user_profiles TO authenticated;
GRANT UPDATE (full_name, phone_masked, updated_at) ON TABLE public.user_profiles TO authenticated;

DROP POLICY IF EXISTS nestra_user_profiles_self_select ON public.user_profiles;
CREATE POLICY nestra_user_profiles_self_select
  ON public.user_profiles
  FOR SELECT
  TO authenticated
  USING ((id = auth.uid() AND deleted_at IS NULL) OR public.nestra_is_platform_admin());

DROP POLICY IF EXISTS nestra_user_profiles_self_update ON public.user_profiles;
CREATE POLICY nestra_user_profiles_self_update
  ON public.user_profiles
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid() AND deleted_at IS NULL)
  WITH CHECK (id = auth.uid() AND deleted_at IS NULL);

-- 2b. subscription_plans: split anon & authenticated SELECT (no anon call to admin fn),
--     read-only from all clients (writes server/service_role only)
REVOKE ALL ON TABLE public.subscription_plans FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.subscription_plans TO anon, authenticated;

DROP POLICY IF EXISTS nestra_subscription_plans_read ON public.subscription_plans;
DROP POLICY IF EXISTS nestra_subscription_plans_admin_write ON public.subscription_plans;
DROP POLICY IF EXISTS nestra_subscription_plans_public_read ON public.subscription_plans;
CREATE POLICY nestra_subscription_plans_public_read
  ON public.subscription_plans
  FOR SELECT
  TO anon
  USING (active = TRUE);

DROP POLICY IF EXISTS nestra_subscription_plans_auth_read ON public.subscription_plans;
CREATE POLICY nestra_subscription_plans_auth_read
  ON public.subscription_plans
  FOR SELECT
  TO authenticated
  USING (active = TRUE OR public.nestra_is_platform_admin());

-- 2c. rate_limit_buckets: STRICT INTERNAL (deny anon & authenticated)
REVOKE ALL ON TABLE public.rate_limit_buckets FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS nestra_rate_limit_buckets_deny_clients ON public.rate_limit_buckets;
CREATE POLICY nestra_rate_limit_buckets_deny_clients
  ON public.rate_limit_buckets
  FOR ALL
  TO anon, authenticated
  USING (FALSE)
  WITH CHECK (FALSE);

-- 2d. replay_nonces: STRICT INTERNAL (deny anon & authenticated)
REVOKE ALL ON TABLE public.replay_nonces FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS nestra_replay_nonces_deny_clients ON public.replay_nonces;
CREATE POLICY nestra_replay_nonces_deny_clients
  ON public.replay_nonces
  FOR ALL
  TO anon, authenticated
  USING (FALSE)
  WITH CHECK (FALSE);

-- 2e. schema_migrations: STRICT INTERNAL (deny anon & authenticated)
REVOKE ALL ON TABLE public.schema_migrations FROM PUBLIC, anon, authenticated;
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

-- Explicit `is_simulated` flag & hard prohibition of auto-lock on debt
DO $$
BEGIN
  IF to_regclass('public.smart_devices') IS NOT NULL THEN
    ALTER TABLE public.smart_devices ADD COLUMN IF NOT EXISTS is_simulated BOOLEAN NOT NULL DEFAULT TRUE;
    ALTER TABLE public.smart_devices ADD COLUMN IF NOT EXISTS auto_lock_on_debt_forbidden BOOLEAN NOT NULL DEFAULT TRUE;
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'chk_smart_devices_no_auto_lock_debt'
        AND conrelid = 'public.smart_devices'::regclass
    ) THEN
      ALTER TABLE public.smart_devices
        ADD CONSTRAINT chk_smart_devices_no_auto_lock_debt
        CHECK (auto_lock_on_debt_forbidden = TRUE);
    END IF;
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
-- 4. CLOSED ACCOUNTING PERIOD IMMUTABILITY GUARD (CHECKS BOTH OLD AND NEW)
--    Prevents inserting backdated docs, deleting closed docs, OR moving a
--    document out of a closed period into an open period via UPDATE.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.nestra_block_closed_period_edits()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    IF EXISTS (
      SELECT 1
      FROM public.accounting_periods ap
      WHERE ap.organization_id = OLD.organization_id
        AND ap.period = OLD.period
        AND ap.status IN ('CLOSED', 'LOCKED')
    ) THEN
      RAISE EXCEPTION 'PERIOD_CLOSED: Không được phép sửa hoặc xóa chứng từ trong kỳ kế toán đã khóa (OLD=%).', OLD.period;
    END IF;
  END IF;

  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    IF EXISTS (
      SELECT 1
      FROM public.accounting_periods ap
      WHERE ap.organization_id = NEW.organization_id
        AND ap.period = NEW.period
        AND ap.status IN ('CLOSED', 'LOCKED')
    ) THEN
      RAISE EXCEPTION 'PERIOD_CLOSED: Không được phép tạo hoặc chuyển chứng từ vào kỳ kế toán đã khóa (NEW=%).', NEW.period;
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

REVOKE ALL ON FUNCTION public.nestra_block_closed_period_edits() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF to_regclass('public.invoices') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_nestra_invoices_period_lock ON public.invoices;
    CREATE TRIGGER trg_nestra_invoices_period_lock
      BEFORE INSERT OR UPDATE OR DELETE ON public.invoices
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
-- 5. SUBSCRIPTION PLAN CATALOG (NEVER OVERWRITES EXISTING ROWS)
--    Commercial prices remain NULL until approved by owner.
-- ----------------------------------------------------------------------------
INSERT INTO public.subscription_plans (code, display_name, monthly_price_vnd, max_buildings, max_rooms, max_staff, max_storage_mb, entitlements, active)
VALUES
  ('starter', 'Starter (Beta)', NULL, 2, 40, 5, 1024, '{"marketplace":true,"bi":false,"connect":false}'::jsonb, TRUE),
  ('professional', 'Professional (Beta)', NULL, 10, 300, 25, 10240, '{"marketplace":true,"bi":true,"connect":false}'::jsonb, TRUE),
  ('business', 'Business (Beta)', NULL, 50, 2000, 100, 51200, '{"marketplace":true,"bi":true,"connect":true}'::jsonb, TRUE),
  ('enterprise', 'Enterprise (Beta)', NULL, 200, 10000, 250, 204800, '{"marketplace":true,"bi":true,"connect":true}'::jsonb, TRUE)
ON CONFLICT (code) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 6. SAFE SUPER ADMIN BOOTSTRAP RPC (Hard-locked to owner verified email)
--    ONLY allows `taminhnghia.com@gmail.com` with `email_confirmed_at IS NOT NULL`.
--    Restricted strictly to `service_role` / postgres owner.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.nestra_bootstrap_super_admin_verified(target_email TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_allowed_email CONSTANT TEXT := 'taminhnghia.com@gmail.com';
  v_normalized TEXT := lower(trim(coalesce(target_email, '')));
  v_user_id UUID;
  v_confirmed_at TIMESTAMPTZ;
  v_org_id UUID;
BEGIN
  IF v_normalized <> v_allowed_email THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'code', 'EMAIL_NOT_ALLOWED',
      'message', 'Từ chối cấp quyền: bootstrap Super Admin chỉ cho phép email chủ sở hữu đã chỉ định.'
    );
  END IF;

  SELECT u.id, u.email_confirmed_at
    INTO v_user_id, v_confirmed_at
  FROM auth.users u
  WHERE lower(u.email) = v_allowed_email
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'code', 'USER_NOT_FOUND',
      'message', 'Chưa có tài khoản đăng nhập với email chủ sở hữu trong Supabase Auth.'
    );
  END IF;

  IF v_confirmed_at IS NULL THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'code', 'EMAIL_NOT_VERIFIED',
      'message', 'Từ chối cấp quyền: email chưa được xác minh (email_confirmed_at IS NULL).'
    );
  END IF;

  INSERT INTO public.user_profiles (id, email, full_name)
  VALUES (v_user_id, v_allowed_email, 'NESTRA Super Admin')
  ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, updated_at = NOW();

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

REVOKE ALL ON FUNCTION public.nestra_bootstrap_super_admin_verified(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nestra_bootstrap_super_admin_verified(TEXT) TO service_role;

-- ----------------------------------------------------------------------------
-- 7. UNIFIED 52-TABLE SCHEMA, RLS & POLICY AUDIT RPC (server/owner only)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.nestra_verify_unified_schema()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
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

REVOKE ALL ON FUNCTION public.nestra_verify_unified_schema() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nestra_verify_unified_schema() TO service_role;

-- ----------------------------------------------------------------------------
-- 8. ADDITIVE payOS BRIDGE TABLES & HARDENED ATOMIC WEBHOOK RPC
--    Explicitly blocks reusing the same `provider_reference` across multiple
--    orders (never silently swallows cross-order reference collisions!).
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payment_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code BIGINT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  provider TEXT NOT NULL DEFAULT 'PAYOS' CHECK (provider IN ('PAYOS', 'SANDBOX_LOCAL')),
  sku_code TEXT NOT NULL,
  amount_vnd BIGINT NOT NULL CHECK (amount_vnd > 0),
  currency TEXT NOT NULL DEFAULT 'VND' CHECK (currency = 'VND'),
  description TEXT NOT NULL,
  checkout_url TEXT,
  qr_code TEXT,
  provider_payment_link_id TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'PAID_VERIFIED', 'CANCELLED', 'EXPIRED', 'AMOUNT_MISMATCH', 'FAILED')),
  expires_at TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_order_id UUID NOT NULL REFERENCES public.payment_orders(id) ON DELETE RESTRICT,
  order_code BIGINT NOT NULL,
  provider_reference TEXT NOT NULL,
  amount_vnd BIGINT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('CHARGE', 'REFUND')),
  verified_by_webhook BOOLEAN NOT NULL DEFAULT false,
  raw_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (provider_reference, direction)
);

CREATE TABLE IF NOT EXISTS public.payment_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL DEFAULT 'PAYOS',
  event_key TEXT NOT NULL UNIQUE,
  order_code BIGINT,
  signature_valid BOOLEAN NOT NULL,
  is_sample BOOLEAN NOT NULL DEFAULT false,
  processing_status TEXT NOT NULL
    CHECK (processing_status IN ('SAMPLE_VERIFIED', 'PROCESSED', 'DUPLICATE', 'REJECTED_SIGNATURE', 'REJECTED_STATUS', 'AMOUNT_MISMATCH', 'ORDER_EXPIRED', 'ORDER_CANCELLED', 'ORDER_NOT_FOUND')),
  payload_json JSONB NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.payment_webhook_security_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL DEFAULT 'PAYOS',
  order_code BIGINT,
  reason TEXT NOT NULL,
  signature_prefix TEXT,
  source_hint TEXT,
  minimized_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  received_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.payment_reconciliations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_order_id UUID NOT NULL REFERENCES public.payment_orders(id) ON DELETE RESTRICT,
  expected_amount_vnd BIGINT NOT NULL,
  received_amount_vnd BIGINT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('MATCHED', 'MISMATCH', 'MANUAL_REVIEW')),
  note TEXT DEFAULT '',
  reconciled_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.payment_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_order_id UUID REFERENCES public.payment_orders(id) ON DELETE SET NULL,
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_payment_orders_user ON public.payment_orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_tx_order ON public.payment_transactions(payment_order_id, direction);
CREATE INDEX IF NOT EXISTS idx_payment_webhook_order_code ON public.payment_webhook_events(order_code);
CREATE INDEX IF NOT EXISTS idx_payment_webhook_sec_order ON public.payment_webhook_security_logs(order_code, received_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_audit_order ON public.payment_audit_logs(payment_order_id, created_at DESC);

ALTER TABLE public.payment_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_webhook_security_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_reconciliations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS nestra_payment_orders_owner_read ON public.payment_orders;
CREATE POLICY nestra_payment_orders_owner_read ON public.payment_orders
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.nestra_is_platform_admin());

DROP POLICY IF EXISTS nestra_payment_tx_owner_read ON public.payment_transactions;
CREATE POLICY nestra_payment_tx_owner_read ON public.payment_transactions
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.payment_orders o WHERE o.id = payment_order_id AND (o.user_id = auth.uid() OR public.nestra_is_platform_admin())));

DROP POLICY IF EXISTS nestra_payment_webhook_admin_read ON public.payment_webhook_events;
CREATE POLICY nestra_payment_webhook_admin_read ON public.payment_webhook_events
  FOR SELECT TO authenticated USING (public.nestra_is_platform_admin());

DROP POLICY IF EXISTS nestra_payment_webhook_sec_admin_read ON public.payment_webhook_security_logs;
CREATE POLICY nestra_payment_webhook_sec_admin_read ON public.payment_webhook_security_logs
  FOR SELECT TO authenticated USING (public.nestra_is_platform_admin());

DROP POLICY IF EXISTS nestra_payment_recon_admin_read ON public.payment_reconciliations;
CREATE POLICY nestra_payment_recon_admin_read ON public.payment_reconciliations
  FOR SELECT TO authenticated USING (public.nestra_is_platform_admin());

DROP POLICY IF EXISTS nestra_payment_audit_admin_read ON public.payment_audit_logs;
CREATE POLICY nestra_payment_audit_admin_read ON public.payment_audit_logs
  FOR SELECT TO authenticated USING (public.nestra_is_platform_admin());

REVOKE ALL ON TABLE public.payment_orders, public.payment_transactions,
  public.payment_webhook_events, public.payment_webhook_security_logs,
  public.payment_reconciliations, public.payment_audit_logs
FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.payment_orders, public.payment_transactions,
  public.payment_webhook_events, public.payment_webhook_security_logs,
  public.payment_reconciliations, public.payment_audit_logs
TO authenticated;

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
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.payment_orders%ROWTYPE;
  v_existing_event public.payment_webhook_events%ROWTYPE;
  v_existing_tx public.payment_transactions%ROWTYPE;
  v_norm_currency TEXT := upper(coalesce(trim(p_currency), ''));
  v_norm_env_code TEXT := coalesce(trim(p_envelope_code), '');
  v_norm_data_code TEXT := coalesce(trim(p_data_code), '');
  v_raw_ref TEXT := nullif(trim(p_reference), '');
  v_ref TEXT := coalesce(v_raw_ref, trim(p_event_key));
  v_status TEXT;
  v_http_status INTEGER;
  v_recon_status TEXT := NULL;
  v_next_order_status TEXT := NULL;
  v_message TEXT;
BEGIN
  IF coalesce(trim(p_event_key), '') = '' THEN
    RAISE EXCEPTION 'event_key is required';
  END IF;

  -- Never allow reserved registration sample orderCode to mutate real orders
  IF p_order_code IS NULL OR p_order_code <= 0 OR p_order_code = 123 THEN
    RETURN jsonb_build_object(
      'httpStatus', 422, 'processingStatus', 'REJECTED_STATUS', 'duplicate', false,
      'reconciliationStatus', 'MANUAL_REVIEW', 'message', 'Invalid or reserved sample order_code rejected.'
    );
  END IF;

  -- Fast idempotency check for already-committed webhook event_key
  SELECT * INTO v_existing_event
  FROM public.payment_webhook_events
  WHERE event_key = p_event_key;
  IF FOUND THEN
    RETURN jsonb_build_object(
      'httpStatus', 200, 'processingStatus', 'DUPLICATE', 'duplicate', true,
      'message', 'Duplicate webhook delivery acknowledged idempotently.'
    );
  END IF;

  -- Lock order row to serialize concurrent webhooks for this order
  SELECT * INTO v_order
  FROM public.payment_orders
  WHERE order_code = p_order_code
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.payment_webhook_events (provider, event_key, order_code, signature_valid, is_sample, processing_status, payload_json)
    VALUES ('PAYOS', p_event_key, p_order_code, true, false, 'ORDER_NOT_FOUND', coalesce(p_minimized_payload, '{}'::jsonb))
    ON CONFLICT (event_key) DO NOTHING;
    RETURN jsonb_build_object('httpStatus', 404, 'processingStatus', 'ORDER_NOT_FOUND', 'duplicate', false, 'message', format('Order %s not found.', p_order_code));
  END IF;

  -- Protect PAID_VERIFIED from downgrade or replay
  IF v_order.status = 'PAID_VERIFIED' THEN
    INSERT INTO public.payment_webhook_events (provider, event_key, order_code, signature_valid, is_sample, processing_status, payload_json)
    VALUES ('PAYOS', p_event_key, p_order_code, true, false, 'DUPLICATE', coalesce(p_minimized_payload, '{}'::jsonb))
    ON CONFLICT (event_key) DO NOTHING;
    INSERT INTO public.payment_audit_logs (payment_order_id, actor_user_id, action, summary, metadata_json)
    VALUES (v_order.id, NULL, 'WEBHOOK_DUPLICATE_PAID_PROTECTED', 'Order already PAID_VERIFIED; ignored.', jsonb_build_object('event_key', p_event_key, 'reference', v_ref));
    RETURN jsonb_build_object('httpStatus', 200, 'processingStatus', 'DUPLICATE', 'duplicate', true, 'nextOrderStatus', 'PAID_VERIFIED', 'message', 'Order already marked PAID_VERIFIED.');
  END IF;

  -- Cross-order provider_reference collision guard (MUST run BEFORE updating order!)
  SELECT * INTO v_existing_tx
  FROM public.payment_transactions
  WHERE provider_reference = v_ref
    AND direction = 'CHARGE';

  IF FOUND THEN
    IF v_existing_tx.payment_order_id <> v_order.id OR v_existing_tx.order_code <> p_order_code THEN
      v_message := format('provider_reference %s already bound to order %s (rejected for order %s).', v_ref, v_existing_tx.order_code, p_order_code);
      INSERT INTO public.payment_webhook_events (provider, event_key, order_code, signature_valid, is_sample, processing_status, payload_json)
      VALUES ('PAYOS', p_event_key, p_order_code, true, false, 'REJECTED_STATUS', coalesce(p_minimized_payload, '{}'::jsonb));
      INSERT INTO public.payment_reconciliations (payment_order_id, expected_amount_vnd, received_amount_vnd, status, note, reconciled_at)
      VALUES (v_order.id, v_order.amount_vnd, coalesce(p_received_amount_vnd, 0), 'MANUAL_REVIEW', v_message, p_now);
      INSERT INTO public.payment_audit_logs (payment_order_id, actor_user_id, action, summary, metadata_json)
      VALUES (v_order.id, NULL, 'WEBHOOK_REFERENCE_CONFLICT', v_message, jsonb_build_object('event_key', p_event_key, 'reference', v_ref, 'existing_order_code', v_existing_tx.order_code));
      RETURN jsonb_build_object('httpStatus', 409, 'processingStatus', 'REJECTED_STATUS', 'duplicate', false, 'reconciliationStatus', 'MANUAL_REVIEW', 'message', v_message);
    ELSE
      RETURN jsonb_build_object('httpStatus', 200, 'processingStatus', 'DUPLICATE', 'duplicate', true, 'nextOrderStatus', v_order.status, 'message', 'Duplicate provider_reference for same order acknowledged.');
    END IF;
  END IF;

  IF v_norm_data_code <> '00' OR p_success IS FALSE OR (v_norm_env_code <> '' AND v_norm_env_code <> '00') THEN
    v_http_status := 422; v_status := 'REJECTED_STATUS'; v_recon_status := 'MANUAL_REVIEW'; v_next_order_status := 'FAILED';
    v_message := format('Payment status not explicitly successful (dataCode=%s).', coalesce(nullif(v_norm_data_code, ''), 'MISSING'));
  ELSIF p_received_amount_vnd IS NULL OR p_received_amount_vnd <= 0 OR p_received_amount_vnd <> v_order.amount_vnd OR v_norm_currency <> 'VND' THEN
    v_http_status := 409; v_status := 'AMOUNT_MISMATCH'; v_recon_status := 'MISMATCH'; v_next_order_status := 'AMOUNT_MISMATCH';
    v_message := format('Amount/currency mismatch: expected %s VND, got %s %s.', v_order.amount_vnd, coalesce(p_received_amount_vnd::text, 'null'), coalesce(nullif(v_norm_currency, ''), 'MISSING'));
  ELSIF v_order.status = 'CANCELLED' THEN
    v_http_status := 409; v_status := 'ORDER_CANCELLED'; v_recon_status := 'MANUAL_REVIEW'; v_next_order_status := NULL;
    v_message := 'Payment arrived for a cancelled order — flagged for manual reconciliation.';
  ELSIF v_order.status = 'EXPIRED' OR (v_order.expires_at IS NOT NULL AND v_order.expires_at < p_now) THEN
    v_http_status := 409; v_status := 'ORDER_EXPIRED'; v_recon_status := 'MANUAL_REVIEW'; v_next_order_status := 'EXPIRED';
    v_message := 'Payment arrived after order expiration — flagged for manual reconciliation.';
  ELSE
    v_http_status := 200; v_status := 'PROCESSED'; v_recon_status := 'MATCHED'; v_next_order_status := 'PAID_VERIFIED';
    v_message := 'Webhook verified and reconciled atomically.';
  END IF;

  INSERT INTO public.payment_webhook_events (provider, event_key, order_code, signature_valid, is_sample, processing_status, payload_json)
  VALUES ('PAYOS', p_event_key, p_order_code, true, false, v_status, coalesce(p_minimized_payload, '{}'::jsonb));

  -- Insert transaction BEFORE marking PAID_VERIFIED so a concurrent cross-order
  -- provider_reference race rolls back cleanly via unique_violation instead of
  -- silently marking two orders PAID_VERIFIED!
  IF v_next_order_status = 'PAID_VERIFIED' THEN
    INSERT INTO public.payment_transactions (payment_order_id, order_code, provider_reference, amount_vnd, direction, verified_by_webhook, raw_code)
    VALUES (v_order.id, p_order_code, v_ref, v_order.amount_vnd, 'CHARGE', true, v_norm_data_code);
  END IF;

  IF v_next_order_status IS NOT NULL THEN
    UPDATE public.payment_orders
    SET status = v_next_order_status,
        paid_at = CASE WHEN v_next_order_status = 'PAID_VERIFIED' THEN p_now ELSE paid_at END,
        updated_at = p_now
    WHERE id = v_order.id AND status <> 'PAID_VERIFIED';
  END IF;

  INSERT INTO public.payment_reconciliations (payment_order_id, expected_amount_vnd, received_amount_vnd, status, note, reconciled_at)
  VALUES (v_order.id, v_order.amount_vnd, coalesce(p_received_amount_vnd, 0), v_recon_status, v_message, p_now);

  INSERT INTO public.payment_audit_logs (payment_order_id, actor_user_id, action, summary, metadata_json)
  VALUES (v_order.id, NULL, 'WEBHOOK_' || v_status, v_message, jsonb_build_object('event_key', p_event_key, 'reference', v_ref, 'reconciliation_status', v_recon_status));

  RETURN jsonb_build_object('httpStatus', v_http_status, 'processingStatus', v_status, 'duplicate', false, 'reconciliationStatus', v_recon_status, 'nextOrderStatus', v_next_order_status, 'message', v_message);

EXCEPTION WHEN unique_violation THEN
  -- Distinguish event_key replay from cross-order provider_reference collision
  SELECT * INTO v_existing_tx
  FROM public.payment_transactions
  WHERE provider_reference = v_ref AND direction = 'CHARGE';
  IF FOUND AND (v_existing_tx.payment_order_id <> v_order.id OR v_existing_tx.order_code <> p_order_code) THEN
    RETURN jsonb_build_object(
      'httpStatus', 409,
      'processingStatus', 'REJECTED_STATUS',
      'duplicate', false,
      'reconciliationStatus', 'MANUAL_REVIEW',
      'message', format('Concurrent provider_reference %s conflict with order %s.', v_ref, v_existing_tx.order_code)
    );
  END IF;
  RETURN jsonb_build_object(
    'httpStatus', 200,
    'processingStatus', 'DUPLICATE',
    'duplicate', true,
    'message', 'Concurrent duplicate webhook delivery acknowledged idempotently.'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.nestra_process_payos_webhook(
  TEXT, BIGINT, TEXT, BIGINT, TEXT, TEXT, TEXT, BOOLEAN, JSONB, TIMESTAMPTZ
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nestra_process_payos_webhook(
  TEXT, BIGINT, TEXT, BIGINT, TEXT, TEXT, TEXT, BOOLEAN, JSONB, TIMESTAMPTZ
) TO service_role;

INSERT INTO public.schema_migrations (version)
VALUES ('008_v4_unified_setup')
ON CONFLICT (version) DO NOTHING;

-- Run audit immediately before committing transaction
SELECT public.nestra_verify_unified_schema();

COMMIT;
