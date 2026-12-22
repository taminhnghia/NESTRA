# NESTRA Pro Integration Contract — v3.1.0

**Status:** `MOCK` (Chưa kết nối Production)  
**Source Service:** `src/services/nestraProSyncService.ts`  
**Contract Version:** `3.1.0`  
**Related Repo (Read-Only Reference):** `NESTRA-Pro` (không bị chỉnh sửa)

## 1. Kiến trúc ranh giới dữ liệu (Source of Truth)

| Miền dữ liệu | Nguồn gốc chính (Source of Truth) | Hướng đồng bộ dự kiến |
| --- | --- | --- |
| Tòa nhà / Phòng trống / Biểu phí công khai | `NESTRA_PRO` (khi kết nối) hoặc `NESTRA_MARKETPLACE` (chế độ độc lập) | `PULL` / `EVENT` |
| Tin đăng / Hình ảnh công khai / Yêu thích / So sánh | `NESTRA_MARKETPLACE` | Nội bộ Marketplace |
| Lead đặt lịch / Đề xuất thuê (có đồng ý của khách) | `NESTRA_MARKETPLACE` → `NESTRA_PRO` | `PUSH` (cần consent) |
| Hợp đồng riêng tư / Công nợ chi tiết / Khóa thông minh / Camera | **KHÔNG ĐƯỢC ĐỒNG BỘ** | **BỊ CHẶN** |

## 2. Trường dữ liệu bị cấm tuyệt đối (`FORBIDDEN_NESTRA_PRO_SYNC_FIELDS`)

`cccd`, `idNumber`, `idNumberMasked`, `privateContractPdf`, `privateDebt`, `debtLedger`, `smartLockPin`, `doorAccessCode`, `accessToken`, `fingerprintHash`, `cameraStreamUrl`, `cctvUrl`, `biometricData`, `autoLockDisable`.

## 3. Adapters & Retry Policy

- `mockIntegrationAdapter`: Chạy cục bộ trong bản Beta, chặn trường cấm, trả `SUCCESS_MOCK`.
- `futureApiIntegrationAdapter`: Khung giao tiếp tương lai, luôn trả `NOT_CONFIGURED` ở chế độ Beta.
- `supportsAutoLockDisableOnDebt: false` (Cấm tự động khóa cửa khi chậm thanh toán).
- `NESTRA_PRO_RETRY_POLICY`: `maxAttempts: 4`, `baseDelayMs: 500`, `backoffMultiplier: 2`, `maxDelayMs: 15_000`.

## 4. Cập nhật hardening (Contract `3.2.0` — Prompt 08)

- **`validateConsentRecord`**: Kiểm tra bắt buộc `grantedAt <= nowMs`, `expiresAt > grantedAt`, `expiresAt > nowMs`, `nowMs` hữu hạn, không rỗng `consentId`/`grantingUserId`/`receivingOrganizationId`/`allowedPurpose`, và runtime `Array.isArray` cho `allowedFields` / `requestedFields`.
- **`validateBridgeEventReplayProtection`**: Từ chối `sequenceNumber` là `NaN`, `Infinity`, số âm, hoặc số thập phân (`INVALID_FIELD_RANGE`); chặn replay `idempotencyKey` và sự kiện sai thứ tự.
- **Vòng đời xử lý sự kiện 5 giai đoạn (`EVENT_PROCESSING_STAGES`)**: `VALIDATED` → `RESERVED` → `PROCESSING` → `COMMITTED` → `ACKNOWLEDGED`. Ràng buộc chuyển bước tuần tự qua `canAdvanceEventStage(from, to)`; riêng bước validate không bao giờ tự đánh dấu sự kiện đã xử lý xong.

## 5. Cập nhật Prompt 09 (Pure Validation, 9-State Lifecycle & Consent at Dispatch)

- **`validateBridgeEventReplayProtection` thuần khiết (pure)**: Không bao giờ mutate `seenIdempotencyKeys` hoặc `lastSequenceByOrg`. Khóa replay được tách theo `source:destination:organizationId:eventType:idempotencyKey`.
- **Pipeline 9 trạng thái (`EVENT_LIFECYCLE_STATES`)**: `validateEvent()` → `reserveEvent()` → `processEvent()` → `commitEvent()` → `acknowledgeEvent()`, hỗ trợ `RETRY_PENDING`, `FAILED`, `DEAD_LETTER`. Số thứ tự (`sequenceNumber`) CHỈ tăng tại `commitEvent()` sau khi xử lý nghiệp vụ thành công.
- **`dispatchEventWithConsentCheck`**: Kiểm tra lại `ConsentRecord` ngay tại thời điểm dispatch; thu hồi hoặc hết hạn sau khi enqueue sẽ lập tức chặn gửi đi.


