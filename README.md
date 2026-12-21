# NESTRA — Connected Rental Marketplace (v1.6.0)

**Tổ ấm thông minh. Cuộc sống tốt hơn.** · *Smarter Homes. Better Living.*

NESTRA là nền tảng tìm thuê và kết nối giao dịch nhà ở (**Connected Rental Marketplace & Multi-User Foundation**). Phiên bản V1.6.0 khắc phục các lỗi nghiệp vụ P0 từ V1.5, kết nối toàn bộ hành trình thuê nhà từ `PropertyDetailPage` (12 CTA), hoàn thiện trang công khai **Chủ nhà (`/chu-nha/:slug`)**, **Tòa nhà (`/toa-nha/:slug`)**, **Môi giới (`/moi-gioi/:slug`)**, tài khoản đa vai trò (`activeWorkspace`) và nền tảng tách chế độ **`DEMO_LOCAL` | `CONNECTED`**.

## Chạy nhanh

```bash
npm install
npm run dev      # Chạy server Express + Vite trên cổng 3000
npm run lint     # Kiểm tra TypeScript (tsc --noEmit)
npm run build    # Build production với code splitting (Vite 8)
npm test         # Chạy toàn bộ 153 bài kiểm tra nghiệp vụ (V1.1–V1.6)
```

## Chế độ dữ liệu (`DATA_MODE`)

- **`DEMO_LOCAL` (mặc định)**: Chạy độc lập hoàn toàn trong trình duyệt (IndexedDB/localStorage), không bắt buộc API key trả phí hay database để trải nghiệm, tương thích Vercel.
- **`CONNECTED`**: Dùng API server-side (`/api/*`) + PostgreSQL/Drizzle/RLS + Firebase Auth JWT. Ở chế độ `CONNECTED`, NESTRA **không bao giờ** tự động fallback về dữ liệu mẫu hoặc tài khoản demo nếu thiếu cấu hình (API `/api/viewings` trả `503 SERVICE_NOT_CONFIGURED`).

## Các tuyến đường chính (Routes)

- `/` — Marketplace tìm phòng công khai, `/tim-kiem`, `/ban-do` (NESTRA Maps), `/tim-bang-ai` (NESTRA AI)
- `/phong/:slug` — Transaction Hub 12 CTA gắn chặt `roomId` / `bedId` + **Listing Quality Score (100 điểm)**
- `/chu-nha/:slug` — Owner Storefront công khai 7 tab + Follow + Nhắn tin
- `/toa-nha/:slug` — Building → Floor → Room → Bed matrix + 3 chế độ xem + so sánh trong tòa nhà
- `/moi-gioi/:slug` — Broker Profile công khai (chỉ hiển thị tin đang có hiệu lực ủy quyền, không lộ hoa hồng nội bộ)
- `/hanh-trinh-thue` — Hành trình 6 bước + **Pipeline giao dịch kết nối 12 trạng thái** (`isLegalContractCreated: false`)
- `/hanh-trinh-xem-phong` — Unified Tour Planner (đã gộp `/lich-xem/ke-hoach`, giữ alias tương thích ngược)
- `/tin-nhan`, `/de-nghi-gia`, `/ho-so-thue`, `/chuyen-nha`, `/thong-bao` (14 nhóm, lưu trữ, tùy chọn kênh trung thực)
- `/host`, `/host/executive`, `/owner/dashboard`, `/broker/dashboard`, `/tenant`, `/admin` (có bảng **System Runtime Status**)

## Tài liệu V1.6

- `CHANGELOG.md` — Chi tiết thay đổi V1.1 → V1.6.0
- `docs/DATABASE_SETUP.md` — Hướng dẫn thiết lập PostgreSQL + Drizzle + RLS
- `docs/AUTH_SETUP.md` — Hướng dẫn Firebase Auth JWT & Universal Workspace
- `docs/DEMO_SCENARIOS.md` — Kịch bản trải nghiệm nhanh V1.6
- `docs/VERCEL_DEPLOYMENT.md` — Hướng dẫn deploy Vercel (không tự động publish)
- `docs/PRODUCTION_CHECKLIST.md` — Checklist kiểm tra trước khi go-live
- `docs/NESTRA_PRO_INTEGRATION.md` — Ranh giới tách biệt với NESTRA Pro

## Lưu ý trung thực

- **Chế độ DEMO_LOCAL** chỉ gửi thông báo trong ứng dụng (in-app); Email, SMS và Zalo đều tắt (`false`).
- **TERMS_AGREED** trong Pipeline chỉ ghi nhận điều khoản dự kiến — **không tạo hợp đồng pháp lý**.
- **Listing Quality Score (100 điểm)** chỉ phản ánh độ đầy đủ thông tin tin đăng (`isIdentityVerification: false`), không thay thế xác minh danh tính.
- NESTRA Marketplace độc lập hoàn toàn với NESTRA Pro (`DECOUPLED_INTERFACE_ONLY`).
