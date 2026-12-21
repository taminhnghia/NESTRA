# Monetization & Affiliate Architecture (V2.2.0)

- **Default Mode**: `DEMO_SANDBOX` — All plan prices are demo pricing (`isDemoPricing: true`). No card numbers are stored and no real charges occur.
- **Revenue Separation**: `summarizeCommercialRevenue()` strictly separates `PAID_DEMO_SANDBOX` from `PAID_VERIFIED` revenue.
- **Entitlements**: `checkSubscriptionEntitlement()` enforces listing, featured slot, and boost credit limits centrally (not UI-only).
- **Promotions**: Sponsored labels are always transparent (`Được tài trợ` / `Sponsored`). Promotions never bypass filters, room availability checks, or grant verification badges.
- **Payments Webhook Guard**: `POST /api/payments/webhook` returns `503` when `PAYMENT_WEBHOOK_SECRET` or PostgreSQL is unconfigured, and rejects unsigned requests with `401`. Client-side redirects can never mark an order `PAID_VERIFIED`.
- **Affiliate**: Zero commission on click/signup alone. Self-referrals are rejected. Conversions are deduplicated by `orderId` and support explicit `REVERSED` entries without deleting audit history.
