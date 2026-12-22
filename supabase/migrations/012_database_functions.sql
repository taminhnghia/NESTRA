-- NESTRA Migration 012: Transactional Database Functions (RPCs)
-- Enforces server-derived org scope, optimistic revision checks, idempotency, and audit trails.

CREATE OR REPLACE FUNCTION public.nestra_create_appointment(
  p_listing_id UUID,
  p_room_id UUID,
  p_bed_id UUID,
  p_visit_date DATE,
  p_time_slot TEXT,
  p_visitor_name TEXT,
  p_visitor_phone TEXT,
  p_note TEXT,
  p_idempotency_key TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_listing public.listings%ROWTYPE;
  v_existing public.appointments%ROWTYPE;
  v_created public.appointments%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;
  IF p_visit_date < CURRENT_DATE THEN
    RAISE EXCEPTION 'Visit date cannot be in the past.';
  END IF;

  SELECT * INTO v_existing
  FROM public.appointments
  WHERE seeker_user_id = v_uid AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    RETURN jsonb_build_object('id', v_existing.id, 'status', v_existing.status, 'duplicate', true);
  END IF;

  SELECT * INTO v_listing FROM public.listings WHERE id = p_listing_id AND status = 'PUBLISHED';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Published listing not found.';
  END IF;

  INSERT INTO public.appointments (
    organization_id, listing_id, room_id, bed_id, seeker_user_id, host_user_id,
    visit_date, time_slot, visitor_name, visitor_phone, note, idempotency_key, status
  ) VALUES (
    v_listing.organization_id, v_listing.id, p_room_id, p_bed_id, v_uid, v_listing.created_by,
    p_visit_date, trim(p_time_slot), trim(p_visitor_name), trim(p_visitor_phone), coalesce(trim(p_note), ''),
    p_idempotency_key, 'PENDING'
  ) RETURNING * INTO v_created;

  INSERT INTO public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id, summary)
  VALUES (v_listing.organization_id, v_uid, 'APPOINTMENT_CREATED', 'APPOINTMENT', v_created.id::text, 'Created viewing appointment');

  RETURN jsonb_build_object('id', v_created.id, 'status', v_created.status, 'revision', v_created.revision);
END;
$$;

CREATE OR REPLACE FUNCTION public.nestra_transition_appointment(
  p_appointment_id UUID,
  p_next_status TEXT,
  p_expected_revision INTEGER,
  p_note TEXT DEFAULT NULL,
  p_new_date DATE DEFAULT NULL,
  p_new_time_slot TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_appt public.appointments%ROWTYPE;
  v_is_host BOOLEAN;
  v_is_seeker BOOLEAN;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;

  SELECT * INTO v_appt FROM public.appointments WHERE id = p_appointment_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Appointment not found.'; END IF;
  IF v_appt.revision <> p_expected_revision THEN
    RAISE EXCEPTION 'Concurrency conflict: appointment revision mismatch.';
  END IF;

  v_is_seeker := v_appt.seeker_user_id = v_uid;
  v_is_host := public.nestra_is_org_member(v_appt.organization_id);

  IF NOT v_is_seeker AND NOT v_is_host THEN
    RAISE EXCEPTION 'Unauthorized appointment transition.';
  END IF;
  IF p_next_status IN ('CONFIRMED', 'DECLINED', 'COMPLETED') AND NOT v_is_host THEN
    RAISE EXCEPTION 'Only authorized host members can confirm, decline, or complete appointments.';
  END IF;
  IF p_next_status = 'CONFIRMED' AND v_appt.visit_date < CURRENT_DATE THEN
    RAISE EXCEPTION 'Cannot confirm past-due appointment.';
  END IF;

  UPDATE public.appointments
  SET
    status = p_next_status,
    host_note = coalesce(p_note, host_note),
    visit_date = CASE WHEN p_next_status = 'RESCHEDULED' AND p_new_date IS NOT NULL THEN p_new_date ELSE visit_date END,
    time_slot = CASE WHEN p_next_status = 'RESCHEDULED' AND p_new_time_slot IS NOT NULL THEN p_new_time_slot ELSE time_slot END,
    revision = revision + 1
  WHERE id = p_appointment_id
  RETURNING * INTO v_appt;

  INSERT INTO public.audit_logs (organization_id, actor_user_id, action, entity_type, entity_id, summary)
  VALUES (v_appt.organization_id, v_uid, 'APPOINTMENT_' || p_next_status, 'APPOINTMENT', v_appt.id::text, coalesce(p_note, ''));

  RETURN jsonb_build_object('id', v_appt.id, 'status', v_appt.status, 'revision', v_appt.revision);
END;
$$;

CREATE OR REPLACE FUNCTION public.nestra_submit_rental_offer(
  p_listing_id UUID,
  p_room_id UUID,
  p_proposed_rent_vnd BIGINT,
  p_proposed_deposit_vnd BIGINT,
  p_move_in_date DATE,
  p_lease_months INTEGER,
  p_note TEXT,
  p_idempotency_key TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_listing public.listings%ROWTYPE;
  v_existing public.rental_offers%ROWTYPE;
  v_offer public.rental_offers%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  IF p_proposed_rent_vnd <= 0 THEN RAISE EXCEPTION 'Proposed rent must be positive integer VND.'; END IF;

  SELECT * INTO v_existing FROM public.rental_offers
  WHERE seeker_user_id = v_uid AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    RETURN jsonb_build_object('id', v_existing.id, 'status', v_existing.status, 'duplicate', true);
  END IF;

  SELECT * INTO v_listing FROM public.listings WHERE id = p_listing_id AND status = 'PUBLISHED';
  IF NOT FOUND THEN RAISE EXCEPTION 'Published listing not found.'; END IF;

  INSERT INTO public.rental_offers (
    organization_id, listing_id, room_id, seeker_user_id,
    proposed_rent_vnd, proposed_deposit_vnd, move_in_date, lease_months,
    note, last_actor_user_id, status, idempotency_key
  ) VALUES (
    v_listing.organization_id, v_listing.id, p_room_id, v_uid,
    p_proposed_rent_vnd, greatest(0, p_proposed_deposit_vnd), p_move_in_date, greatest(1, p_lease_months),
    coalesce(trim(p_note), ''), v_uid, 'SUBMITTED', p_idempotency_key
  ) RETURNING * INTO v_offer;

  RETURN jsonb_build_object('id', v_offer.id, 'status', v_offer.status, 'revision', v_offer.revision);
END;
$$;

-- Prevent broker self-approval on commissions
CREATE OR REPLACE FUNCTION public.nestra_approve_commission(p_commission_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_comm public.commission_records%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required.'; END IF;
  SELECT * INTO v_comm FROM public.commission_records WHERE id = p_commission_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Commission record not found.'; END IF;
  IF v_comm.broker_user_id = v_uid THEN
    RAISE EXCEPTION 'Brokers cannot approve their own commission.';
  END IF;
  IF NOT public.nestra_has_org_role(v_comm.organization_id, ARRAY['landlord', 'rental_operator', 'org_admin'])
     AND NOT public.nestra_is_platform_admin() THEN
    RAISE EXCEPTION 'Unauthorized commission approval.';
  END IF;

  UPDATE public.commission_records
  SET status = 'APPROVED', approved_by = v_uid, approved_at = timezone('utc', now())
  WHERE id = p_commission_id
  RETURNING * INTO v_comm;

  RETURN jsonb_build_object('id', v_comm.id, 'status', v_comm.status, 'payable_enabled', v_comm.payable_enabled);
END;
$$;
