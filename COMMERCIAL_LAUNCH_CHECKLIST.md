# NESTRA Commercial Launch Checklist

**Current State**: **NO-GO / LOCKED** (`PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`).

## Mandatory Conditions Before Enabling Live Billing
- [ ] **Zero unresolved critical/high defects** in `BUG_FIX_REGISTER.md` (currently 0 verified in code; live external checks pending).
- [ ] **Root & Demo builds + CI checks green** including GitHub Actions Playwright Chromium E2E (Desktop, Tablet, Mobile).
- [ ] **Supabase migrations `001`–`020` applied additively** on production and verified via `/api/admin/readiness`.
- [ ] **Authentication verified live** on `https://nestra.asia` (email signup, Resend verification, password reset, Google OAuth PKCE / One Tap).
- [ ] **Tenant isolation & RLS verified live** (cross-owner reads denied, suspended writes denied, self-approval denied).
- [ ] **Resend email integration verified live** (SPF/DKIM/DMARC active, inbox delivery confirmed, Demo locked).
- [ ] **6-stage payOS Sandbox evidence complete** (see `COMMERCIAL_ACTIVATION_GUIDE.md` — auth, webhook HMAC sample, reconciliation, controlled low-value transaction, chronological timestamps, owner approval ref).
- [ ] **Backup & rollback verified** (Supabase Daily Backups/PITR confirmed, Vercel Instant Rollback understood).
- [ ] **SEO Indexing policy confirmed** (`VITE_ALLOW_INDEXING=false` permanently on `/demo`; flip on `OFFICIAL` only upon explicit owner approval).
- [ ] **Explicit Owner Approval** recorded prior to changing `PAYMENT_MODE`, `REAL_PAYMENT_ENABLED`, or `COMMERCIAL_ENABLED`.
