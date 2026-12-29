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

-- 8. Confirm user_profiles column-level UPDATE privileges & guard trigger
SELECT
  cp.grantee,
  cp.column_name,
  cp.privilege_type
FROM information_schema.column_privileges cp
WHERE cp.table_schema = 'public'
  AND cp.table_name = 'user_profiles'
  AND cp.grantee IN ('anon', 'authenticated')
  AND cp.privilege_type = 'UPDATE'
ORDER BY cp.grantee, cp.column_name;

-- 9. Confirm safety triggers exist (user_profiles guard + invoices/ledger closed-period locks)
SELECT
  c.relname AS table_name,
  t.tgname AS trigger_name,
  pg_get_triggerdef(t.oid) AS trigger_definition
FROM pg_trigger t
JOIN pg_class c ON c.oid = t.tgrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND NOT t.tgisinternal
  AND t.tgname IN (
    'trg_nestra_guard_user_profile_update',
    'trg_nestra_invoices_period_lock',
    'trg_nestra_ledger_period_lock'
  )
ORDER BY c.relname, t.tgname;

-- 10. Confirm SECURITY DEFINER functions lock search_path & least-privilege EXECUTE grants
SELECT
  p.proname AS function_name,
  p.prosecdef AS security_definer,
  p.proconfig AS function_config,
  has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_can_execute,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_can_execute,
  has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_role_can_execute
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN (
    'nestra_is_platform_admin',
    'nestra_guard_user_profile_update',
    'nestra_block_closed_period_edits',
    'nestra_bootstrap_super_admin_verified',
    'nestra_verify_unified_schema',
    'nestra_process_payos_webhook'
  )
ORDER BY p.proname;

-- 11. Confirm subscription_plans is strictly read-only for anon/authenticated
SELECT
  grantee,
  privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND table_name = 'subscription_plans'
  AND grantee IN ('anon', 'authenticated')
ORDER BY grantee, privilege_type;

-- 12. Confirm payment_transactions enforces UNIQUE (provider_reference, direction)
SELECT
  con.conname AS constraint_name,
  pg_get_constraintdef(con.oid) AS constraint_definition
FROM pg_constraint con
JOIN pg_class c ON c.oid = con.conrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname = 'payment_transactions'
  AND con.contype = 'u';

