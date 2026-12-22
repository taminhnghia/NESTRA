# NESTRA Pro Bridge 3.0 — Event Schema Catalog

- **Contract Version**: `3.2.0` (backward-compatible with `3.1.0`)
- **Limits**: Max `32,768` bytes, max nesting depth `6`.
- **Forbidden Field Policy**: Recursively blocks `cccd`, `idNumber`, `cmnd`, `passportNumber`, `privateContract`, `privateDebt`, `debtLedger`, `smartLockPin`, `doorAccessCode`, `accessToken`, `refreshToken`, `apiKey`, `password`, `secret`, `fingerprint`, `biometric`, `cameraStreamUrl`, `cctvUrl`, `autoLockDisable`. Error codes never echo raw payload values.

## Inbound Events (`NESTRA_PRO` → `NESTRA_MARKETPLACE`)
- `BUILDING_CREATED`: req `buildingId`, `name`, `city`; opt `propertyId`, `district`, `address`, `totalRooms` (int 1–5000), `amenities`, `location { lat, lng }`.
- `PUBLIC_PROPERTY_UPDATED`: req `propertyId`; opt `buildingId`, `title`, `category`, `amenities`, `publicNotes`.
- `ROOM_STATUS_CHANGED`: req `roomId`, `status` (enum: `AVAILABLE | VACANT | HOLD | RESERVED | OCCUPIED | MAINTENANCE | UNAVAILABLE`); opt `unitId`, `buildingId`, `availableFromDate`, `updatedAt`.
- `ROOM_PRICE_UPDATED`: req `roomId`, `baseRent` (number ≥ 0); opt `unitId`, `buildingId`, `depositAmount` (≥ 0), `currency` (`VND | USD`), `effectiveDate`.
- `MEDIA_UPDATED`: opt `listingId`, `roomId`, `buildingId`, `mediaIds`, `mediaCount`.
- `LISTING_PUBLISHED`: req `listingId`, `title`, `status`, `baseRent` (≥ 0); opt `roomId`, `buildingId`, `publishedAt`.
- `OPERATOR_PROFILE_UPDATED`: req `operatorId`, `displayName`; opt `verifiedBadge`, `managedBuildingsCount`, `city`.

## Outbound Events (`NESTRA_MARKETPLACE` → `NESTRA_PRO`)
- `LEAD_TRANSFERRED`: req `leadId`, `listingId`, `consentGranted: true`.
- `VIEWING_APPOINTMENT_REQUESTED`: req `appointmentId`, `listingId`, `scheduledDate` (ISO), `consentGranted: true`; opt `visitType` (`IN_PERSON | VIDEO_CALL`).
- `RENTAL_APPLICATION_SUBMITTED`: req `applicationId`, `listingId`, `consentGranted: true`.
- `ACCEPTED_OFFER_RECORDED`: req `offerId`, `listingId`, `agreedRent` (≥ 0), **`isLegalContract: false`**.
- `MOVE_IN_REQUESTED`: req `moveInId`, `listingId`, `preferredDate` (ISO); opt `checklistProgressPct` (0–100).
- `REFERRAL_CREATED`: req `referralId`, `brokerId`, `listingId`, `referralCode`, `consentGranted: true`.
- `SERVICE_REQUEST_CREATED`: req `serviceRequestId`, `serviceCategory`.

Direction mismatches are rejected by `validateBridgeEventEnvelope()` with `INVALID_DIRECTION`.
