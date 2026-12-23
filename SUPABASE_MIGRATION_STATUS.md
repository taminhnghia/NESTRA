# NESTRA — Supabase Migration Status (Mega 18)

- **Target Project**: `https://djnytcfxjipjdgwetksc.supabase.co`
- **Live Execution Status**: `NOT_TESTED` (requires owner execution in Supabase SQL Editor — see `OWNER_ACTIONS.md`)
- **Static Hygiene Status**: `PASS` (zero `DROP TABLE` / `TRUNCATE TABLE`)

| Migration | Status | Notes |
|---|---|---|
| `001_core_identity.sql` – `012_database_functions.sql` | `PARTIAL` | Written & statically reviewed; live execution unverified in sandbox. |
| `013_demo_seed_optional.sql` | `DEMO_ONLY` | Intentionally excluded from `NESTRA_MASTER_INIT.sql`. |
| `014_payment_security_p0.sql` | `PARTIAL` | Adds `payment_webhook_security_logs`, `nestra_process_payos_webhook`, `FOR UPDATE` lock, `service_role`-only grant. |
| `015_payment_webhook_strict_p0.sql` | `PARTIAL` | Additive Mega 18 update removing `'00'`/`'VND'` defaults, reserving sample `order_code = 123`, rejecting non-positive amounts. Apply AFTER `014`. |
| `NESTRA_MASTER_INIT.sql` | `PARTIAL` | Fresh-DB bundle only — **never** run blindly on an existing populated DB without inspecting applied migrations first. |
