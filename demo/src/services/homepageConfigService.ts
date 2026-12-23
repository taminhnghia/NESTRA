import type { AvailabilityPolicy, BookingPolicy, HomepageSectionConfig, SeoConfig, UserCostProfile } from '../types/domain';
import { DEFAULT_USER_COST_PROFILE } from './costCalculatorService';

export const DEFAULT_HOMEPAGE_CONFIG: HomepageSectionConfig[] = [
  { id: 'hp-1', key: 'categories', title: 'Loại hình chỗ ở', description: 'Chọn nhanh theo nhu cầu sinh sống của bạn.', enabled: true, order: 1, limit: 4 },
  { id: 'hp-2', key: 'recently_confirmed', title: 'Phòng mới xác nhận còn trống', description: 'Chủ nhà đã xác nhận tình trạng trống trong 72 giờ gần nhất.', enabled: true, order: 2, limit: 6 },
  { id: 'hp-3', key: 'recommended', title: 'Gợi ý phù hợp hôm nay', description: 'Tổng hợp tin nổi bật kèm ước tính tổng chi phí minh bạch.', enabled: true, order: 3, limit: 6 },
  { id: 'hp-4', key: 'verified', title: 'Phòng đã xác thực NESTRA Verify', description: 'Tin đăng có hồ sơ kiểm duyệt thông tin và chi phí điện nước rõ ràng.', enabled: true, order: 4, limit: 6 },
  { id: 'hp-5', key: 'map_discovery', title: 'Khám phá trên bản đồ thông minh', description: 'Xem giá thuê trực quan theo khu vực, tìm trong vùng đang xem và quanh trường đại học.', enabled: true, order: 5, limit: 1 },
  { id: 'hp-6', key: 'featured_cities', title: 'Thành phố nổi bật', description: 'Các khu vực có dữ liệu nhà cho thuê đang hoạt động trên NESTRA.', enabled: true, order: 6, limit: 4 },
  { id: 'hp-7', key: 'collections', title: 'Bộ sưu tập theo nhu cầu', description: 'Tự động cập nhật khi giá thuê hoặc trạng thái phòng thay đổi.', enabled: true, order: 7, limit: 8 },
  { id: 'hp-8', key: 'near_universities', title: 'Tìm phòng gần trường đại học', description: 'Hỗ trợ nhiều cơ sở UEH, HUTECH, Văn Lang, Bách khoa, TDTU, IUH, UEL, FPT.', enabled: true, order: 8, limit: 8 },
  { id: 'hp-9', key: 'near_industrial', title: 'Gần khu công nghiệp & công nghệ cao', description: 'Thuận tiện cho kỹ sư, chuyên viên và nhân sự đi làm.', enabled: true, order: 9, limit: 4 },
  { id: 'hp-10', key: 'near_metro', title: 'Gần tuyến Metro số 1', description: 'Tiết kiệm thời gian di chuyển quanh các ga Metro.', enabled: true, order: 10, limit: 4 },
  { id: 'hp-11', key: 'video_discovery', title: 'Video review thực tế (NESTRA Reels)', description: 'Quan sát kỹ không gian phòng trước khi đặt lịch đi xem.', enabled: true, order: 11, limit: 3 },
  { id: 'hp-12', key: 'roommates', title: 'Tìm bạn ở ghép & Ký túc xá', description: 'Tối ưu ngân sách hàng tháng cho sinh viên và người đi làm trẻ.', enabled: true, order: 12, limit: 3 },
  { id: 'hp-17', key: 'pet_friendly', title: 'Phòng cho phép nuôi thú cưng', description: 'Các nơi ở thân thiện với thú cưng đang mở cho thuê.', enabled: true, order: 13, limit: 3 },
  { id: 'hp-18', key: 'furnished_apartments', title: 'Căn hộ đầy đủ nội thất', description: 'Studio, căn hộ mini và chung cư sẵn sàng dọn vào ở.', enabled: true, order: 14, limit: 3 },
  { id: 'hp-19', key: 'budget_friendly', title: 'Phòng phù hợp ngân sách', description: 'Các lựa chọn có giá thuê dễ tiếp cận từ dữ liệu thực tế hiện có.', enabled: true, order: 15, limit: 3 },
  { id: 'hp-20', key: 'near_workplaces', title: 'Gần nơi làm việc & trung tâm', description: 'Thuận tiện di chuyển tới văn phòng, khu công nghiệp và khu công nghệ cao.', enabled: true, order: 16, limit: 6 },
  { id: 'hp-21', key: 'rental_requests', title: 'Nhu cầu thuê mới nhất', description: 'Người tìm thuê đăng nhu cầu để chủ nhà/môi giới đề xuất phòng phù hợp.', enabled: true, order: 17, limit: 3 },
  { id: 'hp-22', key: 'living_services', title: 'Dịch vụ đời sống NESTRA', description: 'Chuyển nhà, vệ sinh, sửa chữa, internet và tiện ích cư dân.', enabled: true, order: 18, limit: 6 },
  { id: 'hp-13', key: 'price_insights', title: 'Góc nhìn mặt bằng giá từ dữ liệu hiện có', description: 'Thống kê tính trực tiếp từ các phòng đang mở trên NESTRA (chế độ Demo).', enabled: true, order: 19, limit: 6 },
  { id: 'hp-14', key: 'host_promo', title: 'Quản lý nhà trọ & căn hộ với NESTRA Host', description: 'Đồng bộ phòng trống, hợp đồng, hóa đơn, sổ quỹ thanh toán và yêu cầu bảo trì trên một nền tảng.', enabled: true, order: 20, limit: 1 },
  { id: 'hp-15', key: 'guides', title: 'Cẩm nang thuê trọ thông minh', description: 'Kinh nghiệm kiểm tra phòng, ký hợp đồng và tính đúng chi phí ẩn.', enabled: true, order: 21, limit: 3 },
  { id: 'hp-16', key: 'faq', title: 'Câu hỏi thường gặp', description: 'Giải đáp nhanh về cách hoạt động của NESTRA.', enabled: true, order: 22, limit: 5 },
];

export const DEFAULT_BOOKING_POLICY: BookingPolicy = {
  allowPreviewOccupied: false,
  allowBackupReserved: false,
  minLeadMinutes: 0,
  maxAdvanceDays: 30,
  defaultSlotCapacity: 2,
};

export const DEFAULT_AVAILABILITY_POLICY: AvailabilityPolicy = {
  freshnessWindowHours: 72,
  staleHideHours: 168,
};

export const DEFAULT_COST_DEFAULTS: UserCostProfile = { ...DEFAULT_USER_COST_PROFILE };

export const DEFAULT_SEO_CONFIG: SeoConfig = {
  siteTitleTemplate: '%s | NESTRA',
  defaultDescription:
    'Khám phá phòng trọ, căn hộ mini, studio và nhà nguyên căn minh bạch chi phí thực tế trên NESTRA.',
  canonicalBaseUrl: 'https://nestra.asia',
  allowIndexing: false,
};
