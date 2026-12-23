import type { RoomStatus } from './saas';
import type { TourItineraryStop } from './v15';

// ==================================================
// V2.3: UNIVERSAL FAVORITES & TOUR STOP VISIT TYPES
// ==================================================
export type TourStopVisitType = 'ROOM_VISIT' | 'BUILDING_VISIT';

export type UniversalFavoriteType =
  | 'PROPERTY_FAVORITE'
  | 'BUILDING_FAVORITE'
  | 'LISTING_FAVORITE'
  | 'ROOM_FAVORITE'
  | 'BED_FAVORITE'
  | 'PROVIDER_FAVORITE';

export interface UniversalFavoriteItem {
  id: string;
  userId: string;
  favoriteType: UniversalFavoriteType;
  targetId: string;
  listingId?: string;
  buildingId?: string;
  roomId?: string;
  bedId?: string;
  providerId?: string;
  label: string;
  collectionId?: string;
  note: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  savedPrice?: number;
  savedStatus?: RoomStatus;
  addedAt: string;
  updatedAt: string;
}

export interface TourSelectionInput {
  listingId: string;
  roomId?: string;
  bedId?: string;
  visitType?: TourStopVisitType;
}

export interface TourItineraryStopV23 extends TourItineraryStop {
  visitType?: TourStopVisitType;
  selectionId?: string;
}

// ==================================================
// V2.4: AVAILABILITY CALENDAR & FLEXIBLE RENTAL
// ==================================================
export type CalendarRoomAvailabilityStatus =
  | 'AVAILABLE'
  | 'AVAILABLE_FROM_DATE'
  | 'RESERVED'
  | 'OCCUPIED'
  | 'MAINTENANCE'
  | 'BLOCKED'
  | 'UNPUBLISHED';

export type AvailabilityWindowFilter =
  | 'ALL'
  | 'NOW'
  | 'WITHIN_7D'
  | 'WITHIN_15D'
  | 'WITHIN_30D'
  | 'UNKNOWN_DATE';

export type FlexibleRentalTermType =
  | 'MONTHLY'
  | 'SHORT_1_3M'
  | 'MID_3_6M'
  | 'LONG_6_12M'
  | 'YEARLY_PLUS'
  | 'SEMESTER'
  | 'ACADEMIC_YEAR'
  | 'PROJECT'
  | 'CORPORATE';

export interface FlexibleRentalOption {
  id: string;
  roomId: string;
  listingId?: string;
  termType: FlexibleRentalTermType;
  labelVi: string;
  labelEn: string;
  minMonths: number;
  maxMonths: number;
  monthlyRent: number;
  depositAmount: number;
  advanceMonths: number;
  discountPercent: number;
  cancellationPolicyVi: string;
  cancellationPolicyEn: string;
  active: boolean;
}

export interface RoomCalendarEntry {
  roomId: string;
  roomCode: string;
  buildingId: string;
  listingId?: string;
  status: CalendarRoomAvailabilityStatus;
  availableFromDate?: string; // Public non-PII date only; NEVER exposes tenant identity or personal lease end date
  windowBucket: Exclude<AvailabilityWindowFilter, 'ALL'>;
  monthlyRent: number;
  depositAmount: number;
  area: number;
  lastConfirmedAt: string;
  isDemo: boolean;
}

// ==================================================
// V2.5: STUDENT, WORKER, CORPORATE & NESTRA GROUP
// ==================================================
export type HousingAudienceSegment = 'STUDENT' | 'WORKER' | 'CORPORATE';

export interface CorporateRoomQuote {
  id: string;
  requestId: string;
  buildingId: string;
  buildingName: string;
  roomIds: string[];
  roomsOffered: number;
  bedsOffered: number;
  monthlyRatePerRoom: number;
  depositPerRoom: number;
  totalMonthlyEstimate: number;
  validUntil: string;
  note: string;
  status: 'DRAFT' | 'SENT' | 'ACCEPTED' | 'REJECTED';
  createdAt: string;
}

export interface CorporateHousingRequest {
  id: string;
  requesterUserId: string;
  companyName: string;
  contactName: string;
  contactPhoneMasked: string;
  city: string;
  district?: string;
  roomsNeeded: number;
  peopleCount: number;
  budgetPerRoomMax: number;
  totalMonthlyBudgetMax: number;
  startDate: string;
  leaseTermMonths: number;
  requirements: string[];
  note: string;
  status: 'OPEN' | 'QUOTED' | 'MATCHED' | 'CLOSED';
  quotes: CorporateRoomQuote[];
  createdAt: string;
  updatedAt: string;
  isDemo: boolean;
}

export type GroupVoteChoice = 'FAVORITE' | 'CONSIDER' | 'UNSUITABLE';

export interface GroupPreference {
  maxBudgetPerPerson: number;
  preferredDistricts: string[];
  maxCommuteMinutes: number;
  requirePetFriendly?: boolean;
  requireCooking?: boolean;
  requirePrivateBathroom?: boolean;
  moveInDate?: string;
  workOrSchoolLabel?: string;
}

export interface GroupMember {
  id: string;
  userId?: string;
  name: string;
  role: 'OWNER' | 'MEMBER';
  vehicles: number;
  preference: GroupPreference;
  joinedAt: string;
}

export interface GroupVote {
  memberId: string;
  listingId: string;
  roomId: string;
  choice: GroupVoteChoice;
  note?: string;
  votedAt: string;
}

export interface GroupComment {
  id: string;
  memberId: string;
  memberName: string;
  listingId?: string;
  roomId?: string;
  text: string;
  createdAt: string;
}

export interface GroupExpensePlan {
  splitParkingSeparately: boolean;
  rent: number;
  electricity: number;
  water: number;
  internet: number;
  parkingPerVehicle: number;
  otherShared: number;
}

export interface RentalSearchGroup {
  id: string;
  name: string;
  purpose: 'FRIENDS' | 'STUDENTS' | 'CO_WORKERS' | 'COUPLE' | 'FAMILY';
  inviteCode: string;
  ownerUserId: string;
  city: string;
  targetMoveInDate: string;
  members: GroupMember[];
  candidateSelections: Array<{
    listingId: string;
    roomId: string;
    addedByMemberId: string;
    addedAt: string;
  }>;
  votes: GroupVote[];
  comments: GroupComment[];
  expensePlan: GroupExpensePlan;
  status: 'ACTIVE' | 'ARCHIVED';
  createdAt: string;
  updatedAt: string;
  isDemo: boolean;
}

// ==================================================
// V2.6: DECISION CENTER & SMART WISHLIST
// ==================================================
export type SmartWishlistStage =
  | 'INTERESTED'
  | 'NEED_CONTACT'
  | 'CONTACTED'
  | 'SCHEDULED'
  | 'VIEWED'
  | 'NEGOTIATING'
  | 'FINAL_CHOICE'
  | 'UNSUITABLE';

export interface DecisionWeightProfile {
  monthlyCost: number;
  moveInCost: number;
  commuteMinutes: number;
  totalPeriodCost: number;
  amenityFit: number;
  groupVoteFit: number;
  offerAdvantage: number;
}

export interface SmartWishlistEntry {
  listingId: string;
  roomId?: string;
  stage: SmartWishlistStage;
  note?: string;
  updatedAt: string;
}

// ==================================================
// V2.7: BULK ROOM MANAGEMENT & OWNER STOREFRONT
// ==================================================
export interface BulkRoomTemplate {
  buildingId: string;
  floors: number;
  roomsPerFloor: number;
  codePrefix?: string;
  defaultArea: number;
  defaultRent: number;
  defaultDeposit: number;
  defaultMaxOccupants: number;
}

export interface OwnerStorefrontConfig {
  id: string;
  ownerSlug: string;
  displayName: string;
  headline: string;
  description: string;
  city: string;
  visibility: 'DRAFT' | 'PUBLISHED' | 'HIDDEN';
  featuredBuildingIds: string[];
  showPricingSummary: boolean;
  showAvailabilityCalendar: boolean;
  updatedAt: string;
}

// ==================================================
// V2.8: SUPPORT CENTER & BETA FEEDBACK
// ==================================================
export type SupportTicketCategory =
  | 'SEARCH_FILTER'
  | 'BOOKING_TOUR'
  | 'COST_CALC'
  | 'ACCOUNT_DEMO'
  | 'PARTNER'
  | 'OTHER';

export interface SupportTicketRecord {
  id: string;
  userId: string;
  name: string;
  contactRef: string;
  category: SupportTicketCategory;
  subject: string;
  message: string;
  relatedRoute?: string;
  status: 'LOCAL_OPEN' | 'LOCAL_RESOLVED';
  deliveryMode: 'LOCAL_ONLY_DEMO';
  createdAt: string;
  updatedAt: string;
}

export type BetaFeedbackType =
  | 'BUG'
  | 'UX'
  | 'INCORRECT_INFO'
  | 'MISSING_FEATURE'
  | 'PERFORMANCE'
  | 'OTHER';

export interface BetaFeedbackRecord {
  id: string;
  userId: string;
  type: BetaFeedbackType;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  route: string;
  appVersion: string;
  summary: string;
  detail: string;
  stepsToReproduce?: string;
  deviceSummary: string;
  createdAt: string;
  isDemoLocal: true;
}

// ==================================================
// V2.9: BETA QA SCENARIOS
// ==================================================
export type BetaQaScenarioStatus =
  | 'NOT_RUN'
  | 'PASSED'
  | 'FAILED'
  | 'BLOCKED'
  | 'MANUAL_VERIFICATION_REQUIRED';

export interface BetaQaScenario {
  id: string;
  titleVi: string;
  titleEn: string;
  route: string;
  status: BetaQaScenarioStatus;
  noteVi: string;
  noteEn: string;
  verificationMode: 'AUTOMATED' | 'MANUAL';
}
