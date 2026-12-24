# NESTRA UAT Checklist

Aligns with `LIVE_UAT_CHECKLIST.md` for final acceptance before bumping `3.1.0-beta.1` → `3.2.0`.

## A. Public Discovery & Dual Isolation
- [ ] `https://nestra.asia/` loads cleanly with zero demo accounts, demo banners, or demo switcher.
- [ ] `https://demo.nestra.asia/` loads frozen standalone DEMO with all 20 canonical demo accounts and `DEMO_LOCAL` banner.
- [ ] `https://nestra.asia/api/health` returns `deploymentProfile: "OFFICIAL"`, `dataMode: "CONNECTED_SUPABASE"`, `status: "OK"`.
- [ ] `https://demo.nestra.asia/api/health` returns `deploymentProfile: "DEMO"`, `dataMode: "DEMO_LOCAL"`, `status: "OK"`.
- [ ] `robots.txt` on both domains returns `Disallow: /` while `VITE_ALLOW_INDEXING=false`.

## B. Public Authentication & Account Center 360 (`OFFICIAL`)
- [ ] Register new user via `/register` (email + password) and verify confirmation email arrives via Resend SMTP.
- [ ] Sign in via `/login` with verified credentials; session persists on refresh.
- [ ] Sign in via Google OAuth PKCE and verify callback returns cleanly to `/auth/callback` without token leaking in URL.
- [ ] Test Google One Tap ID-token prompt (when `VITE_GOOGLE_CLIENT_ID` is configured).
- [ ] Password recovery via `/forgot-password` → `/auth/reset-password`.
- [ ] Complete `/onboarding`, update avatar upload (`< 5 MB` JPG/PNG/WebP/AVIF), edit notification & privacy preferences.
- [ ] Apply for landlord/operator role and submit organization approval request.

## C. Admin, Operations & Security Enforcement (`OFFICIAL`)
- [ ] `taminhnghia.com@gmail.com` promoted via SQL `017` can access `/admin`.
- [ ] Open `Sẵn sàng 15 dịch vụ` tab and run live `/api/admin/readiness` check (no secrets shown).
- [ ] Open `Vận hành & Email` tab and verify real Supabase counts (`SUPABASE LIVE` badge).
- [ ] Approve/reject a test organization request and revoke a test non-admin role; confirm entries appear in `security_audit_logs`.
- [ ] Suspend a test account and confirm direct API mutations are blocked by RLS.
- [ ] Confirm internal support ticket notes are never visible to customer accounts.

## D. Listings, Media Upload, Bookings & Support
- [ ] Create listing with up to 6 uploaded photos; confirm files upload to `listing-images/<auth.uid()>/...`.
- [ ] Verify listing search, filters, True Cost breakdown, and OpenFreeMap rendering on desktop (`1440px`), tablet (`768px`), and mobile (`390px`).
- [ ] Submit viewing appointment and verify notification/journey state.
- [ ] Submit support ticket on `/ho-tro` and confirm persistence.

## E. Commercial / Payment Readiness (Optional — Keep Disabled Until Approved)
- [ ] Run `/api/payment/health` and confirm all 6 `readinessEvidence` stages.
- [ ] Verify PayOS Sandbox webhook signature check, duplicate idempotency, and amount-mismatch rejection.
- [ ] Confirm live billing remains disabled (`PAYMENT_MODE=DISABLED`) until Gate E approval.

## F. Automated Browser E2E Status
- **Local Sandbox**: Blocked (Playwright Chromium binary unavailable).
- **Required Evidence**: Attach green GitHub Actions workflow run showing Desktop, Tablet & Mobile E2E suites passed.
