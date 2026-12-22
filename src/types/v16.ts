import type { PermissionKey, RoleKey } from './domain';

// ==================================================
// 1. DATA MODE & RUNTIME CONFIG (§16–§17)
// ==================================================
export type DataMode = 'DEMO_LOCAL' | 'CONNECTED';

export interface SystemRuntimeStatus {
  appVersion: string;
  dataMode: DataMode;
  authMode: 'DEMO_SWITCHER' | 'FIREBASE_JWT' | 'SUPABASE_AUTH';
  databaseStatus: 'LOCAL_STORAGE_IDB' | 'POSTGRESQL_CONFIGURED' | 'NOT_CONFIGURED';
  storageStatus: 'BROWSER_LOCAL' | 'CLOUD_OBJECT_STORAGE' | 'NOT_CONFIGURED';
  notificationsMode: 'IN_APP_DEMO_ONLY' | 'MULTI_CHANNEL_CONNECTED';
  aiMode: 'LOCAL_RULE_ENGINE' | 'SERVER_GEMINI_PROXY';
  mapsMode: 'OSM_LEAFLET_HEURISTIC' | 'ROUTING_PROVIDER_CONNECTED';
  nestraProSyncStatus: 'DECOUPLED_INTERFACE_ONLY' | 'CONNECTED';
  lastUpdatedAt: string;
}

// ==================================================
// 2. UNIFIED RENTAL SELECTION (§04)
// ==================================================
export type RentalOccupancyMode = 'WHOLE_ROOM' | 'PER_BED';

export interface RentalSelection {
  listingId: string;
  propertyId?: string;
  buildingId: string;
  unitId?: string;
  roomId: string;
  bedId?: string;
  landlordUserId: string;
  organizationId: string;
  availabilityDate?: string;
  occupancyMode: RentalOccupancyMode;
}

export interface RentalSelectionOption {
  selection: RentalSelection;
  roomCode: string;
  floor: number;
  area: number;
  baseRent: number;
  depositAmount: number;
  roomStatus: string;
  bedCode?: string;
  bedStatus?: string;
  available: boolean;
  unavailableReason?: string;
}

// ==================================================
// 3. UNIVERSAL ACCOUNT & WORKSPACE (§08)
// ==================================================
export type WorkspaceKind = 'RENTER' | 'HOST' | 'OWNER' | 'BROKER' | 'SERVICE_PROVIDER' | 'ADMIN';

export interface ActiveWorkspace {
  id: string;
  kind: WorkspaceKind;
  role: RoleKey;
  organizationId: string;
  labelVi: string;
  labelEn: string;
  permissions: PermissionKey[];
  isDemo: boolean;
}

// ==================================================
// 4. RENTAL PIPELINE (§12)
// ==================================================
export type PipelineStage =
  | 'INQUIRY'
  | 'VIEWING_REQUESTED'
  | 'VIEWING_CONFIRMED'
  | 'VIEWING_COMPLETED'
  | 'OFFER_SUBMITTED'
  | 'NEGOTIATING'
  | 'TERMS_AGREED'
  | 'PASSPORT_SHARED'
  | 'MOVE_IN_PREPARATION'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'LOST';

export const PIPELINE_STAGE_META: { stage: PipelineStage; vi: string; en: string; order: number }[] = [
  { stage: 'INQUIRY', vi: 'Đang hỏi thông tin', en: 'Inquiry', order: 1 },
  { stage: 'VIEWING_REQUESTED', vi: 'Đã yêu cầu xem phòng', en: 'Viewing requested', order: 2 },
  { stage: 'VIEWING_CONFIRMED', vi: 'Đã xác nhận lịch xem', en: 'Viewing confirmed', order: 3 },
  { stage: 'VIEWING_COMPLETED', vi: 'Đã xem phòng', en: 'Viewing completed', order: 4 },
  { stage: 'OFFER_SUBMITTED', vi: 'Đã gửi đề nghị giá', en: 'Offer submitted', order: 5 },
  { stage: 'NEGOTIATING', vi: 'Đang thương lượng', en: 'Negotiating', order: 6 },
  { stage: 'TERMS_AGREED', vi: 'Đã thống nhất điều khoản', en: 'Terms agreed', order: 7 },
  { stage: 'PASSPORT_SHARED', vi: 'Đã chia sẻ hồ sơ thuê', en: 'Passport shared', order: 8 },
  { stage: 'MOVE_IN_PREPARATION', vi: 'Chuẩn bị nhận phòng', en: 'Move-in preparation', order: 9 },
  { stage: 'COMPLETED', vi: 'Hoàn tất', en: 'Completed', order: 10 },
  { stage: 'CANCELLED', vi: 'Đã hủy', en: 'Cancelled', order: 90 },
  { stage: 'LOST', vi: 'Không thành công', en: 'Lost', order: 91 },
];

export interface PipelineTransitionLog {
  id: string;
  pipelineKey: string;
  listingId: string;
  roomId: string;
  renterUserId: string;
  hostUserId: string;
  fromStage: PipelineStage | null;
  toStage: PipelineStage;
  actorUserId: string;
  actorName: string;
  sourceEntityType: 'CONVERSATION' | 'APPOINTMENT' | 'PROPOSAL' | 'OFFER' | 'PASSPORT' | 'CHECKLIST' | 'MANUAL';
  sourceEntityId: string;
  reason?: string;
  changedAt: string;
}

export interface RentalPipelineRecord {
  key: string;
  listingId: string;
  listingTitle: string;
  roomId: string;
  roomCode: string;
  renterUserId: string;
  hostUserId: string;
  organizationId: string;
  currentStage: PipelineStage;
  conversationId?: string;
  appointmentId?: string;
  offerId?: string;
  proposalId?: string;
  passportGrantId?: string;
  checklistId?: string;
  /** True only when legal lease contract is signed externally — NEVER set by TERMS_AGREED alone */
  isLegalContractCreated: false;
  updatedAt: string;
}

// ==================================================
// 5. TOUR STOP STATUS V1.6 (§05)
// ==================================================
export type TourStopStatusV16 =
  | 'PLANNED'
  | 'REQUESTED'
  | 'PENDING'
  | 'PENDING_CONFIRMATION'
  | 'CONFIRMED'
  | 'DECLINED'
  | 'RESCHEDULED'
  | 'COMPLETED'
  | 'CANCELLED';

// ==================================================
// 6. PASSPORT AUDIT LOG (§03)
// ==================================================
export interface PassportShareAuditEntry {
  id: string;
  grantId: string;
  passportId: string;
  ownerUserId: string;
  recipientUserId: string;
  recipientName: string;
  recipientRoleLabel?: string;
  recipientOrgName?: string;
  action: 'CREATED' | 'VIEWED' | 'REVOKED' | 'EXPIRED';
  actorUserId: string;
  actorName: string;
  note?: string;
  createdAt: string;
}

// ==================================================
// 7. LISTING QUALITY SCORER (§14)
// ==================================================
export type ListingLifecycleStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'PUBLISHED'
  | 'NEEDS_CONFIRMATION'
  | 'PAUSED'
  | 'UNAVAILABLE'
  | 'REJECTED'
  | 'ARCHIVED';

export interface ListingQualityCategoryScore {
  key:
    | 'basic_info'
    | 'location'
    | 'transparency_cost'
    | 'photos_media'
    | 'room_amenities'
    | 'policies'
    | 'availability_freshness'
    | 'description_clarity';
  labelVi: string;
  labelEn: string;
  score: number;
  maxScore: number;
  missingItemsVi: string[];
  missingItemsEn: string[];
}

export interface ListingQualityReport {
  listingId: string;
  roomId: string;
  totalScore: number; // 0..100
  grade: 'EXCELLENT' | 'GOOD' | 'FAIR' | 'NEEDS_WORK';
  categories: ListingQualityCategoryScore[];
  isIdentityVerification: false; // Explicitly NEVER confused with Trust/Verification
  evaluatedAt: string;
}

// ==================================================
// 8. ANALYTICS EVENTS (§15)
// ==================================================
export type AnalyticsEventType =
  | 'LISTING_IMPRESSION'
  | 'LISTING_VIEW'
  | 'LISTING_SAVE'
  | 'CONTACT_OPEN'
  | 'CHAT_STARTED'
  | 'VIEWING_REQUESTED'
  | 'VIEWING_CONFIRMED'
  | 'VIEWING_COMPLETED'
  | 'OFFER_SUBMITTED'
  | 'DEAL_COMPLETED';

export interface ListingAnalyticsEvent {
  id: string;
  eventType: AnalyticsEventType;
  listingId: string;
  roomId?: string;
  buildingId: string;
  organizationId: string;
  landlordUserId: string;
  actorUserId?: string;
  dedupeKey: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface ListingAnalyticsSummary {
  listingId: string;
  impressions: number;
  views: number;
  saves: number;
  contactOpens: number;
  chatsStarted: number;
  viewingRequests: number;
  viewingConfirmed: number;
  viewingCompleted: number;
  offersSubmitted: number;
  dealsCompleted: number;
  viewToSaveRate: number;
  viewToInquiryRate: number;
  inquiryToViewingRate: number;
  viewingToDealRate: number;
  hasDemoData: boolean;
}

// ==================================================
// 9. FOLLOW OWNER / BROKER (§09, §11)
// ==================================================
export interface FollowRecord {
  id: string;
  userId: string;
  targetType: 'OWNER' | 'BROKER' | 'BUILDING';
  targetSlug: string;
  targetName: string;
  createdAt: string;
}

// ==================================================
// 10. NOTIFICATIONS 14 GROUPS (§13)
// ==================================================
export type NotificationGroupKey =
  | 'CHAT'
  | 'VIEWING'
  | 'OFFER'
  | 'RENTAL_REQUEST'
  | 'ROOMMATE'
  | 'LIVING_SERVICE'
  | 'PASSPORT'
  | 'TOUR'
  | 'SAVED_PRICE'
  | 'AVAILABILITY'
  | 'REVIEW'
  | 'MODERATION'
  | 'SECURITY'
  | 'SYSTEM';

export const NOTIFICATION_GROUP_META: { key: NotificationGroupKey; vi: string; en: string }[] = [
  { key: 'CHAT', vi: 'Tin nhắn', en: 'Chat' },
  { key: 'VIEWING', vi: 'Lịch xem phòng', en: 'Viewings' },
  { key: 'OFFER', vi: 'Đề nghị giá', en: 'Offers' },
  { key: 'RENTAL_REQUEST', vi: 'Yêu cầu tìm nhà', en: 'Rental requests' },
  { key: 'ROOMMATE', vi: 'Ở ghép', en: 'Roommates' },
  { key: 'LIVING_SERVICE', vi: 'Dịch vụ đời sống', en: 'Living services' },
  { key: 'PASSPORT', vi: 'Hồ sơ thuê', en: 'Rental Passport' },
  { key: 'TOUR', vi: 'Hành trình xem phòng', en: 'Tours' },
  { key: 'SAVED_PRICE', vi: 'Biến động giá phòng lưu', en: 'Price alerts' },
  { key: 'AVAILABILITY', vi: 'Tình trạng phòng', en: 'Availability' },
  { key: 'REVIEW', vi: 'Đánh giá', en: 'Reviews' },
  { key: 'MODERATION', vi: 'Kiểm duyệt & báo cáo', en: 'Moderation' },
  { key: 'SECURITY', vi: 'Bảo mật tài khoản', en: 'Security' },
  { key: 'SYSTEM', vi: 'Hệ thống', en: 'System' },
];

export interface UserNotificationPreference {
  userId: string;
  mutedGroups: NotificationGroupKey[];
  inAppEnabled: boolean;
  emailEnabled: false; // Honest: DEMO mode has no outbound email
  smsEnabled: false; // Honest: DEMO mode has no outbound SMS
  zaloEnabled: false; // Honest: DEMO mode has no outbound Zalo
  updatedAt: string;
}
