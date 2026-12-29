-- ============================================================================
-- NESTRA V4 UNIFIED — READ-ONLY PREFLIGHT DIAGNOSTIC SQL
-- Supabase Project: https://drtgwvhwjpqbxyhwxxua.supabase.co
--
-- SAFETY: 100% READ-ONLY (SELECT only). Safe to run anytime before setup.
-- PURPOSE:
--   1. Confirm all 52 existing NESTRA-Pro tables and RLS status.
--   2. Identify tables currently missing RLS policies (expected 5 before setup).
--   3. Check whether additive NESTRA payOS bridge tables & RPC already exist.
--   4. Check Super Admin account existence & email verification status.
--   5. Snapshot current row counts so zero data is overwritten.
-- ============================================================================

-- 1. Environment & total public tables
SELECT
  current_database() AS database_name,
  current_setting('server_version') AS postgres_version,
  (SELECT COUNT(*) FROM pg_tables WHERE schemaname = 'public') AS public_table_count,
  NOW() AS checked_at;

-- 2. Verify all 52 NESTRA-Pro tables + RLS + policy count
WITH expected(table_name) AS (
  VALUES
    ('accounting_periods'),('audit_logs'),('background_jobs'),('beds'),('broker_commissions'),
    ('broker_leads'),('buildings'),('connect_credentials'),('connect_sync_logs'),('contracts'),
    ('contract_signatures'),('dead_letter_events'),('deposits'),('documents'),('floors'),
    ('idempotency_keys'),('invoices'),('ledger_entries'),('listings'),('maintenance_tickets'),
    ('master_leases'),('meter_readings'),('minimart_order_items'),('minimart_orders'),
    ('minimart_products'),('notification_outbox'),('notification_preferences'),
    ('organization_invitations'),('organization_memberships'),('organizations'),('org_subscriptions'),
    ('outbox_events'),('owner_settlements'),('payment_intents'),('payments'),('properties'),
    ('rate_limit_buckets'),('replay_nonces'),('reservations'),('rooms'),('schema_migrations'),
    ('security_events'),('smart_devices'),('storage_access_logs'),('subscription_invoices'),
    ('subscription_plans'),('tenants'),('usage_records'),('user_profiles'),('utility_meters'),
    ('visitors'),('webhook_inbox')
)
SELECT
  e.table_name,
  (to_regclass('public.' || e.table_name) IS NOT NULL) AS table_exists,
  COALESCE(c.relrowsecurity, FALSE) AS rls_enabled,
  COUNT(p.policyname) AS policy_count
FROM expected e
LEFT JOIN pg_namespace n ON n.nspname = 'public'
LEFT JOIN pg_class c ON c.relnamespace = n.oid AND c.relname = e.table_name
LEFT JOIN pg_policies p ON p.schemaname = 'public' AND p.tablename = e.table_name
GROUP BY e.table_name, c.relrowsecurity
ORDER BY table_exists ASC, rls_enabled ASC, policy_count ASC, e.table_name ASC;

-- 3. Check additive NESTRA payOS bridge tables & RPC presence
SELECT
  t.name AS object_name,
  CASE
    WHEN t.obj_type = 'table' THEN (to_regclass('public.' || t.name) IS NOT NULL)
    ELSE EXISTS (
      SELECT 1 FROM pg_proc pr
      JOIN pg_namespace ns ON ns.oid = pr.pronamespace
      WHERE ns.nspname = 'public' AND pr.proname = t.name
    )
  END AS exists_now,
  t.obj_type
FROM (
  VALUES
    ('payment_orders', 'table'),
    ('payment_transactions', 'table'),
    ('payment_webhook_events', 'table'),
    ('payment_webhook_security_logs', 'table'),
    ('payment_reconciliations', 'table'),
    ('payment_audit_logs', 'table'),
    ('nestra_process_payos_webhook', 'function'),
    ('nestra_bootstrap_super_admin_verified', 'function'),
    ('nestra_verify_unified_schema', 'function')
) AS t(name, obj_type)
ORDER BY t.obj_type, t.name;

-- 4. Check Super Admin account readiness in auth.users (no secrets exposed)
SELECT
  u.id,
  u.email,
  (u.email_confirmed_at IS NOT NULL) AS email_verified,
  u.email_confirmed_at,
  u.last_sign_in_at
FROM auth.users u
WHERE lower(u.email) = 'taminhnghia.com@gmail.com';

-- 5. Snapshot existing core row counts (read-only safety baseline)
SELECT 'organizations' AS table_name, COUNT(*) AS row_count FROM public.organizations
UNION ALL SELECT 'user_profiles', COUNT(*) FROM public.user_profiles
UNION ALL SELECT 'properties', COUNT(*) FROM public.properties
UNION ALL SELECT 'buildings', COUNT(*) FROM public.buildings
UNION ALL SELECT 'rooms', COUNT(*) FROM public.rooms
UNION ALL SELECT 'listings', COUNT(*) FROM public.listings
UNION ALL SELECT 'contracts', COUNT(*) FROM public.contracts
UNION ALL SELECT 'invoices', COUNT(*) FROM public.invoices
UNION ALL SELECT 'payments', COUNT(*) FROM public.payments
UNION ALL SELECT 'auth.users', COUNT(*) FROM auth.users;
