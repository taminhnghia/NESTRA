import type {
  CameraProvider,
  ExternalIntegrationAdapter,
  MeterProvider,
  ParkingProvider,
  PayoutProvider,
  SmartAccessProvider,
} from '../types/futureArchitecture';

/**
 * Isolated Demo Stubs — NEVER touch real hardware, banks, cameras, or external APIs!
 */

export const demoSmartAccessAdapter: SmartAccessProvider = {
  providerName: 'DemoSmartAccessStub (ARCHITECTURE_ONLY)',
  isConnected: false,
  async issueTemporaryGrant() {
    return { ok: false, reason: 'Chưa kết nối thiết bị khóa thông minh thật trong Demo Mode.' };
  },
  async revokeGrant() {
    return { ok: false, reason: 'Chưa kết nối thiết bị khóa thông minh thật trong Demo Mode.' };
  },
};

export const demoCameraAdapter: CameraProvider = {
  providerName: 'DemoCameraStub (ARCHITECTURE_ONLY)',
  isConnected: false,
  async getAuthorizedStreamUrl() {
    return { ok: false, reason: 'Chưa kết nối Camera thật trong Demo Mode.' };
  },
};

export const demoParkingAdapter: ParkingProvider = {
  providerName: 'DemoParkingStub (ARCHITECTURE_ONLY)',
  isConnected: false,
  async checkPermit() {
    return { ok: false, reason: 'Chưa kết nối hệ thống bãi xe thật trong Demo Mode.' };
  },
};

export const demoMeterAdapter: MeterProvider = {
  providerName: 'DemoMeterStub (ARCHITECTURE_ONLY)',
  isConnected: false,
  async readLatestValue() {
    return { ok: false, reason: 'Chưa kết nối công tơ thông minh thật trong Demo Mode.' };
  },
};

export const demoPayoutAdapter: PayoutProvider = {
  name: 'DemoPayoutAdapter (Simulated Only)',
  isConfigured: false,
  async executePayout() {
    return { ok: false, error: 'Chưa kết nối cổng chi trả ngân hàng thật. Demo chỉ mô phỏng ghi nhận.' };
  },
};

export const EXTERNAL_INTEGRATION_STATUS: ExternalIntegrationAdapter[] = [
  { serviceKey: 'NEXO_ERP', configured: false, statusMessage: 'Chưa kết nối — cần API spec & server credentials.' },
  { serviceKey: 'VINAOFFICE_AI', configured: false, statusMessage: 'Chưa kết nối — cần gateway nội bộ.' },
  { serviceKey: 'N8N', configured: false, statusMessage: 'Chưa kết nối — cần webhook URL server-side.' },
  { serviceKey: 'GEMINI_AI', configured: false, statusMessage: 'Chưa kết nối — đang dùng rule-based local.' },
  { serviceKey: 'PAYMENT_GATEWAY', configured: false, statusMessage: 'Chưa kết nối — chỉ mô phỏng ghi nhận thu/chi.' },
  { serviceKey: 'BANK_RECONCILIATION', configured: false, statusMessage: 'Chưa kết nối.' },
  { serviceKey: 'E_SIGNATURE', configured: false, statusMessage: 'Chưa kết nối — hợp đồng đánh dấu DEMO_DRAFT.' },
  { serviceKey: 'E_TAX_INVOICE', configured: false, statusMessage: 'Chưa kết nối.' },
  { serviceKey: 'SMART_LOCK', configured: false, statusMessage: 'ARCHITECTURE_ONLY (V1.5).' },
  { serviceKey: 'CAMERA', configured: false, statusMessage: 'ARCHITECTURE_ONLY (V1.5).' },
  { serviceKey: 'PARKING', configured: false, statusMessage: 'ARCHITECTURE_ONLY (V1.5).' },
  { serviceKey: 'INVENTORY_POS', configured: false, statusMessage: 'ARCHITECTURE_ONLY (V1.6).' },
];

// ==================================================
// VERCEL-FIRST PLUGGABLE SERVICE ADAPTER ARCHITECTURE
// ==================================================

export type AdapterMode = 'LOCAL' | 'DEMO' | 'MOCK' | 'SANDBOX' | 'CONNECTED' | 'DISABLED';

export type IntegrationStatus =
  | 'DISABLED'
  | 'DEMO_ONLY'
  | 'MOCK'
  | 'NOT_CONFIGURED'
  | 'CONFIG_PRESENT'
  | 'SCHEMA_PENDING'
  | 'CONFIGURED'
  | 'CONNECTED'
  | 'DEGRADED'
  | 'ERROR';

export interface BaseServiceAdapter {
  readonly adapterKey: string;
  readonly providerName: string;
  readonly mode: AdapterMode;
  readonly silentFallbackToDemoAllowed: false;
  healthCheck: () => Promise<{ ok: boolean; status: IntegrationStatus; errorMessage?: string }>;
}

export interface DatabaseAdapter extends BaseServiceAdapter {
  readonly adapterKey: 'DATABASE';
  readonly engine: 'LOCAL_IDB' | 'POSTGRESQL_DRIZZLE' | 'SUPABASE_POSTGRES';
}

export interface AuthAdapter extends BaseServiceAdapter {
  readonly adapterKey: 'AUTH';
  readonly provider: 'DEMO_SWITCHER' | 'FIREBASE_AUTH' | 'SUPABASE_AUTH';
}

export interface StorageAdapter extends BaseServiceAdapter {
  readonly adapterKey: 'STORAGE';
  readonly provider: 'BROWSER_LOCAL' | 'S3_COMPATIBLE' | 'SUPABASE_STORAGE';
}

export interface ChatAdapter extends BaseServiceAdapter {
  readonly adapterKey: 'CHAT';
  readonly provider: 'LOCAL_STATE' | 'SUPABASE_REALTIME' | 'WEBSOCKET_SERVICE';
}

export type PaymentProviderCandidate = 'SANDBOX_LOCAL' | 'PAYOS' | 'VNPAY' | 'MOMO' | 'OTHER';

export type PaymentUseCase =
  | 'RENT'
  | 'DEPOSIT'
  | 'ELECTRICITY'
  | 'WATER'
  | 'SERVICE_FEE'
  | 'MANAGEMENT_FEE'
  | 'PARKING_FEE'
  | 'PLATFORM_FEE'
  | 'LISTING_PACK'
  | 'ADVERTISING'
  | 'PRODUCT_PURCHASE'
  | 'SERVICE_PURCHASE'
  | 'BROKER_COMMISSION';

export interface PaymentGatewayAdapter extends BaseServiceAdapter {
  readonly adapterKey: 'PAYMENT';
  readonly provider: PaymentProviderCandidate;
  readonly supportsClientSidePaidConfirmation: false;
  readonly escrowOrAutoSplitEnabled: false;
  createPaymentRequest: (input: {
    referenceCode: string;
    amountVnd: number;
    useCase: PaymentUseCase;
    idempotencyKey: string;
  }) => Promise<{ ok: boolean; providerRef?: string; status: 'PENDING_SERVER_VERIFICATION' | 'REJECTED'; error?: string }>;
  verifyWebhookServerSide: (input: {
    providerRef: string;
    signature: string;
    rawBody: string;
  }) => Promise<{ verified: boolean; reason?: string }>;
}

export interface AIAdapter extends BaseServiceAdapter {
  readonly adapterKey: 'AI';
  readonly provider: 'LOCAL_RULE_ENGINE' | 'SERVER_GEMINI_PROXY';
}

export interface NotificationAdapter extends BaseServiceAdapter {
  readonly adapterKey: 'NOTIFICATION';
  readonly provider: 'IN_APP_LOCAL' | 'MULTI_CHANNEL_SERVER';
}

export interface MapAdapter extends BaseServiceAdapter {
  readonly adapterKey: 'MAP';
  readonly provider: 'OSM_LEAFLET' | 'GOOGLE_MAPS';
}

export interface NestraProAdapter extends BaseServiceAdapter {
  readonly adapterKey: 'NESTRA_PRO';
  readonly contractVersion: string;
  readonly forbidsBiometricsAndLockCodes: true;
  readonly forbidsAutoLockOnDebt: true;
}

export interface IoTAdapter extends BaseServiceAdapter {
  readonly adapterKey: 'IOT';
  readonly forbidsAutoLockOnDebt: true;
}

export interface CameraAdapter extends BaseServiceAdapter {
  readonly adapterKey: 'CAMERA';
  readonly forbidsUnscopedCredentials: true;
}

export type SystemIntegrationGroup =
  | 'HOSTING'
  | 'DATABASE'
  | 'AUTHENTICATION'
  | 'STORAGE'
  | 'REALTIME'
  | 'PAYMENT'
  | 'EMAIL'
  | 'SMS'
  | 'AI'
  | 'MAPS'
  | 'NESTRA_PRO'
  | 'SMART_LOCK'
  | 'CAMERA'
  | 'COMMERCIAL_MODE';

export interface SystemIntegrationEntry {
  group: SystemIntegrationGroup;
  labelVi: string;
  labelEn: string;
  provider: string;
  mode: AdapterMode;
  configurationStatus: 'NOT_REQUIRED_FOR_BETA' | 'NOT_CONFIGURED' | 'CONFIGURED';
  connectionStatus: IntegrationStatus;
  lastSuccessfulCheck: string | null;
  lastError: string | null;
  requiredEnvVars: string[];
  activationPrerequisitesVi: string;
  tier: 'REQUIRED_NOW' | 'REQUIRED_FOR_MULTI_USER' | 'REQUIRED_FOR_COMMERCIAL' | 'OPTIONAL' | 'NOT_REQUIRED';
}

/**
 * Returns the 14 System Control Center integration entries using strictly non-secret metadata.
 * Never reads or returns secret keys, private tokens, or browser-stored credentials.
 */
export function getSystemIntegrationsCatalog(input: {
  appEnv: string;
  dataMode: string;
  authMode: string;
  storageMode: string;
  chatMode: string;
  paymentMode: string;
  aiMode: string;
  commercialMode: string;
}): SystemIntegrationEntry[] {
  const isConnected = input.dataMode === 'CONNECTED';
  const isCommercial = input.commercialMode === 'ENABLED' && input.appEnv === 'PRODUCTION' && isConnected;

  return [
    {
      group: 'HOSTING',
      labelVi: 'Hosting & CDN',
      labelEn: 'Hosting & CDN',
      provider: 'Vercel Hosting + CDN + Functions',
      mode: 'CONNECTED',
      configurationStatus: 'CONFIGURED',
      connectionStatus: 'CONFIGURED',
      lastSuccessfulCheck: null,
      lastError: null,
      requiredEnvVars: [],
      activationPrerequisitesVi: 'Đang dùng cấu hình Zero-External-Config trên Vercel (không cần VPS).',
      tier: 'REQUIRED_NOW',
    },
    {
      group: 'DATABASE',
      labelVi: 'Cơ sở dữ liệu',
      labelEn: 'Database',
      provider: isConnected ? 'Supabase PostgreSQL (RLS)' : 'IndexedDB / localStorage (Browser)',
      mode: isConnected ? 'CONNECTED' : 'DEMO',
      configurationStatus: isConnected ? 'CONFIGURED' : 'NOT_REQUIRED_FOR_BETA',
      connectionStatus: isConnected ? 'CONFIG_PRESENT' : 'DEMO_ONLY',
      lastSuccessfulCheck: null,
      lastError: null,
      requiredEnvVars: ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SECRET_KEY (server-only)'],
      activationPrerequisitesVi: 'Phải chạy SQL migrations 001→012 và xác minh RLS trước khi coi là CONNECTED.',
      tier: 'REQUIRED_FOR_MULTI_USER',
    },
    {
      group: 'AUTHENTICATION',
      labelVi: 'Xác thực (Auth)',
      labelEn: 'Authentication',
      provider: input.authMode === 'SUPABASE' ? 'Supabase Auth (Email / OAuth)' : input.authMode === 'FIREBASE' ? 'Firebase Auth JWT' : 'Demo Role Switcher',
      mode: input.authMode === 'SUPABASE' || input.authMode === 'FIREBASE' ? 'CONNECTED' : 'DEMO',
      configurationStatus: input.authMode === 'SUPABASE' || input.authMode === 'FIREBASE' ? 'CONFIGURED' : 'NOT_REQUIRED_FOR_BETA',
      connectionStatus: input.authMode === 'SUPABASE' || input.authMode === 'FIREBASE' ? 'CONFIG_PRESENT' : 'DEMO_ONLY',
      lastSuccessfulCheck: null,
      lastError: null,
      requiredEnvVars: ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY'],
      activationPrerequisitesVi: 'Tắt hoàn toàn demo role switcher khi bật chế độ đa người dùng; vai trò admin cần duyệt server-side.',
      tier: 'REQUIRED_FOR_MULTI_USER',
    },
    {
      group: 'STORAGE',
      labelVi: 'Lưu trữ ảnh & tệp',
      labelEn: 'Object Storage',
      provider: input.storageMode === 'SUPABASE' || input.storageMode === 'CONNECTED' ? 'Supabase Storage Buckets' : 'Browser Local / Static Assets',
      mode: input.storageMode === 'SUPABASE' || input.storageMode === 'CONNECTED' ? 'CONNECTED' : 'LOCAL',
      configurationStatus: input.storageMode === 'SUPABASE' || input.storageMode === 'CONNECTED' ? 'CONFIGURED' : 'NOT_REQUIRED_FOR_BETA',
      connectionStatus: input.storageMode === 'SUPABASE' || input.storageMode === 'CONNECTED' ? 'CONFIG_PRESENT' : 'DEMO_ONLY',
      lastSuccessfulCheck: null,
      lastError: null,
      requiredEnvVars: ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY'],
      activationPrerequisitesVi: 'Chạy migration 009_storage_policies.sql; tài liệu riêng tư dùng signed URL ngắn hạn.',
      tier: 'REQUIRED_FOR_MULTI_USER',
    },
    {
      group: 'REALTIME',
      labelVi: 'Chat & Realtime',
      labelEn: 'Realtime & Chat',
      provider: input.chatMode === 'SUPABASE' || input.chatMode === 'CONNECTED' ? 'Supabase Realtime (Scoped)' : 'Local In-App State',
      mode: input.chatMode === 'SUPABASE' || input.chatMode === 'CONNECTED' ? 'CONNECTED' : 'LOCAL',
      configurationStatus: input.chatMode === 'SUPABASE' || input.chatMode === 'CONNECTED' ? 'CONFIGURED' : 'NOT_REQUIRED_FOR_BETA',
      connectionStatus: input.chatMode === 'SUPABASE' || input.chatMode === 'CONNECTED' ? 'CONFIG_PRESENT' : 'DEMO_ONLY',
      lastSuccessfulCheck: null,
      lastError: null,
      requiredEnvVars: ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY'],
      activationPrerequisitesVi: 'Chỉ subscribe bảng được cấp phép theo RLS (messages, appointments, offers, notifications).',
      tier: 'REQUIRED_FOR_MULTI_USER',
    },
    {
      group: 'PAYMENT',
      labelVi: 'Cổng thanh toán',
      labelEn: 'Payment Gateway',
      provider: isCommercial ? 'payOS (Server-Verified Webhook)' : 'payOS Ready (Disabled)',
      mode: isCommercial ? 'CONNECTED' : 'DISABLED',
      configurationStatus: isCommercial ? 'CONFIGURED' : 'NOT_CONFIGURED',
      connectionStatus: isCommercial ? 'CONFIG_PRESENT' : 'DISABLED',
      lastSuccessfulCheck: null,
      lastError: null,
      requiredEnvVars: ['PAYOS_CLIENT_ID', 'PAYOS_API_KEY', 'PAYOS_CHECKSUM_KEY', 'APP_BASE_URL (server-only)'],
      activationPrerequisitesVi: 'Chỉ xác nhận PAID qua webhook HMAC phía server; không bật ví giữ tiền/escrow/auto-split.',
      tier: 'REQUIRED_FOR_COMMERCIAL',
    },
    {
      group: 'EMAIL',
      labelVi: 'Email giao dịch',
      labelEn: 'Email',
      provider: 'Resend / SES / SendGrid (Candidate)',
      mode: 'DISABLED',
      configurationStatus: 'NOT_CONFIGURED',
      connectionStatus: 'NOT_CONFIGURED',
      lastSuccessfulCheck: null,
      lastError: null,
      requiredEnvVars: ['EMAIL_API_KEY (server-only)', 'EMAIL_FROM'],
      activationPrerequisitesVi: 'Cần xác minh SPF/DKIM tên miền trước khi gửi email thật.',
      tier: 'REQUIRED_FOR_COMMERCIAL',
    },
    {
      group: 'SMS',
      labelVi: 'SMS / OTP',
      labelEn: 'SMS / OTP',
      provider: 'VN SMS Brandname Gateway (Candidate)',
      mode: 'DISABLED',
      configurationStatus: 'NOT_CONFIGURED',
      connectionStatus: 'NOT_CONFIGURED',
      lastSuccessfulCheck: null,
      lastError: null,
      requiredEnvVars: ['SMS_GATEWAY_TOKEN (server-only)'],
      activationPrerequisitesVi: 'Cần đăng ký Brandname và giới hạn tốc độ chống spam OTP.',
      tier: 'OPTIONAL',
    },
    {
      group: 'AI',
      labelVi: 'Trí tuệ nhân tạo (AI)',
      labelEn: 'AI Search & Assist',
      provider: input.aiMode === 'SERVER_PROXY' ? 'Server Gemini Proxy' : 'Local Rule Engine',
      mode: input.aiMode === 'SERVER_PROXY' ? 'CONNECTED' : 'LOCAL',
      configurationStatus: input.aiMode === 'SERVER_PROXY' ? 'CONFIGURED' : 'NOT_REQUIRED_FOR_BETA',
      connectionStatus: input.aiMode === 'SERVER_PROXY' ? 'CONFIGURED' : 'DEMO_ONLY',
      lastSuccessfulCheck: null,
      lastError: null,
      requiredEnvVars: ['GEMINI_API_KEY (server-only)'],
      activationPrerequisitesVi: 'Không đặt API key trong VITE_*; luôn proxy qua backend có rate limit.',
      tier: 'OPTIONAL',
    },
    {
      group: 'MAPS',
      labelVi: 'Bản đồ & định tuyến',
      labelEn: 'Maps & Routing',
      provider: 'OpenStreetMap + Leaflet',
      mode: 'LOCAL',
      configurationStatus: 'NOT_REQUIRED_FOR_BETA',
      connectionStatus: 'DEMO_ONLY',
      lastSuccessfulCheck: null,
      lastError: null,
      requiredEnvVars: [],
      activationPrerequisitesVi: 'Leaflet hoạt động ngay không cần API key; Google Maps chỉ là tùy chọn nâng cao.',
      tier: 'REQUIRED_NOW',
    },
    {
      group: 'NESTRA_PRO',
      labelVi: 'NESTRA Pro ERP Bridge',
      labelEn: 'NESTRA Pro Integration',
      provider: 'Mock Contract v3.2.0',
      mode: 'MOCK',
      configurationStatus: 'NOT_CONFIGURED',
      connectionStatus: 'MOCK',
      lastSuccessfulCheck: null,
      lastError: null,
      requiredEnvVars: ['NESTRA_PRO_WEBHOOK_SECRET (server-only)', 'NESTRA_PRO_API_BASE'],
      activationPrerequisitesVi: 'Cấm truyền sinh trắc học, mật khẩu camera, mã khóa riêng; cấm tự khóa cửa vì công nợ.',
      tier: 'REQUIRED_FOR_COMMERCIAL',
    },
    {
      group: 'SMART_LOCK',
      labelVi: 'Khóa thông minh / IoT',
      labelEn: 'Smart Lock / IoT',
      provider: 'Disabled Stub (Architecture Only)',
      mode: 'DISABLED',
      configurationStatus: 'NOT_CONFIGURED',
      connectionStatus: 'DISABLED',
      lastSuccessfulCheck: null,
      lastError: null,
      requiredEnvVars: ['IOT_PROVIDER_KEY (server-only)'],
      activationPrerequisitesVi: 'Thuộc phạm vi NESTRA Pro; nghiêm cấm tự động khóa cửa do công nợ.',
      tier: 'NOT_REQUIRED',
    },
    {
      group: 'CAMERA',
      labelVi: 'Camera an ninh',
      labelEn: 'Camera Integration',
      provider: 'Disabled Stub (Architecture Only)',
      mode: 'DISABLED',
      configurationStatus: 'NOT_CONFIGURED',
      connectionStatus: 'DISABLED',
      lastSuccessfulCheck: null,
      lastError: null,
      requiredEnvVars: ['CAMERA_GATEWAY_TOKEN (server-only)'],
      activationPrerequisitesVi: 'Không lưu credentials camera trong trình duyệt hay đồng bộ sang marketplace.',
      tier: 'NOT_REQUIRED',
    },
    {
      group: 'COMMERCIAL_MODE',
      labelVi: 'Chế độ thương mại',
      labelEn: 'Commercial Mode',
      provider: 'Server-Gated Feature Flags',
      mode: isCommercial ? 'CONNECTED' : 'DISABLED',
      configurationStatus: isCommercial ? 'CONFIGURED' : 'NOT_CONFIGURED',
      connectionStatus: isCommercial ? 'CONFIGURED' : 'DISABLED',
      lastSuccessfulCheck: null,
      lastError: null,
      requiredEnvVars: ['VITE_APP_ENV=PRODUCTION', 'VITE_DATA_MODE=CONNECTED', 'VITE_COMMERCIAL_MODE=ENABLED'],
      activationPrerequisitesVi: 'NODE_ENV=production trên Vercel KHÔNG tự động bật thương mại.',
      tier: 'REQUIRED_FOR_COMMERCIAL',
    },
  ];
}
