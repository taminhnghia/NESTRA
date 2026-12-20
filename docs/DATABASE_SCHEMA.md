# Database Schema — NESTRA V1.2.0 (`UnifiedDatabaseState`)

## Phiên bản Seed
- `SEED_VERSION = '1.2.0-seed-1'` (`src/data/seed/nestraSeed.ts`)
- Tương thích ngược: giữ nguyên legacy `localStorage` keys cũ và dùng `hydrateV12Defaults` để bổ sung cấu trúc mới không mất dữ liệu người dùng.

## Thực thể V1.1 được giữ nguyên
`organizations`, `users`, `buildings`, `rooms`, `listings`, `listingUnits`, `tenantProfiles`, `occupancies`, `contracts`, `viewingSlots`, `appointments`, `reservations`, `invoices`, `payments`, `paymentAllocations`, `depositLedger`, `meterReadings`, `maintenanceTickets`, `notifications`, `auditLogs`, `savedListingIds`, `autoSearchAlerts`.

## Mở rộng Schema V1.2
- **`RoomStatus`**: bổ sung trạng thái `'INACTIVE'`.
- **`Appointment`**: bổ sung `scheduledStartIso?: string` phục vụ kiểm tra múi giờ `Asia/Ho_Chi_Minh`.
- **`userCollections`**: danh sách yêu thích cá nhân theo `userId` (`id`, `name`, `isDefault`, `items[]` gồm `listingId`, `note`, `savedPrice`, `savedStatus`, `addedAt`).
- **`tourPlans`**: kế hoạch đi xem nhiều phòng (`stops[]`, `checklist[]` 15 mục).
- **`verifiedReviews`**: đánh giá xác thực (`type: 'VIEWER' | 'TENANT'`, 8 tiêu chí chấm điểm, `ownerResponse`, `moderationStatus: 'VISIBLE' | 'HIDDEN' | 'FLAGGED'`, `reports[]`).
- **`listingQuestions`**: Q&A công khai trên trang `/phong/:slug`.
- **`listingReports`**: báo cáo tin sai sự thật chờ Admin xử lý.
- **`homepageConfig`**: cấu hình thứ tự và bật/tắt 16 section trang chủ.
- **`collectionsConfig` / `searchSynonyms` / `bookingPolicy` / `availabilityPolicy` / `costDefaults` / `seoConfig`**: cấu hình động quản trị trong tab Admin Marketplace V1.2.
