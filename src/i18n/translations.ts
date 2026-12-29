import type { AppLang } from './localeMeta';
import { ZH_HANS_EXT, ZH_HANS_FLAT } from './locales/zh-Hans';
import { ZH_HANT_EXT, ZH_HANT_FLAT } from './locales/zh-Hant';
import { KO_EXT, KO_FLAT } from './locales/ko';
import { RU_EXT, RU_FLAT } from './locales/ru';

export type { AppLang } from './localeMeta';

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
  // Listing Card
  cardVerified: string;
  cardRemoveCompare: string;
  cardAddCompare: string;
  cardUnsave: string;
  cardSave: string;
  cardNeedsReconfirm: string;
  cardAvailable: string;
  cardAvailableSoon: string;
  cardMatchScore: (score: number) => string;
  cardNextPhoto: string;
  cardIncompleteFees: string;
  cardTotalEst: (amount: string) => string;
  cardMaxOccupants: (n: number) => string;
  cardBookViewing: string;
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
  footerEcoHome: string;
  footerEcoMaps: string;
  footerEcoAI: string;
  footerEcoHost: string;
  footerEcoERP: string;
  footerEcoOwner: string;
  footerEcoBroker: string;
  footerEcoLiving: string;
  footerDemoNote: string;
  // Host Portal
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
  hostSelectBuildingAria: string;
  // Owner Portal
  ownerPortalTitle: string;
  ownerPortalBadge: string;
  ownerEmptyDesc: string;
  ownerPrivacyBanner: string;
  ownerCodeLabel: string;
  ownerTabOverview: string;
  ownerTabProperties: (n: number) => string;
  ownerTabAgreements: string;
  ownerTabPayments: string;
  ownerTabSettlements: string;
  ownerTabDocuments: string;
  // Broker Portal
  brokerPortalTitle: string;
  brokerEmptyDesc: string;
  brokerTabDashboard: string;
  brokerTabInventory: (n: number) => string;
  brokerTabLeads: (n: number) => string;
  brokerTabCommissions: (n: number) => string;
  brokerCopyLink: string;
  brokerCopied: string;
  // Operator ERP
  erpSubtitle: string;
  erpTitle: string;
  erpBackHost: string;
  erpNavExecutive: string;
  erpNavOwners: string;
  erpNavMasterLeases: string;
  erpNavBrokers: string;
  erpNavPayables: string;
  erpNavFinance: string;
  erpNavCapex: string;
  erpNavReports: string;
  erpNavAI: string;
  erpNavApprovals: string;
  // Admin Portal
  adminTitle: string;
  adminBadge: string;
  adminTabSystem: string;
  adminTabMarketplace: string;
  adminTabVerify: string;
  adminTabIntegrity: (errors: number, warnings: number) => string;
  adminTabBrand: string;
  adminTabLanguages: string;
  adminTabData: string;
  adminFlagHeading: string;
  adminKpiOrgs: string;
  adminKpiRooms: string;
  adminKpiContracts: string;
  adminKpiVerified: string;
  adminKpiPayments: string;
}

/**
 * Editable flat string catalog used by Admin Languages & Auto-Translate Hub.
 * Keys map directly onto scalar string properties of `Translations`.
 */
export const FLAT_TRANSLATIONS: Record<AppLang, Record<string, string>> = {
  vi: {
    loadingPortal: 'Đang tải giao diện NESTRA...',
    loadingMap: 'Đang tải bản đồ thông minh NESTRA...',
    backHome: 'Về trang chủ',
    reset: 'Xóa',
    clearFilters: 'Xóa bộ lọc',
    navFind: 'Tìm thuê',
    navMap: 'Bản đồ',
    navVideo: 'Video ngắn',
    navRoommate: 'Ở ghép',
    navGuide: 'Cẩm nang',
    navHost: 'Chủ nhà',
    navOwner: 'Chủ sở hữu',
    navBroker: 'Môi giới',
    navTenant: 'Cư dân',
    navBookings: 'Lịch xem của tôi',
    navTourPlanner: 'Kế hoạch xem phòng',
    navAdmin: 'Quản trị hệ thống',
    navSaved: 'Đã lưu',
    navAccount: 'Tài khoản',
    navExplore: 'Khám phá',
    ctaPostListing: 'Đăng tin miễn phí',
    menuOpen: 'Mở menu',
    menuClose: 'Đóng menu',
    heroHeadline: 'Tìm đúng nơi ở. Sống đúng chất bạn.',
    heroSubheadline:
      'Khám phá nơi ở phù hợp với ngân sách thực chi, vị trí làm việc, học tập và phong cách sống của bạn.',
    heroAI: 'Tìm bằng AI',
    heroMap: 'Bản đồ',
    heroNearMe: 'Quanh đây',
    heroPlaceholder: 'Địa điểm, trường đại học, quận hoặc phường...',
    heroRecent: 'Tìm kiếm gần đây',
    heroBudgetRent: 'Giá thuê',
    heroBudgetTotal: 'Tổng/tháng',
    heroBudgetPerson: 'Mỗi người',
    heroBudgetPlaceholder: 'Tối đa (triệu)',
    heroSearchBtn: 'Tìm phòng',
    heroPopularAreas: 'Khu vực phổ biến:',
    feedMyListings: 'Tin đã đăng của bạn',
    feedSearchResults: 'Kết quả tìm kiếm',
    feedLatest: 'Tin cho thuê mới nhất',
    btnMap: 'Bản đồ',
    btnFilter: 'Bộ lọc',
    sortNewest: 'Mới và xác nhận gần đây',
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
      'Các phòng bên dưới chưa đủ thông tin điện, nước, mạng hoặc gửi xe để khẳng định nằm trong tổng ngân sách của bạn — hãy hỏi lại chủ nhà trước khi chốt.',
    cardVerified: 'Đã xác thực',
    cardRemoveCompare: 'Bỏ so sánh',
    cardAddCompare: 'Thêm vào so sánh',
    cardUnsave: 'Bỏ lưu tin này',
    cardSave: 'Lưu tin yêu thích',
    cardNeedsReconfirm: 'Cần xác nhận lại',
    cardAvailable: 'Còn trống',
    cardAvailableSoon: 'Sắp trống',
    cardNextPhoto: 'Xem ảnh tiếp theo',
    cardIncompleteFees: 'Chưa đủ thông tin phí',
    cardBookViewing: 'Đặt lịch',
    compareView: 'Xem bảng so sánh',
    footerEcosystem: 'Hệ sinh thái',
    footerAreas: 'Khu vực nổi bật',
    footerSupport: 'Hỗ trợ',
    footerGuideCenter: 'Trung tâm cẩm nang',
    footerFreePost: 'Đăng tin miễn phí',
    footerTourPlan: 'Kế hoạch đi xem phòng',
    footerEcoHome: 'NESTRA Trang chủ',
    footerEcoMaps: 'NESTRA Bản đồ',
    footerEcoAI: 'NESTRA AI',
    footerEcoHost: 'NESTRA Chủ nhà',
    footerEcoERP: 'NESTRA Quản trị vận hành',
    footerEcoOwner: 'NESTRA Chủ sở hữu',
    footerEcoBroker: 'NESTRA Môi giới',
    footerEcoLiving: 'NESTRA Cư dân',
    footerDemoNote: 'Chế độ thử nghiệm cục bộ · TP. HCM · Hà Nội · Đà Nẵng · Huế',
    hostSubtitle: 'Chủ nhà · Phạm vi vận hành (thử nghiệm)',
    hostTitle: 'Bảng điều hành chủ nhà',
    hostBtnERP: 'Quản trị vận hành',
    hostTabOverview: 'Tổng quan',
    hostTabInvoices: 'Hóa đơn và thu chi',
    hostSelectBuildingAria: 'Chọn tòa nhà',
    ownerPortalTitle: 'Cổng Chủ sở hữu',
    ownerPortalBadge: 'Chế độ bảo vệ quyền riêng tư',
    ownerEmptyDesc:
      'Tài khoản hiện tại chưa được liên kết với hồ sơ Chủ sở hữu nào. Vui lòng chuyển sang tài khoản thử nghiệm Chủ sở hữu.',
    ownerPrivacyBanner:
      'Bảo mật hai phía: Hợp đồng thuê cố định không hiển thị biên lợi nhuận nội bộ của đơn vị vận hành, hoa hồng môi giới hay thông tin cá nhân khách thuê.',
    ownerCodeLabel: 'Mã chủ sở hữu',
    ownerTabOverview: 'Tổng quan',
    ownerTabAgreements: 'Hợp đồng và thỏa thuận',
    ownerTabPayments: 'Thanh toán và cọc',
    ownerTabSettlements: 'Đối soát',
    ownerTabDocuments: 'Tài liệu',
    brokerPortalTitle: 'Cổng Môi giới',
    brokerEmptyDesc:
      'Vui lòng chuyển sang tài khoản thử nghiệm Môi giới để trải nghiệm kho phòng phân quyền, đăng ký khách hàng bảo lưu và theo dõi hoa hồng.',
    brokerTabDashboard: 'Tổng quan',
    brokerCopyLink: 'Sao chép liên kết',
    brokerCopied: 'Đã sao chép',
    erpSubtitle: 'NESTRA · Quản trị vận hành cho thuê (thử nghiệm)',
    erpTitle: 'Quản trị Chủ sở hữu, Hợp đồng thuê gốc, Môi giới và Tài chính',
    erpBackHost: '← Về quản lý phòng',
    erpNavExecutive: 'Điều hành',
    erpNavOwners: 'Chủ sở hữu',
    erpNavMasterLeases: 'Hợp đồng thuê gốc',
    erpNavBrokers: 'Môi giới và hoa hồng',
    erpNavPayables: 'Công nợ phải trả',
    erpNavFinance: 'Dòng tiền và cọc',
    erpNavCapex: 'Chi phí cải tạo',
    erpNavReports: 'Báo cáo tài chính',
    erpNavAI: 'Trợ lý vận hành',
    erpNavApprovals: 'Phê duyệt đa cấp',
    adminTitle: 'Quản trị hệ thống và dữ liệu thống nhất',
    adminBadge: 'Quản trị tối cao',
    adminTabSystem: 'Tính năng và tích hợp',
    adminTabMarketplace: 'Sàn giao dịch',
    adminTabVerify: 'Kiểm duyệt xác thực',
    adminTabBrand: 'Thương hiệu',
    adminTabLanguages: 'Ngôn ngữ và dịch tự động',
    adminTabData: 'Sao lưu và chuyển đổi',
    adminFlagHeading: 'Cờ tính năng',
    adminKpiOrgs: 'Tổ chức / Tòa nhà',
    adminKpiRooms: 'Tổng số phòng',
    adminKpiContracts: 'Hợp đồng',
    adminKpiVerified: 'Tin đã xác thực',
    adminKpiPayments: 'Giao dịch thanh toán',
  },
  en: {
    loadingPortal: 'Loading NESTRA workspace...',
    loadingMap: 'Loading NESTRA Smart Maps...',
    backHome: 'Back to Home',
    reset: 'Clear',
    clearFilters: 'Clear filters',
    navFind: 'Find Rentals',
    navMap: 'Map',
    navVideo: 'Short Videos',
    navRoommate: 'Roommates',
    navGuide: 'Guides',
    navHost: 'Hosts',
    navOwner: 'Owners',
    navBroker: 'Brokers',
    navTenant: 'Residents',
    navBookings: 'My Viewings',
    navTourPlanner: 'Tour Planner',
    navAdmin: 'Admin Console',
    navSaved: 'Saved',
    navAccount: 'Account',
    navExplore: 'Explore',
    ctaPostListing: 'Post Free Listing',
    menuOpen: 'Open menu',
    menuClose: 'Close menu',
    heroHeadline: 'Find the right home. Live your way.',
    heroSubheadline:
      'Discover rooms, apartments, and houses matched to your true monthly budget, commute, and lifestyle.',
    heroAI: 'Find with AI',
    heroMap: 'Map',
    heroNearMe: 'Near Me',
    heroPlaceholder: 'Location, university, district, or ward...',
    heroRecent: 'Recent searches',
    heroBudgetRent: 'Base Rent',
    heroBudgetTotal: 'Total/month',
    heroBudgetPerson: 'Per person',
    heroBudgetPlaceholder: 'Max (M VND)',
    heroSearchBtn: 'Search',
    heroPopularAreas: 'Popular areas:',
    feedMyListings: 'Your Published Listings',
    feedSearchResults: 'Search Results',
    feedLatest: 'Latest Rentals',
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
      'These units are missing electricity, water, internet, or parking details needed to confirm your total monthly budget — please confirm with the host before booking.',
    cardVerified: 'Verified',
    cardRemoveCompare: 'Remove from compare',
    cardAddCompare: 'Add to compare',
    cardUnsave: 'Remove from saved',
    cardSave: 'Save listing',
    cardNeedsReconfirm: 'Needs reconfirmation',
    cardAvailable: 'Available',
    cardAvailableSoon: 'Available soon',
    cardNextPhoto: 'Next photo',
    cardIncompleteFees: 'Incomplete fee info',
    cardBookViewing: 'Book Viewing',
    compareView: 'View comparison',
    footerEcosystem: 'Ecosystem',
    footerAreas: 'Featured Cities',
    footerSupport: 'Support',
    footerGuideCenter: 'Guide Center',
    footerFreePost: 'Post a Free Listing',
    footerTourPlan: 'Viewing Tour Planner',
    footerEcoHome: 'NESTRA Home',
    footerEcoMaps: 'NESTRA Maps',
    footerEcoAI: 'NESTRA AI',
    footerEcoHost: 'NESTRA Host',
    footerEcoERP: 'NESTRA Operator ERP',
    footerEcoOwner: 'NESTRA Owner Portal',
    footerEcoBroker: 'NESTRA Broker Portal',
    footerEcoLiving: 'NESTRA Living',
    footerDemoNote: 'Local Demo Mode · HCMC · Hanoi · Da Nang · Hue',
    hostSubtitle: 'Host · Operations Scope (Demo)',
    hostTitle: 'Host Operations Dashboard',
    hostBtnERP: 'Operator ERP',
    hostTabOverview: 'Overview',
    hostTabInvoices: 'Invoices & Billing',
    hostSelectBuildingAria: 'Select building',
    ownerPortalTitle: 'Owner Portal',
    ownerPortalBadge: 'Privacy-scoped view',
    ownerEmptyDesc:
      'This account is not linked to any Owner profile yet. Please switch to a demo Owner account.',
    ownerPrivacyBanner:
      'Two-way privacy: Fixed Master Lease agreements never expose operator internal margins, broker commissions, or private tenant details.',
    ownerCodeLabel: 'Owner code',
    ownerTabOverview: 'Overview',
    ownerTabAgreements: 'Leases & Agreements',
    ownerTabPayments: 'Payments & Deposits',
    ownerTabSettlements: 'Settlements',
    ownerTabDocuments: 'Documents',
    brokerPortalTitle: 'Broker Portal',
    brokerEmptyDesc:
      'Please switch to a demo Broker account to access authorized inventory, lead protection, and commission tracking.',
    brokerTabDashboard: 'Overview',
    brokerCopyLink: 'Copy Link',
    brokerCopied: 'Copied',
    erpSubtitle: 'NESTRA · Rental Operator ERP (Demo)',
    erpTitle: 'Owners, Master Leases, Brokers & Finance Management',
    erpBackHost: '← Back to Host Portal',
    erpNavExecutive: 'Executive',
    erpNavOwners: 'Owners',
    erpNavMasterLeases: 'Master Leases',
    erpNavBrokers: 'Brokers & Commissions',
    erpNavPayables: 'Accounts Payable',
    erpNavFinance: 'Cash Flow & Deposits',
    erpNavCapex: 'CAPEX Renovations',
    erpNavReports: 'Financial Reports',
    erpNavAI: 'Operator AI',
    erpNavApprovals: 'Approvals',
    adminTitle: 'System & Unified Data Administration',
    adminBadge: 'Super Admin',
    adminTabSystem: 'Features & Integrations',
    adminTabMarketplace: 'Marketplace',
    adminTabVerify: 'Verification Review',
    adminTabBrand: 'Branding',
    adminTabLanguages: 'Languages & Auto-Translate',
    adminTabData: 'Backup & Migration',
    adminFlagHeading: 'Feature Flags',
    adminKpiOrgs: 'Organizations / Buildings',
    adminKpiRooms: 'Total Rooms',
    adminKpiContracts: 'Contracts',
    adminKpiVerified: 'Verified Listings',
    adminKpiPayments: 'Payment Transactions',
  },
  'zh-Hans': ZH_HANS_FLAT,
  'zh-Hant': ZH_HANT_FLAT,
  ko: KO_FLAT,
  ru: RU_FLAT,
};

export const ALL_TRANSLATION_KEYS: string[] = Array.from(
  new Set([
    ...Object.keys(FLAT_TRANSLATIONS.vi),
    ...Object.keys(FLAT_TRANSLATIONS.en),
    ...Object.keys(FLAT_TRANSLATIONS['zh-Hans']),
    ...Object.keys(FLAT_TRANSLATIONS['zh-Hant']),
    ...Object.keys(FLAT_TRANSLATIONS.ko),
    ...Object.keys(FLAT_TRANSLATIONS.ru),
  ])
).sort();

export function buildTranslations(
  lang: AppLang,
  overrides: Partial<Record<string, string>> = {}
): Translations {
  const base = FLAT_TRANSLATIONS[lang] ?? FLAT_TRANSLATIONS.vi;
  const fallbackBase = lang === 'vi' ? FLAT_TRANSLATIONS.vi : FLAT_TRANSLATIONS.en;
  const pick = (key: string): string => {
    const custom = overrides[key];
    if (typeof custom === 'string' && custom.trim().length > 0) return custom;
    const localized = base[key];
    if (typeof localized === 'string' && localized.trim().length > 0) return localized;
    return fallbackBase[key] ?? '';
  };

  if (lang === 'zh-Hans' || lang === 'zh-Hant' || lang === 'ko' || lang === 'ru') {
    const ext =
      lang === 'zh-Hans'
        ? ZH_HANS_EXT
        : lang === 'zh-Hant'
        ? ZH_HANT_EXT
        : lang === 'ko'
        ? KO_EXT
        : RU_EXT;
    return {
      loadingPortal: pick('loadingPortal'),
      loadingMap: pick('loadingMap'),
      backHome: pick('backHome'),
      reset: pick('reset'),
      clearFilters: pick('clearFilters'),
      navFind: pick('navFind'),
      navMap: pick('navMap'),
      navVideo: pick('navVideo'),
      navRoommate: pick('navRoommate'),
      navGuide: pick('navGuide'),
      navHost: pick('navHost'),
      navOwner: pick('navOwner'),
      navBroker: pick('navBroker'),
      navTenant: pick('navTenant'),
      navBookings: pick('navBookings'),
      navTourPlanner: pick('navTourPlanner'),
      navAdmin: pick('navAdmin'),
      navSaved: pick('navSaved'),
      navAccount: pick('navAccount'),
      navExplore: pick('navExplore'),
      ctaPostListing: pick('ctaPostListing'),
      menuOpen: pick('menuOpen'),
      menuClose: pick('menuClose'),
      heroHeadline: pick('heroHeadline'),
      heroSubheadline: pick('heroSubheadline'),
      heroAI: pick('heroAI'),
      heroMap: pick('heroMap'),
      heroNearMe: pick('heroNearMe'),
      heroPlaceholder: pick('heroPlaceholder'),
      heroRecent: pick('heroRecent'),
      heroBudgetRent: pick('heroBudgetRent'),
      heroBudgetTotal: pick('heroBudgetTotal'),
      heroBudgetPerson: pick('heroBudgetPerson'),
      heroBudgetPlaceholder: pick('heroBudgetPlaceholder'),
      heroSearchBtn: pick('heroSearchBtn'),
      heroPopularAreas: pick('heroPopularAreas'),
      heroPeople: ext.heroPeople,
      categories: ext.categories,
      feedMyListings: pick('feedMyListings'),
      feedSearchResults: pick('feedSearchResults'),
      feedLatest: pick('feedLatest'),
      feedRentIn: ext.feedRentIn,
      feedSubtitle: ext.feedSubtitle,
      btnMap: pick('btnMap'),
      btnFilter: pick('btnFilter'),
      sortNewest: pick('sortNewest'),
      sortConfirmed: pick('sortConfirmed'),
      sortPriceAsc: pick('sortPriceAsc'),
      sortPriceDesc: pick('sortPriceDesc'),
      sortTotalCostAsc: pick('sortTotalCostAsc'),
      sortAreaDesc: pick('sortAreaDesc'),
      sortDistanceAsc: pick('sortDistanceAsc'),
      filterVerified: pick('filterVerified'),
      filterAvailable: pick('filterAvailable'),
      filterPet: pick('filterPet'),
      filterCompleteCost: pick('filterCompleteCost'),
      filterAmenities: pick('filterAmenities'),
      emptyTitle: pick('emptyTitle'),
      emptyDesc: pick('emptyDesc'),
      emptyBtn: pick('emptyBtn'),
      needsConfirmNotice: pick('needsConfirmNotice'),
      cardVerified: pick('cardVerified'),
      cardRemoveCompare: pick('cardRemoveCompare'),
      cardAddCompare: pick('cardAddCompare'),
      cardUnsave: pick('cardUnsave'),
      cardSave: pick('cardSave'),
      cardNeedsReconfirm: pick('cardNeedsReconfirm'),
      cardAvailable: pick('cardAvailable'),
      cardAvailableSoon: pick('cardAvailableSoon'),
      cardMatchScore: ext.cardMatchScore,
      cardNextPhoto: pick('cardNextPhoto'),
      cardIncompleteFees: pick('cardIncompleteFees'),
      cardTotalEst: ext.cardTotalEst,
      cardMaxOccupants: ext.cardMaxOccupants,
      cardBookViewing: pick('cardBookViewing'),
      compareLabel: ext.compareLabel,
      compareView: pick('compareView'),
      footerEcosystem: pick('footerEcosystem'),
      footerAreas: pick('footerAreas'),
      footerSupport: pick('footerSupport'),
      footerGuideCenter: pick('footerGuideCenter'),
      footerFreePost: pick('footerFreePost'),
      footerTourPlan: pick('footerTourPlan'),
      footerEcoHome: pick('footerEcoHome'),
      footerEcoMaps: pick('footerEcoMaps'),
      footerEcoAI: pick('footerEcoAI'),
      footerEcoHost: pick('footerEcoHost'),
      footerEcoERP: pick('footerEcoERP'),
      footerEcoOwner: pick('footerEcoOwner'),
      footerEcoBroker: pick('footerEcoBroker'),
      footerEcoLiving: pick('footerEcoLiving'),
      footerDemoNote: pick('footerDemoNote'),
      hostSubtitle: pick('hostSubtitle'),
      hostTitle: pick('hostTitle'),
      hostAllBuildings: ext.hostAllBuildings,
      hostBtnERP: pick('hostBtnERP'),
      hostTabOverview: pick('hostTabOverview'),
      hostTabRooms: ext.hostTabRooms,
      hostTabBookings: ext.hostTabBookings,
      hostTabContracts: ext.hostTabContracts,
      hostTabInvoices: pick('hostTabInvoices'),
      hostTabMaintenance: ext.hostTabMaintenance,
      hostSelectBuildingAria: pick('hostSelectBuildingAria'),
      ownerPortalTitle: pick('ownerPortalTitle'),
      ownerPortalBadge: pick('ownerPortalBadge'),
      ownerEmptyDesc: pick('ownerEmptyDesc'),
      ownerPrivacyBanner: pick('ownerPrivacyBanner'),
      ownerCodeLabel: pick('ownerCodeLabel'),
      ownerTabOverview: pick('ownerTabOverview'),
      ownerTabProperties: ext.ownerTabProperties,
      ownerTabAgreements: pick('ownerTabAgreements'),
      ownerTabPayments: pick('ownerTabPayments'),
      ownerTabSettlements: pick('ownerTabSettlements'),
      ownerTabDocuments: pick('ownerTabDocuments'),
      brokerPortalTitle: pick('brokerPortalTitle'),
      brokerEmptyDesc: pick('brokerEmptyDesc'),
      brokerTabDashboard: pick('brokerTabDashboard'),
      brokerTabInventory: ext.brokerTabInventory,
      brokerTabLeads: ext.brokerTabLeads,
      brokerTabCommissions: ext.brokerTabCommissions,
      brokerCopyLink: pick('brokerCopyLink'),
      brokerCopied: pick('brokerCopied'),
      erpSubtitle: pick('erpSubtitle'),
      erpTitle: pick('erpTitle'),
      erpBackHost: pick('erpBackHost'),
      erpNavExecutive: pick('erpNavExecutive'),
      erpNavOwners: pick('erpNavOwners'),
      erpNavMasterLeases: pick('erpNavMasterLeases'),
      erpNavBrokers: pick('erpNavBrokers'),
      erpNavPayables: pick('erpNavPayables'),
      erpNavFinance: pick('erpNavFinance'),
      erpNavCapex: pick('erpNavCapex'),
      erpNavReports: pick('erpNavReports'),
      erpNavAI: pick('erpNavAI'),
      erpNavApprovals: pick('erpNavApprovals'),
      adminTitle: pick('adminTitle'),
      adminBadge: pick('adminBadge'),
      adminTabSystem: pick('adminTabSystem'),
      adminTabMarketplace: pick('adminTabMarketplace'),
      adminTabVerify: pick('adminTabVerify'),
      adminTabIntegrity: ext.adminTabIntegrity,
      adminTabBrand: pick('adminTabBrand'),
      adminTabLanguages: pick('adminTabLanguages'),
      adminTabData: pick('adminTabData'),
      adminFlagHeading: pick('adminFlagHeading'),
      adminKpiOrgs: pick('adminKpiOrgs'),
      adminKpiRooms: pick('adminKpiRooms'),
      adminKpiContracts: pick('adminKpiContracts'),
      adminKpiVerified: pick('adminKpiVerified'),
      adminKpiPayments: pick('adminKpiPayments'),
    };
  }

  if (lang === 'en') {
    return {
      loadingPortal: pick('loadingPortal'),
      loadingMap: pick('loadingMap'),
      backHome: pick('backHome'),
      reset: pick('reset'),
      clearFilters: pick('clearFilters'),
      navFind: pick('navFind'),
      navMap: pick('navMap'),
      navVideo: pick('navVideo'),
      navRoommate: pick('navRoommate'),
      navGuide: pick('navGuide'),
      navHost: pick('navHost'),
      navOwner: pick('navOwner'),
      navBroker: pick('navBroker'),
      navTenant: pick('navTenant'),
      navBookings: pick('navBookings'),
      navTourPlanner: pick('navTourPlanner'),
      navAdmin: pick('navAdmin'),
      navSaved: pick('navSaved'),
      navAccount: pick('navAccount'),
      navExplore: pick('navExplore'),
      ctaPostListing: pick('ctaPostListing'),
      menuOpen: pick('menuOpen'),
      menuClose: pick('menuClose'),
      heroHeadline: pick('heroHeadline'),
      heroSubheadline: pick('heroSubheadline'),
      heroAI: pick('heroAI'),
      heroMap: pick('heroMap'),
      heroNearMe: pick('heroNearMe'),
      heroPlaceholder: pick('heroPlaceholder'),
      heroRecent: pick('heroRecent'),
      heroBudgetRent: pick('heroBudgetRent'),
      heroBudgetTotal: pick('heroBudgetTotal'),
      heroBudgetPerson: pick('heroBudgetPerson'),
      heroBudgetPlaceholder: pick('heroBudgetPlaceholder'),
      heroSearchBtn: pick('heroSearchBtn'),
      heroPopularAreas: pick('heroPopularAreas'),
      heroPeople: (n) => (n === 1 ? '1 person' : `${n} people`),
      categories: {
        all: 'All',
        'phong-tro': 'Rooms',
        'nha-nguyen-can': 'Houses',
        'can-ho': 'Apartments / Studio',
        'o-ghep': 'Shared / Roommates',
      },
      feedMyListings: pick('feedMyListings'),
      feedSearchResults: pick('feedSearchResults'),
      feedLatest: pick('feedLatest'),
      feedRentIn: (p) => `Rentals in ${p}`,
      feedSubtitle: (count, needsConfirm) =>
        `Showing ${count} matching ${count === 1 ? 'unit' : 'units'}${
          needsConfirm > 0 ? ` · ${needsConfirm} need fee confirmation` : ''
        } · Auto-hides unconfirmed >7 days`,
      btnMap: pick('btnMap'),
      btnFilter: pick('btnFilter'),
      sortNewest: pick('sortNewest'),
      sortConfirmed: pick('sortConfirmed'),
      sortPriceAsc: pick('sortPriceAsc'),
      sortPriceDesc: pick('sortPriceDesc'),
      sortTotalCostAsc: pick('sortTotalCostAsc'),
      sortAreaDesc: pick('sortAreaDesc'),
      sortDistanceAsc: pick('sortDistanceAsc'),
      filterVerified: pick('filterVerified'),
      filterAvailable: pick('filterAvailable'),
      filterPet: pick('filterPet'),
      filterCompleteCost: pick('filterCompleteCost'),
      filterAmenities: pick('filterAmenities'),
      emptyTitle: pick('emptyTitle'),
      emptyDesc: pick('emptyDesc'),
      emptyBtn: pick('emptyBtn'),
      needsConfirmNotice: pick('needsConfirmNotice'),
      cardVerified: pick('cardVerified'),
      cardRemoveCompare: pick('cardRemoveCompare'),
      cardAddCompare: pick('cardAddCompare'),
      cardUnsave: pick('cardUnsave'),
      cardSave: pick('cardSave'),
      cardNeedsReconfirm: pick('cardNeedsReconfirm'),
      cardAvailable: pick('cardAvailable'),
      cardAvailableSoon: pick('cardAvailableSoon'),
      cardMatchScore: (score) => `${score}% match`,
      cardNextPhoto: pick('cardNextPhoto'),
      cardIncompleteFees: pick('cardIncompleteFees'),
      cardTotalEst: (amount) => `Est. total ~${amount}`,
      cardMaxOccupants: (n) => (n === 1 ? 'Max 1 person' : `Max ${n} people`),
      cardBookViewing: pick('cardBookViewing'),
      compareLabel: (count) => `Compare ${count}/5 units`,
      compareView: pick('compareView'),
      footerEcosystem: pick('footerEcosystem'),
      footerAreas: pick('footerAreas'),
      footerSupport: pick('footerSupport'),
      footerGuideCenter: pick('footerGuideCenter'),
      footerFreePost: pick('footerFreePost'),
      footerTourPlan: pick('footerTourPlan'),
      footerEcoHome: pick('footerEcoHome'),
      footerEcoMaps: pick('footerEcoMaps'),
      footerEcoAI: pick('footerEcoAI'),
      footerEcoHost: pick('footerEcoHost'),
      footerEcoERP: pick('footerEcoERP'),
      footerEcoOwner: pick('footerEcoOwner'),
      footerEcoBroker: pick('footerEcoBroker'),
      footerEcoLiving: pick('footerEcoLiving'),
      footerDemoNote: pick('footerDemoNote'),
      hostSubtitle: pick('hostSubtitle'),
      hostTitle: pick('hostTitle'),
      hostAllBuildings: (c) => `All buildings (${c})`,
      hostBtnERP: pick('hostBtnERP'),
      hostTabOverview: pick('hostTabOverview'),
      hostTabRooms: (n) => `Rooms (${n})`,
      hostTabBookings: (n) => `Viewings (${n})`,
      hostTabContracts: (n) => `Contracts (${n})`,
      hostTabInvoices: pick('hostTabInvoices'),
      hostTabMaintenance: (n) => `Maintenance (${n})`,
      hostSelectBuildingAria: pick('hostSelectBuildingAria'),
      ownerPortalTitle: pick('ownerPortalTitle'),
      ownerPortalBadge: pick('ownerPortalBadge'),
      ownerEmptyDesc: pick('ownerEmptyDesc'),
      ownerPrivacyBanner: pick('ownerPrivacyBanner'),
      ownerCodeLabel: pick('ownerCodeLabel'),
      ownerTabOverview: pick('ownerTabOverview'),
      ownerTabProperties: (n) => `Properties (${n})`,
      ownerTabAgreements: pick('ownerTabAgreements'),
      ownerTabPayments: pick('ownerTabPayments'),
      ownerTabSettlements: pick('ownerTabSettlements'),
      ownerTabDocuments: pick('ownerTabDocuments'),
      brokerPortalTitle: pick('brokerPortalTitle'),
      brokerEmptyDesc: pick('brokerEmptyDesc'),
      brokerTabDashboard: pick('brokerTabDashboard'),
      brokerTabInventory: (n) => `Inventory (${n})`,
      brokerTabLeads: (n) => `Leads (${n})`,
      brokerTabCommissions: (n) => `Commissions (${n})`,
      brokerCopyLink: pick('brokerCopyLink'),
      brokerCopied: pick('brokerCopied'),
      erpSubtitle: pick('erpSubtitle'),
      erpTitle: pick('erpTitle'),
      erpBackHost: pick('erpBackHost'),
      erpNavExecutive: pick('erpNavExecutive'),
      erpNavOwners: pick('erpNavOwners'),
      erpNavMasterLeases: pick('erpNavMasterLeases'),
      erpNavBrokers: pick('erpNavBrokers'),
      erpNavPayables: pick('erpNavPayables'),
      erpNavFinance: pick('erpNavFinance'),
      erpNavCapex: pick('erpNavCapex'),
      erpNavReports: pick('erpNavReports'),
      erpNavAI: pick('erpNavAI'),
      erpNavApprovals: pick('erpNavApprovals'),
      adminTitle: pick('adminTitle'),
      adminBadge: pick('adminBadge'),
      adminTabSystem: pick('adminTabSystem'),
      adminTabMarketplace: pick('adminTabMarketplace'),
      adminTabVerify: pick('adminTabVerify'),
      adminTabIntegrity: (e, w) => `Integrity (${e}) · Warnings (${w})`,
      adminTabBrand: pick('adminTabBrand'),
      adminTabLanguages: pick('adminTabLanguages'),
      adminTabData: pick('adminTabData'),
      adminFlagHeading: pick('adminFlagHeading'),
      adminKpiOrgs: pick('adminKpiOrgs'),
      adminKpiRooms: pick('adminKpiRooms'),
      adminKpiContracts: pick('adminKpiContracts'),
      adminKpiVerified: pick('adminKpiVerified'),
      adminKpiPayments: pick('adminKpiPayments'),
    };
  }

  return {
    loadingPortal: pick('loadingPortal'),
    loadingMap: pick('loadingMap'),
    backHome: pick('backHome'),
    reset: pick('reset'),
    clearFilters: pick('clearFilters'),
    navFind: pick('navFind'),
    navMap: pick('navMap'),
    navVideo: pick('navVideo'),
    navRoommate: pick('navRoommate'),
    navGuide: pick('navGuide'),
    navHost: pick('navHost'),
    navOwner: pick('navOwner'),
    navBroker: pick('navBroker'),
    navTenant: pick('navTenant'),
    navBookings: pick('navBookings'),
    navTourPlanner: pick('navTourPlanner'),
    navAdmin: pick('navAdmin'),
    navSaved: pick('navSaved'),
    navAccount: pick('navAccount'),
    navExplore: pick('navExplore'),
    ctaPostListing: pick('ctaPostListing'),
    menuOpen: pick('menuOpen'),
    menuClose: pick('menuClose'),
    heroHeadline: pick('heroHeadline'),
    heroSubheadline: pick('heroSubheadline'),
    heroAI: pick('heroAI'),
    heroMap: pick('heroMap'),
    heroNearMe: pick('heroNearMe'),
    heroPlaceholder: pick('heroPlaceholder'),
    heroRecent: pick('heroRecent'),
    heroBudgetRent: pick('heroBudgetRent'),
    heroBudgetTotal: pick('heroBudgetTotal'),
    heroBudgetPerson: pick('heroBudgetPerson'),
    heroBudgetPlaceholder: pick('heroBudgetPlaceholder'),
    heroSearchBtn: pick('heroSearchBtn'),
    heroPopularAreas: pick('heroPopularAreas'),
    heroPeople: (n) => `${n} người`,
    categories: {
      all: 'Tất cả',
      'phong-tro': 'Phòng trọ',
      'nha-nguyen-can': 'Nhà nguyên căn',
      'can-ho': 'Căn hộ / Studio',
      'o-ghep': 'Ở ghép',
    },
    feedMyListings: pick('feedMyListings'),
    feedSearchResults: pick('feedSearchResults'),
    feedLatest: pick('feedLatest'),
    feedRentIn: (p) => `Cho thuê tại ${p}`,
    feedSubtitle: (count, needsConfirm) =>
      `Hiển thị ${count} phòng phù hợp${
        needsConfirm > 0 ? ` · ${needsConfirm} phòng cần xác nhận thêm phí` : ''
      } · Tự ẩn tin quá 7 ngày chưa xác nhận`,
    btnMap: pick('btnMap'),
    btnFilter: pick('btnFilter'),
    sortNewest: pick('sortNewest'),
    sortConfirmed: pick('sortConfirmed'),
    sortPriceAsc: pick('sortPriceAsc'),
    sortPriceDesc: pick('sortPriceDesc'),
    sortTotalCostAsc: pick('sortTotalCostAsc'),
    sortAreaDesc: pick('sortAreaDesc'),
    sortDistanceAsc: pick('sortDistanceAsc'),
    filterVerified: pick('filterVerified'),
    filterAvailable: pick('filterAvailable'),
    filterPet: pick('filterPet'),
    filterCompleteCost: pick('filterCompleteCost'),
    filterAmenities: pick('filterAmenities'),
    emptyTitle: pick('emptyTitle'),
    emptyDesc: pick('emptyDesc'),
    emptyBtn: pick('emptyBtn'),
    needsConfirmNotice: pick('needsConfirmNotice'),
    cardVerified: pick('cardVerified'),
    cardRemoveCompare: pick('cardRemoveCompare'),
    cardAddCompare: pick('cardAddCompare'),
    cardUnsave: pick('cardUnsave'),
    cardSave: pick('cardSave'),
    cardNeedsReconfirm: pick('cardNeedsReconfirm'),
    cardAvailable: pick('cardAvailable'),
    cardAvailableSoon: pick('cardAvailableSoon'),
    cardMatchScore: (score) => `${score}% phù hợp`,
    cardNextPhoto: pick('cardNextPhoto'),
    cardIncompleteFees: pick('cardIncompleteFees'),
    cardTotalEst: (amount) => `Tổng ~${amount}`,
    cardMaxOccupants: (n) => `Tối đa ${n} người`,
    cardBookViewing: pick('cardBookViewing'),
    compareLabel: (count) => `So sánh ${count}/5 phòng`,
    compareView: pick('compareView'),
    footerEcosystem: pick('footerEcosystem'),
    footerAreas: pick('footerAreas'),
    footerSupport: pick('footerSupport'),
    footerGuideCenter: pick('footerGuideCenter'),
    footerFreePost: pick('footerFreePost'),
    footerTourPlan: pick('footerTourPlan'),
    footerEcoHome: pick('footerEcoHome'),
    footerEcoMaps: pick('footerEcoMaps'),
    footerEcoAI: pick('footerEcoAI'),
    footerEcoHost: pick('footerEcoHost'),
    footerEcoERP: pick('footerEcoERP'),
    footerEcoOwner: pick('footerEcoOwner'),
    footerEcoBroker: pick('footerEcoBroker'),
    footerEcoLiving: pick('footerEcoLiving'),
    footerDemoNote: pick('footerDemoNote'),
    hostSubtitle: pick('hostSubtitle'),
    hostTitle: pick('hostTitle'),
    hostAllBuildings: (c) => `Tất cả tòa nhà (${c})`,
    hostBtnERP: pick('hostBtnERP'),
    hostTabOverview: pick('hostTabOverview'),
    hostTabRooms: (n) => `Phòng (${n})`,
    hostTabBookings: (n) => `Lịch xem (${n})`,
    hostTabContracts: (n) => `Hợp đồng (${n})`,
    hostTabInvoices: pick('hostTabInvoices'),
    hostTabMaintenance: (n) => `Bảo trì (${n})`,
    hostSelectBuildingAria: pick('hostSelectBuildingAria'),
    ownerPortalTitle: pick('ownerPortalTitle'),
    ownerPortalBadge: pick('ownerPortalBadge'),
    ownerEmptyDesc: pick('ownerEmptyDesc'),
    ownerPrivacyBanner: pick('ownerPrivacyBanner'),
    ownerCodeLabel: pick('ownerCodeLabel'),
    ownerTabOverview: pick('ownerTabOverview'),
    ownerTabProperties: (n) => `Bất động sản (${n})`,
    ownerTabAgreements: pick('ownerTabAgreements'),
    ownerTabPayments: pick('ownerTabPayments'),
    ownerTabSettlements: pick('ownerTabSettlements'),
    ownerTabDocuments: pick('ownerTabDocuments'),
    brokerPortalTitle: pick('brokerPortalTitle'),
    brokerEmptyDesc: pick('brokerEmptyDesc'),
    brokerTabDashboard: pick('brokerTabDashboard'),
    brokerTabInventory: (n) => `Kho phòng (${n})`,
    brokerTabLeads: (n) => `Khách hàng (${n})`,
    brokerTabCommissions: (n) => `Hoa hồng (${n})`,
    brokerCopyLink: pick('brokerCopyLink'),
    brokerCopied: pick('brokerCopied'),
    erpSubtitle: pick('erpSubtitle'),
    erpTitle: pick('erpTitle'),
    erpBackHost: pick('erpBackHost'),
    erpNavExecutive: pick('erpNavExecutive'),
    erpNavOwners: pick('erpNavOwners'),
    erpNavMasterLeases: pick('erpNavMasterLeases'),
    erpNavBrokers: pick('erpNavBrokers'),
    erpNavPayables: pick('erpNavPayables'),
    erpNavFinance: pick('erpNavFinance'),
    erpNavCapex: pick('erpNavCapex'),
    erpNavReports: pick('erpNavReports'),
    erpNavAI: pick('erpNavAI'),
    erpNavApprovals: pick('erpNavApprovals'),
    adminTitle: pick('adminTitle'),
    adminBadge: pick('adminBadge'),
    adminTabSystem: pick('adminTabSystem'),
    adminTabMarketplace: pick('adminTabMarketplace'),
    adminTabVerify: pick('adminTabVerify'),
    adminTabIntegrity: (e, w) => `Toàn vẹn (${e}) · Cảnh báo (${w})`,
    adminTabBrand: pick('adminTabBrand'),
    adminTabLanguages: pick('adminTabLanguages'),
    adminTabData: pick('adminTabData'),
    adminFlagHeading: pick('adminFlagHeading'),
    adminKpiOrgs: pick('adminKpiOrgs'),
    adminKpiRooms: pick('adminKpiRooms'),
    adminKpiContracts: pick('adminKpiContracts'),
    adminKpiVerified: pick('adminKpiVerified'),
    adminKpiPayments: pick('adminKpiPayments'),
  };
}

export const TRANSLATIONS: Record<AppLang, Translations> = {
  vi: buildTranslations('vi'),
  en: buildTranslations('en'),
  'zh-Hans': buildTranslations('zh-Hans'),
  'zh-Hant': buildTranslations('zh-Hant'),
  ko: buildTranslations('ko'),
  ru: buildTranslations('ru'),
};
