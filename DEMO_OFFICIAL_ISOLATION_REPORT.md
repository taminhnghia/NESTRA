# NESTRA V3.2 — DEMO vs. OFFICIAL Isolation Verification Report

## Isolation Controls Verified in Code & Unit Tests (`tests/businessRules.test.ts` #322–#324)

| Threat / Leakage Vector | Protection Implemented | Verified Status |
|---|---|---|
| **Demo switcher exposed on `OFFICIAL`** | `isDemoModeAllowed()` returns `false` on `OFFICIAL` / `CONNECTED`; checked in `DemoAccountSwitcher.tsx`, `DemoCenterModal.tsx`, `Guards.tsx`, `Header.tsx`, and `AppStoreContext.tsx` | **VERIFIED_PASS** (Test `#322`, `#324`) |
| **Stale `localStorage` `ENABLE_DEMO_MODE=true` on `OFFICIAL`** | `Guards.tsx` & `DemoAccountSwitcher.tsx` require `isDemoModeAllowed() && db.featureFlags.ENABLE_DEMO_MODE`; `switchDemoUser()` & `resetDemoData()` abort immediately when `!isDemoModeAllowed()` | **VERIFIED_PASS** (Test `#324`) |
| **Silent fallback to `DEMO` on bad `OFFICIAL` config** | `resolveDeploymentProfile()` fails closed (`isValid: false, demoModeAllowed: false`) on unknown values or contradictory `OFFICIAL + DEMO_LOCAL` / `DEMO + CONNECTED_SUPABASE` | **VERIFIED_PASS** (Test `#322`) |
| **Accidental live payment / email from `DEMO`** | `api/_lib/paymentEnv.ts` forces `paymentMode='DISABLED'`, `enabled=false`, `liveLinkCreationAllowed=false`, `realEmailAllowed=false`, and all 6 `REAL_*`/`COMMERCIAL_ENABLED` flags to `false` when `DEPLOYMENT_PROFILE=DEMO` or `APP_BASE_URL=https://demo.nestra.asia` | **VERIFIED_PASS** (Test `#322`) |
| **Live payment link targeting `demo.nestra.asia`** | `APPROVED_APP_BASE_ORIGINS` strictly excludes `https://demo.nestra.asia`; `isApprovedAppBaseUrl('https://demo.nestra.asia') === false` | **VERIFIED_PASS** (Test `#322`) |
| **Conflicting Firebase vs. Supabase Auth sessions** | `CloudAccountButton.tsx` routes strictly to Supabase Auth PKCE when `AUTH_MODE === 'SUPABASE'`, Firebase only when `AUTH_MODE === 'FIREBASE'`, and shows a non-interactive local badge in `DEMO` | **VERIFIED_PASS** (Test `#324`) |
| **Self-assignment of privileged roles** | `SELF_ASSIGNABLE_ROLES` strictly excludes `org_admin`, `moderator`, `admin`, `super_admin`; DB trigger `nestra_guard_profile_privilege_escalation` blocks client role/approval edits | **VERIFIED_PASS** (Test `#323`) |
| **Secret key leak into `VITE_*` / browser bundle** | `detectForbiddenBrowserKeys()` blocks `SECRET_KEY`, `CLIENT_SECRET`, `SERVICE_ROLE`, `DATABASE_URL`, `PAYOS_*`, `DB_PASSWORD`, `WEBHOOK_SECRET`, `PRIVATE_KEY`; build hygiene scan checks `dist/` | **VERIFIED_PASS** |
| **Cross-organization / cross-account data access** | Enforced by `permissionMatrixService.ts` (client simulation) + `supabase/migrations/011_rls_policies.sql` (server PostgreSQL RLS) | **VERIFIED_PASS** (Source + Unit) · **PENDING_VERIFICATION** (Live DB execution) |
| **Search engine indexing on `DEMO` / unapproved `OFFICIAL`** | `public/robots.txt` `Disallow: /`, `index.html` `noindex, nofollow`, and `ALLOW_INDEXING` gated on `OFFICIAL + PRODUCTION + COMMERCIAL_ENABLED` | **VERIFIED_PASS** |

## Live Verification Snapshot (`2026-12-23`)
- Live `https://nestra.asia` & `https://nestra-jet-eight.vercel.app` (`dpl_DY85oWT6avAz48BKgSv8qHPpGnor`): `/api/payment/health` confirms `paymentMode: "DISABLED"`, `liveLinkCreationAllowed: false`, all 6 flags `false`, `serverSupabaseStatus: "NOT_CONFIGURED"` (`missing: ["SUPABASE_SECRET_KEY"]`), `payosConfigStatus: "CONFIG_PRESENT"` (safely locked disabled).
- `https://demo.nestra.asia`: **Not yet provisioned externally** (`PENDING_VERIFICATION` after owner creates `NESTRA-DEMO` Vercel project + DNS).
