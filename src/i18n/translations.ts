export type AppLang = 'vi' | 'en';

export interface Translations {
  // Common
  loadingPortal: string;
  loadingMap: string;
  backHome: string;
  reset: string;
  clearFilters: string;
  // Header & Nav
  navFind: string;
  navMap: string;
  navVideo: string;
  navRoommate: string;
  navGuide: string;
  navHost: string;
  navOwner: string;
  navBroker: string;
  navTenant: string;
  navBookings: string;
  navTourPlanner: string;
  navAdmin: string;
  navSaved: string;
  navAccount: string;
  navExplore: string;
  ctaPostListing: string;
  menuOpen: string;
  menuClose: string;
  // Hero Search
  heroHeadline: string;
  heroSubheadline: string;
  heroAI: string;
  heroMap: string;
  heroNearMe: string;
  heroPlaceholder: string;
  heroRecent: string;
  heroBudgetRent: string;
  heroBudgetTotal: string;
  heroBudgetPerson: string;
  heroBudgetPlaceholder: string;
  heroSearchBtn: string;
  heroPopularAreas: string;
  heroPeople: (n: number) => string;
  // Categories
  categories: Record<'all' | 'phong-tro' | 'nha-nguyen-can' | 'can-ho' | 'o-ghep', string>;
  // Marketplace Feed
  feedMyListings: string;
  feedSearchResults: string;
  feedLatest: string;
  feedRentIn: (province: string) => string;
  feedSubtitle: (count: number, needsConfirm: number) => string;
  btnMap: string;
  btnFilter: string;
  sortNewest: string;
  sortConfirmed: string;
  sortPriceAsc: string;
  sortPriceDesc: string;
  sortTotalCostAsc: string;
  sortAreaDesc: string;
  sortDistanceAsc: string;
  filterVerified: string;
  filterAvailable: string;
  filterPet: string;
  filterCompleteCost: string;
  filterAmenities: string;
  emptyTitle: string;
  emptyDesc: string;
  emptyBtn: string;
  needsConfirmNotice: string;
  // Compare bar
  compareLabel: (count: number) => string;
  compareView: string;
  // Footer
  footerEcosystem: string;
  footerAreas: string;
  footerSupport: string;
  footerGuideCenter: string;
  footerFreePost: string;
  footerTourPlan: string;
  footerDemoNote: string;
  // Portals
  hostSubtitle: string;
  hostTitle: string;
  hostAllBuildings: (count: number) => string;
  hostBtnERP: string;
  hostTabOverview: string;
  hostTabRooms: (n: number) => string;
  hostTabBookings: (n: number) => string;
  hostTabContracts: (n: number) => string;
  hostTabInvoices: string;
  hostTabMaintenance: (n: number) => string;
  ownerPortalTitle: string;
  ownerPortalBadge: string;
  brokerPortalTitle: string;
  erpTitle: string;
}

export const TRANSLATIONS: Record<AppLang, Translations> = {
  vi: {
    loadingPortal: 'Đang tải giao diện NESTRA...',
    loadingMap: 'Đang tải bản đồ thông minh NESTRA Maps...',
    backHome: 'Về trang chủ',
    reset: 'Xóa',
    clearFilters: 'Xóa bộ lọc',
    navFind: 'Tìm thuê',
    navMap: 'Bản đồ',
    navVideo: 'Video',
    navRoommate: 'Ở ghép',
    navGuide: 'Cẩm nang',
    navHost: 'Dành cho chủ nhà',
    navOwner: 'Chủ sở hữu',
    navBroker: 'Môi giới',
    navTenant: 'Cổng cư dân',
    navBookings: 'Lịch xem của tôi',
    navTourPlanner: 'Kế hoạch xem phòng',
    navAdmin: 'Quản trị hệ thống',
    navSaved: 'Đã lưu',
    navAccount: 'Tài khoản',
    navExplore: 'Khám phá',
    ctaPostListing: 'Đăng tin miễn phí',
    menuOpen: 'Mở menu',
    menuClose: 'Đóng menu',
    heroHeadline: 'Tổ ấm thông minh. Cuộc sống tốt hơn.',
    heroSubheadline: 'Tìm phòng trọ, căn hộ & nhà nguyên căn minh bạch chi phí, cập nhật tình trạng trống theo thời gian thực.',
    heroAI: 'Tìm bằng AI',
    heroMap: 'Bản đồ',
    heroNearMe: 'Quanh đây',
    heroPlaceholder: 'Địa điểm, trường ĐH (UEH, Bách Khoa...), quận...',
    heroRecent: 'Tìm kiếm gần đây',
    heroBudgetRent: 'Giá thuê',
    heroBudgetTotal: 'Tổng/tháng',
    heroBudgetPerson: 'Mỗi người',
    heroBudgetPlaceholder: 'Tối đa (triệu)',
    heroSearchBtn: 'Tìm phòng',
    heroPopularAreas: 'Khu vực phổ biến:',
    heroPeople: (n) => `${n} người`,
    categories: {
      all: 'Tất cả',
      'phong-tro': 'Phòng trọ',
      'nha-nguyen-can': 'Nhà nguyên căn',
      'can-ho': 'Căn hộ / Studio',
      'o-ghep': 'Ở ghép',
    },
    feedMyListings: 'Tin đã đăng của bạn',
    feedSearchResults: 'Kết quả tìm kiếm',
    feedLatest: 'Tin cho thuê mới nhất',
    feedRentIn: (p) => `Cho thuê tại ${p}`,
    feedSubtitle: (count, needsConfirm) =>
      `Hiển thị ${count} phòng phù hợp${
        needsConfirm > 0 ? ` · ${needsConfirm} phòng cần xác nhận thêm phí` : ''
      } · Tự ẩn tin quá 7 ngày chưa xác nhận`,
    btnMap: 'Bản đồ',
    btnFilter: 'Bộ lọc',
    sortNewest: 'Mới & xác nhận gần đây',
    sortConfirmed: 'Vừa xác nhận còn trống',
    sortPriceAsc: 'Giá thuê thấp → cao',
    sortPriceDesc: 'Giá thuê cao → thấp',
    sortTotalCostAsc: 'Tổng chi phí thấp → cao',
    sortAreaDesc: 'Diện tích lớn nhất',
    sortDistanceAsc: 'Gần mốc nhất',
    filterVerified: 'Chỉ tin xác thực',
    filterAvailable: 'Còn trống nhận ngay',
    filterPet: 'Cho nuôi thú cưng',
    filterCompleteCost: 'Chỉ hiện phòng đủ thông tin phí',
    filterAmenities: 'Tiện ích mong muốn',
    emptyTitle: 'Chưa tìm thấy phòng khớp hoàn toàn bộ lọc hiện tại',
    emptyDesc: 'Thử mở rộng ngân sách, xóa bộ lọc hoặc chuyển sang Bản đồ để khám phá khu vực lân cận.',
    emptyBtn: 'Xem tất cả phòng',
    needsConfirmNotice:
      'Các phòng bên dưới chưa đủ thông tin điện/nước/internet/gửi xe để khẳng định nằm trong tổng ngân sách của bạn — hãy hỏi lại chủ nhà trước khi chốt.',
    compareLabel: (count) => `So sánh ${count}/5 phòng`,
    compareView: 'Xem bảng so sánh',
    footerEcosystem: 'Hệ sinh thái',
    footerAreas: 'Khu vực nổi bật',
    footerSupport: 'Hỗ trợ',
    footerGuideCenter: 'Trung tâm cẩm nang',
    footerFreePost: 'Đăng tin miễn phí',
    footerTourPlan: 'Kế hoạch đi xem phòng',
    footerDemoNote: 'Chế độ Demo cục bộ · TP. HCM · Hà Nội · Đà Nẵng · Huế',
    hostSubtitle: 'Host · Phạm vi vận hành (DEMO)',
    hostTitle: 'Bảng điều hành chủ nhà',
    hostAllBuildings: (c) => `Tất cả tòa nhà (${c})`,
    hostBtnERP: 'ERP V1.3',
    hostTabOverview: 'Tổng quan',
    hostTabRooms: (n) => `Phòng (${n})`,
    hostTabBookings: (n) => `Lịch xem (${n})`,
    hostTabContracts: (n) => `Hợp đồng (${n})`,
    hostTabInvoices: 'Hóa đơn & Thu chi',
    hostTabMaintenance: (n) => `Bảo trì (${n})`,
    ownerPortalTitle: 'Cổng Chủ sở hữu',
    ownerPortalBadge: 'Chế độ bảo vệ quyền riêng tư',
    brokerPortalTitle: 'Cổng Môi giới',
    erpTitle: 'Operator ERP V1.3',
  },
  en: {
    loadingPortal: 'Loading NESTRA workspace...',
    loadingMap: 'Loading NESTRA Smart Maps...',
    backHome: 'Back to Home',
    reset: 'Clear',
    clearFilters: 'Clear filters',
    navFind: 'Find Rentals',
    navMap: 'Map',
    navVideo: 'Videos',
    navRoommate: 'Roommates',
    navGuide: 'Guides',
    navHost: 'For Hosts',
    navOwner: 'Owners',
    navBroker: 'Brokers',
    navTenant: 'Resident Portal',
    navBookings: 'My Viewings',
    navTourPlanner: 'Tour Planner',
    navAdmin: 'Admin Console',
    navSaved: 'Saved',
    navAccount: 'Account',
    navExplore: 'Explore',
    ctaPostListing: 'Post Free Listing',
    menuOpen: 'Open menu',
    menuClose: 'Close menu',
    heroHeadline: 'Smarter Homes. Better Living.',
    heroSubheadline: 'Discover rooms, apartments, and houses with transparent monthly costs and verified real-time availability.',
    heroAI: 'Find with AI',
    heroMap: 'Map',
    heroNearMe: 'Near Me',
    heroPlaceholder: 'Location, university (UEH, Bach Khoa...), district...',
    heroRecent: 'Recent searches',
    heroBudgetRent: 'Base Rent',
    heroBudgetTotal: 'Total/month',
    heroBudgetPerson: 'Per person',
    heroBudgetPlaceholder: 'Max (M VND)',
    heroSearchBtn: 'Search',
    heroPopularAreas: 'Popular areas:',
    heroPeople: (n) => (n === 1 ? '1 person' : `${n} people`),
    categories: {
      all: 'All',
      'phong-tro': 'Rooms',
      'nha-nguyen-can': 'Houses',
      'can-ho': 'Apartments / Studio',
      'o-ghep': 'Shared / Roommates',
    },
    feedMyListings: 'Your Published Listings',
    feedSearchResults: 'Search Results',
    feedLatest: 'Latest Rentals',
    feedRentIn: (p) => `Rentals in ${p}`,
    feedSubtitle: (count, needsConfirm) =>
      `Showing ${count} matching ${count === 1 ? 'unit' : 'units'}${
        needsConfirm > 0 ? ` · ${needsConfirm} need fee confirmation` : ''
      } · Auto-hides unconfirmed >7 days`,
    btnMap: 'Map',
    btnFilter: 'Filters',
    sortNewest: 'Newest & recently confirmed',
    sortConfirmed: 'Recently confirmed available',
    sortPriceAsc: 'Rent: Low → High',
    sortPriceDesc: 'Rent: High → Low',
    sortTotalCostAsc: 'Total cost: Low → High',
    sortAreaDesc: 'Largest area',
    sortDistanceAsc: 'Nearest to landmark',
    filterVerified: 'Verified only',
    filterAvailable: 'Available now',
    filterPet: 'Pet-friendly',
    filterCompleteCost: 'Complete fee info only',
    filterAmenities: 'Desired amenities',
    emptyTitle: 'No rentals match all selected filters',
    emptyDesc: 'Try increasing your budget, clearing filters, or switching to Map view to explore nearby areas.',
    emptyBtn: 'View all rentals',
    needsConfirmNotice:
      'These units are missing electricity, water, internet, or parking details needed to confirm total monthly budget — please verify with the host before booking.',
    compareLabel: (count) => `Compare ${count}/5 units`,
    compareView: 'View comparison',
    footerEcosystem: 'Ecosystem',
    footerAreas: 'Featured Cities',
    footerSupport: 'Support',
    footerGuideCenter: 'Guide Center',
    footerFreePost: 'Post a Free Listing',
    footerTourPlan: 'Viewing Tour Planner',
    footerDemoNote: 'Local Demo Mode · HCMC · Hanoi · Da Nang · Hue',
    hostSubtitle: 'Host · Operations Scope (DEMO)',
    hostTitle: 'Host Operations Dashboard',
    hostAllBuildings: (c) => `All buildings (${c})`,
    hostBtnERP: 'ERP V1.3',
    hostTabOverview: 'Overview',
    hostTabRooms: (n) => `Rooms (${n})`,
    hostTabBookings: (n) => `Viewings (${n})`,
    hostTabContracts: (n) => `Contracts (${n})`,
    hostTabInvoices: 'Invoices & Billing',
    hostTabMaintenance: (n) => `Maintenance (${n})`,
    ownerPortalTitle: 'Owner Portal',
    ownerPortalBadge: 'Privacy-scoped view',
    brokerPortalTitle: 'Broker Portal',
    erpTitle: 'Operator ERP V1.3',
  },
};
