export type RoomStatus =
  | 'AVAILABLE'
  | 'AVAILABLE_SOON'
  | 'RESERVED'
  | 'OCCUPIED'
  | 'MAINTENANCE'
  | 'INACTIVE';

export type ContractStatus =
  | 'ACTIVE'
  | 'EXPIRING_SOON'
  | 'TERMINATED'
  | 'EXPIRED';

export type InvoiceStatus =
  | 'DRAFT'
  | 'ISSUED'
  | 'PARTIALLY_PAID'
  | 'PAID'
  | 'OVERDUE';

export type TicketStatus =
  | 'OPEN'
  | 'IN_PROGRESS'
  | 'RESOLVED'
  | 'CLOSED';

export interface PropertyBuilding {
  id: string;
  name: string;
  city: string;
  district: string;
  address: string;
  floors: number;
}

export interface ManagedRoom {
  id: string;
  buildingId: string;
  code: string;
  floor: number;
  area: number;
  baseRent: number; // integer VND
  depositAmount: number; // integer VND
  status: RoomStatus;
  lastConfirmedAt: string; // ISO date
  tenantName?: string;
  tenantPhone?: string;
  electricityRate: number; // VND/kWh
  waterFee: number; // VND/month per room or flat demo
  internetFee: number; // VND/month
  prevElectricityReading: number;
  currElectricityReading: number;
  prevWaterReading: number;
  currWaterReading: number;
}

export interface ManagedContract {
  id: string;
  roomId: string;
  roomCode: string;
  buildingName: string;
  tenantName: string;
  tenantPhone: string;
  monthlyRent: number;
  depositHeld: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  status: ContractStatus;
}

export interface ManagedInvoice {
  id: string;
  period: string; // MM/YYYY
  roomId: string;
  roomCode: string;
  buildingName: string;
  tenantName: string;
  rentAmount: number;
  electricityAmount: number;
  waterAmount: number;
  internetAmount: number;
  otherFee: number;
  totalAmount: number;
  paidAmount: number;
  dueDate: string; // YYYY-MM-DD
  status: InvoiceStatus;
}

export interface MaintenanceTicket {
  id: string;
  roomId: string;
  roomCode: string;
  buildingName: string;
  title: string;
  category: 'Điện' | 'Nước' | 'Điều hòa' | 'Khóa cửa' | 'Khác';
  priority: 'Thấp' | 'Trung bình' | 'Cao';
  reporterName: string;
  description: string;
  estimatedCost: number;
  status: TicketStatus;
  createdAt: string;
}

export interface FeatureFlags {
  ENABLE_AI: boolean;
  ENABLE_MAPS: boolean;
  ENABLE_PAYMENTS: boolean;
  ENABLE_VIDEO: boolean;
  ENABLE_ROOMMATE: boolean;
  ENABLE_SERVICES: boolean;
  ENABLE_DEMO_MODE: boolean;
}

export interface BrandOverrides {
  name: string;
  taglineVi: string;
  taglineEn: string;
  supportEmail: string;
  hotline: string;
}

export interface DemoDatabaseState {
  buildings: PropertyBuilding[];
  rooms: ManagedRoom[];
  contracts: ManagedContract[];
  invoices: ManagedInvoice[];
  tickets: MaintenanceTicket[];
  featureFlags: FeatureFlags;
}
