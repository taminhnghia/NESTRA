# Draft Persistence & Data-Loss Fix Report (Draft Center 3.0)

## Root Cause Fixed (P0)
In Draft Center 2.0, `storageGet()` returned `localStorage` immediately when present and deleted the in-memory `sessionOnlyStore` entry—allowing an **older persisted draft** to overwrite/delete a **newer `SESSION_ONLY` draft** saved during quota errors.

## Implemented Fixes (`src/services/draftCenterService.ts`)
- Added monotonic `revision` field on `DraftRecord`.
- `readNewestCandidate()` reads and validates **both** `localStorage` and `sessionOnlyStore`, returning the newer record by `(updatedAt, revision)` without deleting a newer `SESSION_ONLY` draft.
- `flushSessionDraftsToStorage()` persists newer `SESSION_ONLY` drafts after storage recovery and retries tombstoned deletions.
- `deleteDraft()` returns `{ ok, status: 'DELETED' | 'TOMBSTONED_PENDING_RETRY' | 'FAILED', pendingRetry }`. Pending deletion tombstones prevent failed-to-delete disk drafts from resurrecting.
- Strict runtime schema validation (`validateDraftPayloadStrict`) for all 8 draft types (`LISTING`, `SEARCH`, `TOUR`, `OFFER`, `RENTAL_REQUEST`, `GROUP`, `PASSPORT`, `SERVICE_REQUEST`): max depth `4`, max payload `16 KB`, exact primitive/nested/array types, string length & numeric range caps, benign `mapPin: { lat, lng }` preserved, sensitive keys (`smartLockPin`, `password`, `cccd`, tokens) blocked.
- Automatic `schemaVersion: 1 -> 2` migration preserving valid drafts.
