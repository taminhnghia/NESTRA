# External Services & Integration Adapters — NESTRA V1.3.0

Toàn bộ dịch vụ bên ngoài được tách qua adapter trong `src/services/futureAdapters.ts` và `src/repositories/productionRepository.ts`. **Không có dịch vụ trả phí hoặc phần cứng thật nào đang kết nối.**

| Service Key | Trạng thái | Ghi chú |
|---|---|---|
| `NEXO_ERP` | `configured: false` | Chờ API spec & server credentials |
| `VINAOFFICE_AI` | `configured: false` | Chờ gateway nội bộ |
| `N8N` | `configured: false` | Chờ webhook URL server-side |
| `GEMINI_AI` | `configured: false` | Đang dùng rule-based local (`operatorAIService.ts`, `aiMatchingService.ts`) |
| `PAYMENT_GATEWAY` | `configured: false` | Chỉ mô phỏng ghi nhận thu/chi |
| `BANK_RECONCILIATION` | `configured: false` | Chờ bank feed production |
| Smart Lock / Camera / Parking / IoT Meter | `configured: false` | Khung chờ V1.5 (`futureArchitecture.ts`) |
| NESTRA Mart / Container Ledger | `ARCHITECTURE_ONLY` | Khung chờ V1.6 (`futureArchitecture.ts`) |
