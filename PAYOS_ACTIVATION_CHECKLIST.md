# NESTRA — payOS Activation Checklist (Mega 19)

Current Mode: **`DISABLED`** (`automatedTestingMode: "MOCK"`, `providerSandboxGuaranteed: false`, `liveLinkCreationAllowed: false`).

## Isolated Payment Modes
- `DISABLED` (default): blocks link creation; webhook reconciliation remains available for historical orders when `PAYOS_CHECKSUM_KEY` is configured.
- `MOCK`: local automated test mode only — never initiates outbound payOS calls.
- `SANDBOX`: conservative non-live mode — never assumed to prevent real fund movement; cannot create live payment links.
- `LIVE`: requires `REAL_PAYMENT_ENABLED=true`, `COMMERCIAL_ENABLED=true`, approved HTTPS `APP_BASE_URL`, complete env vars, AND all **6 non-stale, properly bound evidence stages** verified.

## 6 Evidence-Based Readiness Stages (Strict Mega 19 Rules)
All timestamped stages must use strict ISO-8601 UTC (`YYYY-MM-DDTHH:mm:ss(.sss)?Z`), cannot be future-dated (>5 min clock skew), must follow chronological order, and must match `PAYOS_EVIDENCE_ENV`, `PAYOS_EVIDENCE_WEBHOOK_URL`, and active `VERCEL_DEPLOYMENT_ID` (`PAYOS_EVIDENCE_DEPLOYMENT_ID`).

- [ ] `CONFIG_PRESENT` — `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, and approved HTTPS `APP_BASE_URL` present.
- [ ] `PROVIDER_AUTH_VERIFIED` — `PAYOS_AUTH_VERIFIED_AT` recorded after provider API check.
- [ ] `WEBHOOK_REGISTRATION_VERIFIED` — `PAYOS_WEBHOOK_VERIFIED_AT` recorded after real signed sample returns `200 SAMPLE_VERIFIED`.
- [ ] `RECONCILIATION_VERIFIED` — `PAYOS_RECONCILIATION_VERIFIED_AT` recorded after migration `015` atomic RPC check.
- [ ] `CONTROLLED_TRANSACTION_VERIFIED` — `PAYOS_CONTROLLED_TX_VERIFIED_AT` **AND non-timestamp `PAYOS_CONTROLLED_TX_REF`** recorded after owner-authorized low-value test transaction.
- [ ] `OWNER_ACTIVATION_APPROVED` — `PAYOS_ACTIVATION_APPROVED_AT` **AND `PAYOS_ACTIVATION_APPROVAL_REF`** recorded after formal sign-off.
