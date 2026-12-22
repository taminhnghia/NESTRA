# NESTRA — Supabase Migration Status (Mega 17)

- **Target Project**: `https://djnytcfxjipjdgwetksc.supabase.co`
- **Live Execution Status**: `NOT_TESTED` (requires owner execution in Supabase SQL Editor)
- **Static Hygiene Status**: `PASS` (zero destructive `DROP TABLE` / `TRUNCATE TABLE` statements in `NESTRA_MASTER_INIT.sql`)

| Migration | Status | Notes |
|---|---|---|
| `001_core_identity.sql` – `012_database_functions.sql` | `PARTIAL` | Written & statically reviewed; live execution pending owner confirmation. |
| `013_demo_seed_optional.sql` | `DEMO_ONLY` | Intentionally excluded from `NESTRA_MASTER_INIT.sql`. |
| `014_payment_security_p0.sql` | `PARTIAL` | Adds `payment_webhook_security_logs`, atomic `nestra_process_payos_webhook`, `FOR UPDATE` locking, `service_role`-only execute grant. Pending live execution. |
| `NESTRA_MASTER_INIT.sql` | `PARTIAL` | Fresh-database bundle (`001`–`012` + `014`, excluding `013`). Pending owner execution. |
