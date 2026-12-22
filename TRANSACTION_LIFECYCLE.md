# Durable Transaction Lifecycle (`src/contexts/AppStoreContext.tsx`)

## Lifecycle States
`VALIDATING` | `QUEUED` | `PERSISTING` | `PERSISTED` | `FAILED` | `CONFLICT` | `REJECTED` (plus legacy `'COMMITTED_LOCAL_QUEUED'` in union type).

## Mutation Metadata
Every mutation returns `MutationResult` containing:
- `mutationId`
- `actorUserId`
- `workspaceId`
- `expectedRevision`
- `resultRevision`
- `createdAt`
- `status`
- `persisted` (`true` **only** after `await persistDemoState(nextState)` completes to durable storage)
- `errorCode?`, `message?`, `warnings?`

## Durability & Rollback
- `commitDbState()` updates React state synchronously and returns `status: 'QUEUED'`, `persisted: false` honestly.
- `commitDbStateDurable()` awaits `persistDemoState(nextState)`:
  - Transitions `PERSISTING` → `PERSISTED` (`persisted: true`) on durable write.
  - Marks `FAILED` (`persisted: false`) when storage degrades to volatile `memory` backend.
  - Rolls back `db` and `dbRevisionRef` to the previous snapshot if storage write throws.
