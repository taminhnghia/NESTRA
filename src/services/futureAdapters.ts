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
