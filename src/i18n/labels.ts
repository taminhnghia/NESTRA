import type { AmenityKey, RentalCategory } from '../types/rental';
import type { AppLang } from './translations';

export const CATEGORY_LABELS_I18N: Partial<Record<AppLang, Record<RentalCategory, string>>> & { vi: Record<RentalCategory, string>; en: Record<RentalCategory, string> } = {
  vi: {
    all: 'Tất cả',
    'phong-tro': 'Phòng trọ',
    'nha-nguyen-can': 'Nhà nguyên căn',
    'can-ho': 'Căn hộ / Studio',
    'o-ghep': 'Ở ghép',
  },
  en: {
    all: 'All',
    'phong-tro': 'Rooms',
    'nha-nguyen-can': 'Houses',
    'can-ho': 'Apartments / Studio',
    'o-ghep': 'Shared / Roommates',
  },
};

export const AMENITY_LABELS_I18N: Partial<Record<AppLang, Record<AmenityKey, string>>> & { vi: Record<AmenityKey, string>; en: Record<AmenityKey, string> } = {
  vi: {
    'dieu-hoa': 'Điều hòa',
    'gac-lung': 'Gác lửng',
    'gio-tu-do': 'Giờ giấc tự do',
    'khong-chung-chu': 'Không chung chủ',
    'may-giat': 'Máy giặt',
    'cho-de-xe': 'Chỗ để xe',
    'thang-may': 'Thang máy',
    'full-noi-that': 'Đầy đủ nội thất',
    'ban-cong': 'Ban công riêng',
    wifi: 'Wi-Fi tốc độ cao',
  },
  en: {
    'dieu-hoa': 'Air Conditioning',
    'gac-lung': 'Mezzanine',
    'gio-tu-do': 'Flexible Hours',
    'khong-chung-chu': 'Private Entrance',
    'may-giat': 'Washing Machine',
    'cho-de-xe': 'Parking',
    'thang-may': 'Elevator',
    'full-noi-that': 'Fully Furnished',
    'ban-cong': 'Private Balcony',
    wifi: 'High-Speed Wi-Fi',
  },
};

const CITY_MAP_EN: Record<string, string> = {
  'TP. Hồ Chí Minh': 'Ho Chi Minh City',
  'TP. HCM': 'HCMC',
  'Hà Nội': 'Hanoi',
  'Đà Nẵng': 'Da Nang',
  'Thừa Thiên Huế': 'Thua Thien Hue',
  'Huế': 'Hue',
};

const ROOM_STATUS_I18N: Partial<Record<AppLang, Record<string, string>>> & { vi: Record<string, string>; en: Record<string, string> } = {
  vi: {
    ALL: 'Tất cả',
    AVAILABLE: 'Còn trống',
    AVAILABLE_SOON: 'Sắp trống',
    RESERVED: 'Đang giữ cọc',
    OCCUPIED: 'Đang thuê',
    MAINTENANCE: 'Đang bảo trì',
    EXPIRING_SOON: 'Sắp hết hạn',
    RENEWAL_PENDING: 'Chờ gia hạn',
    SCHEDULED: 'Đã lên lịch',
    ACTIVE: 'Đang hiệu lực',
    INACTIVE: 'Ngưng hoạt động',
    PAUSED: 'Tạm dừng',
    ARCHIVED: 'Đã lưu trữ',
    DRAFT: 'Bản nháp',
    PENDING: 'Chờ duyệt',
    PENDING_APPROVAL: 'Chờ phê duyệt',
    PENDING_SIGNATURE: 'Chờ ký kết',
    QUALIFIED: 'Đủ điều kiện',
    APPROVED: 'Đã phê duyệt',
    REJECTED: 'Đã từ chối',
    PAYABLE: 'Chờ chi trả',
    PROCESSING: 'Đang xử lý',
    PARTIALLY_PAID: 'Thanh toán một phần',
    PAID: 'Đã thanh toán',
    NOT_DUE: 'Chưa đến hạn',
    DUE_SOON: 'Sắp đến hạn',
    DUE_TODAY: 'Đến hạn hôm nay',
    OVERDUE: 'Quá hạn',
    ON_HOLD: 'Tạm giữ',
    DISPUTED: 'Đang tranh chấp',
    REVERSED: 'Đã hoàn đảo',
    TERMINATED: 'Đã chấm dứt',
    EXPIRED: 'Đã hết hạn',
    SETTLED: 'Đã tất toán',
    ADJUSTED: 'Đã điều chỉnh',
    CONFIRMED: 'Đã xác nhận',
    COMPLETED: 'Hoàn thành',
    CANCELLED: 'Đã hủy',
    PLANNING: 'Đang lập kế hoạch',
    IN_PROGRESS: 'Đang thi công',
    NEW: 'Mới tiếp nhận',
    CONTACTED: 'Đã liên hệ',
    MATCHING: 'Đang ghép phòng',
    VIEWING_SCHEDULED: 'Đã hẹn xem phòng',
    VIEWED: 'Đã xem phòng',
    NEGOTIATING: 'Đang thương lượng',
    APPLICATION: 'Đang xét hồ sơ',
    CONTRACT_PENDING: 'Chờ ký hợp đồng',
    WON: 'Chốt thành công',
    LOST: 'Chưa thành công',
    PROTECTED: 'Đang bảo lưu',
    DEMO_DRAFT: 'Bản nháp mẫu',
  },
  en: {
    ALL: 'All',
    AVAILABLE: 'Available',
    AVAILABLE_SOON: 'Available soon',
    RESERVED: 'Reserved',
    OCCUPIED: 'Occupied',
    MAINTENANCE: 'Maintenance',
    EXPIRING_SOON: 'Expiring soon',
    RENEWAL_PENDING: 'Renewal pending',
    SCHEDULED: 'Scheduled',
    ACTIVE: 'Active',
    INACTIVE: 'Inactive',
    PAUSED: 'Paused',
    ARCHIVED: 'Archived',
    DRAFT: 'Draft',
    PENDING: 'Pending',
    PENDING_APPROVAL: 'Pending approval',
    PENDING_SIGNATURE: 'Pending signature',
    QUALIFIED: 'Qualified',
    APPROVED: 'Approved',
    REJECTED: 'Rejected',
    PAYABLE: 'Payable',
    PROCESSING: 'Processing',
    PARTIALLY_PAID: 'Partially paid',
    PAID: 'Paid',
    NOT_DUE: 'Not due',
    DUE_SOON: 'Due soon',
    DUE_TODAY: 'Due today',
    OVERDUE: 'Overdue',
    ON_HOLD: 'On hold',
    DISPUTED: 'Disputed',
    REVERSED: 'Reversed',
    TERMINATED: 'Terminated',
    EXPIRED: 'Expired',
    SETTLED: 'Settled',
    ADJUSTED: 'Adjusted',
    CONFIRMED: 'Confirmed',
    COMPLETED: 'Completed',
    CANCELLED: 'Cancelled',
    PLANNING: 'Planning',
    IN_PROGRESS: 'In progress',
    NEW: 'New',
    CONTACTED: 'Contacted',
    MATCHING: 'Matching',
    VIEWING_SCHEDULED: 'Viewing scheduled',
    VIEWED: 'Viewed',
    NEGOTIATING: 'Negotiating',
    APPLICATION: 'Application',
    CONTRACT_PENDING: 'Contract pending',
    WON: 'Won',
    LOST: 'Lost',
    PROTECTED: 'Protected',
    DEMO_DRAFT: 'Demo draft',
  },
};

const OPERATING_MODEL_I18N: Partial<Record<AppLang, Record<string, string>>> & { vi: Record<string, string>; en: Record<string, string> } = {
  vi: {
    DIRECT_RENTAL: 'Cho thuê trực tiếp',
    MASTER_LEASE: 'Thuê lại nguyên căn',
    PROPERTY_MANAGEMENT: 'Quản lý vận hành',
    REVENUE_SHARING: 'Chia sẻ doanh thu',
  },
  en: {
    DIRECT_RENTAL: 'Direct Rental',
    MASTER_LEASE: 'Master Lease',
    PROPERTY_MANAGEMENT: 'Property Management',
    REVENUE_SHARING: 'Revenue Sharing',
  },
};

const COMMISSION_TYPE_I18N: Partial<Record<AppLang, Record<string, string>>> & { vi: Record<string, string>; en: Record<string, string> } = {
  vi: {
    COM01_FIXED: 'Mức cố định',
    COM02_PERCENT_FIRST_MONTH: '% tiền thuê tháng đầu',
    COM03_PERCENT_CONTRACT_VALUE: '% tổng giá trị hợp đồng',
    COM04_PERCENT_COLLECTION: '% tiền thu thực tế',
    COM05_TIERED: 'Bậc thang',
    COM06_DURATION_BASED: 'Theo thời hạn hợp đồng',
    COM07_OCCUPANCY_BONUS: 'Thưởng tỷ lệ lấp đầy',
    COM08_VACANCY_DURATION_BONUS: 'Thưởng theo số ngày trống',
    COM09_RENEWAL: 'Hoa hồng gia hạn',
    COM10_TEAM_SPLIT: 'Chia theo nhóm',
    COM11_PERFORMANCE_BONUS: 'Thưởng hiệu suất',
    COM12_CAMPAIGN_BONUS: 'Thưởng chiến dịch',
  },
  en: {
    COM01_FIXED: 'Fixed Amount',
    COM02_PERCENT_FIRST_MONTH: '% First Month Rent',
    COM03_PERCENT_CONTRACT_VALUE: '% Total Contract Value',
    COM04_PERCENT_COLLECTION: '% Actual Collection',
    COM05_TIERED: 'Tiered',
    COM06_DURATION_BASED: 'Duration Based',
    COM07_OCCUPANCY_BONUS: 'Occupancy Bonus',
    COM08_VACANCY_DURATION_BONUS: 'Vacancy Duration Bonus',
    COM09_RENEWAL: 'Renewal Commission',
    COM10_TEAM_SPLIT: 'Team Split',
    COM11_PERFORMANCE_BONUS: 'Performance Bonus',
    COM12_CAMPAIGN_BONUS: 'Campaign Bonus',
  },
};

const CALCULATION_BASIS_I18N: Partial<Record<AppLang, Record<string, string>>> & { vi: Record<string, string>; en: Record<string, string> } = {
  vi: {
    FIRST_MONTH_RENT: 'Tiền thuê tháng đầu',
    CONTRACT_VALUE: 'Tổng giá trị hợp đồng',
    ACTUAL_COLLECTION: 'Số tiền thực thu',
    FIXED: 'Cố định',
  },
  en: {
    FIRST_MONTH_RENT: 'First month rent',
    CONTRACT_VALUE: 'Total contract value',
    ACTUAL_COLLECTION: 'Actual collection',
    FIXED: 'Fixed',
  },
};

const SCOPE_TYPE_I18N: Partial<Record<AppLang, Record<string, string>>> & { vi: Record<string, string>; en: Record<string, string> } = {
  vi: {
    ORGANIZATION: 'Toàn tổ chức',
    AGENCY: 'Đại lý môi giới',
    BROKER: 'Môi giới cá nhân',
    BUILDING: 'Tòa nhà',
    ROOM: 'Phòng cụ thể',
    LISTING: 'Tin đăng',
    CAMPAIGN: 'Chiến dịch',
  },
  en: {
    ORGANIZATION: 'Organization',
    AGENCY: 'Agency',
    BROKER: 'Individual Broker',
    BUILDING: 'Building',
    ROOM: 'Specific Room',
    LISTING: 'Listing',
    CAMPAIGN: 'Campaign',
  },
};

const PAYMENT_CYCLE_I18N: Partial<Record<AppLang, Record<string, string>>> & { vi: Record<string, string>; en: Record<string, string> } = {
  vi: {
    MONTHLY: 'Hàng tháng',
    BIMONTHLY: '2 tháng / lần',
    QUARTERLY: 'Hàng quý',
    SEMIANNUAL: '6 tháng / lần',
    ANNUAL: 'Hàng năm',
    CUSTOM: 'Tùy chỉnh',
  },
  en: {
    MONTHLY: 'Monthly',
    BIMONTHLY: 'Bimonthly',
    QUARTERLY: 'Quarterly',
    SEMIANNUAL: 'Semiannual',
    ANNUAL: 'Annual',
    CUSTOM: 'Custom',
  },
};

const ESCALATION_TYPE_I18N: Partial<Record<AppLang, Record<string, string>>> & { vi: Record<string, string>; en: Record<string, string> } = {
  vi: {
    NONE: 'Không tăng giá',
    PERCENTAGE: 'Tăng theo tỷ lệ %',
    FIXED_AMOUNT: 'Tăng số tiền cố định',
    STEPPED: 'Tăng theo lộ trình',
  },
  en: {
    NONE: 'None',
    PERCENTAGE: 'Percentage (%)',
    FIXED_AMOUNT: 'Fixed amount (VND)',
    STEPPED: 'Stepped',
  },
};

const APPROVAL_ENTITY_I18N: Partial<Record<AppLang, Record<string, string>>> & { vi: Record<string, string>; en: Record<string, string> } = {
  vi: {
    MASTER_LEASE: 'Hợp đồng thuê gốc',
    COMMISSION: 'Hoa hồng môi giới',
    PAYABLE: 'Công nợ phải trả',
    OWNER_SETTLEMENT: 'Biên bản đối soát chủ nhà',
    LEAD_DISPUTE: 'Tranh chấp khách hàng',
    RENOVATION: 'Dự án cải tạo',
  },
  en: {
    MASTER_LEASE: 'Master Lease',
    COMMISSION: 'Commission',
    PAYABLE: 'Accounts Payable',
    OWNER_SETTLEMENT: 'Owner Settlement',
    LEAD_DISPUTE: 'Lead Dispute',
    RENOVATION: 'Renovation Project',
  },
};

const FEE_TYPE_I18N: Partial<Record<AppLang, Record<string, string>>> & { vi: Record<string, string>; en: Record<string, string> } = {
  vi: {
    FIXED_MONTHLY: 'Phí cố định hàng tháng',
    PERCENT_REVENUE: '% doanh thu',
    PERCENT_COLLECTED: '% thực thu',
    PER_ROOM: 'Theo tổng số phòng',
    PER_OCCUPIED_ROOM: 'Theo phòng đang thuê',
    HYBRID: 'Kết hợp cố định và %',
  },
  en: {
    FIXED_MONTHLY: 'Fixed monthly fee',
    PERCENT_REVENUE: '% of revenue',
    PERCENT_COLLECTED: '% of collections',
    PER_ROOM: 'Per room',
    PER_OCCUPIED_ROOM: 'Per occupied room',
    HYBRID: 'Hybrid',
  },
};

const REVENUE_BASIS_I18N: Partial<Record<AppLang, Record<string, string>>> & { vi: Record<string, string>; en: Record<string, string> } = {
  vi: {
    GROSS_REVENUE: 'Tổng doanh thu',
    ACTUAL_COLLECTION: 'Thực thu',
    NET_OPERATING_RESULT: 'Kết quả vận hành ròng',
  },
  en: {
    GROSS_REVENUE: 'Gross revenue',
    ACTUAL_COLLECTION: 'Actual collection',
    NET_OPERATING_RESULT: 'Net operating result',
  },
};

const FORECAST_SCENARIO_I18N: Partial<Record<AppLang, Record<string, string>>> & { vi: Record<string, string>; en: Record<string, string> } = {
  vi: {
    CONSERVATIVE: 'Thận trọng',
    BASE: 'Cơ sở',
    OPTIMISTIC: 'Tích cực',
  },
  en: {
    CONSERVATIVE: 'Conservative',
    BASE: 'Base',
    OPTIMISTIC: 'Optimistic',
  },
};

const ROLE_LABEL_I18N: Partial<Record<AppLang, Record<string, string>>> & { vi: Record<string, string>; en: Record<string, string> } = {
  vi: {
    operations_manager: 'Quản lý vận hành',
    accountant: 'Kế toán trưởng',
    org_admin: 'Giám đốc điều hành',
  },
  en: {
    operations_manager: 'Operations Manager',
    accountant: 'Accountant',
    org_admin: 'Executive Director',
  },
};

const PAYABLE_CATEGORY_EN: Record<string, string> = {
  AP001: 'Master lease rent',
  AP002: 'Security deposit paid',
  AP003: 'Grid electricity',
  AP004: 'Domestic water',
  AP005: 'Internet & telecom',
  AP006: 'Waste collection',
  AP007: 'Building management fee',
  AP008: 'Security & parking',
  AP009: 'Common cleaning',
  AP010: 'Maintenance & repairs',
  AP011: 'Renovation & CAPEX',
  AP012: 'Furniture & equipment',
  AP013: 'Smart locks & cameras',
  AP014: 'Software & cloud',
  AP015: 'Marketing & listings',
  AP016: 'Broker commission',
  AP017: 'Staff payroll',
  AP018: 'Bonus & allowances',
  AP019: 'Office & admin',
  AP020: 'Fire safety & insurance',
  AP021: 'Legal & accounting',
  AP022: 'Taxes & fees',
  AP023: 'Owner settlement payout',
  AP024: 'Other operating payable',
};

export function getCategoryLabel(category: RentalCategory, lang: AppLang): string {
  return (CATEGORY_LABELS_I18N[lang] ?? CATEGORY_LABELS_I18N.en)[category] || category;
}

export function getAmenityLabel(key: AmenityKey, lang: AppLang): string {
  return (AMENITY_LABELS_I18N[lang] ?? AMENITY_LABELS_I18N.en)[key] || key;
}

export function getCityLabel(city: string, lang: AppLang, compact = false): string {
  if (lang === 'en') {
    if (compact && city === 'TP. Hồ Chí Minh') return 'HCMC';
    if (compact && city === 'Thừa Thiên Huế') return 'Hue';
    return CITY_MAP_EN[city] || city;
  }
  if (compact && city === 'TP. Hồ Chí Minh') return 'TP. HCM';
  if (compact && city === 'Thừa Thiên Huế') return 'Huế';
  return city;
}

export function getRoomStatusLabel(status: string, lang: AppLang): string {
  return (ROOM_STATUS_I18N[lang] ?? ROOM_STATUS_I18N.en)[status] || status;
}

export function getOperatingModelLabel(model: string, lang: AppLang): string {
  return (OPERATING_MODEL_I18N[lang] ?? OPERATING_MODEL_I18N.en)[model] || model;
}

export function getCommissionTypeLabel(type: string, lang: AppLang): string {
  return (COMMISSION_TYPE_I18N[lang] ?? COMMISSION_TYPE_I18N.en)[type] || type;
}

export function getCalculationBasisLabel(basis: string, lang: AppLang): string {
  return (CALCULATION_BASIS_I18N[lang] ?? CALCULATION_BASIS_I18N.en)[basis] || basis;
}

export function getScopeTypeLabel(scope: string, lang: AppLang): string {
  return (SCOPE_TYPE_I18N[lang] ?? SCOPE_TYPE_I18N.en)[scope] || scope;
}

export function getPaymentCycleLabel(cycle: string, lang: AppLang): string {
  return (PAYMENT_CYCLE_I18N[lang] ?? PAYMENT_CYCLE_I18N.en)[cycle] || cycle;
}

export function getEscalationTypeLabel(type: string, lang: AppLang): string {
  return (ESCALATION_TYPE_I18N[lang] ?? ESCALATION_TYPE_I18N.en)[type] || type;
}

export function getApprovalEntityLabel(type: string, lang: AppLang): string {
  return (APPROVAL_ENTITY_I18N[lang] ?? APPROVAL_ENTITY_I18N.en)[type] || type;
}

export function getManagementFeeTypeLabel(type: string, lang: AppLang): string {
  return (FEE_TYPE_I18N[lang] ?? FEE_TYPE_I18N.en)[type] || type;
}

export function getRevenueBasisLabel(basis: string, lang: AppLang): string {
  return (REVENUE_BASIS_I18N[lang] ?? REVENUE_BASIS_I18N.en)[basis] || basis;
}

export function getForecastScenarioLabel(scenario: string, lang: AppLang): string {
  return (FORECAST_SCENARIO_I18N[lang] ?? FORECAST_SCENARIO_I18N.en)[scenario] || scenario;
}

export function getApprovalRoleLabel(role: string, lang: AppLang): string {
  return (ROLE_LABEL_I18N[lang] ?? ROLE_LABEL_I18N.en)[role] || role;
}

export function getPayableCategoryLabelLocalized(code: string, viFallback: string, lang: AppLang): string {
  if (lang === 'en') return PAYABLE_CATEGORY_EN[code] || code;
  return viFallback || code;
}

export function getInvoiceStatusLabel(status: string, lang: AppLang): string {
  const map: Partial<Record<AppLang, Record<string, string>>> & { vi: Record<string, string>; en: Record<string, string> } = {
    vi: {
      PAID: 'Đã thanh toán',
      PARTIAL: 'Thanh toán một phần',
      UNPAID: 'Chưa thanh toán',
      OVERDUE: 'Quá hạn',
      DRAFT: 'Bản nháp',
      CANCELLED: 'Đã hủy',
    },
    en: {
      PAID: 'Paid',
      PARTIAL: 'Partially paid',
      UNPAID: 'Unpaid',
      OVERDUE: 'Overdue',
      DRAFT: 'Draft',
      CANCELLED: 'Cancelled',
    },
  };
  return (map[lang] ?? map.en)[status] || getRoomStatusLabel(status, lang);
}

export function getAppointmentStatusLabel(status: string, lang: AppLang): string {
  const map: Partial<Record<AppLang, Record<string, string>>> & { vi: Record<string, string>; en: Record<string, string> } = {
    vi: {
      PENDING: 'Chờ xác nhận',
      CONFIRMED: 'Đã xác nhận',
      RESCHEDULED: 'Đề xuất đổi giờ',
      DECLINED: 'Từ chối',
      COMPLETED: 'Đã xem xong',
      NO_SHOW: 'Không đến xem',
      CANCELLED: 'Đã hủy',
    },
    en: {
      PENDING: 'Pending confirmation',
      CONFIRMED: 'Confirmed',
      RESCHEDULED: 'Reschedule proposed',
      DECLINED: 'Declined',
      COMPLETED: 'Completed',
      NO_SHOW: 'No show',
      CANCELLED: 'Cancelled',
    },
  };
  return (map[lang] ?? map.en)[status] || getRoomStatusLabel(status, lang);
}

export function getTicketStatusLabel(status: string, lang: AppLang): string {
  const map: Partial<Record<AppLang, Record<string, string>>> & { vi: Record<string, string>; en: Record<string, string> } = {
    vi: {
      OPEN: 'Mới tạo',
      IN_PROGRESS: 'Đang xử lý',
      RESOLVED: 'Đã khắc phục',
      CLOSED: 'Hoàn tất',
    },
    en: {
      OPEN: 'Open',
      IN_PROGRESS: 'In progress',
      RESOLVED: 'Resolved',
      CLOSED: 'Closed',
    },
  };
  return (map[lang] ?? map.en)[status] || getRoomStatusLabel(status, lang);
}

export function getTicketCategoryLabel(cat: string, lang: AppLang): string {
  if (lang === 'vi') return cat;
  const map: Record<string, string> = {
    Điện: 'Electrical',
    Nước: 'Plumbing',
    'Điều hòa': 'Air conditioning',
    'Khóa cửa': 'Locks & doors',
    Khác: 'Other',
  };
  return map[cat] || cat;
}

export function getTicketPriorityLabel(priority: string, lang: AppLang): string {
  if (lang === 'vi') return priority;
  const map: Record<string, string> = {
    Thấp: 'Low',
    'Trung bình': 'Medium',
    Cao: 'High',
    'Khẩn cấp': 'Urgent',
  };
  return map[priority] || priority;
}

export function formatPostedLabel(label: string, lang: AppLang): string {
  if (lang === 'vi' || !label) return label;
  const normalized = label.trim();
  const rules: Array<[RegExp, string | ((...args: string[]) => string)]> = [
    [/^Hôm nay$/i, 'Today'],
    [/^Vừa đăng$/i, 'Just posted'],
    [/^Vừa xác nhận$/i, 'Just confirmed'],
    [/^Đăng\s+(\d+)\s+phút trước$/i, (_, n) => `Posted ${n}m ago`],
    [/^Đăng\s+(\d+)\s+giờ trước$/i, (_, n) => `Posted ${n}h ago`],
    [/^Đăng\s+(\d+)\s+ngày trước$/i, (_, n) => `Posted ${n}d ago`],
    [/^Xác nhận\s+(\d+)\s+phút trước$/i, (_, n) => `Confirmed ${n}m ago`],
    [/^Xác nhận\s+(\d+)\s+giờ trước$/i, (_, n) => `Confirmed ${n}h ago`],
    [/^Xác nhận\s+(\d+)\s+ngày trước$/i, (_, n) => `Confirmed ${n}d ago`],
    [/^(\d+)\s+giờ trước$/i, (_, n) => `${n}h ago`],
    [/^(\d+)\s+ngày trước$/i, (_, n) => `${n}d ago`],
    [/^(\d+)\s+phút trước$/i, (_, n) => `${n}m ago`],
    [/^Cần xác nhận lại$/i, 'Needs reconfirmation'],
  ];
  for (const [pattern, replacement] of rules) {
    if (pattern.test(normalized)) {
      return typeof replacement === 'function'
        ? normalized.replace(pattern, replacement)
        : normalized.replace(pattern, replacement);
    }
  }
  return normalized;
}
