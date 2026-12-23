# NESTRA — Release Gate Evidence (V3.2 Certification Audit)

**Current Version**: **`3.1.0-beta.1`** (**HELD** — promote to `3.2.0-beta.1` only after CI Run #2 + live checks pass)  
**Verified Baseline Commit**: `cadd8acbb4543eec824a51681a818368d8dc6e83`  
**Verified External CI Run #1**: **`51332449165`** (`320/320` unit PASS · `147/147` Browser E2E PASS · `0` failed · `0` flaky · Vercel PASS)

## Release Gate Table

| Gate | Requirement | Status | Evidence |
|---|---|---|---|
| **Test 289 & 317 Policy Gate** | Explicit `` `MOCK` `` + `auto-lock on debt` + biometrics/fingerprint/smart-lock/camera/physical access policy | **VERIFIED_PASS** | Preserved in `NESTRA_RELEASE_STATUS.md` + `releasePolicy.json` + Test `317` |
| **External CI Run #1 (`51332449165`)** | `QUALITY_CHECK`, `BUILD_CHECK`, Vercel, `320/320` unit, `147/147` Browser E2E (`0` fail, `0` flaky) | **VERIFIED_PASS** | Verified external GitHub Actions Run `51332449165` on `cadd8acbb4543eec824a51681a818368d8dc6e83` |
| **Version Sync & Migration Audit (`#321`)** | `package.json`, `releasePolicy.json`, `brand.ts`, `server.ts`, `AdminV22Panel.tsx` synchronized; migrations `001`–`015` intact; `noindex` active | **VERIFIED_PASS** | Test `#321` (`321/321` local unit suite) |
| **Local Build, Lint, API & Secret Scan** | `tsc --noEmit`, `API_TSC_OK`, Vite build, `dist/assets/aistudio` absent, OAuth/payment secret scan clean | **VERIFIED_PASS** | Executed after all edits and doc updates |
| **External CI Run #2** | Second consecutive clean GitHub Actions run (`147/147`, `0` fail, `0` flaky) | **PENDING_VERIFICATION** | Re-run / push same release candidate to `main` |
| **Live Domain Checks** | `https://nestra.asia/` & `https://nestra-jet-eight.vercel.app/` (routes, console, assets, `/api/health`, `/api/payment/health`, responsive nav) | **PENDING_VERIFICATION** | No outbound network inside sandbox; commands in `CONNECTED_BETA_SETUP_GUIDE_VI.md` |
| **Live Google OAuth Round-Trip** | PKCE sign-in, callback, default role `seeker`, session restore, logout on both domains | **PENDING_VERIFICATION** | External OAuth/Supabase console setup & manual browser verification required |
| **Local Sandbox Chromium E2E** | Playwright Chromium inside container | **BLOCKED** | `/root/.cache/ms-playwright/b` empty |
| **Commercial / PayOS / SEO Indexing** | Kept disabled until launch approval | **VERIFIED_PASS** | `DISABLED` / `false` / `MOCK` / `noindex, nofollow` |
