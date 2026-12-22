# NESTRA — P0 Payment Security Report (Batch 09, 10 & 11)

- **Payment Provider**: payOS (`@payos/node` v2.0.6)
- **Activation Status**: **`DISABLED`** (`PAYMENT_MODE=DISABLED`, `REAL_PAYMENT_ENABLED=false`, `COMMERCIAL_ENABLED=false`)
- **Official Webhook URL**: `https://nestra.asia/api/payment/webhook`
- **Health Check URL**: `https://nestra.asia/api/payment/health`
- **Return / Cancel URLs**: `https://nestra.asia/payment/return`, `https://nestra.asia/payment/cancel`

## 1. P0 Security Remediations Completed
1. **Verify HMAC BEFORE Business State or Idempotency Reservation**:
   - `api/payment/webhook.ts` verifies HMAC-SHA256 using `crypto.timingSafeEqual` **before** querying `payment_orders` or touching `payment_webhook_events`.
2. **Prevent Invalid Signature `event_key` Squatting**:
   - Invalid/malformed deliveries are logged strictly into dedicated table `payment_webhook_security_logs` and return HTTP `401`. They NEVER touch `payment_webhook_events`.
3. **Atomic PostgreSQL Transaction RPC (`nestra_process_payos_webhook`)**:
   - Locks `payment_orders` row `FOR UPDATE` to prevent race conditions.
   - Reserves `event_key` inside the SAME transaction as order transition, transaction insert, reconciliation insert, and audit log insert — any DB error rolls back cleanly.
   - Strictly protects `PAID_VERIFIED` orders from ever being downgraded or overwritten by stale/duplicate/failed webhook events.
   - Executable **only** by `service_role` (`REVOKE ALL` from `PUBLIC, anon, authenticated`).
4. **Strict Supabase Error Checking**:
   - `api/payment/{create,webhook,cancel}.ts` inspect every Supabase error and return HTTP `500` on failure (never returning fake HTTP `200 OK`).
5. **Payload Minimization**:
   - `sanitizeWebhookPayloadForAudit()` strips counter-account numbers, counter-account names, bank IDs, and virtual account fields before storing audit JSON.
6. **Deferred Third-Party Rental Funds & No Escrow**:
   - `RENT_INVOICE`, `ELECTRICITY_BILL`, `WATER_BILL`, `PARKING_FEE`, `BUILDING_MANAGEMENT_FEE`, and `RENTAL_DEPOSIT` return HTTP `403 THIRD_PARTY_FUNDS_DEFERRED`.
   - Zero escrow, zero wallet balance storage, zero automatic fund splitting.
7. **Server-Side Pricing & Return URL Guard**:
   - All SKUs are resolved strictly server-side from `SERVER_PAYMENT_CATALOG` (integer VND).
   - Browser `/payment/return` redirects never mark orders `PAID_VERIFIED`.
