/**
 * NESTRA V1.3.0 — Extended ERP, Property Owner, Rental Operator,
 * Master Lease, Sublease, Broker, CRM, Commission, AP, Cash Flow & CAPEX types.
 *
 * Monetary values in VND MUST be exact integers (Math.round).
 * Percentages use consistent rounding rules documented in each engine.
 * Demo seed data never uses real bank account numbers or real identity documents.
 */

export type ExtendedRoleKey =
  | 'guest' // U01
  | 'seeker' // U02
  | 'tenant' // U03
  | 'roommate' // U04
  | 'property_owner' // U05
  | 'landlord' // U06 Direct Landlord
  | 'rental_operator' // U07
  | 'broker' // U08
  | 'agency_owner' // U09
  | 'property_manager' // U10
  | 'building_manager' // U11
  | 'receptionist' // U12
  | 'security_staff' // U13
  | 'accountant' // U14
  | 'maintenance_staff' // U15
  | 'housekeeping' // U16
  | 'store_manager' // U17
  | 'store_staff' // U18
  | 'delivery_staff' // U19
  | 'supplier' // U20
  | 'service_provider' // U21
  | 'iot_admin' // U22
  | 'org_admin' // U23
  | 'moderator' // U23b Content & Verification Moderator
  | 'admin' // U24 Platform Admin
  | 'super_admin'; // U25

export type RoleScopeType =
  | 'PLATFORM'
  | 'ORGANIZATION'
  | 'COMPANY'
  | 'BRANCH'
  | 'PROPERTY'
  | 'BUILDING'
  | 'UNIT'
  | 'ROOM'
  | 'AGREEMENT';

export interface RoleAssignment {
  id: string;
  userId: string;
  role: ExtendedRoleKey;
  scopeType: RoleScopeType;
  scopeId?: string;
  organizationId?: string;
  label?: string;
  active: boolean;
  assignedAt: string;
}

export type OperatingModel =
  | 'DIRECT_RENTAL' // Model A
  | 'MASTER_LEASE' // Model B
  | 'PROPERTY_MANAGEMENT' // Model C
  | 'REVENUE_SHARING'; // Model D

export type RentalContractModel = 'DIRECT_RENTAL' | 'SUBLEASE';

export type MasterLeaseStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'PENDING_SIGNATURE'
  | 'SCHEDULED'
  | 'ACTIVE'
  | 'EXPIRING_SOON'
  | 'RENEWAL_PENDING'
  | 'TERMINATED'
  | 'EXPIRED'
  | 'SETTLED';

export type PaymentCycle =
  | 'MONTHLY'
  | 'BIMONTHLY'
  | 'QUARTERLY'
  | 'SEMIANNUAL'
  | 'ANNUAL'
  | 'CUSTOM';

export type EscalationType = 'NONE' | 'FIXED_AMOUNT' | 'PERCENTAGE' | 'STEPPED';

export type ManagementFeeType =
  | 'FIXED_MONTHLY'
  | 'PERCENT_REVENUE'
  | 'PERCENT_COLLECTED'
  | 'PER_ROOM'
  | 'PER_OCCUPIED_ROOM'
  | 'HYBRID';

export type RevenueBasis = 'GROSS_REVENUE' | 'ACTUAL_COLLECTION' | 'NET_OPERATING_RESULT';

export type BrokerType =
  | 'INDIVIDUAL_PARTNER'
  | 'INTERNAL_SALES'
  | 'AGENCY'
  | 'TEAM_LEADER'
  | 'AGENCY_AGENT'
  | 'REFERRAL_COLLABORATOR'
  | 'CORPORATE_REFERRER';

export type BrokerStatus =
  | 'DRAFT'
  | 'PENDING_VERIFICATION'
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'INACTIVE'
  | 'TERMINATED';

export type LeadStatus =
  | 'NEW'
  | 'CONTACTED'
  | 'QUALIFIED'
  | 'MATCHING'
  | 'VIEWING_SCHEDULED'
  | 'VIEWED'
  | 'NEGOTIATING'
  | 'APPLICATION'
  | 'CONTRACT_PENDING'
  | 'WON'
  | 'LOST'
  | 'ARCHIVED';

export type AttributionStatus = 'PROTECTED' | 'EXPIRED' | 'DISPUTED' | 'TRANSFERRED' | 'RELEASED';

export type LeadDisputeStatus =
  | 'OPEN'
  | 'UNDER_REVIEW'
  | 'EVIDENCE_REQUIRED'
  | 'RESOLVED'
  | 'REJECTED'
  | 'CLOSED';

export type ViewingResult =
  | 'INTERESTED'
  | 'NEED_MORE_TIME'
  | 'REQUEST_OTHER_ROOM'
  | 'NEGOTIATING'
  | 'READY_TO_RENT'
  | 'NOT_INTERESTED'
  | 'NO_SHOW';

export type CheckInMethod = 'BUILDING_QR' | 'MANAGER_CONFIRM' | 'APPOINTMENT_CODE' | 'DUAL_CONFIRM';

export type CommissionType =
  | 'COM01_FIXED'
  | 'COM02_PERCENT_FIRST_MONTH'
  | 'COM03_PERCENT_CONTRACT_VALUE'
  | 'COM04_PERCENT_COLLECTION'
  | 'COM05_TIERED'
  | 'COM06_DURATION_BASED'
  | 'COM07_OCCUPANCY_BONUS'
  | 'COM08_VACANCY_DURATION_BONUS'
  | 'COM09_RENEWAL'
  | 'COM10_TEAM_SPLIT'
  | 'COM11_PERFORMANCE_BONUS'
  | 'COM12_CAMPAIGN_BONUS';

export type CommissionStatus =
  | 'DRAFT'
  | 'PENDING'
  | 'QUALIFIED'
  | 'APPROVED'
  | 'PAYABLE'
  | 'PROCESSING'
  | 'PARTIALLY_PAID'
  | 'PAID'
  | 'ON_HOLD'
  | 'DISPUTED'
  | 'REVERSED'
  | 'CANCELLED';

export type PayableCategoryCode =
  | 'AP001' | 'AP002' | 'AP003' | 'AP004' | 'AP005' | 'AP006'
  | 'AP007' | 'AP008' | 'AP009' | 'AP010' | 'AP011' | 'AP012'
  | 'AP013' | 'AP014' | 'AP015' | 'AP016' | 'AP017' | 'AP018'
  | 'AP019' | 'AP020' | 'AP021' | 'AP022' | 'AP023' | 'AP024';

export type PayableApprovalStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';

export type PayablePaymentStatus =
  | 'NOT_DUE'
  | 'DUE_SOON'
  | 'DUE_TODAY'
  | 'PARTIALLY_PAID'
  | 'OVERDUE'
  | 'PAID'
  | 'CANCELLED';

export type TicketVisibilityScope =
  | 'CONTRACT_PRIVATE'
  | 'TENANT_PRIVATE'
  | 'ROOM_NOTICE'
  | 'BUILDING_PUBLIC'
  | 'PROPERTY_INTERNAL';

// =========================================================================
// PARTY & PROPERTY OWNERSHIP
// =========================================================================

export interface OwnerBankAccountReference {
  bankName: string;
  maskedAccount: string; // e.g. "DEMO-****-1024" (never real bank numbers)
  accountHolder: string;
}

export interface PropertyDocument {
  id: string;
  organizationId: string;
  ownerId?: string;
  buildingId?: string;
  roomId?: string;
  masterLeaseId?: string;
  title: string;
  docType: 'OWNERSHIP_DEMO' | 'MASTER_LEASE' | 'MANAGEMENT_AGREEMENT' | 'REVENUE_SHARE' | 'HANDOVER' | 'RECEIPT' | 'OTHER';
  referenceCode: string;
  uploadedAt: string;
  uploadedBy: string;
  isDemo: boolean;
}

export interface PropertyOwner {
  id: string;
  ownerCode: string;
  organizationId: string;
  userId?: string; // linked portal login user
  partyType: 'INDIVIDUAL' | 'BUSINESS';
  displayName: string;
  businessName?: string;
  taxCodeMasked?: string;
  representativeName?: string;
  contactPhone: string;
  contactEmail: string;
  address: string;
  bankRef: OwnerBankAccountReference;
  cooperationType: OperatingModel;
  status: 'ACTIVE' | 'PAUSED' | 'ARCHIVED';
  startedAt: string;
  accountManagerUserId?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OwnershipRecord {
  id: string;
  organizationId: string;
  buildingId: string;
  ownerId: string;
  sharePercentage: number; // 0..100; sum for active records per building must equal 100
  effectiveFrom: string; // YYYY-MM-DD
  effectiveTo?: string; // YYYY-MM-DD
  status: 'ACTIVE' | 'ENDED';
  createdAt: string;
  updatedAt: string;
}

// =========================================================================
// RENTAL OPERATOR, OPERATING AGREEMENTS, MASTER LEASE, MGMT & REV-SHARE
// =========================================================================

export interface OperatingScope {
  buildingId: string;
  scopeKind: 'WHOLE_BUILDING' | 'FLOORS' | 'ROOMS';
  floorNumbers?: number[];
  roomIds?: string[];
}

export interface MasterLeaseVersion {
  version: number;
  changedAt: string;
  changedBy: string;
  reason: string;
  monthlyRent: number;
  endDate: string;
  subleaseAllowed: boolean;
}

export interface MasterLeaseRentScheduleItem {
  id: string;
  masterLeaseId: string;
  periodLabel: string; // YYYY-MM
  dueDate: string; // YYYY-MM-DD
  periodStart: string;
  periodEnd: string;
  baseRentAmount: number;
  rentFreeDiscount: number;
  payableAmount: number;
  allocatedExpense: number; // Accrual operating rent cost
  prepaidApplied: number;
  status: 'SCHEDULED' | 'PAYABLE_GENERATED' | 'PAID' | 'WAIVED';
  payableId?: string;
}

export interface MasterLease {
  id: string;
  contractCode: string;
  organizationId: string; // Operator organization
  ownerId: string;
  buildingId: string;
  scopes: OperatingScope[];
  signedDate: string;
  handoverDate: string;
  startDate: string;
  endDate: string;
  monthlyRent: number; // integer VND (year 1 / base)
  paymentCycle: PaymentCycle;
  dueDay: number; // 1..28
  prepaidMonths: number;
  depositPaidAmount: number; // Deposit operator paid to owner (NOT expense/revenue)
  depositPaidHeld: number;
  rentFreeDays: number;
  renovationGraceDays: number;
  escalationType: EscalationType;
  escalationValue: number; // % per year or VND per year
  escalationCapPercent?: number;
  renovationAllowed: boolean;
  subleaseAllowed: boolean;
  repairResponsibility: string;
  utilityResponsibility: string;
  renewalTerms: string;
  terminationTerms: string;
  depositRefundTerms: string;
  status: MasterLeaseStatus;
  version: number;
  versions: MasterLeaseVersion[];
  notes?: string;
  signedMode: 'DEMO_DRAFT';
  createdAt: string;
  createdBy: string;
  updatedAt: string;
}

export interface SubleaseAuthorization {
  id: string;
  organizationId: string;
  masterLeaseId: string;
  buildingId: string;
  allowedRoomIds: string[]; // empty => whole building if scopeKind === WHOLE_BUILDING
  maxEndDate: string;
  status: 'ACTIVE' | 'REVOKED' | 'EXPIRED';
  grantedAt: string;
}

export interface ManagementAgreement {
  id: string;
  agreementCode: string;
  organizationId: string; // Operator org
  ownerId: string;
  buildingId: string;
  startDate: string;
  endDate: string;
  feeType: ManagementFeeType;
  feeFixedMonthly: number;
  feePercentage: number; // 0..100
  feePerRoom: number;
  minimumFee: number;
  occupancyBonusThreshold?: number;
  occupancyBonusAmount?: number;
  autoApproveExpenseLimit: number;
  collectionResponsibility: 'OPERATOR' | 'OWNER';
  expenseResponsibility: 'OWNER' | 'OPERATOR' | 'SHARED';
  status: 'DRAFT' | 'ACTIVE' | 'EXPIRING_SOON' | 'TERMINATED' | 'EXPIRED';
  version: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RevenueShareAgreement {
  id: string;
  agreementCode: string;
  organizationId: string;
  ownerId: string;
  buildingId: string;
  startDate: string;
  endDate: string;
  revenueBasis: RevenueBasis;
  ownerSharePercent: number; // e.g. 60
  operatorSharePercent: number; // e.g. 40 (owner + operator must equal 100)
  minimumGuaranteeMonthly: number;
  managementFeePercent?: number;
  eligibleExpenseCategories: PayableCategoryCode[];
  excludedExpenseCategories: PayableCategoryCode[];
  negativePeriodRule: 'CARRY_FORWARD' | 'OPERATOR_ABSORBS' | 'SPLIT_BY_SHARE';
  status: 'DRAFT' | 'ACTIVE' | 'EXPIRING_SOON' | 'TERMINATED' | 'EXPIRED';
  version: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OwnerSettlement {
  id: string;
  settlementCode: string;
  organizationId: string;
  ownerId: string;
  buildingId: string;
  model: OperatingModel;
  agreementId: string;
  period: string; // YYYY-MM
  eligibleRevenue: number;
  eligibleExpenses: number;
  depositsExcluded: number; // Explicitly tracked so deposits never enter revenue
  distributableBase: number;
  ownerAmount: number;
  operatorAmount: number;
  managementFeeAmount: number;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'PAID' | 'ADJUSTED';
  isFrozen: boolean; // Approved snapshots are immutable
  approvedBy?: string;
  approvedAt?: string;
  payableId?: string;
  adjustmentNote?: string;
  createdAt: string;
  updatedAt: string;
}

// =========================================================================
// BROKER, AGENCY, CRM, LEAD PROTECTION & DEALS
// =========================================================================

export interface BrokerAgency {
  id: string;
  agencyCode: string;
  organizationId: string;
  name: string;
  ownerUserId?: string;
  contactPhone: string;
  contactEmail: string;
  territories: string[];
  status: 'ACTIVE' | 'PAUSED' | 'TERMINATED';
  createdAt: string;
  updatedAt: string;
}

export interface BrokerTeam {
  id: string;
  agencyId: string;
  organizationId: string;
  name: string;
  leaderBrokerId: string;
  territories: string[];
  createdAt: string;
}

export interface BrokerProfile {
  id: string;
  brokerCode: string; // e.g. BR00001
  userId: string;
  organizationId: string;
  agencyId?: string;
  teamId?: string;
  displayName: string;
  phone: string;
  email: string;
  brokerType: BrokerType;
  territories: string[];
  managerUserId?: string;
  verifiedStatus: 'UNVERIFIED' | 'PENDING' | 'VERIFIED';
  status: BrokerStatus;
  defaultSplitPercent: number; // e.g. 70%
  teamLeaderSplitPercent: number; // e.g. 20%
  platformFeePercent: number; // e.g. 10%
  payoutRefMasked: string;
  joinedAt: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BrokerPropertyAssignment {
  id: string;
  organizationId: string;
  brokerId?: string; // undefined => whole agency
  agencyId?: string;
  buildingId: string;
  roomIds?: string[]; // empty/undefined => all rooms in building
  commissionPolicyId?: string;
  active: boolean;
  assignedAt: string;
}

export interface ReferralVisitEvent {
  id: string;
  brokerCode: string;
  listingId?: string;
  collectionSlug?: string;
  visitorKey: string; // deduplicated anon session key
  eventType: 'VISIT' | 'VIEW' | 'SAVE' | 'BOOKING_REQUEST';
  createdAt: string;
}

export interface LeadActivity {
  id: string;
  at: string;
  actorName: string;
  summary: string;
}

export interface LeadProtection {
  id: string;
  leadId: string;
  organizationId: string;
  brokerId: string;
  buildingId?: string;
  roomId?: string;
  attributionSource: 'FIRST_VALID_REGISTRATION' | 'VERIFIED_VIEWING' | 'REFERRAL_LINK' | 'MANUAL_APPROVED' | 'SHARED';
  protectionStart: string;
  protectionEnd: string;
  status: AttributionStatus;
  evidenceNote: string;
}

export interface Lead {
  id: string;
  leadCode: string;
  organizationId: string;
  fullName: string;
  phone: string;
  email?: string;
  source: 'BROKER' | 'REFERRAL_LINK' | 'MARKETPLACE' | 'AI_MATCH' | 'WALK_IN' | 'HOTLINE';
  brokerId?: string;
  referralCode?: string;
  assignedStaffUserId?: string;
  preferredCity: string;
  preferredDistrict?: string;
  maxRentBudget: number;
  maxTotalBudget?: number;
  occupants: number;
  moveInDate?: string;
  category?: string;
  requiredNotes?: string;
  matchedListingIds: string[];
  status: LeadStatus;
  protectionDays: number;
  protectionEnd?: string;
  lostReason?: string;
  consentDemo: boolean;
  activities: LeadActivity[];
  convertedContractId?: string;
  convertedTenantProfileId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LeadDispute {
  id: string;
  organizationId: string;
  leadId: string;
  maskedPhoneHint: string; // never leak full rival lead phone
  currentBrokerId: string;
  claimingBrokerId: string;
  reason: string;
  evidenceNote: string;
  status: LeadDisputeStatus;
  resolutionNote?: string;
  resolvedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RentalDeal {
  id: string;
  dealCode: string;
  organizationId: string;
  leadId: string;
  brokerId?: string;
  agencyId?: string;
  buildingId: string;
  roomId: string;
  listingId?: string;
  appointmentId?: string;
  contractId?: string;
  monthlyRent: number;
  contractMonths: number;
  firstMonthPaid: boolean;
  depositPaid: boolean;
  vacancyDaysAtDeal: number;
  status: 'OPEN' | 'CONTRACT_SIGNED' | 'WON' | 'CANCELLED';
  createdAt: string;
  updatedAt: string;
}

// =========================================================================
// COMMISSION ENGINE, SNAPSHOT, SPLITS & SETTLEMENTS
// =========================================================================

export interface CommissionTier {
  minValue: number; // e.g. vacancy days or deals count
  maxValue?: number;
  percentage: number; // e.g. 25, 35, 50, 70, 100
  fixedBonus?: number;
}

export interface CommissionPolicy {
  id: string;
  policyCode: string;
  organizationId: string;
  name: string;
  version: number;
  scopeType: 'ORGANIZATION' | 'AGENCY' | 'BROKER' | 'BUILDING' | 'ROOM' | 'LISTING' | 'CAMPAIGN';
  scopeId?: string;
  commissionType: CommissionType;
  calculationBasis: 'FIRST_MONTH_RENT' | 'CONTRACT_VALUE' | 'ACTUAL_COLLECTION' | 'FIXED';
  percentage: number; // 0..200
  fixedAmount: number;
  campaignBonus: number;
  minimumAmount?: number;
  maximumAmount?: number;
  minContractMonths: number;
  requireSignedContract: boolean;
  requireMoveIn: boolean;
  requireFirstMonthPaid: boolean;
  holdingDays: number;
  tiers?: CommissionTier[]; // Used by COM05_TIERED / COM08_VACANCY_DURATION_BONUS
  priority: number; // Higher wins
  stackable: boolean;
  active: boolean;
  effectiveFrom: string;
  effectiveTo?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CommissionAllocation {
  id: string;
  recipientType: 'BROKER' | 'TEAM_LEADER' | 'AGENCY' | 'PLATFORM' | 'INTERNAL_SALES';
  recipientId: string;
  recipientName: string;
  percentage: number; // Sum across allocations === 100
  amount: number; // Exact integer VND; sum === totalCommission
}

export interface CommissionSnapshot {
  id: string;
  commissionCode: string;
  organizationId: string;
  dealId: string;
  contractId?: string;
  leadId: string;
  listingId?: string;
  buildingId: string;
  roomId: string;
  brokerId: string;
  agencyId?: string;
  policyId: string;
  policyVersion: number;
  policyName: string;
  commissionType: CommissionType;
  eligibleBaseAmount: number;
  commissionRate: number;
  fixedAmount: number;
  bonusAmount: number;
  totalCommission: number;
  paidAmount: number;
  outstandingAmount: number;
  allocations: CommissionAllocation[];
  status: CommissionStatus;
  payableId?: string;
  idempotencyKey: string;
  isFrozen: boolean; // Policy changes MUST never mutate frozen snapshots
  snapshotDate: string;
  approvedBy?: string;
  approvedAt?: string;
  holdReason?: string;
  disputeNote?: string;
  reversedReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CommissionPayment {
  id: string;
  organizationId: string;
  commissionId: string;
  amount: number;
  method: 'BANK_TRANSFER_DEMO' | 'CASH_DEMO' | 'REVERSAL';
  referenceCode: string;
  idempotencyKey: string;
  recordedBy: string;
  note: string;
  createdAt: string;
}

// =========================================================================
// ACCOUNTS PAYABLE, RECURRING EXPENSES, DEPOSITS, FORECAST, CAPEX
// =========================================================================

export interface PayableItem {
  id: string;
  label: string;
  amount: number;
}

export interface Payable {
  id: string;
  payableCode: string;
  organizationId: string;
  ownerId?: string;
  buildingId?: string;
  roomId?: string;
  supplierName: string;
  categoryCode: PayableCategoryCode;
  referenceType?: 'MASTER_LEASE' | 'OWNER_SETTLEMENT' | 'COMMISSION' | 'RECURRING_EXPENSE' | 'RENOVATION' | 'MANUAL';
  referenceId?: string;
  invoiceNumber?: string;
  servicePeriod: string; // YYYY-MM
  issueDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  originalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  items: PayableItem[];
  assignedAccountantId?: string;
  approvalStatus: PayableApprovalStatus;
  paymentStatus: PayablePaymentStatus;
  idempotencyKey: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PayablePayment {
  id: string;
  organizationId: string;
  payableId: string;
  amount: number;
  method: 'BANK_TRANSFER_DEMO' | 'CASH_DEMO' | 'REVERSAL';
  referenceCode: string;
  idempotencyKey: string;
  recordedBy: string;
  note: string;
  createdAt: string;
}

export interface RecurringExpense {
  id: string;
  organizationId: string;
  buildingId?: string;
  ownerId?: string;
  supplierName: string;
  title: string;
  categoryCode: PayableCategoryCode;
  frequency: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'SEMIANNUAL' | 'ANNUAL';
  dueDay: number; // 1..31 (31 means end of month clamped cleanly!)
  amountMode: 'FIXED' | 'VARIABLE_ESTIMATE';
  estimatedAmount: number;
  assignedAccountantId?: string;
  reminderDaysBefore: number[];
  startDate: string; // YYYY-MM-DD
  endDate?: string;
  active: boolean;
  lastGeneratedPeriod?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OperatorDepositLedgerEntry {
  id: string;
  organizationId: string;
  masterLeaseId: string;
  ownerId: string;
  buildingId: string;
  direction: 'DEPOSIT_PAID'; // Clearly separated from tenant DepositLedgerEntry (DEPOSIT_RECEIVED)
  type: 'PAID' | 'REFUND_RECEIVED' | 'DEDUCTED' | 'ADJUSTMENT';
  amount: number;
  note: string;
  createdAt: string;
}

export interface RenovationCostItem {
  id: string;
  category:
    | 'CONSTRUCTION' | 'PAINT' | 'ELECTRIC' | 'WATER' | 'AC' | 'BATHROOM'
    | 'FURNITURE' | 'SMART_LOCK' | 'CAMERA' | 'INTERNET' | 'SAFETY' | 'OTHER';
  label: string;
  budgetAmount: number;
  actualAmount: number;
}

export interface RenovationProject {
  id: string;
  projectCode: string;
  organizationId: string;
  buildingId: string;
  masterLeaseId?: string;
  title: string;
  contractorName: string;
  startDate: string;
  expectedCompletion: string;
  actualCompletion?: string;
  budgetAmount: number;
  approvedBudget: number;
  actualCost: number;
  expectedMonthlyUplift: number; // Used for Before vs After ROI comparison
  status: 'PLANNING' | 'APPROVED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  items: RenovationCostItem[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessEvent {
  id: string;
  eventType:
    | 'owner.created'
    | 'property.assigned'
    | 'master_lease.activated'
    | 'master_lease.expiring'
    | 'master_lease.payment_due'
    | 'sublease.activated'
    | 'lead.registered'
    | 'lead.protected'
    | 'viewing.completed'
    | 'deal.won'
    | 'commission.qualified'
    | 'commission.approved'
    | 'commission.paid'
    | 'commission.disputed'
    | 'payable.created'
    | 'payable.due'
    | 'payable.overdue'
    | 'expense.paid'
    | 'deposit.received'
    | 'deposit.refunded'
    | 'settlement.approved'
    | 'property.loss_detected';
  organizationId?: string;
  entityType: string;
  entityId: string;
  payloadSummary: string;
  createdAt: string;
}

export interface ApprovalRequest {
  id: string;
  organizationId: string;
  entityType: 'MASTER_LEASE' | 'COMMISSION' | 'PAYABLE' | 'OWNER_SETTLEMENT' | 'LEAD_DISPUTE' | 'RENOVATION';
  entityId: string;
  title: string;
  amount?: number;
  requestedBy: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  decidedBy?: string;
  decidedAt?: string;
  note?: string;
  createdAt: string;
}

export interface ServiceChargeCatalogItem {
  code: string; // SV001..SV020
  name: string;
  billingUnit:
    | 'PER_ROOM' | 'PER_PERSON' | 'PER_BED' | 'PER_VEHICLE' | 'PER_M2'
    | 'PER_KWH' | 'PER_M3' | 'PER_USE' | 'PER_DAY' | 'PER_MONTH' | 'FIXED' | 'TIERED';
  defaultRate: number;
  effectiveFrom: string;
  active: boolean;
}
