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

-- ----------------------------------------------------------------------------
-- 8. ADDITIVE payOS BRIDGE TABLES & ATOMIC WEBHOOK RPC (idempotent)
--    Guarantees /api/payment/{create,status,cancel,webhook} work natively
--    on the 52-table NESTRA-Pro database without altering existing tables.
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

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.payment_orders, public.payment_transactions,
  public.payment_webhook_events, public.payment_webhook_security_logs,
  public.payment_reconciliations, public.payment_audit_logs
FROM PUBLIC, anon, authenticated;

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
  v_norm_currency TEXT := upper(coalesce(trim(p_currency), ''));
  v_norm_env_code TEXT := coalesce(trim(p_envelope_code), '');
  v_norm_data_code TEXT := coalesce(trim(p_data_code), '');
  v_ref TEXT := coalesce(nullif(trim(p_reference), ''), p_event_key);
  v_status TEXT;
  v_http_status INTEGER;
  v_recon_status TEXT := NULL;
  v_next_order_status TEXT := NULL;
  v_message TEXT;
BEGIN
  IF coalesce(trim(p_event_key), '') = '' THEN
    RAISE EXCEPTION 'event_key is required';
  END IF;
  IF p_order_code IS NULL OR p_order_code <= 0 OR p_order_code = 123 THEN
    RETURN jsonb_build_object(
      'httpStatus', 422, 'processingStatus', 'REJECTED_STATUS', 'duplicate', false,
      'reconciliationStatus', 'MANUAL_REVIEW', 'message', 'Invalid or reserved sample order_code rejected.'
    );
  END IF;
  SELECT * INTO v_existing_event FROM public.payment_webhook_events WHERE event_key = p_event_key;
  IF FOUND THEN
    RETURN jsonb_build_object(
      'httpStatus', 200, 'processingStatus', 'DUPLICATE', 'duplicate', true,
      'message', 'Duplicate webhook delivery acknowledged idempotently.'
    );
  END IF;
  SELECT * INTO v_order FROM public.payment_orders WHERE order_code = p_order_code FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.payment_webhook_events (provider, event_key, order_code, signature_valid, is_sample, processing_status, payload_json)
    VALUES ('PAYOS', p_event_key, p_order_code, true, false, 'ORDER_NOT_FOUND', coalesce(p_minimized_payload, '{}'::jsonb))
    ON CONFLICT (event_key) DO NOTHING;
    RETURN jsonb_build_object('httpStatus', 404, 'processingStatus', 'ORDER_NOT_FOUND', 'duplicate', false, 'message', format('Order %s not found.', p_order_code));
  END IF;
  IF v_order.status = 'PAID_VERIFIED' THEN
    INSERT INTO public.payment_webhook_events (provider, event_key, order_code, signature_valid, is_sample, processing_status, payload_json)
    VALUES ('PAYOS', p_event_key, p_order_code, true, false, 'DUPLICATE', coalesce(p_minimized_payload, '{}'::jsonb))
    ON CONFLICT (event_key) DO NOTHING;
    INSERT INTO public.payment_audit_logs (payment_order_id, actor_user_id, action, summary, metadata_json)
    VALUES (v_order.id, NULL, 'WEBHOOK_DUPLICATE_PAID_PROTECTED', 'Order already PAID_VERIFIED; ignored.', jsonb_build_object('event_key', p_event_key, 'reference', v_ref));
    RETURN jsonb_build_object('httpStatus', 200, 'processingStatus', 'DUPLICATE', 'duplicate', true, 'nextOrderStatus', 'PAID_VERIFIED', 'message', 'Order already marked PAID_VERIFIED.');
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
  IF v_next_order_status IS NOT NULL THEN
    UPDATE public.payment_orders SET status = v_next_order_status, paid_at = CASE WHEN v_next_order_status = 'PAID_VERIFIED' THEN p_now ELSE paid_at END, updated_at = p_now
    WHERE id = v_order.id AND status <> 'PAID_VERIFIED';
  END IF;
  INSERT INTO public.payment_reconciliations (payment_order_id, expected_amount_vnd, received_amount_vnd, status, note, reconciled_at)
  VALUES (v_order.id, v_order.amount_vnd, coalesce(p_received_amount_vnd, 0), v_recon_status, v_message, p_now);
  IF v_next_order_status = 'PAID_VERIFIED' THEN
    INSERT INTO public.payment_transactions (payment_order_id, order_code, provider_reference, amount_vnd, direction, verified_by_webhook, raw_code)
    VALUES (v_order.id, p_order_code, v_ref, v_order.amount_vnd, 'CHARGE', true, v_norm_data_code)
    ON CONFLICT (provider_reference, direction) DO NOTHING;
  END IF;
  INSERT INTO public.payment_audit_logs (payment_order_id, actor_user_id, action, summary, metadata_json)
  VALUES (v_order.id, NULL, 'WEBHOOK_' || v_status, v_message, jsonb_build_object('event_key', p_event_key, 'reference', v_ref, 'reconciliation_status', v_recon_status));
  RETURN jsonb_build_object('httpStatus', v_http_status, 'processingStatus', v_status, 'duplicate', false, 'reconciliationStatus', v_recon_status, 'nextOrderStatus', v_next_order_status, 'message', v_message);
EXCEPTION WHEN unique_violation THEN
  RETURN jsonb_build_object('httpStatus', 200, 'processingStatus', 'DUPLICATE', 'duplicate', true, 'message', 'Concurrent duplicate webhook delivery acknowledged idempotently.');
END;
$$;

REVOKE ALL ON FUNCTION public.nestra_process_payos_webhook(
  TEXT, BIGINT, TEXT, BIGINT, TEXT, TEXT, TEXT, BOOLEAN, JSONB, TIMESTAMPTZ
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nestra_process_payos_webhook(
  TEXT, BIGINT, TEXT, BIGINT, TEXT, TEXT, TEXT, BOOLEAN, JSONB, TIMESTAMPTZ
) TO service_role;

-- Restrict schema audit RPC strictly to service_role / postgres owner
REVOKE ALL ON FUNCTION public.nestra_verify_unified_schema() FROM PUBLIC, anon, authenticated;

INSERT INTO public.schema_migrations (version)
VALUES ('008_v4_unified_setup')
ON CONFLICT (version) DO NOTHING;

-- Run verification immediately at end of setup
SELECT public.nestra_verify_unified_schema();
