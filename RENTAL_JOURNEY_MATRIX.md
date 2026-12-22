# RENTAL_JOURNEY_MATRIX.md & MUTATION_CALLSITE_AUDIT.md

## Universal Rental Journey (`src/services/rentalPipelineService.ts`)
- Liên kết động từ dữ liệu thật (`Conversation`, `Appointment`, `TourItinerary`, `RentalOffer`, `PassportShareGrant`, `MoveInChecklist`, `LivingServiceRequest`).
- Trường chuẩn: `journeyId`, `userId`, `workspaceId`, `listingId`, `propertyId`, `unitId`, `roomId`, `bedId`, `currentStage`, `relatedEntityIds`, `createdAt`, `updatedAt`.
- Bất biến: `isLegalContractCreated: false` (đồng ý đề nghị giá không tự tạo hợp đồng pháp lý).

## Mutation Callsite Audit (`commitDbState`)
- Tất cả lệnh gọi `commitDbState` đi qua `AppStoreContext.tsx`.
- `MutationResult` trả về: `ok`, `status` (`COMMITTED_LOCAL_QUEUED` | `REJECTED`), `errorCode` (`LOCKED` | `STALE_REVISION` | `VALIDATION_ERROR` | `STORAGE_ERROR` | `CONFLICT` | `UNAUTHORIZED`), `revision`, `persisted: false` (trung thực trong khi flush bất đồng bộ sang IndexedDB/`localStorage`), `warnings`.
- Quy tắc: Không đóng form khi `!res.ok`; không xóa nháp khi chưa hoàn tất.
