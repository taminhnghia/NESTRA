import type { AmenityKey, RentalCategory } from './rental';
import type { RoomStatus } from './saas';

/**
 * NESTRA V1.4.0 — Comprehensive 20 Property Types Master Data
 * Maps cleanly onto legacy 4 broad categories for full backward compatibility.
 */
export type PropertyTypeKey =
  | 'phong-tro'
  | 'phong-tro-co-gac'
  | 'phong-tro-cao-cap'
  | 'nha-nguyen-can'
  | 'nha-pho'
  | 'nha-trong-hem'
  | 'can-ho-chung-cu'
  | 'can-ho-mini'
  | 'can-ho-dich-vu'
  | 'studio'
  | 'duplex'
  | 'penthouse'
  | 'co-living'
  | 'ky-tuc-xa'
  | 'giuong-tang'
  | 'phong-o-ghep'
  | 'phong-chung-chu'
  | 'biet-thu'
  | 'nha-o-cong-nhan'
  | 'nha-o-sinh-vien';

export type RentalLeaseMode = 'WHOLE_ROOM' | 'PER_BED' | 'WHOLE_PROPERTY';

export interface PropertyTypeMeta {
  key: PropertyTypeKey;
  legacyCategory: Exclude<RentalCategory, 'all'>;
  labelVi: string;
  labelEn: string;
  defaultLeaseMode: RentalLeaseMode;
  hierarchyHint: string;
  supportsBeds: boolean;
  supportsFloor: boolean;
  supportsPrivateKitchen: boolean;
  supportsMezzanine: boolean;
}

export const PROPERTY_TYPES: PropertyTypeMeta[] = [
  { key: 'phong-tro', legacyCategory: 'phong-tro', labelVi: 'Phòng trọ', labelEn: 'Boarding room', defaultLeaseMode: 'WHOLE_ROOM', hierarchyHint: 'Property > Building > Floor > Room', supportsBeds: false, supportsFloor: true, supportsPrivateKitchen: true, supportsMezzanine: true },
  { key: 'phong-tro-co-gac', legacyCategory: 'phong-tro', labelVi: 'Phòng trọ có gác', labelEn: 'Loft boarding room', defaultLeaseMode: 'WHOLE_ROOM', hierarchyHint: 'Property > Building > Floor > Room', supportsBeds: false, supportsFloor: true, supportsPrivateKitchen: true, supportsMezzanine: true },
  { key: 'phong-tro-cao-cap', legacyCategory: 'phong-tro', labelVi: 'Phòng trọ cao cấp', labelEn: 'Premium boarding room', defaultLeaseMode: 'WHOLE_ROOM', hierarchyHint: 'Property > Building > Floor > Room', supportsBeds: false, supportsFloor: true, supportsPrivateKitchen: true, supportsMezzanine: true },
  { key: 'nha-nguyen-can', legacyCategory: 'nha-nguyen-can', labelVi: 'Nhà nguyên căn', labelEn: 'Whole house', defaultLeaseMode: 'WHOLE_PROPERTY', hierarchyHint: 'Property > Unit', supportsBeds: false, supportsFloor: true, supportsPrivateKitchen: true, supportsMezzanine: true },
  { key: 'nha-pho', legacyCategory: 'nha-nguyen-can', labelVi: 'Nhà phố', labelEn: 'Townhouse', defaultLeaseMode: 'WHOLE_PROPERTY', hierarchyHint: 'Property > Floor > Room', supportsBeds: false, supportsFloor: true, supportsPrivateKitchen: true, supportsMezzanine: true },
  { key: 'nha-trong-hem', legacyCategory: 'nha-nguyen-can', labelVi: 'Nhà trong hẻm', labelEn: 'Alleyway house', defaultLeaseMode: 'WHOLE_PROPERTY', hierarchyHint: 'Property > Unit', supportsBeds: false, supportsFloor: true, supportsPrivateKitchen: true, supportsMezzanine: true },
  { key: 'can-ho-chung-cu', legacyCategory: 'can-ho', labelVi: 'Căn hộ chung cư', labelEn: 'Apartment', defaultLeaseMode: 'WHOLE_ROOM', hierarchyHint: 'Property > Building > Floor > Unit', supportsBeds: false, supportsFloor: true, supportsPrivateKitchen: true, supportsMezzanine: false },
  { key: 'can-ho-mini', legacyCategory: 'can-ho', labelVi: 'Căn hộ mini', labelEn: 'Mini apartment', defaultLeaseMode: 'WHOLE_ROOM', hierarchyHint: 'Property > Building > Floor > Unit', supportsBeds: false, supportsFloor: true, supportsPrivateKitchen: true, supportsMezzanine: true },
  { key: 'can-ho-dich-vu', legacyCategory: 'can-ho', labelVi: 'Căn hộ dịch vụ', labelEn: 'Serviced apartment', defaultLeaseMode: 'WHOLE_ROOM', hierarchyHint: 'Property > Building > Floor > Unit', supportsBeds: false, supportsFloor: true, supportsPrivateKitchen: true, supportsMezzanine: false },
  { key: 'studio', legacyCategory: 'can-ho', labelVi: 'Studio', labelEn: 'Studio', defaultLeaseMode: 'WHOLE_ROOM', hierarchyHint: 'Property > Building > Floor > Unit', supportsBeds: false, supportsFloor: true, supportsPrivateKitchen: true, supportsMezzanine: false },
  { key: 'duplex', legacyCategory: 'can-ho', labelVi: 'Duplex', labelEn: 'Duplex', defaultLeaseMode: 'WHOLE_ROOM', hierarchyHint: 'Property > Building > Floor > Unit', supportsBeds: false, supportsFloor: true, supportsPrivateKitchen: true, supportsMezzanine: true },
  { key: 'penthouse', legacyCategory: 'can-ho', labelVi: 'Penthouse', labelEn: 'Penthouse', defaultLeaseMode: 'WHOLE_ROOM', hierarchyHint: 'Property > Building > Floor > Unit', supportsBeds: false, supportsFloor: true, supportsPrivateKitchen: true, supportsMezzanine: true },
  { key: 'co-living', legacyCategory: 'o-ghep', labelVi: 'Co-living', labelEn: 'Co-living', defaultLeaseMode: 'PER_BED', hierarchyHint: 'Property > Building > Floor > Room > Bed', supportsBeds: true, supportsFloor: true, supportsPrivateKitchen: false, supportsMezzanine: false },
  { key: 'ky-tuc-xa', legacyCategory: 'o-ghep', labelVi: 'Ký túc xá', labelEn: 'Dormitory', defaultLeaseMode: 'PER_BED', hierarchyHint: 'Property > Building > Floor > Room > Bed', supportsBeds: true, supportsFloor: true, supportsPrivateKitchen: false, supportsMezzanine: false },
  { key: 'giuong-tang', legacyCategory: 'o-ghep', labelVi: 'Giường tầng', labelEn: 'Bunk bed / Sleepbox', defaultLeaseMode: 'PER_BED', hierarchyHint: 'Property > Building > Floor > Room > Bed', supportsBeds: true, supportsFloor: true, supportsPrivateKitchen: false, supportsMezzanine: false },
  { key: 'phong-o-ghep', legacyCategory: 'o-ghep', labelVi: 'Phòng ở ghép', labelEn: 'Shared room', defaultLeaseMode: 'PER_BED', hierarchyHint: 'Property > Unit > Room > Bed', supportsBeds: true, supportsFloor: true, supportsPrivateKitchen: false, supportsMezzanine: true },
  { key: 'phong-chung-chu', legacyCategory: 'phong-tro', labelVi: 'Phòng trong nhà chung chủ', labelEn: 'Room with landlord', defaultLeaseMode: 'WHOLE_ROOM', hierarchyHint: 'Property > Floor > Room', supportsBeds: false, supportsFloor: true, supportsPrivateKitchen: false, supportsMezzanine: false },
  { key: 'biet-thu', legacyCategory: 'nha-nguyen-can', labelVi: 'Biệt thự', labelEn: 'Villa', defaultLeaseMode: 'WHOLE_PROPERTY', hierarchyHint: 'Property > Floor > Room', supportsBeds: false, supportsFloor: true, supportsPrivateKitchen: true, supportsMezzanine: false },
  { key: 'nha-o-cong-nhan', legacyCategory: 'phong-tro', labelVi: 'Nhà ở công nhân', labelEn: 'Worker housing', defaultLeaseMode: 'WHOLE_ROOM', hierarchyHint: 'Property > Building > Floor > Room', supportsBeds: true, supportsFloor: true, supportsPrivateKitchen: true, supportsMezzanine: true },
  { key: 'nha-o-sinh-vien', legacyCategory: 'o-ghep', labelVi: 'Nhà ở sinh viên', labelEn: 'Student housing', defaultLeaseMode: 'PER_BED', hierarchyHint: 'Property > Building > Floor > Room > Bed', supportsBeds: true, supportsFloor: true, supportsPrivateKitchen: false, supportsMezzanine: true },
];

export const PROPERTY_TYPE_MAP: Record<PropertyTypeKey, PropertyTypeMeta> = PROPERTY_TYPES.reduce(
  (acc, item) => {
    acc[item.key] = item;
    return acc;
  },
  {} as Record<PropertyTypeKey, PropertyTypeMeta>
);

export function getPropertyTypeMeta(key?: PropertyTypeKey | string): PropertyTypeMeta | undefined {
  if (!key) return undefined;
  return PROPERTY_TYPE_MAP[key as PropertyTypeKey];
}

// ==================================================
// COMMUTE & ROUTING PROVIDER INTERFACE (§9)
// ==================================================
export type TravelMode = 'WALK' | 'BICYCLE' | 'MOTORBIKE' | 'CAR' | 'TRANSIT';

export interface CommutePlace {
  id: string;
  label: string;
  landmarkId?: string;
  latitude: number;
  longitude: number;
  travelMode: TravelMode;
  maxMinutes: number; // 5..60
}

export interface RouteEstimate {
  distanceKm: number;
  durationMinutes: number;
  mode: TravelMode;
  isStraightLineEstimate: boolean;
  providerName: string;
  disclaimerVi: string;
  disclaimerEn: string;
}

export interface RoutingProvider {
  readonly name: string;
  readonly isRealtimeRouting: boolean;
  estimateRoute(
    fromLat: number,
    fromLng: number,
    toLat: number,
    toLng: number,
    mode: TravelMode
  ): Promise<RouteEstimate | null>;
}

// ==================================================
// VERIFICATION & MODERATION V1.4 (§11)
// ==================================================
export type IndependentVerificationType =
  | 'PHONE'
  | 'EMAIL'
  | 'ACCOUNT_IDENTITY'
  | 'OWNER_RIGHTS'
  | 'ACTUAL_ADDRESS'
  | 'ACTUAL_PHOTOS'
  | 'LISTING_PRICE'
  | 'RECENT_AVAILABILITY'
  | 'BROKER_AUTH'
  | 'BROKER_LICENSE'
  | 'PARTNER_ORG';

export interface VerificationEvidenceRecord {
  id: string;
  entityType: 'LISTING' | 'USER' | 'ORG' | 'PROVIDER';
  entityId: string;
  type: IndependentVerificationType;
  status: 'VERIFIED' | 'PENDING' | 'REJECTED' | 'EXPIRED';
  source: 'SELF_DECLARED' | 'ADMIN_MANUAL' | 'SYSTEM_CHECK' | 'FIELD_VISIT' | 'DEMO_SEED';
  verifiedByActorId?: string;
  verifiedByActorName?: string;
  verifiedAt?: string;
  expiresAt?: string;
  note?: string;
  history?: import('./v15').TrustVerificationHistoryEntry[];
  isDemo?: boolean;
}

export type ReportReasonCode =
  | 'DUPLICATE'
  | 'WRONG_PRICE'
  | 'HIDDEN_FEES'
  | 'FAKE_PHOTOS'
  | 'ALREADY_RENTED'
  | 'SCAM_SUSPECT';

export const REPORT_REASON_META: { code: ReportReasonCode; vi: string; en: string }[] = [
  { code: 'DUPLICATE', vi: 'Tin trùng lặp', en: 'Duplicate listing' },
  { code: 'WRONG_PRICE', vi: 'Sai giá thuê', en: 'Incorrect price' },
  { code: 'HIDDEN_FEES', vi: 'Có phí ẩn chưa công khai', en: 'Undisclosed hidden fees' },
  { code: 'FAKE_PHOTOS', vi: 'Hình ảnh giả / không đúng thực tế', en: 'Fake or misleading photos' },
  { code: 'ALREADY_RENTED', vi: 'Phòng đã cho thuê nhưng chưa cập nhật', en: 'Already rented / unavailable' },
  { code: 'SCAM_SUSPECT', vi: 'Nghi ngờ lừa đảo / cọc bất thường', en: 'Suspected scam / unusual deposit' },
];

// ==================================================
// RENTAL REQUEST MARKETPLACE (§14)
// ==================================================
export type RentalRequestStatus = 'OPEN' | 'HAS_PROPOSALS' | 'VIEWING' | 'CLOSED' | 'EXPIRED';

export interface RentalRequestProposal {
  id: string;
  requestId: string;
  senderUserId: string;
  senderName: string;
  senderRole: 'landlord' | 'broker' | 'property_manager';
  listingId: string;
  roomId?: string;
  roomCode?: string;
  buildingId?: string;
  bedId?: string;
  proposedRent: number;
  estimatedTotalMonthly?: number;
  unknownFees?: string[];
  overBudgetWarning?: boolean;
  budgetDeltaVnd?: number;
  message: string;
  status: import('./v15').RentalProposalStatus;
  statusHistory?: import('./v15').ProposalStatusHistoryEntry[];
  expiresAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface RentalRequest {
  id: string;
  authorUserId: string;
  authorDisplayName: string; // Never expose real phone by default
  phoneMasked: string;
  allowPhoneReveal: boolean;
  city: string;
  district: string;
  preferredPropertyTypes: PropertyTypeKey[];
  budgetMin: number;
  budgetMax: number;
  budgetMode: 'rent' | 'total_monthly';
  occupants: number;
  moveInDate: string;
  leaseTermMonths: number;
  requiredAmenities: AmenityKey[];
  note: string;
  status: RentalRequestStatus;
  proposals: RentalRequestProposal[];
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  isDemo?: boolean;
}

// ==================================================
// ROOMMATE MARKETPLACE (§13)
// ==================================================
export type RoommatePostType = 'HAS_ROOM' | 'SEEKING_CO_RENTER';

export interface RoommateLifestyle {
  schedule: 'EARLY_BIRD' | 'NIGHT_OWL' | 'FLEXIBLE';
  cleanliness: 'VERY_TIDY' | 'MODERATE' | 'RELAXED';
  noise: 'QUIET' | 'MODERATE' | 'LIVELY';
  smoking: 'NO' | 'OUTSIDE_ONLY' | 'YES';
  pets: 'NO' | 'OK_WITH_PETS' | 'HAS_PET';
  guests: 'RARELY' | 'OCCASIONAL' | 'WELCOME';
  cooking: 'OFTEN' | 'SOMETIMES' | 'RARELY';
  workMode: 'OFFICE' | 'HYBRID' | 'REMOTE' | 'STUDENT';
}

export interface RoommateInvite {
  id: string;
  profileId: string;
  fromUserId: string;
  fromName: string;
  toUserId: string;
  message: string;
  status: import('./v15').RoommateInviteStatus;
  createdAt: string;
  updatedAt?: string;
  isDemo?: boolean;
}

export interface RoommateProfile {
  id: string;
  userId: string;
  displayName: string; // Privacy-safe alias
  type: RoommatePostType;
  city: string;
  district: string;
  budgetPerPerson: number;
  moveInDate: string;
  occupationLabel: string;
  bio: string;
  linkedListingId?: string;
  roomCountShare?: number;
  lifestyle: RoommateLifestyle;
  hideContactUntilAccepted: boolean;
  savedByUserIds: string[];
  blockedByUserIds: string[];
  reportedCount: number;
  active: boolean;
  createdAt: string;
  isDemo?: boolean;
}

// ==================================================
// NESTRA LIVING SERVICES (§18)
// ==================================================
export type LivingServiceCategoryKey =
  | 'moving'
  | 'cleaning'
  | 'ac-cleaning'
  | 'appliance-repair'
  | 'electric-water'
  | 'internet-setup'
  | 'locksmith'
  | 'laundry'
  | 'drinking-water'
  | 'furniture-rental'
  | 'interior-setup'
  | 'pest-control';

export interface LivingServiceCategoryMeta {
  key: LivingServiceCategoryKey;
  vi: string;
  en: string;
  descVi: string;
  descEn: string;
}

export const LIVING_SERVICE_CATEGORIES: LivingServiceCategoryMeta[] = [
  { key: 'moving', vi: 'Chuyển nhà / chuyển trọ', en: 'Moving & relocation', descVi: 'Xe ba gác, tải nhỏ, đóng gói đồ đạc', descEn: 'Van, pickup, packing assistance' },
  { key: 'cleaning', vi: 'Vệ sinh phòng / dọn nhà', en: 'Home & room cleaning', descVi: 'Tổng vệ sinh trước khi nhận phòng hoặc định kỳ', descEn: 'Move-in deep clean or recurring service' },
  { key: 'ac-cleaning', vi: 'Vệ sinh máy lạnh', en: 'AC cleaning & gas check', descVi: 'Vệ sinh định kỳ, kiểm tra làm mát', descEn: 'Scheduled filter cleaning and cooling check' },
  { key: 'appliance-repair', vi: 'Sửa chữa thiết bị', en: 'Appliance repair', descVi: 'Tủ lạnh, máy giặt, bình nóng lạnh', descEn: 'Fridge, washer, water heater repair' },
  { key: 'electric-water', vi: 'Điện nước', en: 'Electrical & plumbing', descVi: 'Xử lý rò rỉ, ổ cắm, vòi sen', descEn: 'Leaks, outlets, fixture replacement' },
  { key: 'internet-setup', vi: 'Lắp đặt internet', en: 'Internet installation', descVi: 'Tư vấn gói cáp quang phù hợp phòng trọ', descEn: 'Fiber broadband setup support' },
  { key: 'locksmith', vi: 'Khóa cửa', en: 'Locksmith & keys', descVi: 'Đánh chìa, thay khóa an toàn, khóa vân tay', descEn: 'Key duplication and smart lock fitting' },
  { key: 'laundry', vi: 'Giặt ủi', en: 'Laundry & dry clean', descVi: 'Giao nhận tận nơi theo kg hoặc theo gói', descEn: 'Pickup & delivery wash/fold' },
  { key: 'drinking-water', vi: 'Nước uống', en: 'Drinking water delivery', descVi: 'Đổi bình 19L định kỳ giao tận cửa', descEn: 'Scheduled 19L jug delivery' },
  { key: 'furniture-rental', vi: 'Thuê nội thất', en: 'Furniture rental', descVi: 'Bàn ghế, nệm, kệ, tủ lạnh theo tháng', descEn: 'Monthly desk, mattress & mini fridge rental' },
  { key: 'interior-setup', vi: 'Setup phòng', en: 'Room setup & decor', descVi: 'Bố trí ánh sáng, rèm, góc làm việc gọn gàng', descEn: 'Lighting, curtains & compact desk layout' },
  { key: 'pest-control', vi: 'Diệt côn trùng', en: 'Pest control', descVi: 'Xử lý muỗi, gián, kiến an toàn cho phòng kín', descEn: 'Safe treatment for indoor living spaces' },
];

export interface LivingServiceProvider {
  id: string;
  name: string;
  category: LivingServiceCategoryKey;
  cities: string[];
  districts: string[];
  referencePriceMin: number;
  referencePriceMax: number;
  priceUnitVi: string;
  priceUnitEn: string;
  phoneMasked: string;
  verified: boolean;
  responseTimeLabelVi: string;
  responseTimeLabelEn: string;
  descriptionVi: string;
  descriptionEn: string;
  isDemo: boolean;
}

export interface LivingServiceRequest {
  id: string;
  userId: string;
  providerId?: string;
  category: LivingServiceCategoryKey;
  city: string;
  district: string;
  preferredDate: string;
  preferredSlot?: string;
  contactName: string;
  contactPhone: string;
  note: string;
  status: 'SUBMITTED' | 'CONTACTED' | 'SCHEDULED' | 'CANCELLED' | import('./v15').LivingServiceWorkflowStatus;
  acceptedQuoteId?: string;
  scheduledDate?: string;
  scheduledSlot?: string;
  completedAt?: string;
  statusHistory?: import('./v15').LivingServiceStatusEvent[];
  createdAt: string;
  updatedAt?: string;
  isDemo?: boolean;
}

// ==================================================
// SAVED FILTERS / ALERTS & NESTRA PRO SYNC (§2, §6, §21)
// ==================================================
export interface SavedSearchPreset {
  id: string;
  userId: string;
  name: string;
  queryString: string;
  alertEnabled: boolean;
  createdAt: string;
}

export interface NestraProAvailabilitySyncPayload {
  externalPropertyId: string;
  externalUnitId: string;
  listingId?: string;
  status: RoomStatus;
  baseRent: number;
  availableFromDate?: string;
  lastConfirmedAt: string;
  source: 'NESTRA_PRO';
}

export interface NestraProSyncAdapter {
  readonly isConnected: boolean;
  readonly providerName: string;
  pullAvailabilityUpdates(sinceIso: string): Promise<NestraProAvailabilitySyncPayload[]>;
  pushListingLink(listingId: string, externalUnitId: string): Promise<{ ok: boolean; error?: string }>;
}

// ==================================================
// REPOSITORY INTERFACES (§21)
// ==================================================
export interface RentalRequestRepository {
  list(filters?: { city?: string; status?: RentalRequestStatus }): Promise<RentalRequest[]>;
  create(req: RentalRequest): Promise<RentalRequest>;
  addProposal(requestId: string, proposal: RentalRequestProposal): Promise<RentalRequest | null>;
}

export interface RoommateRepository {
  list(filters?: { city?: string; type?: RoommatePostType }): Promise<RoommateProfile[]>;
  save(profile: RoommateProfile): Promise<RoommateProfile>;
}

export interface LivingServiceRepository {
  listProviders(category?: LivingServiceCategoryKey, city?: string): Promise<LivingServiceProvider[]>;
  createRequest(request: LivingServiceRequest): Promise<LivingServiceRequest>;
}

export interface VerificationRepository {
  listByEntity(entityType: VerificationEvidenceRecord['entityType'], entityId: string): Promise<VerificationEvidenceRecord[]>;
}
