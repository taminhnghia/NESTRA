-- ============================================================================
-- NESTRA V4 UNIFIED — SAFE PREVIEW-FIRST CLEANUP SQL
-- Supabase Project: https://drtgwvhwjpqbxyhwxxua.supabase.co
--
-- SAFETY GUARANTEES:
--   * Strictly removes ONLY rows tagged `experience_batch_id = 'EXP_MASTER_V4'`.
--   * NEVER touches real organizations, real users, real contracts, or real payments.
--   * Surfaces any untagged dependent rows attached to the experience workspace
--     (`00000000-0000-4000-8000-000000000001`) BEFORE deletion so FK locks or
--     manual test rows are never silently wiped or surprise-fail.
--   * Confirms ZERO `@sandbox.nestra.invalid` accounts exist in `auth.users`.
--   * Deletes in foreign-key-safe child-to-parent order.
--   * Ends with `ROLLBACK;` by default (safe dry run). Change `ROLLBACK;` to
--     `COMMIT;` ONLY after verifying every preview count below!
-- ============================================================================

-- 1. PREVIEW TAGGED ROWS TO BE REMOVED (always safe to run standalone)
SELECT 'payments' AS table_name, COUNT(*) AS tagged_rows FROM public.payments WHERE experience_batch_id = 'EXP_MASTER_V4'
UNION ALL SELECT 'invoices', COUNT(*) FROM public.invoices WHERE experience_batch_id = 'EXP_MASTER_V4'
UNION ALL SELECT 'contracts', COUNT(*) FROM public.contracts WHERE experience_batch_id = 'EXP_MASTER_V4'
UNION ALL SELECT 'tenants', COUNT(*) FROM public.tenants WHERE experience_batch_id = 'EXP_MASTER_V4'
UNION ALL SELECT 'listings', COUNT(*) FROM public.listings WHERE experience_batch_id = 'EXP_MASTER_V4'
UNION ALL SELECT 'smart_devices', COUNT(*) FROM public.smart_devices WHERE experience_batch_id = 'EXP_MASTER_V4'
UNION ALL SELECT 'minimart_products', COUNT(*) FROM public.minimart_products WHERE experience_batch_id = 'EXP_MASTER_V4'
UNION ALL SELECT 'rooms', COUNT(*) FROM public.rooms WHERE experience_batch_id = 'EXP_MASTER_V4'
UNION ALL SELECT 'buildings', COUNT(*) FROM public.buildings WHERE experience_batch_id = 'EXP_MASTER_V4'
UNION ALL SELECT 'properties', COUNT(*) FROM public.properties WHERE experience_batch_id = 'EXP_MASTER_V4'
UNION ALL SELECT 'user_profiles', COUNT(*) FROM public.user_profiles WHERE experience_batch_id = 'EXP_MASTER_V4'
UNION ALL SELECT 'organizations', COUNT(*) FROM public.organizations WHERE experience_batch_id = 'EXP_MASTER_V4';

-- 2. PREVIEW UNTAGGED BLOCKING REFERENCES IN THE EXPERIENCE WORKSPACE (must be 0 before COMMIT)
SELECT 'organization_memberships' AS blocking_table, COUNT(*) AS rows_in_exp_org
FROM public.organization_memberships WHERE organization_id = '00000000-0000-4000-8000-000000000001'::uuid
UNION ALL SELECT 'accounting_periods', COUNT(*)
FROM public.accounting_periods WHERE organization_id = '00000000-0000-4000-8000-000000000001'::uuid
UNION ALL SELECT 'deposits', COUNT(*)
FROM public.deposits WHERE organization_id = '00000000-0000-4000-8000-000000000001'::uuid
UNION ALL SELECT 'ledger_entries', COUNT(*)
FROM public.ledger_entries WHERE organization_id = '00000000-0000-4000-8000-000000000001'::uuid
UNION ALL SELECT 'reservations', COUNT(*)
FROM public.reservations WHERE organization_id = '00000000-0000-4000-8000-000000000001'::uuid
UNION ALL SELECT 'auth_sandbox_users (must be 0)', COUNT(*)
FROM auth.users WHERE lower(email) LIKE '%@sandbox.nestra.invalid';

-- 3. TRANSACTIONAL DELETE (default ROLLBACK — safe dry run!)
BEGIN;

DELETE FROM public.payments          WHERE experience_batch_id = 'EXP_MASTER_V4';
DELETE FROM public.invoices          WHERE experience_batch_id = 'EXP_MASTER_V4';
DELETE FROM public.contracts         WHERE experience_batch_id = 'EXP_MASTER_V4';
DELETE FROM public.tenants           WHERE experience_batch_id = 'EXP_MASTER_V4';
DELETE FROM public.listings          WHERE experience_batch_id = 'EXP_MASTER_V4';
DELETE FROM public.smart_devices     WHERE experience_batch_id = 'EXP_MASTER_V4';
DELETE FROM public.minimart_products WHERE experience_batch_id = 'EXP_MASTER_V4';
DELETE FROM public.rooms             WHERE experience_batch_id = 'EXP_MASTER_V4';
DELETE FROM public.buildings         WHERE experience_batch_id = 'EXP_MASTER_V4';
DELETE FROM public.properties        WHERE experience_batch_id = 'EXP_MASTER_V4';
DELETE FROM public.user_profiles     WHERE experience_batch_id = 'EXP_MASTER_V4';
DELETE FROM public.organizations     WHERE experience_batch_id = 'EXP_MASTER_V4';

-- Verify zero tagged rows remain inside the transaction
SELECT
  (SELECT COUNT(*) FROM public.payments          WHERE experience_batch_id = 'EXP_MASTER_V4')
  + (SELECT COUNT(*) FROM public.invoices        WHERE experience_batch_id = 'EXP_MASTER_V4')
  + (SELECT COUNT(*) FROM public.contracts       WHERE experience_batch_id = 'EXP_MASTER_V4')
  + (SELECT COUNT(*) FROM public.tenants         WHERE experience_batch_id = 'EXP_MASTER_V4')
  + (SELECT COUNT(*) FROM public.listings        WHERE experience_batch_id = 'EXP_MASTER_V4')
  + (SELECT COUNT(*) FROM public.smart_devices   WHERE experience_batch_id = 'EXP_MASTER_V4')
  + (SELECT COUNT(*) FROM public.minimart_products WHERE experience_batch_id = 'EXP_MASTER_V4')
  + (SELECT COUNT(*) FROM public.rooms           WHERE experience_batch_id = 'EXP_MASTER_V4')
  + (SELECT COUNT(*) FROM public.buildings       WHERE experience_batch_id = 'EXP_MASTER_V4')
  + (SELECT COUNT(*) FROM public.properties      WHERE experience_batch_id = 'EXP_MASTER_V4')
  + (SELECT COUNT(*) FROM public.user_profiles   WHERE experience_batch_id = 'EXP_MASTER_V4')
  + (SELECT COUNT(*) FROM public.organizations   WHERE experience_batch_id = 'EXP_MASTER_V4')
  AS remaining_exp_rows_should_be_zero;

-- Change ROLLBACK to COMMIT ONLY after confirming all preview counts above!
ROLLBACK;
