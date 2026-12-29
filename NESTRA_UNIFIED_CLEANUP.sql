-- ============================================================================
-- NESTRA V4 UNIFIED — SAFE PREVIEW-FIRST CLEANUP SQL
-- Supabase Project: https://drtgwvhwjpqbxyhwxxua.supabase.co
--
-- SAFETY GUARANTEES:
--   * Strictly removes ONLY rows tagged `experience_batch_id = 'EXP_MASTER_V4'`.
--   * NEVER touches real organizations, real users, real contracts, or real payments.
--   * Deletes in foreign-key-safe child-to-parent order.
--   * Ends with `ROLLBACK;` by default so running it previews deletions safely.
--     Change `ROLLBACK;` to `COMMIT;` ONLY after verifying every count below!
-- ============================================================================

-- 1. PREVIEW COUNTS (always safe to run standalone)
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

-- 2. TRANSACTIONAL DELETE (default ROLLBACK — safe dry run!)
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

-- Change ROLLBACK to COMMIT ONLY after confirming preview counts above!
ROLLBACK;
