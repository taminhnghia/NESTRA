import type { TravelMode } from './v14';
import type { LivingServiceCategoryKey } from './v14';

// ==================================================
// 1. RENTAL PROPOSAL LIFECYCLE V1.5 (§03)
// ==================================================
export type RentalProposalStatus =
  | 'DRAFT'
  | 'PENDING'
  | 'VIEWED'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'EXPIRED'
  | 'UNAVAILABLE';

export interface ProposalStatusHistoryEntry {
  status: RentalProposalStatus;
  actorUserId: string;
  actorName: string;
  note?: string;
  changedAt: string;
}

// ==================================================
// 2. NESTRA CHAT & INQUIRY CENTER (§04)
// ==================================================
export type ChatCardKind = 'LISTING' | 'COST_BREAKDOWN' | 'VIEWING_SLOT' | 'OFFER' | 'PASSPORT';

export interface ChatCardAttachment {
  kind: ChatCardKind;
  entityId: string;
  title: string;
  subtitle?: string;
  priceLabel?: string;
  meta?: Record<string, string | number | boolean>;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderUserId: string;
  senderName: string;
  senderRole: string;
  text: string;
  card?: ChatCardAttachment;
  readByUserIds: string[];
  createdAt: string;
  isDemo?: boolean;
}

export interface Conversation {
  id: string;
  listingId?: string;
  roomId?: string;
  requestId?: string;
  offerId?: string;
  roommateProfileId?: string;
  subject: string;
  participantUserIds: string[];
  participantNames: Record<string, string>;
  participantRoles: Record<string, string>;
  unreadByUserId: Record<string, number>;
  archivedByUserIds: string[];
  blockedByUserIds: string[];
  reportedCount: number;
  lastMessageText: string;
  lastMessageAt: string;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export const CHAT_QUICK_REPLIES: { id: string; vi: string; en: string }[] = [
  { id: 'qr-avail', vi: 'Phòng còn trống không?', en: 'Is this room still available?' },
  { id: 'qr-fees', vi: 'Điện nước tính thế nào?', en: 'How are electricity and water billed?' },
  { id: 'qr-pet', vi: 'Có cho nuôi thú cưng không?', en: 'Are pets allowed?' },
  { id: 'qr-view', vi: 'Có thể xem phòng hôm nay không?', en: 'Can I view the room today?' },
  { id: 'qr-total', vi: 'Tổng chi phí thực tế khoảng bao nhiêu?', en: 'What is the estimated total monthly cost?' },
];

// ==================================================
// 3. NESTRA OFFER / NEGOTIATION (§05)
// ==================================================
export type RentalOfferStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'COUNTERED'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'EXPIRED';

export interface OfferRevision {
  version: number;
  actorUserId: string;
  actorName: string;
  actorSide: 'RENTER' | 'HOST';
  offeredRent: number;
  depositAmount: number;
  leaseTermMonths: number;
  moveInDate: string;
  note: string;
  createdAt: string;
}

export interface RentalOffer {
  id: string;
  listingId: string;
  roomId: string;
  bedId?: string;
  listingTitle: string;
  roomCode: string;
  organizationId: string;
  renterUserId: string;
  renterName: string;
  hostUserId: string;
  hostName: string;
  listedRent: number;
  listedDeposit: number;
  offeredRent: number;
  depositAmount: number;
  leaseTermMonths: number;
  moveInDate: string;
  occupants: number;
  estimatedMonthlyTotal: number;
  status: RentalOfferStatus;
  revisions: OfferRevision[];
  note: string;
  expiresAt: string;
  acceptedAt?: string;
  conversationId?: string;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

// ==================================================
// 4. NESTRA TOUR V1.5 (§06)
// ==================================================
export interface TourItineraryStop {
  id: string;
  order: number;
  listingId: string;
  roomId: string;
  bedId?: string;
  listingTitle: string;
  roomCode: string;
  district: string;
  address: string;
  latitude?: number;
  longitude?: number;
  appointmentId?: string;
  hostUserId?: string;
  hostConfirmedStatus:
    | 'PLANNED'
    | 'REQUESTED'
    | 'PENDING'
    | 'PENDING_CONFIRMATION'
    | 'CONFIRMED'
    | 'DECLINED'
    | 'RESCHEDULED'
    | 'COMPLETED'
    | 'CANCELLED';
  arrivalTime: string; // HH:mm
  departureTime: string; // HH:mm
  viewingMinutes: number;
  bufferMinutes: number;
  travelFromPrevMinutes?: number;
  travelFromPrevKm?: number;
  privateNote: string;
  privateRating?: number; // 1..5 personal rating, NEVER auto-published
  privatePhotosNote?: string;
  privatePros?: string;
  privateCons?: string;
}

export interface TourConflictWarning {
  stopId: string;
  severity: 'WARN' | 'ERROR';
  code: 'OVERLAP' | 'TIGHT_TRAVEL' | 'HOST_DECLINED' | 'UNAVAILABLE';
  messageVi: string;
  messageEn: string;
}

export interface TourItinerary {
  id: string;
  userId: string;
  title: string;
  tourDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  travelMode: TravelMode;
  defaultViewingMinutes: number;
  defaultBufferMinutes: number;
  stops: TourItineraryStop[];
  totalDistanceKm: number;
  totalTravelMinutes: number;
  isHeuristicEstimate: boolean;
  warnings: TourConflictWarning[];
  status: 'DRAFT' | 'ACTIVE' | 'COMPLETED';
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

// ==================================================
// 5. ROOMMATE V1.5 (§07)
// ==================================================
export type RoommateInviteStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';

export interface RoommateConnection {
  id: string;
  profileId: string;
  userIds: [string, string];
  userNames: Record<string, string>;
  sharedCity: string;
  sharedDistrict: string;
  status: 'ACTIVE' | 'CANCELLED';
  conversationId?: string;
  createdAt: string;
  cancelledAt?: string;
  isDemo?: boolean;
}

export type BillSplitMode = 'EQUAL' | 'BY_AREA' | 'BY_DAYS' | 'CUSTOM_RATIO' | 'ITEMIZED';

export interface BillSplitMemberInput {
  id: string;
  name: string;
  areaSqm?: number;
  stayDays?: number;
  customRatio?: number;
  personalItemsTotal?: number;
}

export interface BillSplitInput {
  mode: BillSplitMode;
  totalRent: number;
  electricityTotal: number;
  waterTotal: number;
  internetFee: number;
  parkingTotal: number;
  otherSharedTotal: number;
  members: BillSplitMemberInput[];
}

export interface BillSplitMemberAllocation {
  memberId: string;
  name: string;
  weightLabel: string;
  rentShare: number;
  utilitiesShare: number;
  personalItemsShare: number;
  totalShare: number;
}

export interface BillSplitResult {
  mode: BillSplitMode;
  grandTotal: number;
  sharedRent: number;
  sharedUtilities: number;
  personalTotal: number;
  allocations: BillSplitMemberAllocation[];
  roundingDeltaAdjusted: number;
  isExactSum: boolean;
}

// ==================================================
// 6. COMMUTE V1.5 (§08)
// ==================================================
export interface CommuteSavedPlace {
  id: string;
  label: string;
  category: 'WORK' | 'SCHOOL' | 'OTHER';
  ownerTag: 'PRIMARY' | 'PARTNER';
  landmarkId?: string;
  approxLat: number; // Rounded to 2-3 decimals, safe for session/local state
  approxLng: number;
  travelMode: TravelMode;
  maxMinutes: number;
}

export interface CommuteListingMatch {
  listingId: string;
  title: string;
  district: string;
  city: string;
  baseRent: number;
  estimatedMonthlyRentAndFees: number;
  estimatedMonthlyCommuteCost: number;
  combinedMonthlyCost: number;
  maxMinutesAcrossPlaces: number;
  avgMinutesAcrossPlaces: number;
  perPlaceEstimates: {
    placeId: string;
    label: string;
    ownerTag: 'PRIMARY' | 'PARTNER';
    distanceKm: number;
    durationMinutes: number;
    withinLimit: boolean;
  }[];
  isBalancedForPair: boolean;
  isStraightLineEstimate: boolean;
}

// ==================================================
// 7. TRUST V1.5 (§10)
// ==================================================
export type TrustVerificationType =
  | 'PHONE'
  | 'ACCOUNT_IDENTITY'
  | 'OWNER_RIGHTS'
  | 'BROKER_AUTH'
  | 'ACTUAL_ADDRESS'
  | 'ACTUAL_PHOTOS'
  | 'LISTING_PRICE'
  | 'RECENT_AVAILABILITY';

export const TRUST_VERIFICATION_META: { type: TrustVerificationType; vi: string; en: string }[] = [
  { type: 'PHONE', vi: 'Xác minh số điện thoại', en: 'Phone verified' },
  { type: 'ACCOUNT_IDENTITY', vi: 'Xác minh tài khoản', en: 'Account identity' },
  { type: 'OWNER_RIGHTS', vi: 'Xác minh quyền sở hữu', en: 'Ownership rights' },
  { type: 'BROKER_AUTH', vi: 'Xác minh ủy quyền môi giới', en: 'Broker authorization' },
  { type: 'ACTUAL_ADDRESS', vi: 'Xác minh địa chỉ thực tế', en: 'Actual address' },
  { type: 'ACTUAL_PHOTOS', vi: 'Xác minh ảnh thật', en: 'Real photos' },
  { type: 'LISTING_PRICE', vi: 'Xác minh giá thuê niêm yết', en: 'Listed price' },
  { type: 'RECENT_AVAILABILITY', vi: 'Xác minh phòng còn trống gần đây', en: 'Recent availability' },
];

export interface TrustVerificationHistoryEntry {
  status: 'VERIFIED' | 'PENDING' | 'REJECTED' | 'EXPIRED';
  actorName: string;
  note?: string;
  changedAt: string;
}

// ==================================================
// 8. RENTAL PASSPORT (§11)
// ==================================================
export type PassportFieldKey =
  | 'displayName'
  | 'occupation'
  | 'occupants'
  | 'expectedMoveIn'
  | 'preferredTermMonths'
  | 'budgetRange'
  | 'hasPets'
  | 'lifestyleNote'
  | 'contactPhoneMasked';

export const PASSPORT_FIELD_META: { key: PassportFieldKey; vi: string; en: string }[] = [
  { key: 'displayName', vi: 'Tên hiển thị', en: 'Display name' },
  { key: 'occupation', vi: 'Nghề nghiệp / vai trò', en: 'Occupation / role' },
  { key: 'occupants', vi: 'Số người ở', en: 'Occupants' },
  { key: 'expectedMoveIn', vi: 'Ngày dự kiến chuyển vào', en: 'Expected move-in date' },
  { key: 'preferredTermMonths', vi: 'Thời hạn thuê mong muốn', en: 'Preferred lease term' },
  { key: 'budgetRange', vi: 'Khoảng ngân sách', en: 'Budget range' },
  { key: 'hasPets', vi: 'Thông tin thú cưng', en: 'Pet information' },
  { key: 'lifestyleNote', vi: 'Ghi chú lối sống', en: 'Lifestyle note' },
  { key: 'contactPhoneMasked', vi: 'Số điện thoại (đã che)', en: 'Masked phone number' },
];

export interface RentalPassport {
  id: string;
  userId: string;
  displayName: string;
  occupation: string;
  occupants: number;
  expectedMoveIn: string;
  preferredTermMonths: number;
  budgetMin: number;
  budgetMax: number;
  hasPets: boolean;
  petNote?: string;
  lifestyleNote: string;
  contactPhoneMasked: string;
  defaultVisibleFields: PassportFieldKey[];
  updatedAt: string;
}

export interface PassportShareGrant {
  id: string;
  passportId: string;
  ownerUserId: string;
  recipientUserId: string;
  recipientName: string;
  recipientRoleLabel?: string;
  recipientOrgName?: string;
  listingId?: string;
  roomId?: string;
  conversationId?: string;
  proposalId?: string;
  purpose?: string;
  confirmedAt?: string;
  viewCount?: number;
  lastViewedAt?: string;
  sharedFields: PassportFieldKey[];
  status: 'ACTIVE' | 'REVOKED' | 'EXPIRED';
  expiresAt: string;
  createdAt: string;
  revokedAt?: string;
}

// ==================================================
// 9. LIVING SERVICES V1.5 (§12)
// ==================================================
export type LivingServiceWorkflowStatus =
  | 'REQUESTED'
  | 'RECEIVED'
  | 'QUOTED'
  | 'ACCEPTED'
  | 'SCHEDULED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'DISPUTED';

export interface LivingServiceQuote {
  id: string;
  requestId: string;
  providerId: string;
  providerName: string;
  quotedPrice: number;
  currency: 'VND';
  estimatedDurationLabel: string;
  includedItems: string;
  excludedItems: string;
  validUntil: string;
  createdAt: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
}

export interface LivingServiceReview {
  id: string;
  requestId: string;
  providerId: string;
  authorUserId: string;
  authorName: string;
  rating: number; // 1..5
  comment: string;
  createdAt: string;
}

export interface LivingServiceDispute {
  id: string;
  requestId: string;
  reporterUserId: string;
  reason: string;
  detail: string;
  status: 'OPEN' | 'RESOLVED';
  resolutionNote?: string;
  createdAt: string;
}

export interface LivingServiceStatusEvent {
  status: LivingServiceWorkflowStatus;
  actorUserId: string;
  actorName: string;
  note?: string;
  changedAt: string;
}

// ==================================================
// 10. MOVE-IN CHECKLIST (§13)
// ==================================================
export type MoveInTaskGroupKey =
  | 'inspect-room'
  | 'inspect-assets'
  | 'meters'
  | 'contract'
  | 'deposit'
  | 'residence'
  | 'internet'
  | 'moving'
  | 'cleaning'
  | 'keys'
  | 'emergency'
  | 'first-week';

export const MOVE_IN_GROUP_META: {
  key: MoveInTaskGroupKey;
  vi: string;
  en: string;
  linkedServiceCategory?: LivingServiceCategoryKey;
}[] = [
  { key: 'inspect-room', vi: 'Kiểm tra phòng thực tế', en: 'Inspect room condition' },
  { key: 'inspect-assets', vi: 'Kiểm tra thiết bị & nội thất', en: 'Check appliances & furniture', linkedServiceCategory: 'appliance-repair' },
  { key: 'meters', vi: 'Chụp & chốt chỉ số điện nước', en: 'Record initial utility meters', linkedServiceCategory: 'electric-water' },
  { key: 'contract', vi: 'Đọc kỹ & ký hợp đồng thuê', en: 'Review & sign lease agreement' },
  { key: 'deposit', vi: 'Xác nhận biên nhận tiền cọc', en: 'Confirm deposit receipt' },
  { key: 'residence', vi: 'Đăng ký tạm trú', en: 'Temporary residence registration' },
  { key: 'internet', vi: 'Lắp đặt Internet / Wi-Fi', en: 'Internet / Wi-Fi setup', linkedServiceCategory: 'internet-setup' },
  { key: 'moving', vi: 'Thuê xe & chuyển đồ', en: 'Book moving & packing', linkedServiceCategory: 'moving' },
  { key: 'cleaning', vi: 'Tổng vệ sinh trước khi ở', en: 'Move-in deep cleaning', linkedServiceCategory: 'cleaning' },
  { key: 'keys', vi: 'Nhận chìa khóa / thẻ từ / mã cửa', en: 'Receive keys & access cards', linkedServiceCategory: 'locksmith' },
  { key: 'emergency', vi: 'Lưu liên hệ khẩn cấp & quản lý', en: 'Save emergency & host contacts' },
  { key: 'first-week', vi: 'Mua sắm thiết yếu tuần đầu', en: 'First-week essentials', linkedServiceCategory: 'drinking-water' },
];

export interface MoveInTask {
  id: string;
  group: MoveInTaskGroupKey;
  titleVi: string;
  titleEn: string;
  done: boolean;
  dueDate?: string;
  note?: string;
  linkedServiceCategory?: LivingServiceCategoryKey;
  isCustom?: boolean;
}

export interface MoveInChecklist {
  id: string;
  userId: string;
  title: string;
  listingId?: string;
  roomId?: string;
  moveInDate: string;
  tasks: MoveInTask[];
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}
