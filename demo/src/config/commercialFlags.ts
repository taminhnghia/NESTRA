import { getOperatingMode } from './runtimeConfig';

/**
 * Commercial Feature Flags (V3.1.0-beta.1)
 * All monetization capabilities are strictly DISABLED in Beta / Demo mode.
 * No existing Beta feature may be gated behind these flags, and no real
 * invoice/payment may be initiated unless COMMERCIAL_MODE === 'ENABLED'.
 */
export type CommercialFeatureKey =
  | 'LISTING_PACKS'
  | 'PRO_LANDLORD_PLAN'
  | 'PRO_BROKER_PLAN'
  | 'AGENCY_PLAN'
  | 'OPERATOR_PLAN'
  | 'FEATURED_LISTING'
  | 'VERIFIED_LEAD_FEE'
  | 'LIVING_SERVICE_FEE'
  | 'AFFILIATE_OFFERS'
  | 'NESTRA_PRO_INTEGRATION';

export interface CommercialFeatureMeta {
  key: CommercialFeatureKey;
  labelVi: string;
  labelEn: string;
  defaultEnabled: false;
  requiresCommercialMode: true;
  descriptionVi: string;
}

export const COMMERCIAL_FEATURE_CATALOG: readonly CommercialFeatureMeta[] = [
  {
    key: 'LISTING_PACKS',
    labelVi: 'Gói đăng tin theo số lượng',
    labelEn: 'Listing Packs',
    defaultEnabled: false,
    requiresCommercialMode: true,
    descriptionVi: 'Chưa kích hoạt trong bản Beta; đăng tin hiện miễn phí ở chế độ Demo.',
  },
  {
    key: 'PRO_LANDLORD_PLAN',
    labelVi: 'Gói Chủ nhà Chuyên nghiệp',
    labelEn: 'Pro Landlord Plan',
    defaultEnabled: false,
    requiresCommercialMode: true,
    descriptionVi: 'Công cụ báo cáo nâng cao và ưu tiên xác thực khi thương mại hóa.',
  },
  {
    key: 'PRO_BROKER_PLAN',
    labelVi: 'Gói Môi giới Chuyên nghiệp',
    labelEn: 'Pro Broker Plan',
    defaultEnabled: false,
    requiresCommercialMode: true,
    descriptionVi: 'Hạn mức giỏ hàng và quản lý hoa hồng nâng cao cho môi giới.',
  },
  {
    key: 'AGENCY_PLAN',
    labelVi: 'Gói Sàn / Agency',
    labelEn: 'Agency Plan',
    defaultEnabled: false,
    requiresCommercialMode: true,
    descriptionVi: 'Phân quyền đội nhóm môi giới và đối soát đa dự án.',
  },
  {
    key: 'OPERATOR_PLAN',
    labelVi: 'Gói Đơn vị Vận hành / Master Lease',
    labelEn: 'Operator Plan',
    defaultEnabled: false,
    requiresCommercialMode: true,
    descriptionVi: 'Quản lý danh mục nhiều chủ nhà, vận hành nhiều tòa nhà.',
  },
  {
    key: 'FEATURED_LISTING',
    labelVi: 'Tin nổi bật / Đẩy tin',
    labelEn: 'Featured Listing',
    defaultEnabled: false,
    requiresCommercialMode: true,
    descriptionVi: 'Phải gắn nhãn Tài trợ minh bạch và không làm sai lệch điểm Match.',
  },
  {
    key: 'VERIFIED_LEAD_FEE',
    labelVi: 'Phí Lead xác thực',
    labelEn: 'Verified Lead Fee',
    defaultEnabled: false,
    requiresCommercialMode: true,
    descriptionVi: 'Chỉ tính khi khách đồng ý chia sẻ thông tin và có bằng chứng hợp lệ.',
  },
  {
    key: 'LIVING_SERVICE_FEE',
    labelVi: 'Phí dịch vụ đời sống',
    labelEn: 'Living Service Fee',
    defaultEnabled: false,
    requiresCommercialMode: true,
    descriptionVi: 'Chuyển nhà, vệ sinh, lắp đặt internet qua đối tác xác thực.',
  },
  {
    key: 'AFFILIATE_OFFERS',
    labelVi: 'Ưu đãi đối tác (Affiliate)',
    labelEn: 'Affiliate Offers',
    defaultEnabled: false,
    requiresCommercialMode: true,
    descriptionVi: 'Cần công khai nhãn đối tác thương mại trước khi bật.',
  },
  {
    key: 'NESTRA_PRO_INTEGRATION',
    labelVi: 'Kết nối NESTRA Pro Production',
    labelEn: 'NESTRA Pro Live Integration',
    defaultEnabled: false,
    requiresCommercialMode: true,
    descriptionVi: 'Hiện chỉ chạy Mock Contract v3.1.0, chưa kết nối hệ thống thật.',
  },
] as const;

export const DEFAULT_COMMERCIAL_FLAGS: Readonly<Record<CommercialFeatureKey, boolean>> = Object.freeze({
  LISTING_PACKS: false,
  PRO_LANDLORD_PLAN: false,
  PRO_BROKER_PLAN: false,
  AGENCY_PLAN: false,
  OPERATOR_PLAN: false,
  FEATURED_LISTING: false,
  VERIFIED_LEAD_FEE: false,
  LIVING_SERVICE_FEE: false,
  AFFILIATE_OFFERS: false,
  NESTRA_PRO_INTEGRATION: false,
});

export function isCommercialFeatureEnabled(
  key: CommercialFeatureKey,
  overrides?: Partial<Record<CommercialFeatureKey, boolean>>
): boolean {
  const op = getOperatingMode();
  if (op.COMMERCIAL_MODE !== 'ENABLED') return false;
  if (overrides && typeof overrides[key] === 'boolean') return Boolean(overrides[key]);
  return DEFAULT_COMMERCIAL_FLAGS[key];
}

export function getCommercialFlagsSnapshot(): {
  commercialMode: 'DISABLED' | 'ENABLED';
  allDisabled: boolean;
  flags: Record<CommercialFeatureKey, boolean>;
} {
  const op = getOperatingMode();
  const flags = {} as Record<CommercialFeatureKey, boolean>;
  for (const meta of COMMERCIAL_FEATURE_CATALOG) {
    flags[meta.key] = isCommercialFeatureEnabled(meta.key);
  }
  const allDisabled = Object.values(flags).every((v) => !v);
  return {
    commercialMode: op.COMMERCIAL_MODE,
    allDisabled,
    flags,
  };
}

/**
 * Independent Progressive Activation Flags (Vercel-First Architecture).
 * NODE_ENV=production NEVER enables these flags automatically.
 * Every external flag defaults to false and cannot be bypassed via frontend toggle.
 */
export type SystemActivationFlagKey =
  | 'REAL_AUTH_ENABLED'
  | 'REAL_DATABASE_ENABLED'
  | 'REAL_STORAGE_ENABLED'
  | 'REAL_CHAT_ENABLED'
  | 'REAL_PAYMENT_ENABLED'
  | 'EMAIL_ENABLED'
  | 'SMS_ENABLED'
  | 'EXTERNAL_AI_ENABLED'
  | 'NESTRA_PRO_SYNC_ENABLED'
  | 'IOT_ENABLED'
  | 'CAMERA_ENABLED'
  | 'COMMERCIAL_ENABLED'
  | 'SEARCH_INDEXING_ENABLED';

export type ActivationTier =
  | 'REQUIRED_NOW'
  | 'REQUIRED_FOR_MULTI_USER'
  | 'REQUIRED_FOR_COMMERCIAL'
  | 'OPTIONAL'
  | 'NOT_REQUIRED';

export interface SystemActivationFlagMeta {
  key: SystemActivationFlagKey;
  tier: ActivationTier;
  serverGateRequired: true;
  defaultEnabled: false;
  labelVi: string;
  labelEn: string;
}

export const SYSTEM_ACTIVATION_FLAG_CATALOG: readonly SystemActivationFlagMeta[] = [
  { key: 'REAL_DATABASE_ENABLED', tier: 'REQUIRED_FOR_MULTI_USER', serverGateRequired: true, defaultEnabled: false, labelVi: 'Cơ sở dữ liệu thực', labelEn: 'Real Database' },
  { key: 'REAL_AUTH_ENABLED', tier: 'REQUIRED_FOR_MULTI_USER', serverGateRequired: true, defaultEnabled: false, labelVi: 'Xác thực thực', labelEn: 'Real Authentication' },
  { key: 'REAL_STORAGE_ENABLED', tier: 'REQUIRED_FOR_MULTI_USER', serverGateRequired: true, defaultEnabled: false, labelVi: 'Lưu trữ ảnh/file thực', labelEn: 'Real Object Storage' },
  { key: 'REAL_CHAT_ENABLED', tier: 'REQUIRED_FOR_MULTI_USER', serverGateRequired: true, defaultEnabled: false, labelVi: 'Nhắn tin Realtime thực', labelEn: 'Real Realtime Chat' },
  { key: 'REAL_PAYMENT_ENABLED', tier: 'REQUIRED_FOR_COMMERCIAL', serverGateRequired: true, defaultEnabled: false, labelVi: 'Thanh toán thực', labelEn: 'Real Payment Gateway' },
  { key: 'EMAIL_ENABLED', tier: 'REQUIRED_FOR_COMMERCIAL', serverGateRequired: true, defaultEnabled: false, labelVi: 'Gửi Email giao dịch', labelEn: 'Transactional Email' },
  { key: 'SMS_ENABLED', tier: 'REQUIRED_FOR_COMMERCIAL', serverGateRequired: true, defaultEnabled: false, labelVi: 'Gửi SMS / OTP', labelEn: 'SMS / OTP Gateway' },
  { key: 'EXTERNAL_AI_ENABLED', tier: 'OPTIONAL', serverGateRequired: true, defaultEnabled: false, labelVi: 'AI Server Proxy', labelEn: 'External AI Proxy' },
  { key: 'NESTRA_PRO_SYNC_ENABLED', tier: 'REQUIRED_FOR_COMMERCIAL', serverGateRequired: true, defaultEnabled: false, labelVi: 'Đồng bộ NESTRA Pro', labelEn: 'NESTRA Pro Live Sync' },
  { key: 'IOT_ENABLED', tier: 'NOT_REQUIRED', serverGateRequired: true, defaultEnabled: false, labelVi: 'Khóa thông minh / IoT', labelEn: 'Smart Lock / IoT' },
  { key: 'CAMERA_ENABLED', tier: 'NOT_REQUIRED', serverGateRequired: true, defaultEnabled: false, labelVi: 'Camera an ninh', labelEn: 'Camera Integration' },
  { key: 'COMMERCIAL_ENABLED', tier: 'REQUIRED_FOR_COMMERCIAL', serverGateRequired: true, defaultEnabled: false, labelVi: 'Kích hoạt thương mại', labelEn: 'Commercial Activation' },
  { key: 'SEARCH_INDEXING_ENABLED', tier: 'REQUIRED_FOR_COMMERCIAL', serverGateRequired: true, defaultEnabled: false, labelVi: 'Cho phép lập chỉ mục SEO', labelEn: 'Search Indexing' },
] as const;

export const DEFAULT_SYSTEM_ACTIVATION_FLAGS: Readonly<Record<SystemActivationFlagKey, boolean>> = Object.freeze({
  REAL_AUTH_ENABLED: false,
  REAL_DATABASE_ENABLED: false,
  REAL_STORAGE_ENABLED: false,
  REAL_CHAT_ENABLED: false,
  REAL_PAYMENT_ENABLED: false,
  EMAIL_ENABLED: false,
  SMS_ENABLED: false,
  EXTERNAL_AI_ENABLED: false,
  NESTRA_PRO_SYNC_ENABLED: false,
  IOT_ENABLED: false,
  CAMERA_ENABLED: false,
  COMMERCIAL_ENABLED: false,
  SEARCH_INDEXING_ENABLED: false,
});

export function getSystemActivationFlagsSnapshot(): {
  allExternalDisabled: boolean;
  serverEnforced: true;
  flags: Record<SystemActivationFlagKey, boolean>;
} {
  const op = getOperatingMode();
  const isCommercialLive = op.APP_ENV === 'PRODUCTION' && op.DATA_MODE === 'CONNECTED' && op.COMMERCIAL_MODE === 'ENABLED';
  const flags: Record<SystemActivationFlagKey, boolean> = {
    ...DEFAULT_SYSTEM_ACTIVATION_FLAGS,
    REAL_AUTH_ENABLED: op.DATA_MODE === 'CONNECTED' && (op.AUTH_MODE === 'FIREBASE' || op.AUTH_MODE === 'SUPABASE'),
    REAL_DATABASE_ENABLED: op.DATA_MODE === 'CONNECTED',
    REAL_STORAGE_ENABLED: op.STORAGE_MODE === 'CONNECTED' || op.STORAGE_MODE === 'SUPABASE',
    REAL_CHAT_ENABLED: op.CHAT_MODE === 'CONNECTED' || op.CHAT_MODE === 'SUPABASE',
    REAL_PAYMENT_ENABLED: isCommercialLive && op.PAYMENT_MODE === 'LIVE',
    EXTERNAL_AI_ENABLED: op.AI_MODE === 'SERVER_PROXY',
    NESTRA_PRO_SYNC_ENABLED: op.NESTRA_PRO_MODE === 'CONNECTED',
    IOT_ENABLED: op.IOT_MODE === 'CONNECTED',
    CAMERA_ENABLED: op.CAMERA_MODE === 'CONNECTED',
    COMMERCIAL_ENABLED: isCommercialLive,
    SEARCH_INDEXING_ENABLED: op.ALLOW_INDEXING,
  };
  return {
    allExternalDisabled: Object.values(flags).every((v) => !v),
    serverEnforced: true,
    flags,
  };
}
