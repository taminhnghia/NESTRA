# NESTRA — Smart Rental Marketplace (v1.4.0)

**Tổ ấm thông minh. Cuộc sống tốt hơn.** · *Smarter Homes. Better Living.*

NESTRA là nền tảng tìm thuê thông minh (**Smart Rental Marketplace**), kết nối người tìm thuê, chủ nhà, môi giới và dịch vụ đời sống tại TP. HCM, Hà Nội, Đà Nẵng, Cần Thơ, Hải Phòng và Huế. Chế độ **Functional Demo** chạy độc lập hoàn toàn — không bắt buộc API key trả phí hay database để trải nghiệm, tương thích Vercel, và tách biệt rõ ranh giới với NESTRA Pro ERP.

## Chạy nhanh

```bash
npm install
npm run dev      # Chạy ứng dụng trên cổng 3000
npm run lint     # Kiểm tra TypeScript (tsc --noEmit)
npm run build    # Build production với code splitting (Vite 8)
npm test         # Chạy toàn bộ 103 bài kiểm tra nghiệp vụ (V1.1–V1.4)
```

## Các cổng chính (Portals)

- `/` — Marketplace tìm phòng công khai, `/ban-do` (NESTRA Maps), `/tim-bang-ai` (NESTRA AI), `/huong-dan`
- `/host` — Bảng điều hành chủ nhà & vận hành phòng
- `/host/executive` — **Operator ERP Workbench V1.3** (Chủ sở hữu, Master Lease, Môi giới & Hoa hồng, Công nợ phải trả, Dòng tiền, CAPEX, 26 Báo cáo R01–R26, Operator AI)
- `/owner/dashboard` — **Owner Portal V1.3** (tách biệt quyền riêng tư, không lộ biên lợi nhuận/PII khách thuê ở mô hình thuê cố định)
- `/broker/dashboard` — **Broker Portal V1.3** (giỏ hàng theo phân công, link giới thiệu, bảo vệ khách hàng trùng số, hoa hồng)
- `/tenant` — Cổng cư dân (đã vá triệt để cô lập dữ liệu P0.01)
- `/admin` — Quản trị hệ thống

## Tài liệu V1.3

Xem thư mục `docs/`, đặc biệt `docs/V1.3_OVERVIEW.md`, `docs/MASTER_MODULE_STATUS.md`, `docs/TEST_RESULTS_V1.3.md`, `docs/MIGRATION_V1.3.md`, và `docs/PERMISSION_MATRIX.md`.

## Lưu ý trung thực

- Lưu trữ cục bộ bằng **IndexedDB / local state** trong trình duyệt.
- Các dịch vụ bên ngoài (Supabase, Gemini API, Payment Gateway, eSign, Smart Lock, Camera, Parking, IoT Meter, NESTRA Mart) đều ở trạng thái **ARCHITECTURE_ONLY (`configured: false`)** — chưa kết nối production.
