/**
 * NESTRA V1.3.0 — Architecture Preparation Contracts for V1.5 (Smart Building / IoT),
 * V1.6 (NESTRA Mart Retail & Returnable Water Containers), and External Adapters.
 *
 * NOTE: ARCHITECTURE_ONLY — No real hardware, locks, cameras, POS, ERP, or external APIs
 * are connected in Demo Mode.
 */

// =========================================================================
// V1.5 SMART BUILDING & ACCESS HIERARCHY (ARCHITECTURE ONLY)
// =========================================================================

export type AccessHierarchyLevel =
  | 'PROPERTY'
  | 'BUILDING'
  | 'MAIN_GATE'
  | 'PARKING'
  | 'FLOOR'
  | 'APARTMENT'
  | 'ROOM'
  | 'SHARED_AREA';

export interface IoTDevice {
  id: string;
  organizationId: string;
  buildingId: string;
  roomId?: string;
  deviceType: 'SMART_LOCK' | 'GATEWAY' | 'CAMERA' | 'PARKING_SENSOR' | 'ELECTRIC_METER' | 'WATER_METER';
  vendor: string;
  model: string;
  serialMasked: string;
  status: 'ONLINE' | 'OFFLINE' | 'MAINTENANCE';
  lastHeartbeatAt?: string;
  isDemoSimulated: true;
}

export interface AccessGrant {
  id: string;
  organizationId: string;
  userId: string;
  level: AccessHierarchyLevel;
  targetId: string;
  credentialRef: string; // Reference token only — NEVER store raw fingerprint/biometrics!
  validFrom: string;
  validTo: string;
  status: 'ACTIVE' | 'REVOKED' | 'EXPIRED';
  grantedBy: string;
}

export interface AccessEvent {
  id: string;
  organizationId: string;
  deviceId: string;
  grantId?: string;
  eventType: 'UNLOCK' | 'DENIED' | 'EMERGENCY_OVERRIDE' | 'REVOKED';
  occurredAt: string;
}

export interface SmartAccessProvider {
  readonly providerName: string;
  readonly isConnected: false; // Demo isolation — never touches real locks
  issueTemporaryGrant(grant: Omit<AccessGrant, 'id'>): Promise<{ ok: false; reason: string }>;
  revokeGrant(grantId: string): Promise<{ ok: false; reason: string }>;
}

export interface CameraProvider {
  readonly providerName: string;
  readonly isConnected: false;
  getAuthorizedStreamUrl(deviceId: string, actorUserId: string): Promise<{ ok: false; reason: string }>;
}

export interface ParkingProvider {
  readonly providerName: string;
  readonly isConnected: false;
  checkPermit(plateNumber: string, buildingId: string): Promise<{ ok: false; reason: string }>;
}

export interface MeterProvider {
  readonly providerName: string;
  readonly isConnected: false;
  readLatestValue(deviceId: string): Promise<{ ok: false; reason: string }>;
}

// =========================================================================
// V1.6 NESTRA MART & RETURNABLE CONTAINERS (ARCHITECTURE ONLY)
// =========================================================================

export interface MartProduct {
  id: string;
  sku: string;
  barcode?: string;
  category:
    | 'WATER_19L' | 'WATER_20L' | 'BOTTLED_WATER' | 'INSTANT_NOODLES' | 'RICE'
    | 'COFFEE' | 'TEA' | 'MILK' | 'BEVERAGE' | 'TISSUE' | 'LAUNDRY' | 'DISHWASH' | 'PERSONAL_CARE';
  name: string;
  unitOfMeasure: string;
  sellPrice: number; // integer VND
  costPrice: number; // integer VND
  returnableContainerCode?: string;
  containerDepositAmount?: number;
}

export interface ReturnableContainerLedger {
  id: string;
  organizationId: string;
  roomId: string;
  tenantProfileId: string;
  productId: string;
  fullDelivered: number;
  emptyReturned: number;
  heldAtRoom: number;
  lostOrDamaged: number;
  depositHeld: number;
  updatedAt: string;
}

export interface SalesOrderContract {
  id: string;
  organizationId: string;
  roomId: string;
  contractId: string;
  tenantProfileId: string;
  paymentMode: 'PAY_NOW' | 'ON_DELIVERY' | 'ROOM_LEDGER_APPROVED';
  deliveryStatus: 'PENDING' | 'CONFIRMED_DELIVERED' | 'CANCELLED';
  goodsAmount: number; // Separate from rental revenue!
  containerDepositAmount: number; // Separate refundable liability!
}

// =========================================================================
// EXTERNAL INTEGRATION ADAPTERS (NO INVENTED ENDPOINTS)
// =========================================================================

export interface PayoutProvider {
  readonly name: string;
  readonly isConfigured: boolean;
  executePayout(req: { idempotencyKey: string; amount: number; beneficiaryRef: string }): Promise<{ ok: boolean; error?: string }>;
}

export interface ExternalIntegrationAdapter {
  readonly serviceKey:
    | 'NEXO_ERP'
    | 'VINAOFFICE_AI'
    | 'N8N'
    | 'GEMINI_AI'
    | 'PAYMENT_GATEWAY'
    | 'BANK_RECONCILIATION'
    | 'E_SIGNATURE'
    | 'E_TAX_INVOICE'
    | 'SMART_LOCK'
    | 'CAMERA'
    | 'PARKING'
    | 'INVENTORY_POS';
  readonly configured: boolean;
  readonly statusMessage: string;
}
