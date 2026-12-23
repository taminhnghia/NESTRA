import type { AmenityKey, AutoSearchAlert, RentalCategory, VideoChapter } from './rental';
import type { BrandOverrides, FeatureFlags, InvoiceStatus, RoomStatus, TicketStatus } from './saas';
import type {
  ApprovalRequest,
  BrokerAgency,
  BrokerProfile,
  BrokerPropertyAssignment,
  BrokerTeam,
  BusinessEvent,
  CommissionPayment,
  CommissionPolicy,
  CommissionSnapshot,
  ExtendedRoleKey,
  Lead,
  LeadDispute,
  LeadProtection,
  ManagementAgreement,
  MasterLease,
  MasterLeaseRentScheduleItem,
  OperatorDepositLedgerEntry,
  OperatingModel,
  OwnerSettlement,
  OwnershipRecord,
  Payable,
  PayablePayment,
  PropertyDocument,
  PropertyOwner,
  RecurringExpense,
  ReferralVisitEvent,
  RenovationProject,
  RentalContractModel,
  RentalDeal,
  RevenueShareAgreement,
  RoleAssignment,
  ServiceChargeCatalogItem,
  SubleaseAuthorization,
  TicketVisibilityScope,
  ViewingResult,
  CheckInMethod,
} from './v13';

export * from './v13';
export * from './v14';
export * from './futureArchitecture';

export type RoleKey = ExtendedRoleKey;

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
  | 'owner:access'
  | 'owners:manage'
  | 'master_lease:manage'
  | 'broker:access'
  | 'brokers:manage'
  | 'crm:manage'
  | 'commission:view'
  | 'commission:approve'
  | 'commission:pay'
  | 'payables:manage'
  | 'payables:approve'
  | 'finance:reports'
  | 'capex:manage'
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
  // V1.3 Multi-role assignment & scoped switching
  roleAssignments?: RoleAssignment[];
  ownerId?: string;
  brokerId?: string;
  agencyId?: string;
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
  // V1.2 GIS fields (clearly marked when demo/approximate)
  latitude?: number;
  longitude?: number;
  coordinatesVerified?: boolean;
  coordinatesSource?: 'DEMO_APPROXIMATE' | 'VERIFIED' | 'MISSING';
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
  // V1.2 Marketplace living & policy attributes
  bedrooms?: number;
  bathrooms?: number;
  petAllowed?: boolean;
  cookingAllowed?: boolean;
  privateBathroom?: boolean;
  hasWindow?: boolean;
  evCharging?: boolean;
  minimumRentalTermMonths?: number;
  availableFromDate?: string;
  houseRules?: string[];
  depositPolicy?: string;
  allowPreviewWhenOccupied?: boolean;
  allowBackupWhenReserved?: boolean;
  // V1.4.0 granular property type & whole-room vs bed capacity
  propertyType?: import('./v14').PropertyTypeKey;
  leaseMode?: import('./v14').RentalLeaseMode;
  hasMezzanine?: boolean;
  hasPrivateKitchen?: boolean;
  hasNaturalLight?: boolean;
  hasElevator?: boolean;
  hasBalcony?: boolean;
  isFurnished?: boolean;
  totalBeds?: number;
  occupiedBeds?: number;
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
  // V1.3 Sublease & Operating Model link
  rentalModel?: RentalContractModel;
  operatingModel?: OperatingModel;
  masterLeaseId?: string;
  subleaseAuthorizationId?: string;
  ownerId?: string;
  operatorOrganizationId?: string;
  brokerId?: string;
  leadId?: string;
  needsReview?: boolean;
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
  scheduledStartIso?: string;
  createdAt: string;
  updatedAt: string;
  // V1.3 Broker & CRM check-in fields
  brokerId?: string;
  leadId?: string;
  hostStaffId?: string;
  viewingPurpose?: string;
  checkInMethod?: CheckInMethod;
  actualArrivalAt?: string;
  actualCompletedAt?: string;
  viewingResult?: ViewingResult;
  customerFeedback?: string;
  followUpDate?: string;
  // V1.4.0 viewing enhancements
  viewingType?: 'IN_PERSON' | 'VIDEO';
  videoMeetingNote?: string;
  postViewingNote?: string;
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
  contractId?: string; // V1.3 tenant isolation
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
  tenantProfileId?: string; // V1.3 tenant isolation
  occupancyId?: string; // V1.3 tenant isolation
  visibilityScope?: TicketVisibilityScope; // V1.3 tenant isolation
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
  groupKey?: import('./v16').NotificationGroupKey;
  dedupeKey?: string;
  archived?: boolean;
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
  // V1.2 optional extensions (backward compatible with V1.1 persisted states)
  landmarks?: Landmark[];
  rentalCollections?: RentalCollection[];
  userCollections?: UserCollection[];
  tourPlans?: TourPlan[];
  reviews?: VerifiedReview[];
  qaItems?: ListingQAItem[];
  listingReports?: ListingReport[];
  homepageConfig?: HomepageSectionConfig[];
  searchSynonyms?: Record<string, string[]>;
  bookingPolicy?: BookingPolicy;
  availabilityPolicy?: AvailabilityPolicy;
  costDefaults?: UserCostProfile;
  seoConfig?: SeoConfig;
  recentSearches?: string[];
  // V1.3 optional ERP extensions (backward compatible with V1.1 & V1.2)
  migrationHistory?: Array<{
    fromVersion: number;
    toVersion: number;
    migratedAt: string;
    summary: string;
    warnings: string[];
  }>;
  propertyOwners?: PropertyOwner[];
  ownershipRecords?: OwnershipRecord[];
  propertyDocuments?: PropertyDocument[];
  masterLeases?: MasterLease[];
  masterLeaseSchedules?: MasterLeaseRentScheduleItem[];
  subleaseAuthorizations?: SubleaseAuthorization[];
  managementAgreements?: ManagementAgreement[];
  revenueShareAgreements?: RevenueShareAgreement[];
  ownerSettlements?: OwnerSettlement[];
  brokerAgencies?: BrokerAgency[];
  brokerTeams?: BrokerTeam[];
  brokerProfiles?: BrokerProfile[];
  brokerAssignments?: BrokerPropertyAssignment[];
  referralEvents?: ReferralVisitEvent[];
  leads?: Lead[];
  leadProtections?: LeadProtection[];
  leadDisputes?: LeadDispute[];
  deals?: RentalDeal[];
  commissionPolicies?: CommissionPolicy[];
  commissionSnapshots?: CommissionSnapshot[];
  commissionPayments?: CommissionPayment[];
  payables?: Payable[];
  payablePayments?: PayablePayment[];
  recurringExpenses?: RecurringExpense[];
  operatorDeposits?: OperatorDepositLedgerEntry[];
  renovationProjects?: RenovationProject[];
  serviceChargeCatalog?: ServiceChargeCatalogItem[];
  businessEvents?: BusinessEvent[];
  approvalRequests?: ApprovalRequest[];
  openingCashBalance?: number;
  // V1.4.0 Smart Rental Marketplace optional extensions
  rentalRequests?: import('./v14').RentalRequest[];
  roommateProfiles?: import('./v14').RoommateProfile[];
  roommateInvites?: import('./v14').RoommateInvite[];
  livingServiceProviders?: import('./v14').LivingServiceProvider[];
  livingServiceRequests?: import('./v14').LivingServiceRequest[];
  commutePlaces?: import('./v14').CommutePlace[];
  savedSearchPresets?: import('./v14').SavedSearchPreset[];
  verificationEvidence?: import('./v14').VerificationEvidenceRecord[];
  // V1.5.0 Smart Rental Experience optional extensions
  conversations?: import('./v15').Conversation[];
  chatMessages?: import('./v15').ChatMessage[];
  rentalOffers?: import('./v15').RentalOffer[];
  tourItineraries?: import('./v15').TourItinerary[];
  roommateConnections?: import('./v15').RoommateConnection[];
  livingServiceQuotes?: import('./v15').LivingServiceQuote[];
  livingServiceReviews?: import('./v15').LivingServiceReview[];
  livingServiceDisputes?: import('./v15').LivingServiceDispute[];
  commuteSavedPlaces?: import('./v15').CommuteSavedPlace[];
  rentalPassports?: import('./v15').RentalPassport[];
  passportShareGrants?: import('./v15').PassportShareGrant[];
  moveInChecklists?: import('./v15').MoveInChecklist[];
  // V1.6.0 Connected Rental Marketplace optional extensions
  passportShareAuditLogs?: import('./v16').PassportShareAuditEntry[];
  pipelineTransitionLogs?: import('./v16').PipelineTransitionLog[];
  analyticsEvents?: import('./v16').ListingAnalyticsEvent[];
  follows?: import('./v16').FollowRecord[];
  notificationPreferences?: import('./v16').UserNotificationPreference[];
  viewedListingIds?: string[];
  dataMode?: import('./v16').DataMode;
  // V1.7–V2.2 optional extensions (backward compatible with V1.0–V1.6 persisted states)
  userProfiles?: import('./v22').UserProfileRecord[];
  workspaceInvitations?: import('./v22').WorkspaceInvitation[];
  operatorProfiles?: import('./v22').RentalOperatorProfile[];
  distributionGrants?: import('./v22').ListingDistributionGrant[];
  partnerApplications?: import('./v22').PartnerApplication[];
  subscriptionPlans?: import('./v22').SubscriptionPlan[];
  userSubscriptions?: import('./v22').UserSubscription[];
  listingPromotions?: import('./v22').ListingPromotion[];
  commercialOrders?: import('./v22').CommercialOrder[];
  paymentAttempts?: import('./v22').PaymentAttempt[];
  paymentTransactions?: import('./v22').PaymentTransaction[];
  refundRequests?: import('./v22').RefundRequest[];
  creditLedger?: import('./v22').CreditLedgerEntry[];
  affiliatePartners?: import('./v22').AffiliatePartner[];
  affiliateReferrals?: import('./v22').AffiliateReferralEvent[];
  rentalJourneys?: import('./v22').RentalJourneyInstance[];
  smartAlertRules?: import('./v22').SmartAlertRule[];
  partnerServiceOfferings?: import('./v22').PartnerServiceOffering[];
  nestraProMappings?: import('./v22').NestraProExternalMapping[];
  nestraProSyncLogs?: import('./v22').NestraProSyncLog[];
  nestraProRetryQueue?: import('./v22').NestraProRetryItem[];
  nestraProConflicts?: import('./v22').NestraProConflict[];
  nestraProReferralLeads?: import('./v22').NestraProReferralLead[];
  moderationCases?: import('./v22').ModerationCase[];
  masterDataEntries?: import('./v22').MasterDataEntry[];
  // V2.3–V2.9 Beta optional extensions (backward compatible with V1.0–V2.2 persisted states)
  universalFavorites?: import('./v29').UniversalFavoriteItem[];
  flexibleRentalPlans?: import('./v29').FlexibleRentalOption[];
  rentalSearchGroups?: import('./v29').RentalSearchGroup[];
  corporateInquiries?: import('./v29').CorporateHousingRequest[];
  smartWishlistEntries?: import('./v29').SmartWishlistEntry[];
  ownerStorefronts?: import('./v29').OwnerStorefrontConfig[];
  supportTickets?: import('./v29').SupportTicketRecord[];
  betaFeedbacks?: import('./v29').BetaFeedbackRecord[];
}

export type LandmarkCategory =
  | 'UNIVERSITY'
  | 'INDUSTRIAL_PARK'
  | 'HOSPITAL'
  | 'METRO'
  | 'OFFICE'
  | 'SAVED';

export interface Landmark {
  id: string;
  name: string;
  alternativeNames: string[];
  category: LandmarkCategory;
  city: string;
  district?: string;
  address: string;
  latitude?: number;
  longitude?: number;
  campusLabel?: string;
  source: 'DEMO_APPROXIMATE' | 'VERIFIED' | 'USER_DEFINED';
  verifiedAt?: string;
  isDemo: boolean;
}

export type BudgetFilterMode = 'rent' | 'total_monthly' | 'per_person';

export type SearchSortOption =
  | 'relevance'
  | 'newest'
  | 'confirmed'
  | 'price-asc'
  | 'price-desc'
  | 'total-cost-asc'
  | 'area-desc'
  | 'distance-asc';

export interface MapBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface SearchFilter {
  keyword?: string;
  categoryIds?: Exclude<RentalCategory, 'all'>[];
  provinceId?: string;
  wardId?: string;
  legacyDistrict?: string;
  street?: string;
  landmarkId?: string;
  latitude?: number;
  longitude?: number;
  radiusKm?: number;
  bounds?: MapBounds;
  budgetMode?: BudgetFilterMode;
  minRent?: number;
  maxRent?: number;
  minTotalMonthlyCost?: number;
  maxTotalMonthlyCost?: number;
  maxCostPerPerson?: number;
  onlyCompleteCostInfo?: boolean;
  minArea?: number;
  maxArea?: number;
  occupants?: number;
  vehicles?: number;
  bedrooms?: number;
  bathrooms?: number;
  moveInDate?: string;
  minimumRentalTerm?: number;
  maximumDeposit?: number;
  requiredAmenities?: AmenityKey[];
  excludedAmenities?: AmenityKey[];
  verifiedOnly?: boolean;
  videoOnly?: boolean;
  availableOnly?: boolean;
  recentlyConfirmed?: boolean;
  petAllowed?: boolean;
  cookingAllowed?: boolean;
  privateBathroom?: boolean;
  freeHours?: boolean;
  noLandlordLivingTogether?: boolean;
  balcony?: boolean;
  window?: boolean;
  parking?: boolean;
  evCharging?: boolean;
  elevator?: boolean;
  furnished?: boolean;
  airConditioner?: boolean;
  zeroDeposit?: boolean;
  lowDepositOnly?: boolean;
  // V1.4.0 extended filters
  propertyTypes?: import('./v14').PropertyTypeKey[];
  hasMezzanine?: boolean;
  hasPrivateKitchen?: boolean;
  hasNaturalLight?: boolean;
  maxMoveInCost?: number;
  maxBrokerFee?: number;
  maxCommuteMinutes?: number;
  commuteMode?: import('./v14').TravelMode;
  sortBy?: SearchSortOption;
  page?: number;
  pageSize?: number;
}

export interface UserCostProfile {
  occupants: number;
  motorbikes: number;
  vehicles?: number;
  electricityKwh: number;
  waterM3: number;
  hasAC?: boolean;
  hasEV?: boolean;
  leaseTermMonths?: number;
}

export interface RentalCollection {
  id: string;
  slug: string;
  title: string;
  description: string;
  image: string;
  filterDefinition: SearchFilter;
  displayOrder: number;
  active: boolean;
  seoTitle: string;
  metaDescription: string;
}

export interface UserCollectionItem {
  listingId: string;
  note: string;
  addedAt: string;
  savedPrice: number;
  savedStatus: RoomStatus;
}

export interface UserCollection {
  id: string;
  userId: string;
  name: string;
  isDefault?: boolean;
  items: UserCollectionItem[];
  createdAt: string;
  updatedAt: string;
}

export type ChecklistStatus = 'checked' | 'unchecked' | 'ask_more';

export interface TourChecklistItem {
  id: string;
  label: string;
  status: ChecklistStatus;
  note?: string;
}

export interface TourStop {
  listingId: string;
  roomId: string;
  order: number;
  scheduledDate: string;
  timeSlot: string;
  durationMinutes: number;
  note: string;
}

export interface TourPlan {
  id: string;
  userId: string;
  title: string;
  stops: TourStop[];
  checklist: TourChecklistItem[];
  createdAt: string;
  updatedAt: string;
}

export type ReviewType = 'VIEWED' | 'TENANT';

export interface ReviewRatings {
  accuracy: number;
  quality: number;
  costTransparency: number;
  location: number;
  amenities: number;
  hostResponse: number;
  maintenance: number;
  overall: number;
}

export interface VerifiedReview {
  id: string;
  listingId: string;
  roomId: string;
  authorUserId: string;
  authorName: string;
  type: ReviewType;
  sourceEntityId: string; // appointmentId for VIEWED, occupancyId/contractId for TENANT
  ratings: ReviewRatings;
  comment: string;
  images: string[];
  ownerResponse?: {
    text: string;
    respondedByUserId: string;
    respondedAt: string;
  };
  helpfulCount: number;
  reportedCount: number;
  status: 'PUBLISHED' | 'FLAGGED' | 'HIDDEN';
  moderationNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ListingQAItem {
  id: string;
  listingId: string;
  authorUserId: string;
  authorName: string;
  question: string;
  answer?: string;
  answeredByName?: string;
  createdAt: string;
  answeredAt?: string;
}

export interface ListingReport {
  id: string;
  listingId: string;
  reporterUserId: string;
  reason: string;
  reasonCode?: import('./v14').ReportReasonCode;
  detail: string;
  status: 'OPEN' | 'RESOLVED' | 'DISMISSED';
  moderationNote?: string;
  resolvedByUserId?: string;
  resolvedAt?: string;
  createdAt: string;
}

export type HomepageSectionKey =
  | 'categories'
  | 'recently_confirmed'
  | 'recommended'
  | 'verified'
  | 'map_discovery'
  | 'featured_cities'
  | 'collections'
  | 'near_universities'
  | 'near_industrial'
  | 'near_metro'
  | 'video_discovery'
  | 'roommates'
  | 'pet_friendly'
  | 'furnished_apartments'
  | 'budget_friendly'
  | 'near_workplaces'
  | 'living_services'
  | 'rental_requests'
  | 'price_insights'
  | 'host_promo'
  | 'guides'
  | 'faq';

export interface HomepageSectionConfig {
  id: string;
  key: HomepageSectionKey;
  title: string;
  description: string;
  enabled: boolean;
  order: number;
  limit: number;
  collectionSlug?: string;
}

export interface BookingPolicy {
  allowPreviewOccupied: boolean;
  allowBackupReserved: boolean;
  minLeadMinutes: number;
  maxAdvanceDays: number;
  defaultSlotCapacity: number;
}

export interface AvailabilityPolicy {
  freshnessWindowHours: number;
  staleHideHours: number;
}

export interface SeoConfig {
  siteTitleTemplate: string;
  defaultDescription: string;
  canonicalBaseUrl: string;
  allowIndexing: boolean;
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
  latitude?: number;
  longitude?: number;
  coordinatesVerified?: boolean;
  unitRoomIds?: string[];
  propertyType?: import('./v14').PropertyTypeKey;
  leaseMode?: import('./v14').RentalLeaseMode;
  room: Room;
}

export * from './v15';
export * from './v16';
export * from './v22';
export * from './v29';
