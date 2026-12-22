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
}

export const supabaseRepository = new SupabaseRepository();
