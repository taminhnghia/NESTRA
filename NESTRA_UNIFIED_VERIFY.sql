-- ============================================================================
-- NESTRA V4 UNIFIED — READ-ONLY POST-SETUP & POST-SEED VERIFICATION SQL
-- Supabase Project: https://drtgwvhwjpqbxyhwxxua.supabase.co
--
-- SAFETY: 100% READ-ONLY (SELECT only). Run AFTER NESTRA_UNIFIED_SETUP.sql
--         and optionally after NESTRA_UNIFIED_SEED.sql.
-- ============================================================================

-- 1. Core 52-table schema, RLS & policy audit RPC
SELECT public.nestra_verify_unified_schema() AS unified_52_table_audit;

-- 2. Confirm the 5 previously unpolicied tables now have explicit policies
SELECT
  p.tablename,
  p.policyname,
  p.cmd,
  p.roles
FROM pg_policies p
WHERE p.schemaname = 'public'
  AND p.tablename IN (
    'user_profiles',
    'subscription_plans',
    'rate_limit_buckets',
    'replay_nonces',
    'schema_migrations'
  )
ORDER BY p.tablename, p.policyname;

-- 3. Confirm internal tables deny anon/authenticated & payOS bridge tables have RLS enabled
SELECT
  c.relname AS table_name,
  c.relrowsecurity AS rls_enabled,
  COUNT(p.policyname) AS policy_count
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
LEFT JOIN pg_policies p ON p.schemaname = 'public' AND p.tablename = c.relname
WHERE n.nspname = 'public'
  AND c.relname IN (
    'payment_orders',
    'payment_transactions',
    'payment_webhook_events',
    'payment_webhook_security_logs',
    'payment_reconciliations',
    'payment_audit_logs',
    'rate_limit_buckets',
    'replay_nonces',
    'schema_migrations'
  )
GROUP BY c.relname, c.relrowsecurity
ORDER BY c.relname;

-- 4. Verify real vs experience data isolation (EXP_MASTER_V4)
SELECT 'organizations' AS table_name,
       COUNT(*) FILTER (WHERE experience_batch_id IS NULL) AS real_rows,
       COUNT(*) FILTER (WHERE experience_batch_id = 'EXP_MASTER_V4') AS experience_rows
FROM public.organizations
UNION ALL
SELECT 'properties',
       COUNT(*) FILTER (WHERE experience_batch_id IS NULL),
       COUNT(*) FILTER (WHERE experience_batch_id = 'EXP_MASTER_V4')
FROM public.properties
UNION ALL
SELECT 'rooms',
       COUNT(*) FILTER (WHERE experience_batch_id IS NULL),
       COUNT(*) FILTER (WHERE experience_batch_id = 'EXP_MASTER_V4')
FROM public.rooms
UNION ALL
SELECT 'listings',
       COUNT(*) FILTER (WHERE experience_batch_id IS NULL),
       COUNT(*) FILTER (WHERE experience_batch_id = 'EXP_MASTER_V4')
FROM public.listings
UNION ALL
SELECT 'contracts',
       COUNT(*) FILTER (WHERE experience_batch_id IS NULL),
       COUNT(*) FILTER (WHERE experience_batch_id = 'EXP_MASTER_V4')
FROM public.contracts
UNION ALL
SELECT 'invoices',
       COUNT(*) FILTER (WHERE experience_batch_id IS NULL),
       COUNT(*) FILTER (WHERE experience_batch_id = 'EXP_MASTER_V4')
FROM public.invoices
UNION ALL
SELECT 'payments',
       COUNT(*) FILTER (WHERE experience_batch_id IS NULL),
       COUNT(*) FILTER (WHERE experience_batch_id = 'EXP_MASTER_V4')
FROM public.payments
UNION ALL
SELECT 'minimart_products',
       COUNT(*) FILTER (WHERE experience_batch_id IS NULL),
       COUNT(*) FILTER (WHERE experience_batch_id = 'EXP_MASTER_V4')
FROM public.minimart_products;

-- 5. Confirm zero sandbox spam rows inside auth.users
SELECT
  COUNT(*) AS auth_sandbox_emails_should_be_zero
FROM auth.users
WHERE lower(email) LIKE '%@sandbox.nestra.invalid';

-- 6. Confirm safety guard: ZERO smart devices allow auto-lock on debt
SELECT
  COUNT(*) AS smart_devices_total,
  COUNT(*) FILTER (WHERE auto_lock_on_debt_forbidden IS DISTINCT FROM TRUE) AS violations_should_be_zero
FROM public.smart_devices;

-- 7. Confirm Super Admin bootstrap state (taminhnghia.com@gmail.com)
SELECT
  u.email,
  (u.email_confirmed_at IS NOT NULL) AS email_verified,
  m.role,
  m.status,
  o.slug AS org_slug
FROM auth.users u
LEFT JOIN public.organization_memberships m ON m.user_id = u.id
LEFT JOIN public.organizations o ON o.id = m.organization_id
WHERE lower(u.email) = 'taminhnghia.com@gmail.com';
