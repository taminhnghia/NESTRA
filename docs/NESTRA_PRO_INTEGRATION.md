# Ranh giới tích hợp NESTRA Marketplace ↔ NESTRA Pro (V1.6.0)

- **NESTRA** là nền tảng Public Rental Marketplace & Living Platform.
- **NESTRA Pro** là hệ thống quản trị vận hành tòa nhà/tài sản chuyên nghiệp độc lập.
- Hai hệ thống **không phụ thuộc bắt buộc** vào nhau. Mọi trao đổi trong tương lai (đồng bộ phòng trống, trạng thái tin đăng, lịch xem) chỉ đi qua hợp đồng tích hợp (`src/services/nestraProSyncService.ts`).
- Ở V1.6.0, trạng thái trong `SystemRuntimeStatus` và `/api/system/status` luôn báo trung thực **`DECOUPLED_INTERFACE_ONLY`** (`isConnected: false`).
- V1.6.0 không mở rộng thêm module ERP, kế toán, IoT hoặc khóa thông minh.
