# NESTRA — Supabase Migration Checklist (Batch 03)

- **Execution Status**: `PENDING_OWNER_EXECUTION` (migrations have NOT been executed against live Supabase from the sandbox)
- **Official Master Script (Fresh Empty DBs Only)**: `supabase/NESTRA_MASTER_INIT.sql` (includes `001` → `012`, `014`, and `015`; excludes optional `013`)
- **Latest Incremental Migration**: `015_payment_webhook_strict_p0.sql`
- **Destructive SQL Audit**: **0 `DROP TABLE`**, **0 `TRUNCATE TABLE`** statements across all migrations (`001` → `015`).
- **`SECURITY DEFINER` Audit**: All functions in `001`, `002`, `012`, `014`, and `015` explicitly declare `SET search_path = public`.

## 1. Migration Inventory
1. `001_core_identity.sql` — Roles, permissions, profiles, safe signup trigger.
2. `002_organizations_permissions.sql` — Organizations, workspaces, authorization helper RPCs.
3. `003_property_inventory.sql` — Properties, buildings, floors, units, rooms, beds, amenities, availability, pricing (BIGINT VND).
4. `004_rental_marketplace.sql` — Listings, favorites, compare sets, saved searches, requests, applications, passports, consents.
5. `005_rental_transactions.sql` — Appointments, tours, conversations, messages, offers, rental groups.
6. `006_broker_operator.sql` — Operator authorizations, brokers, leads, attributions, commissions.
7. `007_living_marketplace.sql` — Service providers, catalog, requests, quotations, bookings, reviews, products.
8. `008_notifications_realtime.sql` — Notifications, support, moderation, audit logs, Realtime publication.
9. `009_storage_policies.sql` — Storage buckets (`private-documents` private; signed URLs only) + RLS.
10. `010_payment_foundation.sql` — Commercial plans, subscriptions, payment orders, transactions, webhook events, reconciliations, refunds, payment audit logs.
11. `011_rls_policies.sql` — Enables RLS across all exposed public tables and defines tenant/owner isolation policies.
12. `012_database_functions.sql` — Transactional RPCs (`nestra_create_appointment`, `nestra_transition_appointment`, `nestra_submit_rental_offer`, `nestra_approve_commission`).
13. `013_demo_seed_optional.sql` — Optional reference catalog (`active = false`, ZERO fake user accounts).
14. `014_payment_security_p0.sql` — Dedicated `payment_webhook_security_logs`, atomic `nestra_process_payos_webhook` RPC (`FOR UPDATE`, protects `PAID_VERIFIED`, `REVOKE ALL` from `anon`/`authenticated`), revoked direct write privileges on payment ledger tables.
15. `015_payment_webhook_strict_p0.sql` — Strict additive update to `nestra_process_payos_webhook`: removes silent `'00'`/`'VND'` defaults, reserves sample `order_code = 123`, rejects non-positive amounts. Apply AFTER `014`.

## 2. Post-Execution Verification Queries
```sql
-- 1) Expect 0 rows: every public table must have RLS enabled
SELECT tablename FROM pg_tables
WHERE schemaname = 'public' AND rowsecurity = false;

-- 2) Confirm migration 014 RPC is NOT executable by anon or authenticated
SELECT grantee, privilege_type
FROM information_schema.routine_privileges
WHERE routine_schema = 'public'
  AND routine_name = 'nestra_process_payos_webhook';

-- 3) Confirm storage buckets exist and private-documents is NOT public
SELECT id, public, file_size_limit FROM storage.buckets ORDER BY id;
```
