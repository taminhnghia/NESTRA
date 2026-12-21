import type {
  DemoUser,
  PropertyTypeKey,
  RentalRequest,
  RentalRequestProposal,
  UnifiedDatabaseState,
} from '../types/domain';
import type { AmenityKey } from '../types/rental';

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

const MAX_ACTIVE_REQUESTS_PER_USER = 5;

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
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; proposal: RentalRequestProposal } | { ok: false; error: string } {
  const list = state.rentalRequests || [];
  const req = list.find((r) => r.id === requestId);
  if (!req) return { ok: false, error: 'Không tìm thấy nhu cầu thuê này.' };
  if (req.status === 'CLOSED' || req.status === 'EXPIRED') {
    return { ok: false, error: 'Nhu cầu thuê đã đóng hoặc hết hạn.' };
  }

  const allowedRoles = ['landlord', 'broker', 'property_manager', 'rental_operator', 'admin', 'super_admin'];
  if (!allowedRoles.includes(user.role)) {
    return { ok: false, error: 'Chỉ chủ nhà, quản lý hoặc môi giới mới có thể gửi đề xuất phòng.' };
  }

  const listing = state.listings.find((l) => l.id === listingId && l.status === 'PUBLISHED');
  if (!listing) {
    return { ok: false, error: 'Tin đăng liên kết không tồn tại hoặc đã bị ẩn.' };
  }
  const unit = state.listingUnits.find((lu) => lu.listingId === listing.id);
  const room = unit ? state.rooms.find((r) => r.id === unit.roomId) : undefined;
  if (!room || room.status === 'OCCUPIED' || room.status === 'MAINTENANCE' || room.status === 'INACTIVE') {
    return { ok: false, error: 'Chỉ được đề xuất phòng đang còn trống hoặc sắp trống.' };
  }

  const alreadySent = req.proposals.some(
    (p) => p.senderUserId === user.id && p.listingId === listing.id && p.status !== 'WITHDRAWN'
  );
  if (alreadySent) {
    return { ok: false, error: 'Bạn đã gửi đề xuất với tin đăng này cho nhu cầu hiện tại.' };
  }

  const proposal: RentalRequestProposal = {
    id: `prop-${Date.now()}-${Math.floor(Math.random() * 100)}`,
    requestId,
    senderUserId: user.id,
    senderName: user.fullName,
    senderRole: user.role === 'broker' ? 'broker' : user.role === 'property_manager' ? 'property_manager' : 'landlord',
    listingId: listing.id,
    roomId: room.id,
    proposedRent: room.baseRent,
    message: message.trim() || `Đề xuất phòng ${room.code} phù hợp ngân sách của bạn.`,
    status: 'PENDING',
    createdAt: nowIso,
  };

  const nextRequests = list.map((r) =>
    r.id === requestId
      ? {
          ...r,
          status: r.status === 'OPEN' ? ('HAS_PROPOSALS' as const) : r.status,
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
  status: 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN',
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState } | { ok: false; error: string } {
  const list = state.rentalRequests || [];
  const req = list.find((r) => r.id === requestId);
  if (!req) return { ok: false, error: 'Không tìm thấy nhu cầu thuê.' };
  const prop = req.proposals.find((p) => p.id === proposalId);
  if (!prop) return { ok: false, error: 'Không tìm thấy đề xuất.' };

  if (status === 'WITHDRAWN' && prop.senderUserId !== user.id) {
    return { ok: false, error: 'Bạn chỉ có thể rút đề xuất do mình gửi.' };
  }
  if ((status === 'ACCEPTED' || status === 'REJECTED') && req.authorUserId !== user.id && user.role !== 'admin' && user.role !== 'super_admin') {
    return { ok: false, error: 'Chỉ người đăng nhu cầu mới có thể chấp nhận hoặc từ chối đề xuất.' };
  }

  const nextRequests = list.map((r) =>
    r.id === requestId
      ? {
          ...r,
          status: status === 'ACCEPTED' ? ('VIEWING' as const) : r.status,
          proposals: r.proposals.map((p) => (p.id === proposalId ? { ...p, status } : p)),
          updatedAt: nowIso,
        }
      : r
  );

  return { ok: true, nextState: { ...state, rentalRequests: nextRequests, updatedAt: nowIso } };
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
