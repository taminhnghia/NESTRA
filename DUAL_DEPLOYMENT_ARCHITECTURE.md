# NESTRA V3.2 — Dual Deployment Architecture (`DEMO` & `OFFICIAL`)

One repository (`https://github.com/taminhnghia/NESTRA.git`) now separates two standalone application folders: root **`/`** (`OFFICIAL`) and **`/demo`** (`DEMO`, training & customer sandbox, synced optionally via `scripts/sync-demo-from-root.sh`):

| Dimension | `DEMO` (`NESTRA-DEMO`) | `OFFICIAL` (`NESTRA-OFFICIAL`) |
|---|---|---|
| **Folder / Vercel Root Directory** | **`demo/`** (standalone, no DB/PayOS code) | **`/`** (repository root) |
| **Domain** | `https://demo.nestra.asia` | `https://nestra.asia` (fallback: `https://nestra-jet-eight.vercel.app`) |
| **Profile Flag** | `VITE_DEPLOYMENT_PROFILE=DEMO` / `DEPLOYMENT_PROFILE=DEMO` | `VITE_DEPLOYMENT_PROFILE=OFFICIAL` / `DEPLOYMENT_PROFILE=OFFICIAL` |
| **Data Mode** | `DEMO_LOCAL` (IndexedDB / localStorage only) | `CONNECTED_SUPABASE` (Supabase PostgreSQL + RLS) |
| **Auth Provider** | Local simulated switcher (`DEMO`) | Supabase Auth (Email verification + Google OAuth PKCE) |
| **Demo Switcher / Demo Center** | Enabled (`isDemoModeAllowed() === true`) | **Hard-blocked** (`isDemoModeAllowed() === false`) |
| **Persistent Demo Banner** | Shown | Hidden |
| **DB Credentials** | **NONE** (forbidden) | Server-only `SUPABASE_SECRET_KEY` / `DATABASE_URL` |
| **Payments (`api/_lib/paymentEnv.ts`)** | **Server hard-locked `DISABLED`** (even if keys exist) | Gated (`DISABLED` until 6-stage evidence + owner approval) |
| **Real Emails (Resend SMTP)** | **Server hard-locked `realEmailAllowed: false`** | Enabled via Supabase SMTP config |
| **Search Indexing** | **Strictly disabled** (`noindex, nofollow`, `Disallow: /`) | Disabled until explicit launch approval (`VITE_ALLOW_INDEXING=true`) |
| **Map Provider** | MapLibre + OpenFreeMap + Leaflet fallback | MapLibre + OpenFreeMap + Leaflet fallback |
| **NESTRA Pro Mode** | `MOCK` (`IOT_MODE=DISABLED`, `CAMERA_MODE=DISABLED`) | `MOCK` (`IOT_MODE=DISABLED`, `CAMERA_MODE=DISABLED`) |

## Defense-in-Depth Safeguards
1. **Fail-Closed Profile Resolver (`src/config/deploymentProfile.ts`)**: Rejects unknown `VITE_DEPLOYMENT_PROFILE` values and contradictory combinations (`OFFICIAL + DEMO_LOCAL` or `DEMO + CONNECTED_SUPABASE`) with zero silent fallback to `DEMO`.
2. **Server-Side DEMO Lock (`api/_lib/paymentEnv.ts`)**: When `DEPLOYMENT_PROFILE=DEMO` (or `APP_BASE_URL=https://demo.nestra.asia`), `getPayosEnvConfig()` and `getServerPaymentHealthSnapshot()` unconditionally lock all 6 `REAL_*`/`COMMERCIAL_ENABLED` flags to `false`, `paymentMode='DISABLED'`, `liveLinkCreationAllowed=false`, and `realEmailAllowed=false`. `https://demo.nestra.asia` is excluded from `APPROVED_APP_BASE_ORIGINS`.
3. **Single Auth Provider (`src/components/CloudAccountButton.tsx`)**: Prevents dual Firebase/Supabase session conflicts by routing strictly to Supabase Auth when `AUTH_MODE === 'SUPABASE'`, Firebase only in legacy `AUTH_MODE === 'FIREBASE'`, and a local DEMO indicator in `AUTH_MODE === 'DEMO'`.
4. **Database Enforcement (`OFFICIAL`)**: PostgreSQL RLS across all exposed public tables (`011_rls_policies.sql`), privilege-escalation trigger (`001_core_identity.sql`), and atomic webhook RPCs (`014`–`015`).

## Current External Status (Honest Verification)
- **Live currently verified**: `https://nestra.asia` and `https://nestra-jet-eight.vercel.app` (deployment `dpl_DY85oWT6avAz48BKgSv8qHPpGnor`, currently running safe `DEMO_LOCAL` / `DISABLED` Beta).
- **Not yet created externally**: Separate `NESTRA-DEMO` Vercel project and DNS record for `demo.nestra.asia` (owner actions required — see `OWNER_ACTIONS.md`).
