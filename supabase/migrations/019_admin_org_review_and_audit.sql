-- NESTRA Migration 019: Admin Organization Approval, Role Revocation & Direct-API Self-Approval Guard
-- Target: Supabase PostgreSQL (execute AFTER migrations 001 -> 018)
-- Safety: Strictly additive & idempotent. Never resets existing data or weakens RLS.

-- 1. Block direct-API self-approval even on admin UPDATE policies
DROP POLICY IF EXISTS role_apps_update_admin_only ON public.role_applications;
CREATE POLICY role_apps_update_admin_only ON public.role_applications
  FOR UPDATE USING (
    user_id <> auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.platform_role IN ('admin', 'super_admin')
        AND p.role_approved = true
        AND p.account_status <> 'SUSPENDED'
    )
  );

DROP POLICY IF EXISTS org_reqs_update_admin_only ON public.organization_requests;
CREATE POLICY org_reqs_update_admin_only ON public.organization_requests
  FOR UPDATE USING (
    requester_user_id <> auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.platform_role IN ('admin', 'super_admin')
        AND p.role_approved = true
        AND p.account_status <> 'SUSPENDED'
    )
  );

-- 2. RPC: Authorized organization approval / rejection / suspension with immutable audit log
CREATE OR REPLACE FUNCTION public.nestra_review_organization_request(
  p_request_id UUID,
  p_decision TEXT,
  p_reviewer_note TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role TEXT;
  v_caller_status TEXT;
  v_caller_approved BOOLEAN;
  v_req RECORD;
  v_safe_decision TEXT;
  v_operating_model TEXT;
  v_org_id UUID;
  v_slug TEXT;
BEGIN
  SELECT platform_role, account_status, role_approved
  INTO v_caller_role, v_caller_status, v_caller_approved
  FROM public.profiles
  WHERE id = auth.uid();

  IF v_caller_role IS NULL
     OR v_caller_role NOT IN ('admin', 'super_admin')
     OR v_caller_approved IS DISTINCT FROM true
     OR v_caller_status = 'SUSPENDED' THEN
    RAISE EXCEPTION 'Unauthorized: only active approved admin or super_admin can review organization requests.';
  END IF;

  v_safe_decision := upper(trim(coalesce(p_decision, '')));
  IF v_safe_decision NOT IN ('APPROVED', 'REJECTED', 'SUSPENDED') THEN
    RAISE EXCEPTION 'Invalid decision. Must be APPROVED, REJECTED, or SUSPENDED.';
  END IF;

  SELECT * INTO v_req FROM public.organization_requests WHERE id = p_request_id;
  IF v_req IS NULL THEN
    RAISE EXCEPTION 'Organization request not found.';
  END IF;

  IF v_req.requester_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Self-approval of organization requests is strictly forbidden.';
  END IF;

  UPDATE public.organization_requests
  SET
    status = v_safe_decision,
    reviewer_id = auth.uid(),
    reviewer_note = left(coalesce(p_reviewer_note, ''), 1000),
    reviewed_at = timezone('utc', now()),
    updated_at = timezone('utc', now())
  WHERE id = p_request_id;

  IF v_safe_decision = 'APPROVED' THEN
    v_operating_model := CASE upper(coalesce(v_req.organization_type, 'LANDLORD'))
      WHEN 'OPERATOR' THEN 'MANAGED_OPERATION'
      WHEN 'BROKER_AGENCY' THEN 'BROKER_AGENCY'
      WHEN 'SERVICE_PROVIDER' THEN 'SERVICE_PROVIDER'
      ELSE 'DIRECT_LANDLORD'
    END;
    v_slug := regexp_replace(lower(trim(v_req.organization_name)), '[^a-z0-9]+', '-', 'g')
              || '-' || substr(p_request_id::text, 1, 6);
    IF EXISTS (SELECT 1 FROM public.profiles WHERE id = v_req.requester_user_id AND account_status <> 'SUSPENDED') THEN
      INSERT INTO public.organizations (slug, name, operating_model, owner_user_id)
      VALUES (
        v_slug,
        v_req.organization_name,
        v_operating_model,
        v_req.requester_user_id
      )
      ON CONFLICT (slug) DO NOTHING
      RETURNING id INTO v_org_id;

      IF v_org_id IS NULL THEN
        SELECT id INTO v_org_id FROM public.organizations WHERE slug = v_slug LIMIT 1;
      END IF;

      IF v_org_id IS NOT NULL THEN
        INSERT INTO public.organization_members (organization_id, user_id, role_key, active, invited_by)
        VALUES (v_org_id, v_req.requester_user_id, 'org_admin', true, auth.uid())
        ON CONFLICT (organization_id, user_id) DO NOTHING;
      END IF;
    END IF;
  END IF;

  INSERT INTO public.security_audit_logs (
    actor_user_id,
    target_user_id,
    action,
    entity_type,
    entity_id,
    summary,
    metadata
  ) VALUES (
    auth.uid(),
    v_req.requester_user_id,
    'ORG_REQUEST_' || v_safe_decision,
    'organization_requests',
    p_request_id::text,
    'Organization request for ' || v_req.organization_name || ' marked ' || v_safe_decision,
    jsonb_build_object(
      'organization_type', v_req.organization_type,
      'organization_id', v_org_id,
      'note', left(coalesce(p_reviewer_note, ''), 500)
    )
  );

  RETURN jsonb_build_object('ok', true, 'status', v_safe_decision, 'organizationId', v_org_id);
END;
$$;

REVOKE ALL ON FUNCTION public.nestra_review_organization_request(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nestra_review_organization_request(UUID, TEXT, TEXT) TO authenticated;

-- 3. RPC: Safely revoke a user's approved role back to default 'seeker' with immutable audit log
CREATE OR REPLACE FUNCTION public.nestra_revoke_user_role(
  p_target_user_id UUID,
  p_reason TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role TEXT;
  v_caller_status TEXT;
  v_caller_approved BOOLEAN;
  v_target_role TEXT;
BEGIN
  SELECT platform_role, account_status, role_approved
  INTO v_caller_role, v_caller_status, v_caller_approved
  FROM public.profiles
  WHERE id = auth.uid();

  IF v_caller_role IS NULL
     OR v_caller_role NOT IN ('admin', 'super_admin')
     OR v_caller_approved IS DISTINCT FROM true
     OR v_caller_status = 'SUSPENDED' THEN
    RAISE EXCEPTION 'Unauthorized: only active approved admin or super_admin can revoke roles.';
  END IF;

  IF p_target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Administrators cannot revoke their own role.';
  END IF;

  SELECT platform_role INTO v_target_role FROM public.profiles WHERE id = p_target_user_id;
  IF v_target_role IS NULL THEN
    RAISE EXCEPTION 'Target profile not found.';
  END IF;

  IF v_target_role = 'super_admin' THEN
    RAISE EXCEPTION 'super_admin role cannot be revoked via this RPC.';
  END IF;

  IF v_target_role = 'admin' AND v_caller_role <> 'super_admin' THEN
    RAISE EXCEPTION 'Only super_admin can revoke an admin role.';
  END IF;

  UPDATE public.profiles
  SET
    platform_role = 'seeker',
    role_approved = false,
    updated_at = timezone('utc', now())
  WHERE id = p_target_user_id;

  INSERT INTO public.security_audit_logs (
    actor_user_id,
    target_user_id,
    action,
    entity_type,
    entity_id,
    summary,
    metadata
  ) VALUES (
    auth.uid(),
    p_target_user_id,
    'ROLE_REVOKED_TO_SEEKER',
    'profiles',
    p_target_user_id::text,
    'Role ' || v_target_role || ' revoked back to seeker',
    jsonb_build_object('previous_role', v_target_role, 'reason', left(coalesce(p_reason, ''), 500))
  );

  RETURN jsonb_build_object('ok', true, 'previousRole', v_target_role, 'newRole', 'seeker');
END;
$$;

REVOKE ALL ON FUNCTION public.nestra_revoke_user_role(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nestra_revoke_user_role(UUID, TEXT) TO authenticated;
