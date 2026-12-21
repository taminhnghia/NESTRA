# NESTRA Core Business Rules (V2.2.0)

1. **No Fallback Entity Guessing**: `rentalSelectionService` requires explicit `roomId`/`bedId` when multiple units exist; Passport sharing rejects missing/self recipients.
2. **Distribution Grants**: Expired, suspended, or revoked `ListingDistributionGrant` blocks new listings/leads/proposals while preserving historical data.
3. **Partner Approval != Verification**: Approving a `PartnerApplication` never auto-grants an identity verification badge.
4. **Monetization Separation**: Demo sandbox revenue (`PAID_DEMO_SANDBOX`) is strictly separated from verified real revenue (`PAID_VERIFIED`). Only verified webhook events mark connected orders paid.
5. **Promotions Transparency**: Sponsored listings always carry transparent labels and never override filters, room availability, or natural Smart Match scoring.
6. **Affiliate Safety**: Zero commission on click/signup alone; self-referral blocked; duplicate `orderId` deduplicated; reversals preserve history.
7. **True Cost V2**: Deposit and prepaid rent are never double-counted; `cashPreparedToday` and `monthlyConsumedLivingCost` are reported separately.
8. **NESTRA Pro Privacy Guard**: `cccd`, `idNumber`, `privateContractPdf`, `debtLedger`, `smartLockPin`, `fingerprintHash`, `cameraStreamUrl`, and `biometricData` are strictly blocked from sync payloads.
9. **Moderation Fairness**: A single unreviewed report never auto-confirms a violation (`outcomeConfirmed: false`).
10. **SEO Safety**: Private/admin routes and demo listings are excluded from `sitemap.xml` and JSON-LD output.
