# NESTRA — Smart Rental & Living Platform (v1.3.0)

**Tổ ấm thông minh. Cuộc sống tốt hơn.** · *Smarter Homes. Better Living.*

NESTRA là nền tảng tìm thuê, vận hành nhà ở cho thuê, quản lý chủ sở hữu (Property Owner), đơn vị vận hành (Rental Operator), hợp đồng thuê đầu vào (Master Lease), môi giới & hoa hồng (Broker & Commission Engine) và tài chính/công nợ phải trả (Accounts Payable / Cash Flow / CAPEX) chạy hoàn toàn ở **Chế độ Demo cục bộ (FUNCTIONAL DEMO)** — không yêu cầu API key trả phí, backend thật hay phần cứng IoT.

## Chạy nhanh

```bash
npm install
npm run dev      # Chạy ứng dụng trên cổng 3000
npm run lint     # Kiểm tra TypeScript (tsc --noEmit)
npm run build    # Build production với code splitting (Vite 8)
npm test         # Chạy toàn bộ 91 bài kiểm tra nghiệp vụ (45 cũ + 46 mới V1.3)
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
