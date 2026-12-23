/**
 * NESTRA V1.7 → V2.2 Unified Domain Types
 * Extends V1.0–V1.6 types without duplicating existing entities.
 */

// ==================================================
// V1.7 — DEPLOYMENT ENV, UNIVERSAL ACCOUNT & WORKFLOW
// ==================================================

export type DeploymentEnvironment = 'DEVELOPMENT' | 'PREVIEW' | 'STAGING' | 'PRODUCTION';

export type ProviderStatus =
  | 'CONNECTED'
  | 'DEMO_ONLY'
  | 'CONFIGURATION_REQUIRED'
  | 'DISABLED'
  | 'DECOUPLED_INTERFACE_ONLY';

export interface ConnectedAuthMethodStatus {
  method: 'EMAIL_PASSWORD' | 'PHONE_OTP' | 'GOOGLE' | 'APPLE';
  status: ProviderStatus;
  labelVi: string;
  labelEn: string;
  noteVi: string;
  noteEn: string;
}

export interface UserProfileRecord {
  userId: string;
  displayName: string;
  email: string;
  phone: string;
  preferredLanguage: 'vi' | 'en';
  city?: string;
  privacyConsentMarketing: boolean;
  privacyConsentAnalytics: boolean;
  deactivationRequestedAt?: string;
  deactivationReason?: string;
  updatedAt: string;
}

export type WorkspaceInvitationStatus = 'PENDING' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED';

export interface WorkspaceInvitation {
  id: string;
  organizationId: string;
  organizationName: string;
  inviteeEmail: string;
  role: string;
  invitedByUserId: string;
  status: WorkspaceInvitationStatus;
  expiresAt: string;
  createdAt: string;
  acceptedAt?: string;
}

// ==================================================
// V1.8 — OPERATOR, AGENCY, DISTRIBUTION GRANTS & PARTNERS
// ==================================================

export interface RentalOperatorProfile {
  id: string;
  slug: string;
  organizationId: string;
  name: string;
  taglineVi: string;
  taglineEn: string;
  descriptionVi: string;
  descriptionEn: string;
  city: string;
  operatingModels: Array<'OWNER_DIRECT' | 'MASTER_LEASE' | 'MANAGEMENT_AGENT' | 'REVENUE_SHARE'>;
  buildingIds: string[];
  legalOwnerNames: string[];
  contactEmail: string;
  contactPhone: string;
  responseRateLabel: string;
  verifiedBadge: boolean;
  verificationNote: string;
  isDemo: boolean;
  createdAt: string;
}

export type DistributionGrantStatus = 'ACTIVE' | 'SUSPENDED' | 'EXPIRED' | 'REVOKED';

export interface ListingDistributionGrant {
  id: string;
  organizationId: string;
  buildingId: string;
  roomIds?: string[]; // empty/undefined = whole building
  grantorOwnerName: string;
  granteeType: 'OPERATOR' | 'BROKER' | 'AGENCY';
  granteeId: string;
  granteeName: string;
  scope: Array<'PUBLISH_LISTING' | 'RECEIVE_LEAD' | 'SCHEDULE_VIEWING' | 'SUBMIT_PROPOSAL'>;
  status: DistributionGrantStatus;
  effectiveFrom: string; // YYYY-MM-DD
  expiresAt: string; // YYYY-MM-DD
  evidenceRef?: string;
  notes?: string;
  revokedAt?: string;
  revokedReason?: string;
  createdAt: string;
  updatedAt: string;
}

export type PartnerCategory =
  | 'LANDLORD'
  | 'OPERATOR'
  | 'BROKER'
  | 'AGENCY'
  | 'MOVING_PROVIDER'
  | 'CLEANING_PROVIDER'
  | 'INTERNET_PROVIDER'
  | 'FURNITURE_PROVIDER'
  | 'REPAIR_PROVIDER';

export type PartnerApplicationStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'SUSPENDED';

export interface PartnerChecklistItem {
  id: string;
  labelVi: string;
  labelEn: string;
  required: boolean;
  completed: boolean;
}

export interface PartnerApplication {
  id: string;
  applicantUserId: string;
  applicantName: string;
  businessName: string;
  category: PartnerCategory;
  city: string;
  phone: string;
  email: string;
  taxCodeOrIdMasked?: string;
  description: string;
  checklist: PartnerChecklistItem[];
  status: PartnerApplicationStatus;
  reviewNote?: string;
  reviewedByUserId?: string;
  submittedAt?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

// ==================================================
// V1.9 — MONETIZATION, SUBSCRIPTIONS, PROMOTIONS, AFFILIATE
// ==================================================

export type PlanTier = 'FREE' | 'STARTER' | 'PRO' | 'BUSINESS' | 'ENTERPRISE';
export type PlanAudience = 'LANDLORD' | 'OPERATOR' | 'BROKER' | 'AGENCY' | 'SERVICE_PROVIDER';

export interface SubscriptionPlanLimits {
  maxActiveListings: number;
  maxFeaturedSlots: number;
  maxMonthlyBoosts: number;
  maxTeamSeats: number;
  analyticsLevel: 'BASIC' | 'ADVANCED' | 'EXECUTIVE';
  prioritySupport: boolean;
}

export interface SubscriptionPlan {
  id: string;
  code: string;
  tier: PlanTier;
  audience: PlanAudience;
  nameVi: string;
  nameEn: string;
  descriptionVi: string;
  descriptionEn: string;
  monthlyPriceVnd: number;
  annualPriceVnd: number;
  trialDays: number;
  limits: SubscriptionPlanLimits;
  isDemoPricing: boolean;
  active: boolean;
}

export type SubscriptionStatus = 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'GRACE_PERIOD' | 'CANCELLED' | 'EXPIRED';

export interface UserSubscription {
  id: string;
  subscriberUserId: string;
  organizationId?: string;
  planId: string;
  planTier: PlanTier;
  billingCycle: 'MONTHLY' | 'ANNUAL';
  status: SubscriptionStatus;
  startedAt: string;
  currentPeriodEnd: string;
  graceEndsAt?: string;
  cancelAtPeriodEnd: boolean;
  boostCreditsRemaining: number;
  isDemo: boolean;
  updatedAt: string;
}

export type PromotionType = 'FEATURED_CARD' | 'CATEGORY_SPOTLIGHT' | 'SEARCH_BOOST';
export type PromotionStatus = 'ACTIVE' | 'SCHEDULED' | 'EXPIRED' | 'PAUSED' | 'CANCELLED';

export interface ListingPromotion {
  id: string;
  listingId: string;
  organizationId: string;
  ownerUserId: string;
  type: PromotionType;
  status: PromotionStatus;
  sponsoredLabelVi: string;
  sponsoredLabelEn: string;
  startsAt: string;
  endsAt: string;
  budgetVnd: number;
  isDemo: boolean;
  createdAt: string;
}

export type CommercialOrderStatus =
  | 'DRAFT'
  | 'PENDING_PAYMENT'
  | 'PAID_DEMO_SANDBOX'
  | 'PAID_VERIFIED'
  | 'FAILED'
  | 'CANCELLED'
  | 'REFUNDED';

export interface CommercialOrderItem {
  id: string;
  skuType: 'SUBSCRIPTION' | 'PROMOTION' | 'CREDIT_PACK';
  referenceId: string;
  label: string;
  quantity: number;
  unitPriceVnd: number;
  amountVnd: number;
}

export interface CommercialOrder {
  id: string;
  orderCode: string;
  buyerUserId: string;
  organizationId?: string;
  items: CommercialOrderItem[];
  subtotalVnd: number;
  discountVnd: number;
  totalVnd: number;
  currency: 'VND';
  status: CommercialOrderStatus;
  mode: 'DEMO_LOCAL' | 'CONNECTED';
  createdAt: string;
  updatedAt: string;
  paidAt?: string;
}

export interface PaymentAttempt {
  id: string;
  orderId: string;
  provider: 'DEMO_SANDBOX' | 'VNPAY_UNCONFIGURED' | 'MOMO_UNCONFIGURED' | 'STRIPE_UNCONFIGURED';
  idempotencyKey: string;
  amountVnd: number;
  status: 'INITIATED' | 'SUCCEEDED_DEMO' | 'SUCCEEDED_VERIFIED' | 'FAILED';
  failureReason?: string;
  createdAt: string;
}

export interface PaymentTransaction {
  id: string;
  orderId: string;
  webhookEventId?: string;
  amountVnd: number;
  direction: 'CHARGE' | 'REFUND';
  mode: 'DEMO_LOCAL' | 'CONNECTED';
  verifiedByWebhook: boolean;
  createdAt: string;
}

export interface RefundRequest {
  id: string;
  orderId: string;
  requestedByUserId: string;
  amountVnd: number;
  reason: string;
  status: 'PENDING' | 'APPROVED_DEMO' | 'REJECTED';
  createdAt: string;
  resolvedAt?: string;
}

export interface CreditLedgerEntry {
  id: string;
  userId: string;
  organizationId?: string;
  delta: number; // positive = credit granted, negative = used
  reason: string;
  referenceId?: string;
  isDemo: boolean;
  createdAt: string;
}

export interface AffiliatePartner {
  id: string;
  userId: string;
  displayName: string;
  referralCode: string;
  commissionRatePercent: number;
  status: 'ACTIVE' | 'PAUSED' | 'SUSPENDED';
  isDemo: boolean;
  createdAt: string;
}

export type AffiliateCommissionStatus =
  | 'PENDING'
  | 'QUALIFIED'
  | 'APPROVED'
  | 'PAYABLE'
  | 'PAID'
  | 'REVERSED'
  | 'REJECTED';

export interface AffiliateReferralEvent {
  id: string;
  affiliatePartnerId: string;
  referralCode: string;
  referredUserId?: string;
  eventType: 'CLICK' | 'SIGNUP' | 'PAID_ORDER';
  orderId?: string;
  orderAmountVnd?: number;
  commissionAmountVnd: number;
  commissionStatus: AffiliateCommissionStatus;
  dedupeKey: string;
  reversalReason?: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

// ==================================================
// V2.0 — MULTI-JOURNEY & SMART ALERTS
// ==================================================

export type JourneyPurpose = 'SELF' | 'FAMILY' | 'STUDENT_GROUP' | 'STAFF' | 'CORPORATE';

export interface RentalJourneyStepState {
  stepNumber: number; // 1..10
  key: string;
  titleVi: string;
  titleEn: string;
  status: 'PENDING' | 'ACTIVE' | 'DONE';
  note?: string;
}

export interface RentalJourneyInstance {
  id: string;
  userId: string;
  title: string;
  purpose: JourneyPurpose;
  city: string;
  targetBudgetVnd: number;
  moveInTargetDate?: string;
  occupants: number;
  selectedListingIds: string[];
  steps: RentalJourneyStepState[];
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type SmartAlertTriggerType =
  | 'NEW_MATCHING_LISTING'
  | 'PRICE_DROP'
  | 'STATUS_AVAILABLE_AGAIN'
  | 'SAVED_LISTING_UPDATED'
  | 'HOST_CONFIRMED_VIEWING'
  | 'OFFER_RESPONSE'
  | 'NEW_MESSAGE'
  | 'ROOMMATE_INVITE'
  | 'SERVICE_QUOTE_RECEIVED'
  | 'DEPOSIT_REMINDER';

export type SmartAlertFrequency = 'INSTANT' | 'DAILY' | 'WEEKLY' | 'PAUSED';

export interface SmartAlertRule {
  id: string;
  userId: string;
  name: string;
  triggerType: SmartAlertTriggerType;
  frequency: SmartAlertFrequency;
  city?: string;
  maxTotalMonthlyVnd?: number;
  keyword?: string;
  enabled: boolean;
  matchedCount: number;
  lastEvaluatedAt?: string;
  lastMatchSummary?: string;
  createdAt: string;
}

// ==================================================
// V2.1 — LIVING ECOSYSTEM & NESTRA PRO SYNC BRIDGE
// ==================================================

export type ServicePricingModel =
  | 'FIXED'
  | 'HOURLY'
  | 'PER_AREA_M2'
  | 'PER_DISTANCE_KM'
  | 'PER_VOLUME'
  | 'PACKAGE'
  | 'CUSTOM_QUOTE';

export interface PartnerServiceOffering {
  id: string;
  providerId: string;
  providerName: string;
  category: 'MOVING' | 'CLEANING' | 'INTERNET' | 'FURNITURE' | 'ESSENTIALS' | 'REPAIR';
  titleVi: string;
  titleEn: string;
  pricingModel: ServicePricingModel;
  basePriceVnd: number;
  unitLabelVi: string;
  unitLabelEn: string;
  serviceAreas: string[];
  responseTimeLabel: string;
  isDemo: boolean;
  active: boolean;
}

export interface MovingCostEstimateItem {
  category: 'MOVING' | 'CLEANING' | 'INTERNET' | 'FURNITURE' | 'ESSENTIALS' | 'REPAIR';
  labelVi: string;
  labelEn: string;
  estimatedVnd: number;
  selectedQuoteId?: string;
  note?: string;
}

export interface NestraProExternalMapping {
  id: string;
  localEntityType: 'BUILDING' | 'ROOM' | 'LISTING';
  localEntityId: string;
  externalEntityId: string;
  externalSystem: 'NESTRA_PRO_MOCK';
  lastSyncedAt: string;
  syncChecksum: string;
}

export interface NestraProSyncLog {
  id: string;
  direction: 'PULL' | 'PUSH' | 'EVENT';
  mode: 'INITIAL' | 'INCREMENTAL' | 'MANUAL' | 'EVENT';
  idempotencyKey: string;
  status: 'SUCCESS_MOCK' | 'SKIPPED_DUPLICATE' | 'CONFLICT' | 'BLOCKED_FORBIDDEN_FIELDS' | 'FAILED_RETRYABLE';
  summary: string;
  recordsProcessed: number;
  blockedFields?: string[];
  createdAt: string;
}

export interface NestraProRetryItem {
  id: string;
  idempotencyKey: string;
  entityType: 'BUILDING' | 'ROOM' | 'LISTING';
  entityId: string;
  attempts: number;
  lastError: string;
  nextRetryAt: string;
  status: 'QUEUED' | 'RESOLVED' | 'ABANDONED';
}

export interface NestraProConflict {
  id: string;
  entityType: 'ROOM' | 'LISTING';
  localEntityId: string;
  externalEntityId: string;
  field: 'status' | 'baseRent' | 'availableFromDate';
  localValue: string;
  externalValue: string;
  detectedAt: string;
  resolution?: 'KEEP_LOCAL' | 'ACCEPT_EXTERNAL';
  resolvedAt?: string;
}

export interface NestraProReferralLead {
  id: string;
  submittedByUserId: string;
  organizationName: string;
  contactName: string;
  phone: string;
  email: string;
  estimatedRooms: number;
  city: string;
  consentToContact: boolean;
  status: 'SUBMITTED_DEMO' | 'NOT_CONFIGURED';
  note?: string;
  createdAt: string;
}

// ==================================================
// V2.2 — TRUST/MODERATION CASES & MASTER DATA CENTER
// ==================================================

export type ModerationCaseStatus =
  | 'OPEN'
  | 'IN_REVIEW'
  | 'WAITING_INFORMATION'
  | 'RESOLVED'
  | 'DISMISSED'
  | 'APPEALED';

export interface ModerationHistoryEntry {
  at: string;
  actorName: string;
  fromStatus?: ModerationCaseStatus;
  toStatus: ModerationCaseStatus;
  note: string;
}

export interface ModerationCase {
  id: string;
  caseCode: string;
  entityType: 'LISTING' | 'REVIEW' | 'USER' | 'PARTNER' | 'ROOMMATE';
  entityId: string;
  entityLabel: string;
  reasonCode: string;
  summary: string;
  evidenceRef?: string;
  reporterUserId: string;
  reportCount: number;
  status: ModerationCaseStatus;
  assignedToName?: string;
  outcomeConfirmed: boolean; // NEVER auto-true from a single unreviewed report
  history: ModerationHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export type MasterDataDomain =
  | 'REGION'
  | 'PROPERTY_TYPE'
  | 'AMENITY'
  | 'FEE_METHOD'
  | 'SERVICE_CATEGORY'
  | 'PLAN_CODE'
  | 'REPORT_REASON'
  | 'NOTIFICATION_TEMPLATE';

export interface MasterDataEntry {
  id: string;
  domain: MasterDataDomain;
  code: string;
  labelVi: string;
  labelEn: string;
  aliases?: string[];
  version: number;
  active: boolean;
  effectiveFrom: string; // YYYY-MM-DD
  description?: string;
  updatedAt: string;
}
