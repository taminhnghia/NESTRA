# NESTRA API Contracts (V2.2.0)

- `GET /api/health` → `{ ok: true, service: 'nestra-platform' }` (no DB probe).
- `GET /api/system/status` → non-secret runtime flags: `appVersion: '2.2.0'`, `deploymentEnv`, `dataMode`, `schemaVersion: 7`, `dbConfigured`, `firebaseAdminConfigured`, `paymentWebhookConfigured`, `notificationsMode`, `storageStatus`, `nestraProSyncStatus`.
- `GET/POST /api/viewings` & `POST /api/viewings/:id/decision` → `requireAuth`, `Idempotency-Key` required on POST, returns `503 SERVICE_NOT_CONFIGURED` when PostgreSQL is unconfigured.
- `POST /api/payments/webhook` → returns `503` when `PAYMENT_WEBHOOK_SECRET`/DB is unconfigured, `401` if signature or `eventId` is missing (never accepts client-side `PAID` spoofing).
- ERP endpoints (`/api/me`, `/api/erp/bootstrap`, `/api/master-leases`, `/api/commission-policies`, `/api/approval-requests*`) → `requireAuth` + PostgreSQL RLS context.
