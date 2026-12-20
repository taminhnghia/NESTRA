# AI Matching V2 (`src/services/aiMatchingService.ts`)

## Chế độ hoạt động trong V1.2 (Demo Local)
Sử dụng parser tiếng Việt rule-based chạy trực tiếp trên trình duyệt — **không gọi LLM bên ngoài và không lộ API key ở frontend**. Giao diện `AIProvider` đã sẵn sàng để thay bằng server-side Gemini adapter khi lên production.

## Phân tích câu lệnh tự nhiên (`parseSmartPreferenceQuery`)
- Nhận diện thành phố (`TP. Hồ Chí Minh`, `Hà Nội`, `Đà Nẵng`, `Thừa Thiên Huế`).
- Nhận diện loại phòng (`phong-tro`, `can-ho`, `nha-nguyen-can`, `o-ghep`).
- Nhận diện địa điểm/trường học từ `DEFAULT_LANDMARKS` (bao gồm từ viết tắt `UEH`).
- Nhận diện số người (`2 người`, `hai người`...), tiện ích bắt buộc/tùy chọn (`máy lạnh`, `gác lửng`, `ban công`, `thang máy`, `full nội thất`, `máy giặt`, `wifi`).
- Nhận diện ngân sách (trên chuỗi đã bỏ dấu `norm` — đã sửa lỗi so khớp `dưới 4 triệu` trong V1.2) và phân biệt giá thuê gốc (`maxRent`) với tổng chi phí (`maxTotalMonthlyCost`).
- Nhận diện điều kiện sống: giờ tự do, không chung chủ, nuôi thú cưng, cửa sổ, chỗ để xe, nấu ăn, sạc xe điện.

## Cơ chế chấm điểm 7 trọng số (`evaluateAIMatchingV2`)
Mặc định (người dùng tùy chỉnh trực tiếp trên `/ai-match`):
- Ngân sách (`budget`): 25%
- Vị trí (`location`): 20%
- Tiện ích (`amenities`): 15%
- Mức độ xác thực (`verification`): 15%
- Điều kiện sống (`livingConditions`): 10%
- Khu vực xung quanh (`neighborhood`): 10%
- Đánh giá xác thực (`verifiedReviews`): 5%

## Ràng buộc cứng & Độ tin cậy dữ liệu
- **Loại bỏ tuyệt đối** phòng đang ở (`OCCUPIED`), bảo trì (`MAINTENANCE`), ngừng hoạt động (`INACTIVE`), hoặc quá hạn xác nhận (>7 ngày).
- Tính `dataCompleteness` (0–100%) phản ánh tỷ lệ trường dữ liệu có thật tham gia chấm điểm; tách rõ `exactMatches`, `nearMatches`, `matchedReasons`, `mismatchedReasons` và `itemsToConfirm`.
