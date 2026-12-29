import type { HomepageSectionConfig, Landmark, RentalCollection, RoleKey } from '../types/domain';
import type { RentalGuideArticle } from '../types/rental';
import type { AppLang } from './translations';

// =========================================================================
// 1. PURE VI & EN HOMEPAGE SECTIONS
// =========================================================================
const SECTIONS_I18N: Partial<Record<
  AppLang,
  Record<HomepageSectionConfig['key'], { title: string; description: string }>
>> & {
  vi: Record<HomepageSectionConfig['key'], { title: string; description: string }>;
  en: Record<HomepageSectionConfig['key'], { title: string; description: string }>;
} = {
  vi: {
    categories: {
      title: 'Loại hình chỗ ở',
      description: 'Chọn nhanh theo nhu cầu sinh sống của bạn.',
    },
    recently_confirmed: {
      title: 'Phòng mới xác nhận còn trống',
      description: 'Chủ nhà đã xác nhận tình trạng trống trong 72 giờ gần nhất.',
    },
    recommended: {
      title: 'Gợi ý phù hợp hôm nay',
      description: 'Tổng hợp tin nổi bật kèm ước tính tổng chi phí minh bạch.',
    },
    verified: {
      title: 'Phòng đã xác thực NESTRA',
      description: 'Tin đăng có hồ sơ kiểm duyệt thông tin và chi phí điện nước rõ ràng.',
    },
    map_discovery: {
      title: 'Khám phá trên bản đồ thông minh',
      description: 'Xem giá thuê trực quan theo khu vực, tìm trong vùng đang xem và quanh trường đại học.',
    },
    featured_cities: {
      title: 'Thành phố nổi bật',
      description: 'Các khu vực có dữ liệu nhà cho thuê đang hoạt động trên NESTRA.',
    },
    collections: {
      title: 'Bộ sưu tập theo nhu cầu',
      description: 'Tự động cập nhật khi giá thuê hoặc trạng thái phòng thay đổi.',
    },
    near_universities: {
      title: 'Tìm phòng gần trường đại học',
      description: 'Hỗ trợ nhiều cơ sở đại học trọng điểm tại TP. HCM, Hà Nội, Đà Nẵng và Huế.',
    },
    near_industrial: {
      title: 'Gần khu công nghiệp và công nghệ cao',
      description: 'Thuận tiện cho kỹ sư, chuyên viên và nhân sự đi làm.',
    },
    near_metro: {
      title: 'Gần tuyến tàu điện số 1',
      description: 'Tiết kiệm thời gian di chuyển quanh các nhà ga trung tâm.',
    },
    video_discovery: {
      title: 'Video đánh giá thực tế',
      description: 'Quan sát kỹ không gian phòng trước khi đặt lịch đi xem.',
    },
    roommates: {
      title: 'Tìm bạn ở ghép và ký túc xá',
      description: 'Tối ưu ngân sách hàng tháng cho sinh viên và người đi làm trẻ.',
    },
    pet_friendly: {
      title: 'Phòng cho phép nuôi thú cưng',
      description: 'Các nơi ở thân thiện với thú cưng đang mở cho thuê.',
    },
    furnished_apartments: {
      title: 'Căn hộ đầy đủ nội thất',
      description: 'Studio, căn hộ mini và chung cư sẵn sàng dọn vào ở.',
    },
    budget_friendly: {
      title: 'Phòng phù hợp ngân sách',
      description: 'Các lựa chọn có giá thuê dễ tiếp cận từ dữ liệu đang mở.',
    },
    near_workplaces: {
      title: 'Gần nơi làm việc và trung tâm',
      description: 'Thuận tiện di chuyển tới văn phòng, khu công nghiệp và khu công nghệ cao.',
    },
    rental_requests: {
      title: 'Nhu cầu thuê mới nhất',
      description: 'Người tìm thuê đăng nhu cầu để chủ nhà và môi giới đề xuất phòng phù hợp.',
    },
    living_services: {
      title: 'Dịch vụ đời sống NESTRA',
      description: 'Chuyển nhà, vệ sinh, sửa chữa, internet và tiện ích cư dân.',
    },
    price_insights: {
      title: 'Góc nhìn mặt bằng giá từ dữ liệu hiện có',
      description: 'Thống kê tính trực tiếp từ các phòng đang mở trên NESTRA (chế độ thử nghiệm).',
    },
    host_promo: {
      title: 'Quản lý nhà trọ và căn hộ cùng NESTRA',
      description: 'Đồng bộ phòng trống, hợp đồng, hóa đơn, sổ quỹ thanh toán và yêu cầu bảo trì trên một nền tảng.',
    },
    guides: {
      title: 'Cẩm nang thuê trọ thông minh',
      description: 'Kinh nghiệm kiểm tra phòng, ký hợp đồng và tính đúng chi phí ẩn.',
    },
    faq: {
      title: 'Câu hỏi thường gặp',
      description: 'Giải đáp nhanh về cách hoạt động của NESTRA.',
    },
  },
  en: {
    categories: {
      title: 'Property Types',
      description: 'Browse quickly by the type of home you need.',
    },
    recently_confirmed: {
      title: 'Recently Confirmed Available',
      description: 'Hosts confirmed availability within the last 72 hours.',
    },
    recommended: {
      title: 'Recommended Today',
      description: 'Curated listings with transparent total monthly cost estimates.',
    },
    verified: {
      title: 'Verified by NESTRA',
      description: 'Listings audited for accurate photos, ownership, and utility fees.',
    },
    map_discovery: {
      title: 'Explore on the Smart Map',
      description: 'Compare rents visually by area, search inside the visible bounds, and find rooms near universities.',
    },
    featured_cities: {
      title: 'Featured Cities',
      description: 'Active rental markets currently supported on NESTRA.',
    },
    collections: {
      title: 'Curated Collections',
      description: 'Automatically updated as room prices and availability change.',
    },
    near_universities: {
      title: 'Near Universities',
      description: 'Supporting major campuses across Ho Chi Minh City, Hanoi, Da Nang, and Hue.',
    },
    near_industrial: {
      title: 'Near Industrial & Tech Parks',
      description: 'Convenient commuting options for engineers and professionals.',
    },
    near_metro: {
      title: 'Near Metro Line 1',
      description: 'Save daily commute time near key metro stations.',
    },
    video_discovery: {
      title: 'Real Video Walkthroughs',
      description: 'Inspect the actual space before scheduling an in-person viewing.',
    },
    roommates: {
      title: 'Roommates & Dorms',
      description: 'Budget-friendly living for students and young professionals.',
    },
    pet_friendly: {
      title: 'Pet-Friendly Homes',
      description: 'Verified spaces welcoming your pets, pulled live from active listings.',
    },
    furnished_apartments: {
      title: 'Fully Furnished Apartments',
      description: 'Move-in ready studios, mini apartments, and condominiums.',
    },
    budget_friendly: {
      title: 'Budget-Friendly Picks',
      description: 'Most affordable active rooms sorted directly from live inventory.',
    },
    near_workplaces: {
      title: 'Near Workplaces & Hubs',
      description: 'Convenient commuting options near offices, industrial and tech parks.',
    },
    rental_requests: {
      title: 'Latest Rental Requests',
      description: 'Renters post their criteria so landlords and brokers can propose matching rooms.',
    },
    living_services: {
      title: 'NESTRA Living Services',
      description: 'Moving, cleaning, repairs, internet, and resident services (demo partners).',
    },
    price_insights: {
      title: 'Live Market Price Insights',
      description: 'Calculated live from currently active listings on NESTRA (demo dataset).',
    },
    host_promo: {
      title: 'Manage Properties with NESTRA',
      description: 'Sync availability, contracts, invoices, payment ledgers, and maintenance in one workspace.',
    },
    guides: {
      title: 'Smart Renting Guides',
      description: 'Practical checklists for inspections, leases, and avoiding hidden fees.',
    },
    faq: {
      title: 'Frequently Asked Questions',
      description: 'Quick answers about how NESTRA works.',
    },
  },
};

export function getLocalizedSectionCopy(
  section: HomepageSectionConfig,
  lang: AppLang
): { title: string; description: string } {
  return (SECTIONS_I18N[lang] ?? SECTIONS_I18N.en)[section.key] || { title: section.title, description: section.description };
}

// =========================================================================
// 2. PURE VI & EN LISTING TITLES & DESCRIPTIONS
// =========================================================================
const LISTING_TITLES_EN: Record<string, string> = {
  'tm-101': 'Loft room with high wood mezzanine and large window on D2 Street',
  'tm-102': 'Fully furnished mini apartment with green balcony near HCMUT',
  'tm-103': 'Bright studio with balcony and full kitchen near My Khe Beach',
  'tm-104': '2-story 3-bedroom house with car-accessible alley',
  'tm-105': 'Modern shared dorm with private curtains, utilities included near university',
  'tm-106': 'Newly built loft room in secure central An Cuu neighborhood',
  'tm-107': 'Sunlit 1-bedroom apartment with wide balcony near Old Quarter & West Lake',
  'tm-108': 'Affordable student room with flexible hours near Da Nang Economics Univ.',
  'tm-109': 'Modern 3-story family townhouse near Phu Hoi Market',
  'tm-110': 'Airy ground-floor room with private kitchen near Hang Xanh (Needs confirmation)',
  'tm-111': 'Quiet 4th-floor mezzanine room with Landmark 81 view (Unconfirmed >7 days)',
};

const LISTING_DESCRIPTIONS_EN: Record<string, string> = {
  'tm-101':
    'Newly handed-over room in central Binh Thanh with a cozy wooden mezzanine and high airy ceiling. Large glass window brings in daylight all day. Fingerprint access, flexible hours, private entrance — ideal for 2–3 students or young professionals.',
  'tm-102':
    'Fully furnished mini apartment with bed, wardrobe, refrigerator, inverter AC, and lush balcony overlooking a quiet alley near Ho Chi Minh City University of Technology.',
  'tm-103':
    'Airy private studio just minutes from My Khe Beach, equipped with a full kitchen, private balcony, washing machine, and high-speed Wi-Fi.',
  'tm-104':
    'Spacious 2-story, 3-bedroom house in a wide car-accessible alley. Ideal for a small family or a group of friends sharing a home.',
  'tm-105':
    'Premium wooden bunk dorm with privacy curtains, personal reading lamp, AC, and all-inclusive electricity and water near major campuses.',
  'tm-106':
    'Newly built mezzanine room in a quiet, secure residential area in central An Cuu, Hue. Close to universities and daily amenities.',
  'tm-107':
    'Bright 1-bedroom apartment featuring a generous balcony, modern kitchen, and fast access to West Lake and Hanoi Old Quarter.',
  'tm-108':
    'Value student rental with flexible access hours, no live-in landlord, and quick commuting to Da Nang University of Economics.',
  'tm-109':
    'Modern 3-story townhouse near Phu Hoi Market in Hue, bright living area and spacious bedrooms suited for families.',
  'tm-110':
    'Comfortable ground-floor room with private kitchen area near Hang Xanh Intersection. Fee details require confirmation with the host.',
  'tm-111':
    'Quiet top-floor loft room facing Landmark 81. Availability has not been reconfirmed in over 7 days.',
};

export function getLocalizedListingTitle(id: string, originalTitle: string, lang: AppLang): string {
  if (lang === 'en') return LISTING_TITLES_EN[id] || originalTitle;
  return originalTitle;
}

export function getLocalizedListingDescription(
  id: string,
  originalDescription: string,
  lang: AppLang
): string {
  if (lang === 'en') return LISTING_DESCRIPTIONS_EN[id] || originalDescription;
  return originalDescription;
}

// =========================================================================
// 3. PURE VI & EN COLLECTIONS
// =========================================================================
const COLLECTIONS_EN: Record<string, { title: string; description: string }> = {
  'col-student-budget': { title: 'Student Budget', description: 'Affordable rooms and shared homes near university campuses.' },
  'col-under-2m-person': { title: 'Under 2M VND/person', description: 'Estimated total monthly cost split evenly stays under 2M VND per person.' },
  'col-under-3m': { title: 'Rooms Under 3M VND', description: 'All rentals with base monthly rent up to 3M VND.' },
  'col-studio-under-5m': { title: 'Studios Under 5M VND', description: 'Well-equipped mini apartments and studios under 5M VND/month.' },
  'col-recently-confirmed': { title: 'Recently Confirmed', description: 'Confirmed available by hosts within the last 72 hours.' },
  'col-move-in-now': { title: 'Move In Now', description: 'Vacant units ready for immediate key handover.' },
  'col-verified': { title: 'Verified Homes', description: 'Listings reviewed and verified for transparent rental details.' },
  'col-zero-deposit': { title: 'Zero Deposit', description: 'No upfront security deposit required at lease signing.' },
  'col-low-deposit': { title: 'Low Deposit', description: 'Security deposit capped at 1 month of base rent.' },
  'col-balcony': { title: 'Private Balcony', description: 'Bright spaces with a dedicated balcony for laundry or relaxation.' },
  'col-window': { title: 'Natural Window', description: 'Fresh airflow and natural daylight throughout the room.' },
  'col-furnished': { title: 'Fully Furnished', description: 'Move-in ready with bed, wardrobe, desk, and essential appliances.' },
  'col-ac': { title: 'Air-Conditioned', description: 'Equipped with air conditioning for year-round comfort.' },
  'col-pet': { title: 'Pet-Friendly', description: 'Dogs and cats welcome according to building rules.' },
  'col-no-landlord': { title: 'Private Entrance', description: 'Maximum privacy with no live-in landlord.' },
  'col-free-hours': { title: 'Flexible Hours', description: '24/7 keypad or fingerprint entry with no curfew.' },
  'col-near-uni': { title: 'Near Universities', description: 'Within a short radius of major university campuses.' },
  'col-near-metro': { title: 'Near Metro Line', description: 'Easy commuting around Metro Line 1 stations.' },
  'col-ev': { title: 'EV Charging Ready', description: 'Safe outlets or dedicated charging areas for electric scooters.' },
  'col-wfh': { title: 'Work From Home', description: 'Quiet spaces 25 m²+ with high-speed Wi-Fi and air conditioning.' },
};

const COLLECTIONS_VI_PURE: Record<string, { title: string; description: string }> = {
  'col-furnished': {
    title: 'Đầy đủ nội thất',
    description: 'Có sẵn giường, tủ, nệm, bàn làm việc và thiết bị cơ bản.',
  },
  'col-verified': {
    title: 'Phòng đã xác thực',
    description: 'Tin đăng đã qua kiểm duyệt thực tế với thông tin và chi phí minh bạch.',
  },
  'col-near-metro': {
    title: 'Gần tuyến tàu điện',
    description: 'Thuận tiện di chuyển quanh các nhà ga tuyến số 1.',
  },
  'col-wfh': {
    title: 'Làm việc tại nhà',
    description: 'Yên tĩnh, diện tích từ 25 m², có mạng tốc độ cao và điều hòa.',
  },
};

export function getLocalizedCollection(
  col: RentalCollection,
  lang: AppLang
): { title: string; description: string } {
  if (lang === 'en') return COLLECTIONS_EN[col.id] || { title: col.title, description: col.description };
  return COLLECTIONS_VI_PURE[col.id] || { title: col.title, description: col.description };
}

// =========================================================================
// 4. DISTRICTS & LANDMARKS
// =========================================================================
const DISTRICTS_EN: Record<string, string> = {
  'Quận Bình Thạnh': 'Binh Thanh District',
  'Quận 10': 'District 10',
  'Quận Gò Vấp': 'Go Vap District',
  'TP. Thủ Đức': 'Thu Duc City',
  'Quận 7': 'District 7',
  'Quận Tân Bình': 'Tan Binh District',
  'Quận Cầu Giấy': 'Cau Giay District',
  'Quận Đống Đa': 'Dong Da District',
  'Quận Thanh Xuân': 'Thanh Xuan District',
  'Quận Hai Bà Trưng': 'Hai Ba Trung District',
  'Quận Nam Từ Liêm': 'Nam Tu Liem District',
  'Quận Hải Châu': 'Hai Chau District',
  'Quận Sơn Trà': 'Son Tra District',
  'Quận Ngũ Hành Sơn': 'Ngu Hanh Son District',
  'Quận Liên Chiểu': 'Lien Chieu District',
  'Quận Thanh Khê': 'Thanh Khe District',
  'TP. Huế': 'Hue City',
  'Phường An Cựu': 'An Cuu Ward',
  'Phường Phú Hội': 'Phu Hoi Ward',
  'Phường Xuân Phú': 'Xuan Phu Ward',
  'Phường Vỹ Dạ': 'Vy Da Ward',
};

export function getLocalizedDistrict(district: string, lang: AppLang): string {
  if (lang === 'en') return DISTRICTS_EN[district] || district;
  return district;
}

const LANDMARKS_EN: Record<string, string> = {
  'lm-ueh-b': 'UEH University — Campus B',
  'lm-ueh-n': 'UEH University — Campus N',
  'lm-hutech-d2': 'HUTECH University — Dien Bien Phu Campus',
  'lm-vanlang-3': 'Van Lang University — Campus 3',
  'lm-bachkhoa-q10': 'HCMC University of Technology (HCMUT)',
  'lm-tdtu': 'Ton Duc Thang University (TDTU)',
  'lm-iuh': 'Industrial University of HCMC (IUH)',
  'lm-uel': 'University of Economics & Law (UEL)',
  'lm-fpt-hcm': 'FPT University HCMC',
  'lm-metro-vanthanh': 'Van Thanh Metro Station (Line 1)',
  'lm-metro-thuduc': 'Thu Duc Metro Station (Line 1)',
  'lm-kcn-tanbinh': 'Tan Binh Industrial Park',
  'lm-kcn-cnc': 'Saigon Hi-Tech Park (SHTP)',
  'lm-bv-115': 'People’s Hospital 115',
  'lm-vnu-hn': 'Vietnam National University Hanoi',
  'lm-duytan-office': 'Duy Tan Office Hub',
  'lm-mykhe-dn': 'My Khe Beach & Son Tra',
  'lm-due-hue': 'Hue University of Economics (HCE)',
};

export function getLocalizedLandmarkName(lm: Landmark, lang: AppLang): string {
  if (lang === 'en') return LANDMARKS_EN[lm.id] || lm.name;
  return lm.name;
}

// =========================================================================
// 5. GUIDES & FAQS
// =========================================================================
const GUIDES_EN: Record<string, { title: string; category: string; readTime: string; excerpt: string }> = {
  'guide-1': {
    title: '7 essential checks before signing a rental contract',
    category: 'Contracts & Legal',
    readTime: '4 min read',
    excerpt: 'Review deposit terms, utility pricing, notice periods, and exit conditions carefully before paying.',
  },
  'guide-2': {
    title: 'How to spot fake listings and avoid deposit scams',
    category: 'Renting Safety',
    readTime: '5 min read',
    excerpt: 'Warning signs of below-market bait posts and safe rules for paying a holding deposit.',
  },
  'guide-3': {
    title: 'How to estimate your true monthly living cost accurately',
    category: 'Student Finance',
    readTime: '3 min read',
    excerpt: 'Calculate base rent plus electricity, water, Wi-Fi, parking, and shared fees to stay on budget.',
  },
};

export function getLocalizedGuide(guide: RentalGuideArticle, lang: AppLang) {
  if (lang === 'en' && GUIDES_EN[guide.id]) {
    return { ...guide, ...GUIDES_EN[guide.id] };
  }
  return guide;
}

export function getLocalizedFaqs(lang: AppLang): Array<{ q: string; a: string }> {
  if (lang === 'en') {
    return [
      {
        q: 'How does NESTRA calculate estimated true monthly cost?',
        a: 'NESTRA adds base rent plus estimated electricity, water, internet, parking, waste, and management fees based on your occupant profile. Any missing fee is explicitly marked “Unknown” and never silently counted as 0.',
      },
      {
        q: 'Are map coordinates and distances real driving routes?',
        a: 'In this demo build, coordinates are approximate landmarks and distances are straight-line measurements. Turn-by-turn road routing will be enabled when a live Routing Provider is connected.',
      },
      {
        q: 'Who can leave a verified review?',
        a: 'Only accounts with a completed viewing appointment or an active contract/residency record for that specific unit may publish a verified review.',
      },
      {
        q: 'Are changes saved after refreshing the page?',
        a: 'Yes. Rooms, contracts, invoices, viewings, and saved collections persist locally in your browser using local database storage.',
      },
    ];
  }
  return [
    {
      q: 'Tổng chi phí thực tế hàng tháng trên NESTRA được tính thế nào?',
      a: 'NESTRA cộng tiền thuê cơ bản, ước tính điện, nước, mạng, gửi xe, rác và phí quản lý theo số người dùng của bạn. Các khoản chưa rõ đơn giá luôn ghi rõ “Chưa rõ”, tuyệt đối không tự cộng 0 đ.',
    },
    {
      q: 'Tọa độ và khoảng cách trên bản đồ có phải lộ trình đường bộ thực tế không?',
      a: 'Trong bản thử nghiệm hiện tại, tọa độ là mốc gần đúng và khoảng cách được tính theo đường chim bay. Thời gian di chuyển đường bộ sẽ được bật khi kết nối dịch vụ định tuyến thực tế.',
    },
    {
      q: 'Ai được phép gửi đánh giá xác thực?',
      a: 'Chỉ tài khoản có lịch hẹn xem phòng đã hoàn thành hoặc có hợp đồng cư dân hợp lệ tại phòng đó mới được đăng đánh giá xác thực.',
    },
    {
      q: 'Dữ liệu thay đổi trên bản thử nghiệm có được lưu lại khi tải lại trang không?',
      a: 'Có. Toàn bộ phòng, hợp đồng, hóa đơn, lịch xem và bộ sưu tập cá nhân đều được lưu cục bộ ngay trên trình duyệt của bạn.',
    },
  ];
}

// =========================================================================
// 6. ROLES (100% pure VI / 100% pure EN)
// =========================================================================
const ROLE_LABELS_I18N: Partial<Record<AppLang, Record<RoleKey, string>>> & { vi: Record<RoleKey, string>; en: Record<RoleKey, string> } = {
  vi: {
    guest: 'Khách tham quan',
    seeker: 'Người tìm nhà',
    tenant: 'Khách thuê',
    roommate: 'Bạn ở ghép',
    property_owner: 'Chủ sở hữu',
    landlord: 'Chủ nhà trực tiếp',
    rental_operator: 'Đơn vị vận hành',
    broker: 'Môi giới cá nhân',
    agency_owner: 'Chủ công ty môi giới',
    property_manager: 'Quản lý nhiều tòa nhà',
    building_manager: 'Quản lý một tòa nhà',
    receptionist: 'Lễ tân',
    security_staff: 'Bảo vệ',
    accountant: 'Kế toán',
    maintenance_staff: 'Nhân viên bảo trì',
    housekeeping: 'Vệ sinh / Buồng phòng',
    store_manager: 'Quản lý cửa hàng',
    store_staff: 'Nhân viên cửa hàng',
    delivery_staff: 'Nhân viên giao hàng',
    supplier: 'Nhà cung cấp',
    service_provider: 'Đơn vị dịch vụ',
    iot_admin: 'Quản trị thiết bị thông minh',
    org_admin: 'Quản trị tổ chức',
    moderator: 'Kiểm duyệt viên',
    admin: 'Quản trị nền tảng',
    super_admin: 'Quản trị tối cao',
  },
  en: {
    guest: 'Guest',
    seeker: 'Renter',
    tenant: 'Tenant',
    roommate: 'Roommate',
    property_owner: 'Property Owner',
    landlord: 'Landlord',
    rental_operator: 'Rental Operator',
    broker: 'Broker',
    agency_owner: 'Agency Owner',
    property_manager: 'Property Manager',
    building_manager: 'Building Manager',
    receptionist: 'Receptionist',
    security_staff: 'Security Staff',
    accountant: 'Accountant',
    maintenance_staff: 'Maintenance Staff',
    housekeeping: 'Housekeeping',
    store_manager: 'Store Manager',
    store_staff: 'Store Staff',
    delivery_staff: 'Delivery Staff',
    supplier: 'Supplier',
    service_provider: 'Service Provider',
    iot_admin: 'IoT Admin',
    org_admin: 'Organization Admin',
    moderator: 'Moderator',
    admin: 'Platform Admin',
    super_admin: 'Super Admin',
  },
};

export function getLocalizedRoleLabel(role: RoleKey, lang: AppLang): string {
  return (ROLE_LABELS_I18N[lang] ?? ROLE_LABELS_I18N.en)[role] || role;
}

// =========================================================================
// 7. FORMAT HELPERS
// =========================================================================
export function formatCurrencyLocalized(amount: number, lang: AppLang): string {
  if (lang === 'en') {
    return `${new Intl.NumberFormat('en-US').format(Math.round(amount))} VND`;
  }
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(amount))} đ`;
}

export function formatMonthlyRentLocalized(amount: number, lang: AppLang): string {
  return lang === 'en'
    ? `${formatCurrencyLocalized(amount, 'en')}/mo`
    : `${formatCurrencyLocalized(amount, 'vi')}/tháng`;
}

export function formatRelativeTimeLocalized(iso: string, lang: AppLang): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffMin = Math.max(0, Math.floor(diffMs / 60_000));
  if (diffMin < 1) return lang === 'en' ? 'Just now' : 'Vừa xong';
  if (diffMin < 60) return lang === 'en' ? `${diffMin}m ago` : `${diffMin} phút trước`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return lang === 'en' ? `${diffHours}h ago` : `${diffHours} giờ trước`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return lang === 'en' ? `${diffDays}d ago` : `${diffDays} ngày trước`;
  const d = new Date(iso);
  return lang === 'en'
    ? d.toLocaleDateString('en-US')
    : d.toLocaleDateString('vi-VN');
}

export function translateFeeString(fee: string, lang: AppLang): string {
  if (lang === 'vi' || !fee) return fee;
  return fee
    .replace(/Miễn phí/gi, 'Free')
    .replace(/Chưa rõ/gi, 'Unknown')
    .replace(/(\d[\d.,]*)\s*đ\/người/gi, '$1 VND/person')
    .replace(/(\d[\d.,]*)\s*đ\/kWh/gi, '$1 VND/kWh')
    .replace(/(\d[\d.,]*)\s*đ\/m³/gi, '$1 VND/m³')
    .replace(/(\d[\d.,]*)\s*đ\/xe/gi, '$1 VND/vehicle')
    .replace(/(\d[\d.,]*)\s*đ\/tháng/gi, '$1 VND/mo')
    .replace(/(\d+)\s*xe/gi, '$1 vehicles')
    .replace(/điện nước/gi, 'utilities')
    .replace(/Giá nhà nước/gi, 'Official tariff');
}

export function formatShortPriceLocalized(amount: number, lang: AppLang): string {
  if (amount >= 1_000_000) {
    const millions = amount / 1_000_000;
    const formatted = Number.isInteger(millions)
      ? millions.toString()
      : lang === 'en'
        ? millions.toFixed(1)
        : millions.toFixed(1).replace('.', ',');
    return lang === 'en' ? `${formatted}M VND` : `${formatted} triệu`;
  }
  return formatCurrencyLocalized(amount, lang);
}

export function formatDistanceLocalized(distanceKm: number | null, lang: AppLang): string | null {
  if (distanceKm === null || !Number.isFinite(distanceKm)) return null;
  if (lang === 'en') {
    if (distanceKm < 1) return `~${Math.round(distanceKm * 1000)}m (straight line)`;
    return `~${distanceKm.toFixed(1)} km (straight line)`;
  }
  if (distanceKm < 1) return `~${Math.round(distanceKm * 1000)}m (đường chim bay)`;
  return `~${distanceKm.toFixed(1).replace('.', ',')} km (đường chim bay)`;
}

export function translateCostLineLabel(key: string, fallback: string, lang: AppLang): string {
  if (lang === 'vi') return fallback;
  const map: Record<string, string> = {
    rent: 'Base monthly rent',
    electricity: 'Electricity',
    water: 'Water',
    internet: 'Internet / Wi-Fi',
    parking: 'Motorbike parking',
    service: 'Management & cleaning',
    trash: 'Waste collection',
    other: 'Other fees',
  };
  return map[key] || fallback;
}

export function translateSystemText(text: string | undefined, lang: AppLang): string {
  if (!text || lang === 'vi') return text || '';
  return text
    .replace(/Đã bao gồm trong tiền thuê/gi, 'Included in rent')
    .replace(/Miễn phí/gi, 'Free')
    .replace(/Chưa rõ/gi, 'Unknown')
    .replace(/Theo đồng hồ/gi, 'Metered')
    .replace(/Giá nhà nước/gi, 'Official tariff')
    .replace(/Cần hỏi thêm chủ nhà/gi, 'Confirm with host')
    .replace(/(\d[\d.,]*)\s*đ\/người/gi, '$1 VND/person')
    .replace(/(\d[\d.,]*)\s*đ\/kWh/gi, '$1 VND/kWh')
    .replace(/(\d[\d.,]*)\s*đ\/m³/gi, '$1 VND/m³')
    .replace(/(\d[\d.,]*)\s*đ\/xe/gi, '$1 VND/vehicle')
    .replace(/(\d[\d.,]*)\s*đ\/tháng/gi, '$1 VND/mo')
    .replace(/(\d[\d.,]*)\s*đ\/phòng/gi, '$1 VND/room')
    .replace(/(\d+)\s*người/gi, '$1 person(s)')
    .replace(/(\d+)\s*xe/gi, '$1 vehicle(s)')
    .replace(/Chủ nhà trực tiếp/gi, 'Direct Landlord')
    .replace(/Đơn vị vận hành/gi, 'Rental Operator')
    .replace(/Quản lý tòa nhà/gi, 'Building Manager')
    .replace(/Phản hồi trong\s*(\d+)\s*phút/gi, 'Replies in $1 min')
    .replace(/Phản hồi trong\s*(\d+)\s*giờ/gi, 'Replies in $1 hr')
    .replace(/Phản hồi/gi, 'Response rate')
    .replace(/Phường\s+/g, 'Ward ')
    .replace(/Quận\s+/g, 'District ')
    .replace(/Không tìm thấy tin đăng liên kết\./gi, 'Linked listing not found.')
    .replace(/Phòng hiện không nhận đặt lịch xem\./gi, 'This room is not currently accepting viewing requests.')
    .replace(/Phòng đã được thuê/gi, 'This room is currently occupied')
    .replace(/Phòng đang giữ cọc/gi, 'This room is currently reserved')
    .replace(/Phòng đang bảo trì/gi, 'This room is under maintenance')
    .replace(/Ngày xem không hợp lệ/gi, 'Invalid viewing date')
    .replace(/Bạn cần đăng nhập hoặc có lịch hẹn đã hoàn thành \/ hợp đồng cư dân tại phòng này để gửi đánh giá xác thực\./gi, 'You need a completed viewing appointment or active residency contract for this room to post a verified review.')
    .replace(/Bạn cần có lịch xem đã hoàn thành hoặc hợp đồng cư dân tại phòng này để đánh giá\./gi, 'Only verified viewers or residents of this room can submit a review.')
    .replace(/Chỉ tài khoản đã đi xem phòng hoặc đang\/đã thuê mới được đánh giá\./gi, 'Only verified visitors or tenants may leave a review.');
}

