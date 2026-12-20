# Booking State Machine & Availability Rules (`src/services/bookingService.ts`)

## Máy trạng thái lịch hẹn (FIX 04)
```ts
export const APPOINTMENT_ALLOWED_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  PENDING:     ['CONFIRMED', 'DECLINED', 'CANCELLED', 'RESCHEDULED'],
  CONFIRMED:   ['COMPLETED', 'CANCELLED', 'NO_SHOW', 'RESCHEDULED'],
  RESCHEDULED: ['PENDING', 'CONFIRMED', 'CANCELLED', 'DECLINED'],
  COMPLETED:   [],
  CANCELLED:   [],
  DECLINED:    [],
  NO_SHOW:     [],
};
```
Mọi trạng thái kết thúc (`COMPLETED`, `CANCELLED`, `DECLINED`, `NO_SHOW`) đều bất biến. Mọi chuyển đổi sai bị chặn ngay lập tức và **không phát sinh thông báo hay thay đổi slot**.

## Kiểm tra đặt lịch & đổi lịch (FIX 01 & FIX 02)
1. Họ tên và SĐT hợp lệ (tối thiểu 9 chữ số).
2. `evaluateBookingDateTimeVN(date, timeSlot, nowIso)` kiểm tra theo múi giờ `Asia/Ho_Chi_Minh`: chặn ngày quá khứ và khung giờ đã qua trong hôm nay.
3. Tin đăng phải ở trạng thái `PUBLISHED`.
4. Phải tồn tại liên kết `ListingUnit` hợp lệ. Nếu tin đăng có **nhiều phòng** (`listingUnits.length > 1`), bắt buộc truyền `roomId` rõ ràng (không tự đoán phòng đầu tiên).
5. `canBookRoomForViewing` chặn `MAINTENANCE`, `INACTIVE`, `OCCUPIED` (trừ khi policy cho phép xem trước), và tin quá hạn xác nhận >7 ngày.
6. Chống đặt trùng cùng SĐT + phòng + ngày + khung giờ ở trạng thái đang hoạt động.

## Đồng bộ sức chứa `ViewingSlot` (FIX 03)
`computeSlotBookedCount` luôn tính trực tiếp từ số lượng `appointments` thuộc `ACTIVE_APPOINTMENT_STATUSES` (`PENDING`, `CONFIRMED`, `RESCHEDULED`). `syncViewingSlotsBookedCount` kẹp giá trị trong `[0, capacity]` nên hủy/từ chối nhiều lần không bao giờ làm âm hoặc lệch số lượng. Khi đổi lịch (`RESCHEDULED`), hệ thống kiểm tra xung đột và sức chứa slot đích trước khi chuyển slot nguyên tử.

## Phân quyền
- Chủ nhà / quản trị viên chỉ thao tác lịch thuộc tổ chức của mình (`hasPermission('booking:manage') && canAccessOrganization(...)`).
- Khách đặt lịch (`seekerUserId` hoặc trùng SĐT) chỉ được `CANCELLED` hoặc `RESCHEDULED` lịch của chính mình.
