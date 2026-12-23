# NESTRA — Supabase Migration Status (Mega 19)

- **Target Project**: `https://djnytcfxjipjdgwetksc.supabase.co`
- **Live Execution Status**: `NOT_TESTED` (owner-controlled execution required — see `OWNER_SETUP_GUIDE_VI.md`)
- **Static Hygiene Status**: `PASS` (zero `DROP TABLE` / `TRUNCATE TABLE`; all `SECURITY DEFINER` RPCs set `search_path = public`)
- **Master Init Script Sync**: `PASS` (`supabase/NESTRA_MASTER_INIT.sql` now includes `001`–`012`, `014`, and **`015`**; excludes optional `013`)

| Migration | Status | In `MASTER_INIT`? | Notes |
|---|---|---|---|
| `001_core_identity.sql` – `012_database_functions.sql` | `PARTIAL` | Yes | Written & statically reviewed; live execution unverified in sandbox. |
| `013_demo_seed_optional.sql` | `DEMO_ONLY` | No (intentional) | Reference catalog (`active = false`), zero synthetic user accounts. |
| `014_payment_security_p0.sql` | `PARTIAL` | Yes | Adds `payment_webhook_security_logs`, `nestra_process_payos_webhook`, `FOR UPDATE` lock, `service_role`-only grant. |
| `015_payment_webhook_strict_p0.sql` | `PARTIAL` | **Yes (synced in Mega 19)** | Additive update removing `'00'`/`'VND'` defaults, reserving sample `order_code = 123`, rejecting non-positive amounts. Apply AFTER `014`. |
| `NESTRA_MASTER_INIT.sql` | `PARTIAL` | — | **Fresh empty DB only** — never run blindly on a populated database. |
