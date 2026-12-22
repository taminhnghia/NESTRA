# NESTRA — Payment Webhook Test Report (Batch 09 & 10)

- **Test Execution Mode**: Automated unit & security regression tests (no live payOS charges executed)
- **Sample Webhook Handling**: `orderCode: 123` / `VQRIO123` returns HTTP `200 SAMPLE_VERIFIED` with ZERO inserts into `payment_orders`, `payment_transactions`, or revenue tables.

## 1. Covered Scenarios (Verified via Automated Tests)
| Scenario | Expected Behavior | Status |
|---|---|---|
| Valid HMAC + matching integer VND amount | `200 PROCESSED`, atomic RPC sets `PAID_VERIFIED` + `MATCHED` reconciliation | PASS (unit) |
| Invalid HMAC signature | `401 REJECTED_SIGNATURE`, written ONLY to `payment_webhook_security_logs`; cannot squat `event_key` | PASS (unit) |
| Sample payOS verification webhook (`orderCode: 123` / `VQRIO123`) | `200 SAMPLE_VERIFIED`, zero DB order/revenue mutations | PASS (unit) |
| Duplicate delivery (same `event_key`) | `200 DUPLICATE`, idempotent acknowledgement | PASS (unit) |
| Older/failed webhook arriving after `PAID_VERIFIED` | `200 DUPLICATE`, status remains `PAID_VERIFIED` (never downgraded) | PASS (unit) |
| Amount or currency mismatch | `409 AMOUNT_MISMATCH`, `MISMATCH` reconciliation | PASS (unit) |
| Payment arriving for `EXPIRED` or `CANCELLED` order | `409 ORDER_EXPIRED` / `ORDER_CANCELLED`, `MANUAL_REVIEW` | PASS (unit) |
| Minimized audit payload | Strips `counterAccountNumber`, `counterAccountName`, `counterAccountBankName`, `accountNumber` | PASS (unit) |
| Deferred third-party rental SKU | `403 THIRD_PARTY_FUNDS_DEFERRED` | PASS (unit) |
| Refund self-approval attempt | Blocked by both helper and SQL `CHECK` constraint | PASS (unit) |
| Live payOS webhook verification on `https://nestra.asia` | Pending Vercel deploy + `APP_BASE_URL` + `SUPABASE_SECRET_KEY` | `PENDING_DEPLOYMENT` |
