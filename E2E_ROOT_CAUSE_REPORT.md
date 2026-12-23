# NESTRA — E2E & CI Root Cause Report (Final Patch)

**Baseline Commit**: `cc37ff1a7f2bf533da38b07032212d26c6260d8f`  
**Verified CI Run**: **`51323809724`** · Browser Job: **`158554064609`** (`141 PASS, 6 FAIL, 147 total`).

## Root Cause #10 — Owner vs Direct Landlord RBAC Conflation in `FLOW C` & `FLOW I` (`6 / 6` remaining failures)
- **Canonical RBAC Model (Verified in `src/services/authService.ts`, `src/App.tsx`, `src/data/seed/nestraSeed.ts`, `src/data/seed/v13Seed.ts`)**:
  - **`property_owner`** (`usr-owner-1` — *Nguyễn An Demo*, `own-seed-1`): permissions `['marketplace:read', 'owner:access', 'finance:reports']`. Authorized for `/owner/dashboard` (*Chủ sở hữu, Bất động sản, Hợp đồng và thỏa thuận, Thanh toán và cọc, Đối soát, Tài liệu*). **Correctly denied** on `/host` and `/host/*`.
  - **`landlord`** (`usr-landlord-1` — *Nguyễn Minh Quân*, `org-nestra-saigon`): permissions include `ALL_HOST_PERMS` (`host:access`, `rooms:manage`, `booking:manage`, `contracts:manage`, `invoices:manage`, `maintenance:manage`). Authorized for `/host` (*buildings, rooms, bookings, contracts, invoices, maintenance*). Sees `owner-portal-empty` on `/owner/dashboard` because no `PropertyOwner` record is linked to `usr-landlord-1`.
  - **`rental_operator`** (`usr-operator-1` — *Minh Home Demo*): holds active `roleAssignments` for both `rental_operator` and `property_owner`.
- **Why `FLOW C` Failed (`flows-a-to-f.spec.ts:116`)**:
  - Switched to `usr-owner-1`, visited `/host` (denied), then checked `/owner/dashboard` with a stale regex expecting `chủ nhà` instead of actual Owner Portal business capabilities (`Chủ sở hữu`, `Bất động sản`, `Thỏa thuận`, `Thanh toán`, `Đối soát`, `Tài liệu`).
- **Why `FLOW I` Failed (`flows-i-to-o.spec.ts:34`)**:
  - Switched to `usr-owner-1`, passed `/owner/dashboard`, then navigated to `/host`, which correctly rendered `<RoleGuard>` denial `"Bạn không có quyền truy cập khu vực này"`.
- **Fix (Zero RBAC Weakening)**:
  1. Added semantic `data-testid` attributes on `UnauthorizedPanel` (`unauthorized-panel`), `OwnerPortalPage` (`owner-portal`, `owner-portal-empty`, `owner-kpis`, `owner-tab-*`), and `HostPortalPage` (`host-portal`, `host-building-filter`, `host-tab-*`).
  2. Updated `FLOW C` to verify direct-landlord operations under `usr-landlord-1` on `/host` (building filter, rooms, bookings, reload persistence) and property-owner business tabs under `usr-owner-1` on `/owner/dashboard`.
  3. Updated `FLOW I` to verify `usr-owner-1` on `/owner/dashboard`, assert `unauthorized-panel` denies `usr-owner-1` on `/host`, switch to `usr-landlord-1`, verify `/host` controls + `DEMO_LOCAL` boundaries, verify data isolation (`owner-portal-empty` on `/owner/dashboard`), and confirm persistence after reload.

## Google OAuth & PKCE Configuration Audit
- **Preserved**: `src/lib/supabase.ts` (`flowType: 'pkce'`, `persistSession: true`, `autoRefreshToken: true`, `detectSessionInUrl: true`, `storageKey: 'nestra-supabase-auth'`), `src/services/supabaseService.ts` (`signInWithGoogleOAuth`, `getAuthRedirectUrl('/auth/callback')`, `isAllowedAuthOrigin` allowing `https://nestra.asia`, `https://nestra-jet-eight.vercel.app`, and `localhost`/`127.0.0.1`), `src/components/AuthCallbackPage.tsx` (`exchangeCodeForSession`, URL cleanup, logout on error), and `supabase/migrations/001_core_identity.sql` (`nestra_handle_new_auth_user()` assigns default `platform_role = 'seeker'`, `role_approved = false`).
- **Hardened**:
  1. Added `'CLIENT_SECRET'` to `FORBIDDEN_BROWSER_KEY_PATTERNS` in `src/lib/supabase.ts` so `VITE_GOOGLE_CLIENT_SECRET` (or any OAuth client secret) is strictly rejected.
  2. Stripped stale `?error=` / `?error_description=` query parameters in `src/components/AuthCallbackPage.tsx` via `window.history.replaceState`.
- **Important Audit Observation**: `src/components/CloudAccountButton.tsx` invokes Firebase `signInWithGoogle()`, whereas Supabase `signInWithGoogleOAuth()` in `src/services/supabaseService.ts` is ready and preserved but not yet mounted in a Supabase auth modal button (per no-new-features scope, no new login UI was added). Live Google OAuth sign-in is **`NOT_TESTED`** inside this sandbox.

## Prior Resolved Root Causes (#1–#9)
- Run `51323809724` externally confirmed fixes #7–#9 resolved all 18 failures across `FLOW A, D, F, J, L, N` and all 11 responsive widths.
