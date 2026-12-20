import type { AmenityKey, AutoSearchAlert, RentalCategory, VideoChapter } from './rental';
import type { BrandOverrides, FeatureFlags, InvoiceStatus, RoomStatus, TicketStatus } from './saas';

export type RoleKey =
  | 'guest'
  | 'seeker'
  | 'tenant'
  | 'landlord'
  | 'property_manager'
  | 'accountant'
  | 'maintenance_staff'
  | 'admin'
  | 'super_admin';

export type PermissionKey =
  | 'marketplace:read'
  | 'booking:create'
  | 'booking:manage'
  | 'host:access'
  | 'rooms:manage'
  | 'rooms:confirm_availability'
  | 'contracts:manage'
  | 'invoices:manage'
  | 'payments:record'
  | 'payments:refund'
  | 'meters:record'
  | 'maintenance:create'
  | 'maintenance:manage'
  | 'tenant:access'
  | 'admin:access'
  | 'verify:moderate'
  | 'brand:manage'
  | 'data:manage';

export type AppointmentStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'RESCHEDULED'
  | 'DECLINED'
  | 'CANCELLED'
  | 'COMPLETED'
  | 'NO_SHOW';

export type UnifiedContractStatus =
  | 'DRAFT'
  | 'ACTIVE'
  | 'EXPIRING_SOON'
  | 'RENEWED'
  | 'TERMINATED'
  | 'EXPIRED';

export type PaymentMethod = 'BANK_TRANSFER' | 'CASH' | 'QR_DEMO' | 'EWALLET_DEMO' | 'REFUND';

export type PaymentStatus = 'COMPLETED' | 'REFUNDED' | 'VOID';

export type DepositEntryType = 'COLLECTED' | 'DEDUCTION' | 'REFUNDED' | 'ADJUSTMENT';

export interface Organization {
  id: string;
  name: string;
  slug: string;
  city: string;
  contactEmail: string;
  contactPhone: string;
  ownerUserId: string;
  createdAt: string;
}

export interface DemoUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: RoleKey;
  organizationIds: string[];
  avatarInitials: string;
  description: string;
}

export interface PropertyBuilding {
  id: string;
  organizationId: string;
  landlordUserId: string;
  name: string;
  slug: string;
  city: string;
  district: string;
  ward: string;
  address: string;
  floors: number;
  coverImage: string;
  nearbyPlaces: string[];
  createdAt: string;
}

export interface Floor {
  id: string;
  buildingId: string;
  number: number;
  label: string;
}

export interface Room {
  id: string;
  organizationId: string;
  buildingId: string;
  floorId: string;
  floor: number;
  code: string;
  category: Exclude<RentalCategory, 'all'>;
  area: number;
  maxOccupants: number;
  baseRent: number; // integer VND
  depositAmount: number; // integer VND
  status: RoomStatus;
  lastConfirmedAt: string; // Full ISO timestamp
  electricityRate: number; // VND/kWh (0 if included)
  electricityMode: 'PER_KWH' | 'STATE_RATE' | 'INCLUDED' | 'UNKNOWN';
  waterRate: number; // VND per unit/person/month
  waterMode: 'PER_PERSON' | 'PER_M3' | 'FLAT' | 'STATE_RATE' | 'INCLUDED' | 'UNKNOWN';
  internetFee: number; // VND/month
  internetMode: 'INCLUDED' | 'FLAT' | 'SELF_SETUP' | 'UNKNOWN';
  parkingFee: number; // VND/motorbike/month
  parkingMode: 'INCLUDED' | 'FLAT' | 'UNKNOWN';
  garbageFee: number; // VND/month
  managementFee: number; // VND/month
  amenities: AmenityKey[];
  prevElectricityReading: number;
  currElectricityReading: number;
  prevWaterReading: number;
  currWaterReading: number;
  updatedAt: string;
}

export interface Bed {
  id: string;
  roomId: string;
  code: string;
  status: 'AVAILABLE' | 'OCCUPIED' | 'MAINTENANCE';
}

export interface Listing {
  id: string;
  slug: string;
  organizationId: string;
  buildingId: string;
  landlordUserId: string;
  title: string;
  category: Exclude<RentalCategory, 'all'>;
  images: string[];
  hasVideoReview: boolean;
  videoDuration?: string;
  videoChapters?: VideoChapter[];
  description: string;
  landlordName: string;
  landlordPhone: string;
  landlordRole: string;
  landlordResponseRate: string;
  postedAt: string; // Full ISO timestamp
  verified: boolean;
  status: 'PUBLISHED' | 'HIDDEN' | 'DRAFT';
  isUserPosted?: boolean;
}

export interface ListingUnit {
  id: string;
  listingId: string;
  roomId: string;
  isPrimary: boolean;
}

export interface TenantProfile {
  id: string;
  userId?: string;
  fullName: string;
  phone: string;
  email: string;
  idNumberMasked: string;
  createdAt: string;
}

export interface Occupancy {
  id: string;
  organizationId: string;
  roomId: string;
  tenantProfileId: string;
  contractId: string;
  moveInDate: string;
  moveOutDate?: string;
  status: 'ACTIVE' | 'ENDED';
  createdAt: string;
}

export interface Contract {
  id: string;
  organizationId: string;
  buildingId: string;
  roomId: string;
  tenantProfileId: string;
  roomCode: string;
  buildingName: string;
  tenantName: string;
  tenantPhone: string;
  monthlyRent: number;
  depositRequired: number;
  depositHeld: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  status: UnifiedContractStatus;
  inviteCode: string;
  note?: string;
  signedMode: 'DEMO_DRAFT'; // Explicitly NOT legally binding e-signature
  createdAt: string;
  updatedAt: string;
}

export interface ViewingSlot {
  id: string;
  organizationId: string;
  buildingId: string;
  roomId?: string;
  date: string; // YYYY-MM-DD
  timeSlot: string;
  capacity: number;
  bookedCount: number;
}

export interface Appointment {
  id: string;
  organizationId: string;
  listingId: string;
  roomId: string;
  buildingId: string;
  listingTitle: string;
  seekerUserId?: string;
  visitorName: string;
  visitorPhone: string;
  date: string;
  timeSlot: string;
  note: string;
  status: AppointmentStatus;
  hostNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Reservation {
  id: string;
  organizationId: string;
  roomId: string;
  seekerUserId?: string;
  customerName: string;
  customerPhone: string;
  holdFeeDemo: number;
  expiresAt: string;
  status: 'ACTIVE' | 'CONVERTED' | 'EXPIRED' | 'CANCELLED';
  createdAt: string;
}

export interface InvoiceItem {
  id: string;
  label: string;
  category: 'RENT' | 'ELECTRICITY' | 'WATER' | 'INTERNET' | 'PARKING' | 'SERVICE' | 'OTHER';
  quantity: number;
  unitPrice: number;
  amount: number;
}

export interface Invoice {
  id: string;
  organizationId: string;
  contractId: string;
  roomId: string;
  tenantProfileId: string;
  period: string; // MM/YYYY
  roomCode: string;
  buildingName: string;
  tenantName: string;
  items: InvoiceItem[];
  rentAmount: number;
  electricityAmount: number;
  waterAmount: number;
  internetAmount: number;
  otherFee: number;
  totalAmount: number;
  paidAmount: number;
  overpaidAmount: number;
  dueDate: string; // YYYY-MM-DD
  status: InvoiceStatus;
  issuedAt: string;
  isFrozen: boolean;
}

export interface Payment {
  id: string;
  organizationId: string;
  invoiceId: string;
  contractId: string;
  roomId: string;
  payerName: string;
  amount: number; // positive integer VND; negative only for REFUND entries
  method: PaymentMethod;
  status: PaymentStatus;
  referenceCode: string;
  idempotencyKey: string;
  note: string;
  recordedByUserId: string;
  createdAt: string;
}

export interface PaymentAllocation {
  id: string;
  paymentId: string;
  invoiceId: string;
  amount: number;
  createdAt: string;
}

export interface DepositLedgerEntry {
  id: string;
  organizationId: string;
  contractId: string;
  roomId: string;
  tenantProfileId: string;
  type: DepositEntryType;
  amount: number; // positive for COLLECTED, negative for REFUNDED/DEDUCTION
  note: string;
  createdAt: string;
}

export interface Meter {
  id: string;
  roomId: string;
  type: 'ELECTRICITY' | 'WATER';
  serialNumber: string;
  installedAt: string;
  active: boolean;
}

export interface MeterReading {
  id: string;
  organizationId: string;
  roomId: string;
  meterType: 'ELECTRICITY' | 'WATER';
  period: string; // MM/YYYY
  previousValue: number;
  currentValue: number;
  usage: number;
  isMeterReplacement: boolean;
  replacementNote?: string;
  recordedByUserId: string;
  recordedAt: string;
}

export interface MaintenanceTicket {
  id: string;
  organizationId: string;
  roomId: string;
  roomCode: string;
  buildingName: string;
  contractId?: string;
  reporterUserId?: string;
  reporterName: string;
  title: string;
  category: 'Điện' | 'Nước' | 'Điều hòa' | 'Khóa cửa' | 'Khác';
  priority: 'Thấp' | 'Trung bình' | 'Cao';
  description: string;
  estimatedCost: number;
  actualCost?: number;
  status: TicketStatus;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  recipientUserId: string; // '*' means visible to current user in broadcast demo
  organizationId?: string;
  title: string;
  message: string;
  type: 'BOOKING' | 'CONTRACT' | 'INVOICE' | 'PAYMENT' | 'MAINTENANCE' | 'SYSTEM' | 'VERIFY';
  linkPath?: string;
  read: boolean;
  createdAt: string;
}

export interface VerificationRecord {
  id: string;
  listingId: string;
  roomId: string;
  status: 'VERIFIED' | 'PENDING' | 'REVOKED';
  verifiedByUserId?: string;
  verifiedAt?: string;
  note: string;
}

export interface RoomStatusHistory {
  id: string;
  roomId: string;
  organizationId: string;
  fromStatus: RoomStatus;
  toStatus: RoomStatus;
  reason: string;
  changedByUserId: string;
  changedAt: string;
}

export interface AuditLog {
  id: string;
  organizationId?: string;
  actorUserId: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
}

export interface MigrationReport {
  schemaVersion: number;
  migratedAt: string;
  sourceKeysFound: string[];
  migratedCounts: Record<string, number>;
  skippedDuplicates: number;
  errors: string[];
}

export interface UnifiedDatabaseState {
  schemaVersion: number;
  seedVersion: string;
  updatedAt: string;
  organizations: Organization[];
  users: DemoUser[];
  buildings: PropertyBuilding[];
  floors: Floor[];
  rooms: Room[];
  beds: Bed[];
  listings: Listing[];
  listingUnits: ListingUnit[];
  tenantProfiles: TenantProfile[];
  occupancies: Occupancy[];
  contracts: Contract[];
  viewingSlots: ViewingSlot[];
  appointments: Appointment[];
  reservations: Reservation[];
  invoices: Invoice[];
  payments: Payment[];
  paymentAllocations: PaymentAllocation[];
  depositLedger: DepositLedgerEntry[];
  meters: Meter[];
  meterReadings: MeterReading[];
  tickets: MaintenanceTicket[];
  notifications: NotificationItem[];
  verifications: VerificationRecord[];
  roomStatusHistory: RoomStatusHistory[];
  auditLogs: AuditLog[];
  alerts: AutoSearchAlert[];
  savedListingIds: string[];
  compareListingIds: string[];
  featureFlags: FeatureFlags;
  brandSettings: BrandOverrides;
  migrationReport?: MigrationReport;
}

/** Hydrated view model consumed by Marketplace, Search, Detail, Compare & AI */
export interface MarketplaceListingView {
  id: string;
  slug: string;
  roomId: string;
  buildingId: string;
  organizationId: string;
  landlordUserId: string;
  title: string;
  category: Exclude<RentalCategory, 'all'>;
  price: number; // Always sourced live from linked Room.baseRent
  deposit: number; // Always sourced live from linked Room.depositAmount
  area: number;
  city: string;
  district: string;
  ward: string;
  address: string;
  buildingName: string;
  buildingSlug: string;
  roomCode: string;
  roomStatus: RoomStatus;
  lastConfirmedAt: string;
  hoursSinceConfirmed: number;
  isStaleHidden: boolean; // true if AVAILABLE & > 7 days unconfirmed
  isAgeing: boolean; // true if AVAILABLE & > 72h unconfirmed
  images: string[];
  verified: boolean;
  hasVideoReview: boolean;
  videoDuration?: string;
  videoChapters?: VideoChapter[];
  postedHoursAgo: number;
  postedLabel: string;
  electricityFee: string;
  waterFee: string;
  internetFee: string;
  parkingFee: string;
  garbageFee: number;
  managementFee: number;
  maxOccupants: number;
  amenities: AmenityKey[];
  nearbyPlaces: string[];
  description: string;
  landlordName: string;
  landlordSlug: string;
  landlordPhone: string;
  landlordRole: string;
  landlordResponseRate: string;
  isUserPosted?: boolean;
  room: Room;
}
