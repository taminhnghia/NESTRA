# NESTRA — Official Domain Activation Report (Batch 01 & 17)

- **Official Canonical Domain**: `https://nestra.asia`
- **Fallback Deployment**: `https://nestra-jet-eight.vercel.app`
- **Version**: `3.1.0-beta.1` (unchanged)
- **Live Network Verification Status**: `LIVE_DOMAIN_NOT_TESTED` (sandbox has no external live probe access)

## 1. Completed Source Updates
- `src/config/brand.ts`: `websiteUrl` switched to `https://nestra.asia`; preserved `fallbackWebsiteUrl: 'https://nestra-jet-eight.vercel.app'`.
- `index.html`: Added `link rel="canonical"`, `og:url`, `og:image`, `twitter:image`, and JSON-LD `url` referencing `https://nestra.asia`, while **preserving `<meta name="robots" content="noindex, nofollow" />`**.
- `public/robots.txt`: Preserved `Disallow: /` for Beta; updated official domain, fallback URL, and sitemap reference.
- `src/utils/seo.ts`: Added `/auth`, `/thanh-toan`, `/payment`, `/lich-su-thanh-toan` to `NON_INDEXABLE_PREFIXES`.
- `src/services/homepageConfigService.ts`: Updated `canonicalBaseUrl` from `https://nestra.vn` to `https://nestra.asia` and defaulted `allowIndexing: false`.
- `src/services/tourPlannerService.ts`: Updated ICS calendar UID domain to `@nestra.asia`.
- `src/services/supabaseService.ts`: Set `OFFICIAL_CANONICAL_DOMAIN = 'https://nestra.asia'`, `FALLBACK_VERCEL_DOMAIN = 'https://nestra-jet-eight.vercel.app'`, and allowlisted origin check in `getAuthRedirectUrl()`.
- `api/_lib/payosService.ts`: Updated default webhook/return/cancel URLs to `https://nestra.asia`.
- `.env.example`, `SUPABASE_SETUP.md`, `PAYOS_SETUP.md`, `PRODUCTION_ACTIVATION.md`, `README.md`: Updated to `https://nestra.asia` canonical URLs.

## 2. Live Domain Acceptance Checklist (Owner Verification Required)
1. Confirm HTTPS certificate is valid on `https://nestra.asia` and `www.nestra.asia` redirects cleanly.
2. Confirm SPA deep links return the app (not 404): `/tim-kiem`, `/auth/callback`, `/auth/reset-password`, `/payment/return`, `/payment/cancel`, `/admin`.
3. Confirm `GET https://nestra.asia/api/payment/health` returns JSON (`application/json`), NOT SPA HTML fallback.
4. Confirm deployed Vercel commit matches latest push and `APP_BASE_URL=https://nestra.asia` is configured.
5. Confirm Service Worker updates cleanly and old cached assets roll over (`A -> B`).
6. Keep `robots.txt` (`Disallow: /`) and `noindex, nofollow` enabled until Commercial Production sign-off.
