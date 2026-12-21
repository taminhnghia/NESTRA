import type {
  DemoUser,
  LivingServiceCategoryKey,
  LivingServiceRequest,
  UnifiedDatabaseState,
} from '../types/domain';

export function submitLivingServiceRequest(
  state: UnifiedDatabaseState,
  user: DemoUser,
  input: {
    providerId?: string;
    category: LivingServiceCategoryKey;
    city: string;
    district: string;
    preferredDate: string;
    contactName: string;
    contactPhone: string;
    note: string;
  },
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; request: LivingServiceRequest } | { ok: false; error: string } {
  if (!input.contactName.trim() || input.contactPhone.replace(/\D/g, '').length < 9) {
    return { ok: false, error: 'Vui lòng nhập họ tên và số điện thoại liên hệ hợp lệ.' };
  }
  const request: LivingServiceRequest = {
    id: `svc-req-${Date.now()}`,
    userId: user.id,
    providerId: input.providerId,
    category: input.category,
    city: input.city,
    district: input.district,
    preferredDate: input.preferredDate || nowIso.slice(0, 10),
    contactName: input.contactName.trim(),
    contactPhone: input.contactPhone.trim(),
    note: input.note.trim(),
    status: 'SUBMITTED',
    createdAt: nowIso,
  };
  return {
    ok: true,
    request,
    nextState: {
      ...state,
      livingServiceRequests: [request, ...(state.livingServiceRequests || [])],
      updatedAt: nowIso,
    },
  };
}
