export type GuideAudience = 'tenant' | 'landlord' | 'faq';

export interface GuideStep {
  title: string;
  detail: string;
}

export interface GuideTopic {
  id: string;
  audience: 'tenant' | 'landlord';
  shortLabel: string;
  title: string;
  summary: string;
  readTime: string;
  steps: GuideStep[];
  tips: string[];
  actionLabel?: string;
  actionType?: 'home-search' | 'auto-finder' | 'video-review' | 'post-listing' | 'my-listings';
}

export interface FaqItem {
  id: string;
  category: 'Người thuê' | 'Chủ trọ' | 'An toàn';
  question: string;
  answer: string;
}

export const GUIDE_TOPICS: GuideTopic[] = [
  {
    id: 'tim-kiem-thong-minh',
    audience: 'tenant',
    shortLabel: 'Tìm kiếm & lọc phòng',
    title: 'Cách tìm kiếm và lọc phòng trọ thông minh',
    summary:
      'Khoanh vùng nhanh phòng trọ, căn hộ mini, nhà nguyên căn hoặc ở ghép đúng khu vực và ngân sách chỉ trong vài thao tác.',
    readTime: '3 phút đọc',
    steps: [
      {
        title: 'Bước 1: Chọn loại hình chỗ ở',
        detail:
          'Ngay trên thanh tìm kiếm trang chủ, chọn tab phù hợp như Phòng trọ, Nhà nguyên căn, Căn hộ hoặc Ở ghép / KTX để thu hẹp danh sách.',
      },
      {
        title: 'Bước 2: Lọc theo khu vực và khoảng giá',
        detail:
          'Nhập tên đường, phường hoặc trường đại học gần nơi bạn học tập/làm việc. Sau đó chọn Tỉnh/Thành phố, Quận/Huyện và mức giá thuê hàng tháng mong muốn.',
      },
      {
        title: 'Bước 3: Kết hợp bộ lọc nâng cao & lưu tin',
        detail:
          'Mở mục "Bộ lọc" để chọn diện tích tối thiểu, tiện ích bắt buộc (gác lửng, điều hòa, giờ giấc tự do, không chung chủ) hoặc chỉ xem tin Đã xác thực. Nhấn biểu tượng trái tim để lưu phòng so sánh sau.',
      },
    ],
    tips: [
      'Ưu tiên lọc theo diện tích tối thiểu 20–25 m² nếu ở 2 người để đảm bảo thông thoáng.',
      'Sắp xếp theo "Giá thấp đến cao" hoặc "Mới nhất" để không bỏ lỡ phòng vừa đăng.',
      'Dùng nút "Đã lưu" để xem lại toàn bộ phòng yêu thích và đối chiếu giá điện nước.',
    ],
    actionLabel: 'Đi tới bộ lọc phòng trọ',
    actionType: 'home-search',
  },
  {
    id: 'tim-tro-tu-dong',
    audience: 'tenant',
    shortLabel: 'Tìm trọ tự động',
    title: 'Hướng dẫn sử dụng tính năng Tìm trọ tự động',
    summary:
      'Không cần lướt hàng chục hội nhóm mỗi ngày. Chỉ cần thiết lập tiêu chí một lần để hệ thống tự động theo dõi và lọc phòng phù hợp.',
    readTime: '2 phút đọc',
    steps: [
      {
        title: 'Bước 1: Mở khu vực Tìm trọ tự động',
        detail:
          'Từ thanh menu trên cùng hoặc cuộn xuống cuối trang chủ, chọn mục "Tìm tự động" để mở biểu mẫu thiết lập tiêu chí cá nhân.',
      },
      {
        title: 'Bước 2: Điền nhu cầu thuê thực tế',
        detail:
          'Chọn thành phố, quận/huyện, loại hình, ngân sách tối đa (triệu đồng/tháng), diện tích tối thiểu và ngày dự kiến chuyển vào.',
      },
      {
        title: 'Bước 3: Nhấn kích hoạt và theo dõi danh sách khớp',
        detail:
          'Nhập số điện thoại Zalo hoặc email nhận tin rồi nhấn "Kích hoạt tìm tự động". Hệ thống lập tức lưu bộ lọc và hiển thị số lượng phòng đang khớp để bạn xem ngay.',
      },
    ],
    tips: [
      'Bạn có thể tạo nhiều tiêu chí khác nhau (ví dụ: 1 tiêu chí cho Bình Thạnh, 1 tiêu chí cho Quận 10).',
      'Nhấn "Xem N phòng" ở từng tiêu chí để áp dụng ngay bộ lọc lên danh sách tin đăng.',
      'Khi đã tìm được phòng ưng ý, bạn có thể tạm dừng hoặc xóa tiêu chí bất kỳ lúc nào.',
    ],
    actionLabel: 'Thiết lập tìm trọ tự động',
    actionType: 'auto-finder',
  },
  {
    id: 'video-review-dat-lich',
    audience: 'tenant',
    shortLabel: 'Video review & đặt lịch',
    title: 'Xem Video Review thực tế và đặt lịch hẹn xem phòng',
    summary:
      'Tiết kiệm thời gian di chuyển bằng cách kiểm tra trước lối vào, ánh sáng và nội thất qua video, sau đó hẹn lịch xem trực tiếp với chủ nhà.',
    readTime: '3 phút đọc',
    steps: [
      {
        title: 'Bước 1: Chọn tin có nhãn Video review',
        detail:
          'Các phòng có quay thực tế sẽ hiển thị thời lượng ở góc trái ảnh bìa hoặc nằm trong mục "Video review thực tế" trên trang chủ.',
      },
      {
        title: 'Bước 2: Chuyển giữa các phân đoạn phòng',
        detail:
          'Trong cửa sổ chi tiết phòng, chuyển sang tab "Video review" để xem từng phần theo mốc thời gian: lối vào & bãi xe, bếp & tầng trệt, gác lửng/phòng ngủ và ban công.',
      },
      {
        title: 'Bước 3: Liên hệ chủ nhà hoặc đặt lịch hẹn',
        detail:
          'Nhấn "Hiện số" để gọi trực tiếp cho chủ nhà hoặc nhấn "Đặt lịch xem phòng", chọn ngày và khung giờ phù hợp để xác nhận lịch hẹn.',
      },
    ],
    tips: [
      'Nên đặt lịch xem phòng vào ban ngày để kiểm tra chính xác ánh sáng tự nhiên và độ ồn xung quanh.',
      'Đọc kỹ bảng chi phí điện, nước, internet và phí gửi xe ngay dưới mô tả trước khi đi xem.',
      'Chia sẻ đường dẫn phòng cho người thân hoặc bạn cùng phòng trước khi đến địa chỉ.',
    ],
    actionLabel: 'Xem danh sách Video review',
    actionType: 'video-review',
  },
  {
    id: 'an-toan-dat-coc',
    audience: 'tenant',
    shortLabel: 'Tránh lừa đảo đặt cọc',
    title: 'Kinh nghiệm xem phòng an toàn và phòng tránh lừa đảo',
    summary:
      'Những nguyên tắc cốt lõi giúp sinh viên và người đi làm tránh gặp tin ảo, phí ẩn hoặc mất tiền cọc giữ phòng.',
    readTime: '4 phút đọc',
    steps: [
      {
        title: 'Bước 1: Cảnh giác mức giá rẻ bất thường',
        detail:
          'So sánh giá thuê với các phòng tương tự cùng quận. Tin đăng có nội thất đẹp nhưng giá thấp hơn 30–40% mặt bằng và hối thúc chuyển cọc sớm thường là dấu hiệu rủi ro.',
      },
      {
        title: 'Bước 2: Kiểm tra trực tiếp trước khi giao tiền',
        detail:
          'Tuyệt đối không chuyển khoản giữ chỗ qua tin nhắn khi chưa trực tiếp xem phòng và xác minh người cho thuê là chủ nhà hoặc đơn vị quản lý hợp pháp.',
      },
      {
        title: 'Bước 3: Chụp hiện trạng & đọc kỹ hợp đồng',
        detail:
          'Khi nhận phòng, chụp ảnh đồng hồ điện nước, tường, sàn và các thiết bị bàn giao. Kiểm tra kỹ thời hạn báo trước khi trả phòng và điều kiện hoàn cọc.',
      },
    ],
    tips: [
      'Đi xem phòng cùng bạn bè vào khung giờ hành chính nếu có thể.',
      'Kiểm tra lối thoát hiểm, bình chữa cháy, khóa cổng và camera an ninh hành lang.',
      'Giữ lại biên nhận hoặc lịch sử chuyển khoản có ghi rõ nội dung tiền cọc thuê phòng.',
    ],
  },
  {
    id: 'huong-dan-dang-tin',
    audience: 'landlord',
    shortLabel: 'Tạo tin đăng chuẩn',
    title: 'Hướng dẫn chủ trọ đăng tin cho thuê thu hút khách thực',
    summary:
      'Cách trình bày tiêu đề, hình ảnh và bảng chi phí minh bạch để phòng trống của bạn nhanh chóng tiếp cận đúng người thuê.',
    readTime: '3 phút đọc',
    steps: [
      {
        title: 'Bước 1: Mở biểu mẫu đăng tin',
        detail:
          'Nhấn nút màu cam "Đăng tin" ở góc phải thanh điều hướng trên cùng hoặc mục "Đăng tin miễn phí" dành cho chủ trọ.',
      },
      {
        title: 'Bước 2: Nhập đầy đủ thông tin & chi phí minh bạch',
        detail:
          'Điền tiêu đề rõ ràng (loại phòng + điểm nổi bật + khu vực), chọn đúng thành phố/quận, nhập giá thuê, tiền cọc, diện tích, giá điện và giá nước.',
      },
      {
        title: 'Bước 3: Chọn tiện ích và xuất bản tin',
        detail:
          'Đánh dấu đầy đủ tiện ích thực tế (điều hòa, gác lửng, thang máy, ban công, giờ giấc tự do...), thêm số điện thoại liên hệ và nhấn "Đăng tin ngay".',
      },
    ],
    tips: [
      'Tiêu đề hiệu quả thường nêu rõ lợi thế vị trí, ví dụ: "gần ĐH Bách Khoa" hoặc "ban công thoáng gần biển".',
      'Ghi rõ phí điện, nước, wifi và giữ xe giúp giảm các cuộc gọi hỏi trùng lặp.',
      'Nêu rõ số người ở tối đa và quy định giờ giấc ngay trong phần mô tả.',
    ],
    actionLabel: 'Đăng tin miễn phí ngay',
    actionType: 'post-listing',
  },
  {
    id: 'quan-ly-tin-dang',
    audience: 'landlord',
    shortLabel: 'Quản lý tin đã đăng',
    title: 'Cách theo dõi và gỡ tin khi đã cho thuê xong',
    summary:
      'Giữ danh sách tin đăng luôn chính xác giúp nâng cao uy tín của chủ nhà và tránh làm phiền khi phòng đã có người ở.',
    readTime: '2 phút đọc',
    steps: [
      {
        title: 'Bước 1: Truy cập mục Tin đã đăng của bạn',
        detail:
          'Tại khu vực dành cho chủ trọ trên trang chủ, nhấn nút "Tin đã đăng" để lọc riêng toàn bộ bài viết bạn đã tạo.',
      },
      {
        title: 'Bước 2: Kiểm tra nội dung hiển thị',
        detail:
          'Nhấn vào thẻ phòng để kiểm tra lại mức giá, tiền cọc, số điện thoại liên hệ và danh sách tiện ích đã chính xác chưa.',
      },
      {
        title: 'Bước 3: Xóa tin khi đã kín phòng',
        detail:
          'Trong cửa sổ chi tiết tin đăng của bạn, nhấn nút "Xóa tin" ở thanh trên cùng để gỡ bài ngay khỏi hệ thống tìm kiếm.',
      },
    ],
    tips: [
      'Nên gỡ hoặc cập nhật ngay khi vừa ký hợp đồng để giữ trải nghiệm tốt cho người tìm trọ.',
      'Phản hồi nhanh các lịch hẹn xem phòng giúp tăng tỷ lệ chốt khách trong 24 giờ đầu.',
    ],
    actionLabel: 'Xem tin đã đăng của tôi',
    actionType: 'my-listings',
  },
  {
    id: 'xac-thuc-verify',
    audience: 'landlord',
    shortLabel: 'Xác thực NESTRA Verify',
    title: 'Quy trình xác thực tin đăng NESTRA Verify',
    summary:
      'Tin đăng được xác thực thực tế giúp tăng đáng kể mức độ tin cậy, ưu tiên hiển thị trong bộ lọc và giảm thời gian giải thích với khách thuê.',
    readTime: '3 phút đọc',
    steps: [
      {
        title: 'Bước 1: Gửi thông tin nhà trọ chính chủ',
        detail:
          'Cung cấp địa chỉ cụ thể, số lượng phòng trống, bảng giá dịch vụ và thông tin liên hệ của chủ nhà hoặc người quản lý được ủy quyền.',
      },
      {
        title: 'Bước 2: Kiểm tra thực tế & quay Video Review',
        detail:
          'Nhân sự xác thực đối chiếu hiện trạng phòng, lối đi chung, điều kiện an ninh PCCC và ghi lại video tham quan thực tế từng không gian.',
      },
      {
        title: 'Bước 3: Cấp nhãn Đã xác thực',
        detail:
          'Sau khi hoàn tất kiểm duyệt, tin đăng được gắn nhãn "Đã xác thực" và xuất hiện khi người thuê bật bộ lọc ưu tiên tin chính chủ.',
      },
    ],
    tips: [
      'Dọn dẹp gọn gàng và bật đủ đèn trước khi quay video review để hình ảnh phòng sáng đẹp nhất.',
      'Đảm bảo bảng giá cung cấp trùng khớp 100% với hợp đồng thuê thực tế.',
    ],
  },
  {
    id: 'hop-dong-chi-phi',
    audience: 'landlord',
    shortLabel: 'Chuẩn hóa hợp đồng & phí',
    title: 'Chuẩn hóa bảng chi phí và hợp đồng cho thuê minh bạch',
    summary:
      'Sự rõ ràng ngay từ đầu về tiền cọc, điện nước và quy định sinh hoạt giúp hạn chế tranh chấp và giữ khách thuê ở lâu dài.',
    readTime: '3 phút đọc',
    steps: [
      {
        title: 'Bước 1: Tách rõ từng khoản phí cố định và theo chỉ số',
        detail:
          'Liệt kê riêng giá thuê phòng, đơn giá điện (đ/kWh), nước (đ/người hoặc đ/m³), internet và phí giữ xe thay vì ghi chung "giá thỏa thuận".',
      },
      {
        title: 'Bước 2: Quy định rõ điều khoản đặt cọc và báo trước',
        detail:
          'Ghi rõ thời gian báo trước (thường là 30 ngày) khi một trong hai bên muốn chấm dứt hợp đồng và các trường hợp được hoàn trả đủ tiền cọc.',
      },
      {
        title: 'Bước 3: Lập biên bản bàn giao thiết bị',
        detail:
          'Ghi nhận tình trạng điều hòa, máy nước nóng, khóa cửa, tủ lạnh và chỉ số công tơ điện nước ngày nhận phòng với chữ ký của hai bên.',
      },
    ],
    tips: [
      'Nhắc lịch thanh toán trước 2–3 ngày kèm ảnh chụp đồng hồ điện nước giúp khách thuê chủ động và tin tưởng.',
      'Cung cấp số điện thoại hỗ trợ sự cố kỹ thuật (điện, nước, khóa cửa) trong biên bản bàn giao.',
    ],
  },
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-1',
    category: 'Người thuê',
    question: 'Tôi có mất phí khi tìm phòng hoặc đặt lịch xem phòng trên NESTRA không?',
    answer:
      'Hoàn toàn miễn phí. Bạn có thể tìm kiếm, lọc nâng cao, xem video review, lưu tin yêu thích, kích hoạt Tìm trọ tự động và đặt lịch hẹn xem phòng trực tiếp với chủ nhà mà không tốn bất kỳ chi phí nào.',
  },
  {
    id: 'faq-2',
    category: 'Người thuê',
    question: 'Làm sao để xem lại các phòng tôi đã nhấn trái tim yêu thích?',
    answer:
      'Tại đầu khu vực "Tin cho thuê mới nhất" trên trang chủ, bạn chỉ cần nhấn vào nút "Đã lưu". Toàn bộ các phòng bạn đánh dấu sẽ hiển thị tập trung để dễ so sánh giá, diện tích và vị trí.',
  },
  {
    id: 'faq-3',
    category: 'Người thuê',
    question: 'Tính năng Tìm trọ tự động hoạt động như thế nào?',
    answer:
      'Bạn thiết lập khu vực, loại hình, ngân sách tối đa và diện tích mong muốn. Hệ thống sẽ lưu bộ lọc đó, hiển thị ngay số lượng phòng đang khớp để bạn xem nhanh và cho phép bạn bật/tắt hoặc xóa tiêu chí bất cứ lúc nào.',
  },
  {
    id: 'faq-4',
    category: 'Chủ trọ',
    question: 'Chủ trọ đăng tin xong bao lâu thì hiển thị trên trang chủ?',
    answer:
      'Tin đăng mới sẽ xuất hiện ngay lập tức ở đầu danh sách tìm kiếm để khách thuê có thể tiếp cận và liên hệ. Bạn có thể kiểm tra lại hoặc xóa tin khi phòng đã cho thuê tại mục "Tin đã đăng".',
  },
  {
    id: 'faq-5',
    category: 'Chủ trọ',
    question: 'Nên chuẩn bị những thông tin gì trước khi đăng tin cho thuê?',
    answer:
      'Bạn nên chuẩn bị tiêu đề rõ ràng, địa chỉ cụ thể, mức giá thuê, tiền cọc, diện tích phòng, số người ở tối đa, giá điện/nước/internet, danh sách tiện ích đi kèm và số điện thoại liên hệ chính xác.',
  },
  {
    id: 'faq-6',
    category: 'An toàn',
    question: 'Có nên chuyển tiền đặt cọc giữ phòng trước khi đến xem thực tế không?',
    answer:
      'Không. Để đảm bảo an toàn, bạn tuyệt đối không chuyển khoản đặt cọc qua tin nhắn khi chưa trực tiếp xem phòng và kiểm tra đúng chủ nhà hoặc giấy ủy quyền quản lý hợp pháp.',
  },
];
