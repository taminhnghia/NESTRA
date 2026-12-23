import type {
  Bed,
  DemoUser,
  Listing,
  PropertyTypeKey,
  RentalProposalStatus,
  RentalRequest,
  RentalRequestProposal,
  Room,
  UnifiedDatabaseState,
} from '../types/domain';
import type { AmenityKey } from '../types/rental';
import { calculateRoomTrueCost } from './costCalculatorService';
import { evaluateRoomBedCapacity } from './capacityService';

export function maskPhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7) return '***-***';
  return `${digits.slice(0, 3)}***${digits.slice(-3)}`;
}

export interface CreateRentalRequestInput {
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
  allowPhoneReveal?: boolean;
}

export interface SubmitProposalOptions {
  roomId?: string;
  bedId?: string;
  draftOnly?: boolean;
  expiresInDays?: number;
}

export interface EligibleRoomOption {
  room: Room;
  available: boolean;
  reason?: string;
  canRentWholeRoom: boolean;
  canRentBed: boolean;
  availableBeds: Bed[];
}

const MAX_ACTIVE_REQUESTS_PER_USER = 5;
const MAX_PROPOSALS_PER_SENDER_PER_REQUEST = 5;
const ALLOWED_PROPOSAL_ROLES = [
  'landlord',
  'broker',
  'property_manager',
  'rental_operator',
  'admin',
  'super_admin',
];

function isProposalExpired(proposal: RentalRequestProposal, nowIso: string): boolean {
  if (!proposal.expiresAt) return false;
  return new Date(proposal.expiresAt).getTime() < new Date(nowIso).getTime();
}

/**
 * Strict RBAC + organization + ownership + broker assignment authorization check.
 * Never rely solely on hiding buttons in UI.
 */
export function canUserProposeListing(
  state: UnifiedDatabaseState,
  user: DemoUser,
  listing: Listing,
  nowIso: string = new Date().toISOString()
): { allowed: boolean; reason?: string } {
  if (!ALLOWED_PROPOSAL_ROLES.includes(user.role)) {
    return {
      allowed: false,
      reason: 'Chỉ chủ nhà, quản lý hoặc môi giới mới có thể gửi đề xuất phòng.',
    };
  }
  if (listing.status !== 'PUBLISHED') {
    return {
      allowed: false,
      reason: 'Tin đăng không ở trạng thái đang hiển thị (PUBLISHED).',
    };
  }
  if (user.role === 'admin' || user.role === 'super_admin') {
    return { allowed: true };
  }

  // Direct owner / landlord
  if (listing.landlordUserId === user.id) {
    return { allowed: true };
  }

  // Same organization operator / property manager
  if (
    (user.role === 'property_manager' || user.role === 'rental_operator') &&
    user.organizationIds?.includes(listing.organizationId)
  ) {
    return { allowed: true };
  }

  // Landlords may only propose listings belonging to their organization
  if (user.role === 'landlord') {
    if (user.organizationIds?.includes(listing.organizationId)) {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: 'Chủ nhà chỉ được gửi đề xuất bằng tin đăng thuộc quyền sở hữu/tổ chức của mình.',
    };
  }

  // Brokers must have an active, non-expired assignment for this building/organization
  if (user.role === 'broker') {
    const profile = (state.brokerProfiles || []).find(
      (bp) => bp.userId === user.id && bp.status === 'ACTIVE'
    );
    const assignments = state.brokerAssignments || [];
    if (!profile && assignments.length === 0) {
      // No broker registry seeded for this user -> deny unless explicitly assigned in org
      if (user.organizationIds?.includes(listing.organizationId)) {
        return { allowed: true };
      }
      return {
        allowed: false,
        reason: 'Môi giới chưa có hồ sơ hoặc ủy quyền phân phối hợp lệ cho tin đăng này.',
      };
    }
    if (!profile) {
      return {
        allowed: false,
        reason: 'Hồ sơ môi giới chưa được kích hoạt hoặc đã bị khóa.',
      };
    }
    const validAssignment = assignments.find((a) => {
      const targetMatch =
        a.buildingId === listing.buildingId || a.organizationId === listing.organizationId;
      const brokerMatch =
        a.brokerId === profile.id || (Boolean(a.agencyId) && a.agencyId === profile.agencyId);
      const activeMatch = a.active;
      return targetMatch && brokerMatch && activeMatch;
    });
    if (!validAssignment) {
      return {
        allowed: false,
        reason: 'Môi giới không có ủy quyền phân phối còn hiệu lực cho tòa nhà/tin đăng này.',
      };
    }
    return { allowed: true };
  }

  return { allowed: false, reason: 'Không đủ quyền gửi đề xuất bằng tin đăng này.' };
}

/**
 * Returns ALL rooms linked to a listing (never silently only the first unit).
 */
export function getEligibleRoomsForListing(
  state: UnifiedDatabaseState,
  listingId: string
): EligibleRoomOption[] {
  const unitLinks = state.listingUnits.filter((lu) => lu.listingId === listingId);
  const seenRoomIds = new Set<string>();
  const results: EligibleRoomOption[] = [];

  for (const lu of unitLinks) {
    if (seenRoomIds.has(lu.roomId)) continue;
    seenRoomIds.add(lu.roomId);
    const room = state.rooms.find((r) => r.id === lu.roomId);
    if (!room) continue;
    const cap = evaluateRoomBedCapacity(room, state.beds || []);
    const roomBeds = (state.beds || []).filter((b) => b.roomId === room.id && b.status === 'AVAILABLE');
    const isStatusAllowed =
      room.status === 'AVAILABLE' || room.status === 'AVAILABLE_SOON' || room.status === 'RESERVED';
    const available = isStatusAllowed && (cap.canRentWholeRoom || cap.canRentBed);
    results.push({
      room,
      available,
      reason: !isStatusAllowed
        ? `Trạng thái phòng hiện là ${room.status}`
        : !available
          ? cap.reason || 'Phòng không còn chỗ trống.'
          : undefined,
      canRentWholeRoom: cap.canRentWholeRoom,
      canRentBed: cap.canRentBed,
      availableBeds: roomBeds,
    });
  }
  return results;
}

export function createRentalRequest(
  state: UnifiedDatabaseState,
  user: DemoUser,
  input: CreateRentalRequestInput,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; request: RentalRequest } | { ok: false; error: string } {
  const list = state.rentalRequests || [];
  const activeCount = list.filter(
    (r) => r.authorUserId === user.id && r.status !== 'CLOSED' && r.status !== 'EXPIRED'
  ).length;
  if (activeCount >= MAX_ACTIVE_REQUESTS_PER_USER) {
    return {
      ok: false,
      error: `Bạn đang có ${activeCount} nhu cầu đang mở. Vui lòng đóng bớt nhu cầu cũ trước khi đăng mới (chống spam).`,
    };
  }
  if (!input.city.trim() || input.budgetMax < 300_000) {
    return { ok: false, error: 'Vui lòng chọn thành phố và ngân sách tối đa hợp lệ (tối thiểu 300.000 đ).' };
  }
  if (input.budgetMin > input.budgetMax) {
    return { ok: false, error: 'Ngân sách tối thiểu không được lớn hơn tối đa.' };
  }

  const expiresAt = new Date(new Date(nowIso).getTime() + 30 * 86_400_000).toISOString();
  const request: RentalRequest = {
    id: `req-${Date.now()}-${Math.floor(Math.random() * 100)}`,
    authorUserId: user.id,
    authorDisplayName: user.fullName,
    phoneMasked: maskPhoneNumber(user.phone),
    allowPhoneReveal: Boolean(input.allowPhoneReveal),
    city: input.city.trim(),
    district: input.district.trim() || 'Tất cả khu vực',
    preferredPropertyTypes: input.preferredPropertyTypes,
    budgetMin: Math.round(input.budgetMin),
    budgetMax: Math.round(input.budgetMax),
    budgetMode: input.budgetMode,
    occupants: Math.max(1, Math.floor(input.occupants || 1)),
    moveInDate: input.moveInDate || nowIso.slice(0, 10),
    leaseTermMonths: Math.max(1, input.leaseTermMonths || 6),
    requiredAmenities: input.requiredAmenities,
    note: input.note.trim(),
    status: 'OPEN',
    proposals: [],
    createdAt: nowIso,
    updatedAt: nowIso,
    expiresAt,
    isDemo: false,
  };

  return {
    ok: true,
    request,
    nextState: {
      ...state,
      rentalRequests: [request, ...list],
      updatedAt: nowIso,
    },
  };
}

export function submitProposalForRequest(
  state: UnifiedDatabaseState,
  user: DemoUser,
  requestId: string,
  listingId: string,
  message: string,
  nowIso: string = new Date().toISOString(),
  options: SubmitProposalOptions = {}
): { ok: true; nextState: UnifiedDatabaseState; proposal: RentalRequestProposal } | { ok: false; error: string } {
  const list = state.rentalRequests || [];
  const req = list.find((r) => r.id === requestId);
  if (!req) return { ok: false, error: 'Không tìm thấy nhu cầu thuê này.' };
  if (req.status === 'CLOSED' || req.status === 'EXPIRED') {
    return { ok: false, error: 'Nhu cầu thuê đã đóng hoặc hết hạn.' };
  }
  if (req.expiresAt && new Date(req.expiresAt).getTime() < new Date(nowIso).getTime()) {
    return { ok: false, error: 'Nhu cầu thuê đã quá hạn hiệu lực.' };
  }

  // Self-proposal guard
  if (req.authorUserId === user.id) {
    return { ok: false, error: 'Bạn không thể tự gửi đề xuất cho nhu cầu do chính mình đăng.' };
  }

  const listing = state.listings.find((l) => l.id === listingId);
  if (!listing) {
    return { ok: false, error: 'Tin đăng liên kết không tồn tại.' };
  }

  // Full RBAC / Ownership / Org / Broker authorization check
  const auth = canUserProposeListing(state, user, listing, nowIso);
  if (!auth.allowed) {
    return { ok: false, error: auth.reason || 'Không có quyền gửi đề xuất bằng tin đăng này.' };
  }

  // Spam / proposal cap per sender per request
  const activeSenderProposals = req.proposals.filter(
    (p) => p.senderUserId === user.id && !['WITHDRAWN', 'REJECTED', 'EXPIRED', 'UNAVAILABLE'].includes(p.status)
  ).length;
  if (activeSenderProposals >= MAX_PROPOSALS_PER_SENDER_PER_REQUEST) {
    return {
      ok: false,
      error: `Bạn đã đạt giới hạn ${MAX_PROPOSALS_PER_SENDER_PER_REQUEST} đề xuất đang hoạt động cho nhu cầu này.`,
    };
  }

  // Check ALL eligible rooms instead of blindly using listingUnits.find
  const roomOptions = getEligibleRoomsForListing(state, listing.id);
  if (roomOptions.length === 0) {
    return { ok: false, error: 'Tin đăng chưa gắn phòng nào hợp lệ.' };
  }

  let selectedOption: EligibleRoomOption | undefined;
  if (options.roomId) {
    selectedOption = roomOptions.find((o) => o.room.id === options.roomId);
    if (!selectedOption) {
      return { ok: false, error: 'Phòng được chọn không thuộc tin đăng này.' };
    }
    if (!selectedOption.available) {
      return { ok: false, error: selectedOption.reason || 'Phòng được chọn hiện không còn trống.' };
    }
  } else {
    selectedOption = roomOptions.find((o) => o.available);
    if (!selectedOption) {
      return { ok: false, error: 'Tất cả phòng thuộc tin đăng này hiện không còn trống hoặc đang bảo trì.' };
    }
  }

  // Optional bed check for shared/dorm rooms
  let chosenBedId: string | undefined;
  if (options.bedId) {
    const bed = selectedOption.availableBeds.find((b) => b.id === options.bedId);
    if (!bed) {
      return { ok: false, error: 'Giường được chọn không còn trống hoặc không thuộc phòng này.' };
    }
    chosenBedId = bed.id;
  }

  // Prevent exact duplicate proposal for same listing + room + bed
  const alreadySent = req.proposals.some(
    (p) =>
      p.senderUserId === user.id &&
      p.listingId === listing.id &&
      (p.roomId || selectedOption!.room.id) === selectedOption!.room.id &&
      (p.bedId || '') === (chosenBedId || '') &&
      p.status !== 'WITHDRAWN' &&
      p.status !== 'EXPIRED'
  );
  if (alreadySent) {
    return { ok: false, error: 'Bạn đã gửi đề xuất với phòng/tin đăng này cho nhu cầu hiện tại.' };
  }

  const room = selectedOption.room;
  const costResult = calculateRoomTrueCost(room, {
    occupants: req.occupants || 1,
    motorbikes: Math.min(2, req.occupants || 1),
    electricityKwh: 90,
    waterM3: Math.max(3, (req.occupants || 1) * 3),
    hasAC: room.amenities.includes('dieu-hoa'),
    leaseTermMonths: req.leaseTermMonths || 12,
  });

  const comparedAmount = req.budgetMode === 'total_monthly' ? costResult.monthlyEstimatedTotal : room.baseRent;
  const budgetDeltaVnd = comparedAmount - req.budgetMax;
  const overBudgetWarning = budgetDeltaVnd > 0;
  const initialStatus: RentalProposalStatus = options.draftOnly ? 'DRAFT' : 'PENDING';
  const expiresAt = new Date(
    new Date(nowIso).getTime() + (options.expiresInDays || 14) * 86_400_000
  ).toISOString();

  const proposal: RentalRequestProposal = {
    id: `prop-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    requestId,
    senderUserId: user.id,
    senderName: user.fullName,
    senderRole:
      user.role === 'broker'
        ? 'broker'
        : user.role === 'property_manager'
          ? 'property_manager'
          : 'landlord',
    listingId: listing.id,
    roomId: room.id,
    roomCode: room.code,
    buildingId: room.buildingId,
    bedId: chosenBedId,
    proposedRent: room.baseRent,
    estimatedTotalMonthly: costResult.monthlyEstimatedTotal,
    unknownFees: costResult.unknownFeeLabels,
    overBudgetWarning,
    budgetDeltaVnd,
    message: message.trim() || `Đề xuất phòng ${room.code} phù hợp nhu cầu của bạn.`,
    status: initialStatus,
    statusHistory: [
      {
        status: initialStatus,
        actorUserId: user.id,
        actorName: user.fullName,
        note: overBudgetWarning
          ? `Vượt ngân sách ${budgetDeltaVnd.toLocaleString('vi-VN')} đ (${req.budgetMode === 'total_monthly' ? 'tổng chi phí/tháng' : 'giá thuê'})`
          : undefined,
        changedAt: nowIso,
      },
    ],
    expiresAt,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const nextRequests = list.map((r) =>
    r.id === requestId
      ? {
          ...r,
          status:
            !options.draftOnly && r.status === 'OPEN' ? ('HAS_PROPOSALS' as const) : r.status,
          proposals: [proposal, ...r.proposals],
          updatedAt: nowIso,
        }
      : r
  );

  return {
    ok: true,
    proposal,
    nextState: {
      ...state,
      rentalRequests: nextRequests,
      updatedAt: nowIso,
    },
  };
}

export function updateProposalStatus(
  state: UnifiedDatabaseState,
  user: DemoUser,
  requestId: string,
  proposalId: string,
  status: 'PENDING' | 'VIEWED' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN' | 'EXPIRED' | 'UNAVAILABLE',
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const list = state.rentalRequests || [];
  const req = list.find((r) => r.id === requestId);
  if (!req) return { ok: false, error: 'Không tìm thấy nhu cầu thuê.' };
  const prop = req.proposals.find((p) => p.id === proposalId);
  if (!prop) return { ok: false, error: 'Không tìm thấy đề xuất.' };

  if ((status === 'WITHDRAWN' || (status === 'PENDING' && prop.status === 'DRAFT')) && prop.senderUserId !== user.id) {
    return { ok: false, error: 'Bạn chỉ có thể rút hoặc gửi đề xuất do mình tạo.' };
  }

  if (
    (status === 'ACCEPTED' || status === 'REJECTED' || status === 'VIEWED') &&
    req.authorUserId !== user.id &&
    user.role !== 'admin' &&
    user.role !== 'super_admin'
  ) {
    return { ok: false, error: 'Chỉ người đăng nhu cầu mới có thể xem, chấp nhận hoặc từ chối đề xuất.' };
  }

  // Expiry & availability re-check BEFORE accepting
  if (status === 'ACCEPTED') {
    if (prop.status === 'EXPIRED' || isProposalExpired(prop, nowIso)) {
      return { ok: false, error: 'Đề xuất đã hết hạn — không thể chấp nhận.' };
    }
    if (prop.status === 'WITHDRAWN' || prop.status === 'UNAVAILABLE') {
      return { ok: false, error: 'Đề xuất đã bị rút hoặc phòng không còn khả dụng.' };
    }
    const listing = state.listings.find((l) => l.id === prop.listingId && l.status === 'PUBLISHED');
    if (!listing) {
      return { ok: false, error: 'Tin đăng liên kết không còn hoạt động.' };
    }
    if (prop.roomId) {
      const room = state.rooms.find((r) => r.id === prop.roomId);
      if (!room || room.status === 'OCCUPIED' || room.status === 'MAINTENANCE' || room.status === 'INACTIVE') {
        return { ok: false, error: 'Phòng trong đề xuất đã được thuê hoặc không còn khả dụng.' };
      }
      const cap = evaluateRoomBedCapacity(room, state.beds || []);
      if (prop.bedId) {
        const bed = (state.beds || []).find((b) => b.id === prop.bedId);
        if (!bed || bed.status !== 'AVAILABLE') {
          return { ok: false, error: 'Giường trong đề xuất không còn trống.' };
        }
      } else if (!cap.canRentWholeRoom && !cap.canRentBed) {
        return { ok: false, error: cap.reason || 'Phòng không còn sức chứa trống.' };
      }
    }
  }

  const nextRequests = list.map((r) =>
    r.id === requestId
      ? {
          ...r,
          status:
            status === 'ACCEPTED'
              ? ('VIEWING' as const)
              : status === 'PENDING' && r.status === 'OPEN'
                ? ('HAS_PROPOSALS' as const)
                : r.status,
          proposals: r.proposals.map((p) =>
            p.id === proposalId
              ? {
                  ...p,
                  status,
                  updatedAt: nowIso,
                  statusHistory: [
                    ...(p.statusHistory || []),
                    {
                      status,
                      actorUserId: user.id,
                      actorName: user.fullName,
                      note:
                        status === 'ACCEPTED'
                          ? 'Người thuê đã chấp nhận để tiếp tục trao đổi/đặt lịch xem (chưa phải hợp đồng hay đặt cọc).'
                          : undefined,
                      changedAt: nowIso,
                    },
                  ],
                }
              : p
          ),
          updatedAt: nowIso,
        }
      : r
  );

  return { ok: true, nextState: { ...state, rentalRequests: nextRequests, updatedAt: nowIso } };
}

export function expireStaleProposals(
  state: UnifiedDatabaseState,
  nowIso: string = new Date().toISOString()
): UnifiedDatabaseState {
  const nowMs = new Date(nowIso).getTime();
  const nextRequests = (state.rentalRequests || []).map((req) => ({
    ...req,
    proposals: req.proposals.map((p) => {
      if (['PENDING', 'VIEWED'].includes(p.status) && p.expiresAt && new Date(p.expiresAt).getTime() < nowMs) {
        return {
          ...p,
          status: 'EXPIRED' as const,
          updatedAt: nowIso,
          statusHistory: [
            ...(p.statusHistory || []),
            {
              status: 'EXPIRED' as const,
              actorUserId: 'system',
              actorName: 'Hệ thống',
              note: 'Hết hạn hiệu lực đề xuất',
              changedAt: nowIso,
            },
          ],
        };
      }
      return p;
    }),
  }));
  return { ...state, rentalRequests: nextRequests };
}

export function closeRentalRequest(
  state: UnifiedDatabaseState,
  user: DemoUser,
  requestId: string,
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const list = state.rentalRequests || [];
  const req = list.find((r) => r.id === requestId);
  if (!req) return { ok: false, error: 'Không tìm thấy nhu cầu thuê.' };
  if (req.authorUserId !== user.id && user.role !== 'admin' && user.role !== 'super_admin') {
    return { ok: false, error: 'Bạn không có quyền đóng nhu cầu này.' };
  }
  return {
    ok: true,
    nextState: {
      ...state,
      rentalRequests: list.map((r) => (r.id === requestId ? { ...r, status: 'CLOSED', updatedAt: nowIso } : r)),
      updatedAt: nowIso,
    },
  };
}
