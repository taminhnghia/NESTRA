import { requireSupabaseClient } from '../lib/supabase';

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface PublishedListingQuery {
  city?: string;
  district?: string;
  minPriceVnd?: number;
  maxPriceVnd?: number;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface SupabaseListingRow {
  id: string;
  organization_id: string;
  building_id: string;
  room_id: string | null;
  title: string;
  city: string;
  district: string;
  monthly_rent_vnd: number;
  deposit_vnd: number;
  status: string;
  is_verified: boolean;
  revision: number;
  published_at: string | null;
  updated_at: string;
}

export interface SupabaseAppointmentInput {
  listingId: string;
  roomId: string;
  bedId?: string | null;
  visitDate: string;
  timeSlot: string;
  visitorName: string;
  visitorPhone: string;
  note?: string;
  idempotencyKey: string;
}

export interface SupabaseOfferInput {
  listingId: string;
  roomId: string;
  proposedRentVnd: number;
  proposedDepositVnd?: number;
  moveInDate: string;
  leaseMonths: number;
  note?: string;
  idempotencyKey: string;
}

/**
 * Connected Supabase Repository (Multi-User Real Database Layer).
 * Uses parameterized PostgREST queries via @supabase/supabase-js.
 * Relies on PostgreSQL RLS policies for authorization — NEVER bypasses RLS.
 * NEVER silently falls back to DEMO_LOCAL seed data on errors.
 */
export class SupabaseRepository {
  async listPublishedListings(query: PublishedListingQuery = {}): Promise<PaginatedResult<SupabaseListingRow>> {
    const supabase = requireSupabaseClient();
    const page = Math.max(1, Math.floor(query.page || 1));
    const pageSize = Math.max(1, Math.min(50, Math.floor(query.pageSize || 12)));
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    let req = supabase
      .from('listings')
      .select(
        'id, organization_id, building_id, room_id, title, city, district, monthly_rent_vnd, deposit_vnd, status, is_verified, revision, published_at, updated_at',
        { count: 'exact' }
      )
      .eq('status', 'PUBLISHED')
      .order('published_at', { ascending: false })
      .range(from, to);

    if (query.city) req = req.eq('city', query.city.trim());
    if (query.district) req = req.eq('district', query.district.trim());
    if (typeof query.minPriceVnd === 'number' && Number.isFinite(query.minPriceVnd)) {
      req = req.gte('monthly_rent_vnd', Math.round(query.minPriceVnd));
    }
    if (typeof query.maxPriceVnd === 'number' && Number.isFinite(query.maxPriceVnd)) {
      req = req.lte('monthly_rent_vnd', Math.round(query.maxPriceVnd));
    }
    if (query.search?.trim()) {
      const term = query.search.trim().replace(/[%,()]/g, '');
      req = req.ilike('title', `%${term}%`);
    }

    const { data, count, error } = await req;
    if (error) throw new Error(`Không thể tải danh sách tin đăng từ Supabase: ${error.message}`);
    const total = count ?? 0;
    return {
      items: (data ?? []) as SupabaseListingRow[],
      total,
      page,
      pageSize,
      hasMore: to + 1 < total,
    };
  }

  async getListingDetail(listingId: string): Promise<SupabaseListingRow | null> {
    const supabase = requireSupabaseClient();
    const { data, error } = await supabase
      .from('listings')
      .select(
        'id, organization_id, building_id, room_id, title, city, district, monthly_rent_vnd, deposit_vnd, status, is_verified, revision, published_at, updated_at'
      )
      .eq('id', listingId)
      .maybeSingle();
    if (error) throw new Error(`Không thể tải chi tiết tin đăng: ${error.message}`);
    return (data as SupabaseListingRow | null) ?? null;
  }

  async toggleFavorite(listingId: string, roomId?: string | null): Promise<{ favorited: boolean }> {
    const supabase = requireSupabaseClient();
    const { data: userRes, error: authErr } = await supabase.auth.getUser();
    if (authErr || !userRes.user) throw new Error('Vui lòng đăng nhập để lưu phòng yêu thích.');

    const { data: existing, error: fetchErr } = await supabase
      .from('favorites')
      .select('id')
      .eq('user_id', userRes.user.id)
      .eq('listing_id', listingId)
      .maybeSingle();
    if (fetchErr) throw new Error(fetchErr.message);

    if (existing) {
      const { error: delErr } = await supabase.from('favorites').delete().eq('id', existing.id);
      if (delErr) throw new Error(delErr.message);
      return { favorited: false };
    }

    const { error: insErr } = await supabase.from('favorites').insert({
      user_id: userRes.user.id,
      listing_id: listingId,
      room_id: roomId || null,
    });
    if (insErr) throw new Error(insErr.message);
    return { favorited: true };
  }

  async createAppointment(input: SupabaseAppointmentInput): Promise<{ id: string; status: string }> {
    const supabase = requireSupabaseClient();
    const { data: userRes, error: authErr } = await supabase.auth.getUser();
    if (authErr || !userRes.user) throw new Error('Vui lòng đăng nhập để đặt lịch xem phòng.');

    // Idempotent check via unique idempotency_key
    const { data: existing } = await supabase
      .from('appointments')
      .select('id, status')
      .eq('seeker_user_id', userRes.user.id)
      .eq('idempotency_key', input.idempotencyKey)
      .maybeSingle();
    if (existing) return existing as { id: string; status: string };

    // Use transactional RPC so host/org scope is derived server-side from listing/room
    const { data, error } = await supabase.rpc('nestra_create_appointment', {
      p_listing_id: input.listingId,
      p_room_id: input.roomId,
      p_bed_id: input.bedId ?? null,
      p_visit_date: input.visitDate,
      p_time_slot: input.timeSlot,
      p_visitor_name: input.visitorName.trim(),
      p_visitor_phone: input.visitorPhone.trim(),
      p_note: input.note?.trim() ?? '',
      p_idempotency_key: input.idempotencyKey,
    });
    if (error) throw new Error(`Không thể tạo lịch xem phòng: ${error.message}`);
    return data as { id: string; status: string };
  }

  async transitionAppointmentStatus(input: {
    appointmentId: string;
    nextStatus: 'CONFIRMED' | 'DECLINED' | 'RESCHEDULED' | 'COMPLETED' | 'CANCELLED';
    expectedRevision: number;
    note?: string;
    newDate?: string;
    newTimeSlot?: string;
  }): Promise<{ id: string; status: string; revision: number }> {
    const supabase = requireSupabaseClient();
    const { data, error } = await supabase.rpc('nestra_transition_appointment', {
      p_appointment_id: input.appointmentId,
      p_next_status: input.nextStatus,
      p_expected_revision: input.expectedRevision,
      p_note: input.note?.trim() ?? null,
      p_new_date: input.newDate ?? null,
      p_new_time_slot: input.newTimeSlot ?? null,
    });
    if (error) throw new Error(`Không thể cập nhật lịch xem phòng: ${error.message}`);
    return data as { id: string; status: string; revision: number };
  }

  async sendChatMessage(input: {
    conversationId: string;
    body: string;
    idempotencyKey: string;
  }): Promise<{ id: string; created_at: string }> {
    const body = input.body.trim();
    if (!body) throw new Error('Nội dung tin nhắn không được để trống.');
    const supabase = requireSupabaseClient();
    const { data: userRes, error: authErr } = await supabase.auth.getUser();
    if (authErr || !userRes.user) throw new Error('Vui lòng đăng nhập để gửi tin nhắn.');

    const { data, error } = await supabase
      .from('messages')
      .upsert(
        {
          conversation_id: input.conversationId,
          sender_user_id: userRes.user.id,
          body,
          idempotency_key: input.idempotencyKey,
        },
        { onConflict: 'conversation_id,idempotency_key', ignoreDuplicates: true }
      )
      .select('id, created_at')
      .maybeSingle();

    if (error) throw new Error(`Không thể gửi tin nhắn: ${error.message}`);
    if (data) return data as { id: string; created_at: string };

    const { data: existing, error: fetchErr } = await supabase
      .from('messages')
      .select('id, created_at')
      .eq('conversation_id', input.conversationId)
      .eq('idempotency_key', input.idempotencyKey)
      .single();
    if (fetchErr) throw new Error(fetchErr.message);
    return existing as { id: string; created_at: string };
  }

  async submitRentalOffer(input: SupabaseOfferInput): Promise<{ id: string; status: string }> {
    if (!Number.isInteger(input.proposedRentVnd) || input.proposedRentVnd <= 0) {
      throw new Error('Giá thuê đề nghị phải là số nguyên VND lớn hơn 0.');
    }
    const supabase = requireSupabaseClient();
    const { data, error } = await supabase.rpc('nestra_submit_rental_offer', {
      p_listing_id: input.listingId,
      p_room_id: input.roomId,
      p_proposed_rent_vnd: input.proposedRentVnd,
      p_proposed_deposit_vnd: input.proposedDepositVnd ?? input.proposedRentVnd,
      p_move_in_date: input.moveInDate,
      p_lease_months: input.leaseMonths,
      p_note: input.note?.trim() ?? '',
      p_idempotency_key: input.idempotencyKey,
    });
    if (error) throw new Error(`Không thể gửi đề nghị giá thuê: ${error.message}`);
    return data as { id: string; status: string };
  }

  async createHostListing(input: {
    organizationId: string;
    workspaceId: string;
    buildingId: string;
    roomId: string;
    title: string;
    city: string;
    district: string;
    monthlyRentVnd: number;
    depositVnd: number;
    description?: string;
  }): Promise<{ id: string; status: string }> {
    if (!Number.isInteger(input.monthlyRentVnd) || input.monthlyRentVnd <= 0) {
      throw new Error('Giá thuê phải là số nguyên VND lớn hơn 0.');
    }
    if (!Number.isInteger(input.depositVnd) || input.depositVnd < 0) {
      throw new Error('Tiền cọc phải là số nguyên VND hợp lệ.');
    }
    const supabase = requireSupabaseClient();
    const { data, error } = await supabase
      .from('listings')
      .insert({
        organization_id: input.organizationId,
        workspace_id: input.workspaceId,
        building_id: input.buildingId,
        room_id: input.roomId,
        title: input.title.trim(),
        city: input.city.trim(),
        district: input.district.trim(),
        monthly_rent_vnd: input.monthlyRentVnd,
        deposit_vnd: input.depositVnd,
        description: input.description?.trim() ?? '',
        status: 'DRAFT',
      })
      .select('id, status')
      .single();
    if (error) throw new Error(`Không thể tạo tin đăng: ${error.message}`);
    return data as { id: string; status: string };
  }

  async getMyProfile(): Promise<Record<string, unknown> | null> {
    const supabase = requireSupabaseClient();
    const { data: userRes, error: authErr } = await supabase.auth.getUser();
    if (authErr || !userRes.user) throw new Error('Vui lòng đăng nhập để xem hồ sơ cá nhân.');
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, phone, avatar_url, platform_role, role_approved, created_at, updated_at')
      .eq('id', userRes.user.id)
      .maybeSingle();
    if (error) throw new Error(`Không thể tải hồ sơ: ${error.message}`);
    return (data as Record<string, unknown> | null) ?? null;
  }

  async listMyOrganizations(): Promise<Record<string, unknown>[]> {
    const supabase = requireSupabaseClient();
    const { data, error } = await supabase
      .from('organizations')
      .select('id, name, slug, operating_model, owner_user_id, created_at')
      .order('created_at', { ascending: false });
    if (error) throw new Error(`Không thể tải tổ chức: ${error.message}`);
    return (data ?? []) as Record<string, unknown>[];
  }

  async listMyWorkspaces(organizationId?: string): Promise<Record<string, unknown>[]> {
    const supabase = requireSupabaseClient();
    let req = supabase
      .from('workspaces')
      .select('id, organization_id, name, kind, created_at')
      .order('created_at', { ascending: false });
    if (organizationId) req = req.eq('organization_id', organizationId);
    const { data, error } = await req;
    if (error) throw new Error(`Không thể tải workspace: ${error.message}`);
    return (data ?? []) as Record<string, unknown>[];
  }

  async listMyNotifications(limit: number = 30): Promise<Record<string, unknown>[]> {
    const supabase = requireSupabaseClient();
    const { data: userRes, error: authErr } = await supabase.auth.getUser();
    if (authErr || !userRes.user) throw new Error('Vui lòng đăng nhập để xem thông báo.');
    const { data, error } = await supabase
      .from('notifications')
      .select('id, recipient_user_id, type, title, body, is_read, action_url, created_at')
      .eq('recipient_user_id', userRes.user.id)
      .order('created_at', { ascending: false })
      .limit(Math.max(1, Math.min(100, limit)));
    if (error) throw new Error(`Không thể tải thông báo: ${error.message}`);
    return (data ?? []) as Record<string, unknown>[];
  }

  async markNotificationRead(notificationId: string): Promise<{ id: string; is_read: boolean }> {
    const supabase = requireSupabaseClient();
    const { data: userRes, error: authErr } = await supabase.auth.getUser();
    if (authErr || !userRes.user) throw new Error('Vui lòng đăng nhập.');
    const { data, error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', notificationId)
      .eq('recipient_user_id', userRes.user.id)
      .select('id, is_read')
      .single();
    if (error) throw new Error(`Không thể đánh dấu đã đọc: ${error.message}`);
    return data as { id: string; is_read: boolean };
  }

  async getCompareSet(): Promise<Record<string, unknown>[]> {
    const supabase = requireSupabaseClient();
    const { data: userRes, error: authErr } = await supabase.auth.getUser();
    if (authErr || !userRes.user) throw new Error('Vui lòng đăng nhập để xem danh sách so sánh.');
    const { data, error } = await supabase
      .from('compare_sets')
      .select('id, listing_ids, updated_at')
      .eq('user_id', userRes.user.id)
      .order('updated_at', { ascending: false });
    if (error) throw new Error(`Không thể tải danh sách so sánh: ${error.message}`);
    return (data ?? []) as Record<string, unknown>[];
  }

  async listMyRentalGroups(): Promise<Record<string, unknown>[]> {
    const supabase = requireSupabaseClient();
    const { data, error } = await supabase
      .from('rental_groups')
      .select('id, name, city, district, target_budget_vnd, status, created_at')
      .order('created_at', { ascending: false });
    if (error) throw new Error(`Không thể tải nhóm tìm nhà: ${error.message}`);
    return (data ?? []) as Record<string, unknown>[];
  }

  async listBrokerLeads(): Promise<Record<string, unknown>[]> {
    const supabase = requireSupabaseClient();
    const { data, error } = await supabase
      .from('broker_leads')
      .select('id, organization_id, broker_user_id, listing_id, status, source, created_at')
      .order('created_at', { ascending: false });
    if (error) throw new Error(`Không thể tải danh sách lead môi giới: ${error.message}`);
    return (data ?? []) as Record<string, unknown>[];
  }

  async listOperatorAuthorizations(): Promise<Record<string, unknown>[]> {
    const supabase = requireSupabaseClient();
    const { data, error } = await supabase
      .from('operator_authorizations')
      .select('id, organization_id, property_id, status, valid_from, valid_to, created_at')
      .order('created_at', { ascending: false });
    if (error) throw new Error(`Không thể tải ủy quyền vận hành: ${error.message}`);
    return (data ?? []) as Record<string, unknown>[];
  }

  async createServiceRequest(input: {
    category: string;
    title: string;
    city: string;
    district: string;
    description?: string;
    preferredDate?: string;
  }): Promise<{ id: string; status: string }> {
    const supabase = requireSupabaseClient();
    const { data: userRes, error: authErr } = await supabase.auth.getUser();
    if (authErr || !userRes.user) throw new Error('Vui lòng đăng nhập để gửi yêu cầu dịch vụ.');
    const { data, error } = await supabase
      .from('service_requests')
      .insert({
        requester_user_id: userRes.user.id,
        category: input.category.trim(),
        title: input.title.trim(),
        city: input.city.trim(),
        district: input.district.trim(),
        description: input.description?.trim() ?? '',
        preferred_date: input.preferredDate || null,
        status: 'OPEN',
      })
      .select('id, status')
      .single();
    if (error) throw new Error(`Không thể tạo yêu cầu dịch vụ: ${error.message}`);
    return data as { id: string; status: string };
  }
}

export type ConnectedCapabilityStatus = 'LOCAL_ONLY' | 'CONNECTED_IMPLEMENTED' | 'CONNECTED_VERIFIED';

export interface ConnectedCapabilityEntry {
  domain: string;
  status: ConnectedCapabilityStatus;
  notes: string;
}

/**
 * Honest capability matrix distinguishing what is implemented in code vs live-verified on Supabase.
 * No domain is marked CONNECTED_VERIFIED until executed against the real Supabase database.
 */
export const CONNECTED_CAPABILITY_MATRIX: readonly ConnectedCapabilityEntry[] = Object.freeze([
  { domain: 'profiles', status: 'CONNECTED_IMPLEMENTED', notes: 'getMyProfile() + self-update RLS' },
  { domain: 'organizations_workspaces', status: 'CONNECTED_IMPLEMENTED', notes: 'listMyOrganizations/Workspaces() + member RLS' },
  { domain: 'properties_buildings_rooms', status: 'CONNECTED_IMPLEMENTED', notes: 'SQL schema + org-isolated RLS' },
  { domain: 'listings', status: 'CONNECTED_IMPLEMENTED', notes: 'listPublishedListings, getListingDetail, createHostListing' },
  { domain: 'favorites_compare', status: 'CONNECTED_IMPLEMENTED', notes: 'toggleFavorite, getCompareSet' },
  { domain: 'appointments', status: 'CONNECTED_IMPLEMENTED', notes: 'Transactional RPC create/transition with revision check' },
  { domain: 'conversations_messages', status: 'CONNECTED_IMPLEMENTED', notes: 'sendChatMessage idempotent + scoped Realtime subscription' },
  { domain: 'offers_applications', status: 'CONNECTED_IMPLEMENTED', notes: 'submitRentalOffer RPC + party-scoped RLS' },
  { domain: 'rental_groups', status: 'CONNECTED_IMPLEMENTED', notes: 'listMyRentalGroups()' },
  { domain: 'broker_leads', status: 'CONNECTED_IMPLEMENTED', notes: 'listBrokerLeads() + anti-self-approve commission RPC' },
  { domain: 'operator_authorizations', status: 'CONNECTED_IMPLEMENTED', notes: 'listOperatorAuthorizations()' },
  { domain: 'living_services', status: 'CONNECTED_IMPLEMENTED', notes: 'createServiceRequest() + public catalog read' },
  { domain: 'notifications', status: 'CONNECTED_IMPLEMENTED', notes: 'listMyNotifications, markNotificationRead' },
  { domain: 'storage_private_docs', status: 'CONNECTED_IMPLEMENTED', notes: 'MIME/size/prefix checks + signed URLs only' },
  { domain: 'payments_payos', status: 'CONNECTED_IMPLEMENTED', notes: 'P0 atomic webhook RPC; live activation DISABLED' },
  { domain: 'ai_match_and_tour_planner', status: 'LOCAL_ONLY', notes: 'Deterministic client-side rule engine & ICS export' },
]);

export interface DemoMigrationPreviewResult {
  dryRunOnly: true;
  autoUploadPermitted: false;
  summary: {
    listingsReady: number;
    propertiesReady: number;
    demoUsersBlocked: number;
    demoPaymentsBlocked: number;
  };
  warnings: string[];
}

/**
 * Pure read-only dry-run preview helper for optional DEMO_LOCAL -> Supabase inspection.
 * Strictly blocks automatic upload of fake demo users, payment orders, or revenue records.
 */
export function previewDemoToSupabaseMigration(input: {
  listingsCount: number;
  propertiesCount: number;
  demoUsersCount: number;
  demoPaymentsCount: number;
}): DemoMigrationPreviewResult {
  const warnings: string[] = [];
  if (input.demoUsersCount > 0) {
    warnings.push(`Blocked ${input.demoUsersCount} demo user account(s): real users must register via Supabase Auth.`);
  }
  if (input.demoPaymentsCount > 0) {
    warnings.push(`Blocked ${input.demoPaymentsCount} demo payment record(s): never migrate synthetic revenue into production.`);
  }
  warnings.push('Dry-run preview only. Explicit owner confirmation required before any database import.');
  return {
    dryRunOnly: true,
    autoUploadPermitted: false,
    summary: {
      listingsReady: Math.max(0, Math.floor(input.listingsCount)),
      propertiesReady: Math.max(0, Math.floor(input.propertiesCount)),
      demoUsersBlocked: Math.max(0, Math.floor(input.demoUsersCount)),
      demoPaymentsBlocked: Math.max(0, Math.floor(input.demoPaymentsCount)),
    },
    warnings,
  };
}

export const supabaseRepository = new SupabaseRepository();
