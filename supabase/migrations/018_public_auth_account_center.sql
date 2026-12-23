-- NESTRA Migration 018: Public Authentication & Account Center 360 (Additive / Idempotent)
-- Target: Supabase PostgreSQL (execute AFTER migrations 001 -> 017)
-- Safety: Non-destructive (ADD COLUMN IF NOT EXISTS, CREATE TABLE IF NOT EXISTS, CREATE OR REPLACE).
-- Never resets existing data, never seeds fictional customers, never weakens RLS.

-- 1. Extend public.profiles with Account Center 360 fields
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS account_status TEXT NOT NULL DEFAULT 'ACTIVE'
    CHECK (account_status IN ('ACTIVE', 'PENDING_VERIFICATION', 'SUSPENDED', 'DELETION_REQUESTED')),
  ADD COLUMN IF NOT EXISTS bio TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS intended_activities TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS notification_prefs JSONB NOT NULL DEFAULT '{"emailBookings":true,"emailSecurity":true,"emailMarketing":false,"inAppAll":true}'::jsonb,
  ADD COLUMN IF NOT EXISTS privacy_prefs JSONB NOT NULL DEFAULT '{"shareAnalytics":true,"showProfilePublic":false,"marketingConsent":false}'::jsonb,
  ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS suspension_reason TEXT,
  ADD COLUMN IF NOT EXISTS deletion_requested_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deletion_reason TEXT;

-- 2. Active-account helper (blocks SUSPENDED accounts at database RLS & RPC boundaries)
CREATE OR REPLACE FUNCTION public.nestra_is_account_active(p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = p_user_id
      AND p.account_status <> 'SUSPENDED'
  );
$$;

REVOKE ALL ON FUNCTION public.nestra_is_account_active(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nestra_is_account_active(UUID) TO authenticated;

-- 3. Harden privilege-escalation & suspension guard trigger
CREATE OR REPLACE FUNCTION public.nestra_guard_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_is_active_admin BOOLEAN := false;
BEGIN
  IF auth.uid() IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.platform_role IN ('admin', 'super_admin')
        AND p.account_status <> 'SUSPENDED'
    ) INTO v_caller_is_active_admin;
  END IF;

  IF auth.uid() IS NOT NULL AND NOT v_caller_is_active_admin THEN
    IF OLD.account_status = 'SUSPENDED' THEN
      RAISE EXCEPTION 'Account is suspended: profile mutations are denied.';
    END IF;
    IF NEW.platform_role IS DISTINCT FROM OLD.platform_role THEN
      RAISE EXCEPTION 'Unauthorized role mutation: platform_role requires authorized approval.';
    END IF;
    IF NEW.role_approved IS DISTINCT FROM OLD.role_approved THEN
      RAISE EXCEPTION 'Unauthorized role approval mutation.';
    END IF;
    IF NEW.is_verified IS DISTINCT FROM OLD.is_verified THEN
      RAISE EXCEPTION 'Unauthorized verification mutation.';
    END IF;
    IF NEW.account_status IS DISTINCT FROM OLD.account_status
       AND NEW.account_status <> 'DELETION_REQUESTED' THEN
      RAISE EXCEPTION 'Unauthorized account_status mutation: requires administrator approval.';
    END IF;
    IF NEW.suspended_at IS DISTINCT FROM OLD.suspended_at
       OR NEW.suspension_reason IS DISTINCT FROM OLD.suspension_reason THEN
      RAISE EXCEPTION 'Unauthorized suspension mutation: requires administrator approval.';
    END IF;
  END IF;

  NEW.revision = OLD.revision + 1;
  RETURN NEW;
END;
$$;

-- 4. Role Applications (supports 20-role Account Master approval workflow)
CREATE TABLE IF NOT EXISTS public.role_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  requested_role TEXT NOT NULL REFERENCES public.roles(key),
  status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED')),
  organization_name TEXT,
  summary TEXT NOT NULL DEFAULT '',
  supporting_documents JSONB NOT NULL DEFAULT '[]'::jsonb,
  reviewer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewer_note TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_role_applications_user ON public.role_applications(user_id);
CREATE INDEX IF NOT EXISTS idx_role_applications_status ON public.role_applications(status);

DROP TRIGGER IF EXISTS trg_role_applications_updated_at ON public.role_applications;
CREATE TRIGGER trg_role_applications_updated_at
  BEFORE UPDATE ON public.role_applications
  FOR EACH ROW EXECUTE FUNCTION public.nestra_set_updated_at();

ALTER TABLE public.role_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS role_apps_select_own_or_admin ON public.role_applications;
CREATE POLICY role_apps_select_own_or_admin ON public.role_applications
  FOR SELECT USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.platform_role IN ('admin', 'super_admin', 'moderator')
        AND p.account_status <> 'SUSPENDED'
    )
  );

DROP POLICY IF EXISTS role_apps_insert_safe_self ON public.role_applications;
CREATE POLICY role_apps_insert_safe_self ON public.role_applications
  FOR INSERT WITH CHECK (
    auth.uid() = user_id
    AND public.nestra_is_account_active(auth.uid())
    AND status = 'PENDING'
    AND reviewer_id IS NULL
    AND reviewer_note IS NULL
    AND requested_role IN (
      'tenant',
      'property_owner',
      'landlord',
      'rental_operator',
      'broker',
      'agency_owner',
      'service_provider'
    )
  );

DROP POLICY IF EXISTS role_apps_update_admin_only ON public.role_applications;
CREATE POLICY role_apps_update_admin_only ON public.role_applications
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.platform_role IN ('admin', 'super_admin')
        AND p.account_status <> 'SUSPENDED'
    )
  );

-- 5. Organization Approval Requests
CREATE TABLE IF NOT EXISTS public.organization_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  organization_name TEXT NOT NULL,
  organization_type TEXT NOT NULL DEFAULT 'LANDLORD'
    CHECK (organization_type IN ('LANDLORD', 'OPERATOR', 'BROKER_AGENCY', 'SERVICE_PROVIDER', 'CORPORATE')),
  tax_code TEXT,
  city TEXT,
  phone TEXT,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED')),
  reviewer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewer_note TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_org_requests_user ON public.organization_requests(requester_user_id);
CREATE INDEX IF NOT EXISTS idx_org_requests_status ON public.organization_requests(status);

DROP TRIGGER IF EXISTS trg_org_requests_updated_at ON public.organization_requests;
CREATE TRIGGER trg_org_requests_updated_at
  BEFORE UPDATE ON public.organization_requests
  FOR EACH ROW EXECUTE FUNCTION public.nestra_set_updated_at();

ALTER TABLE public.organization_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS org_reqs_select_own_or_admin ON public.organization_requests;
CREATE POLICY org_reqs_select_own_or_admin ON public.organization_requests
  FOR SELECT USING (
    auth.uid() = requester_user_id
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.platform_role IN ('admin', 'super_admin')
        AND p.account_status <> 'SUSPENDED'
    )
  );

DROP POLICY IF EXISTS org_reqs_insert_own ON public.organization_requests;
CREATE POLICY org_reqs_insert_own ON public.organization_requests
  FOR INSERT WITH CHECK (
    auth.uid() = requester_user_id
    AND public.nestra_is_account_active(auth.uid())
    AND status = 'PENDING'
    AND reviewer_id IS NULL
    AND reviewer_note IS NULL
  );

DROP POLICY IF EXISTS org_reqs_update_admin_only ON public.organization_requests;
CREATE POLICY org_reqs_update_admin_only ON public.organization_requests
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.platform_role IN ('admin', 'super_admin')
        AND p.account_status <> 'SUSPENDED'
    )
  );

-- 6. Security Audit Logs (immutable append-only trail)
CREATE TABLE IF NOT EXISTS public.security_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  target_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  summary TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_sec_audit_actor ON public.security_audit_logs(actor_user_id);
CREATE INDEX IF NOT EXISTS idx_sec_audit_target ON public.security_audit_logs(target_user_id);
CREATE INDEX IF NOT EXISTS idx_sec_audit_created ON public.security_audit_logs(created_at DESC);

ALTER TABLE public.security_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sec_audit_select_own_or_admin ON public.security_audit_logs;
CREATE POLICY sec_audit_select_own_or_admin ON public.security_audit_logs
  FOR SELECT USING (
    auth.uid() = actor_user_id
    OR auth.uid() = target_user_id
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.platform_role IN ('admin', 'super_admin')
        AND p.account_status <> 'SUSPENDED'
    )
  );

DROP POLICY IF EXISTS sec_audit_insert_authenticated ON public.security_audit_logs;
CREATE POLICY sec_audit_insert_authenticated ON public.security_audit_logs
  FOR INSERT WITH CHECK (
    auth.uid() = actor_user_id
    AND public.nestra_is_account_active(auth.uid())
  );

-- 7. RESTRICTIVE RLS policies: block SUSPENDED accounts from ALL protected direct API mutations
DO $$
DECLARE
  v_tbl TEXT;
BEGIN
  FOREACH v_tbl IN ARRAY ARRAY[
    'profiles',
    'role_applications',
    'organization_requests',
    'security_audit_logs',
    'organizations',
    'properties',
    'buildings',
    'rooms',
    'listings',
    'favorites',
    'compare_sets',
    'saved_searches',
    'rental_requests',
    'rental_applications',
    'rental_passports',
    'passport_consents',
    'messages',
    'broker_leads',
    'service_requests',
    'support_tickets'
  ] LOOP
    IF to_regclass('public.' || v_tbl) IS NOT NULL THEN
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'nestra_block_suspended_ins_' || v_tbl, v_tbl);
      EXECUTE format(
        'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.nestra_is_account_active(auth.uid()))',
        'nestra_block_suspended_ins_' || v_tbl,
        v_tbl
      );
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'nestra_block_suspended_upd_' || v_tbl, v_tbl);
      EXECUTE format(
        'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (public.nestra_is_account_active(auth.uid())) WITH CHECK (public.nestra_is_account_active(auth.uid()))',
        'nestra_block_suspended_upd_' || v_tbl,
        v_tbl
      );
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'nestra_block_suspended_del_' || v_tbl, v_tbl);
      EXECUTE format(
        'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING (public.nestra_is_account_active(auth.uid()))',
        'nestra_block_suspended_del_' || v_tbl,
        v_tbl
      );
    END IF;
  END LOOP;
END $$;

-- 8. Server-side RPC for authorized role application review (blocks self-approval, privileged roles & suspended admins)
CREATE OR REPLACE FUNCTION public.nestra_review_role_application(
  p_application_id UUID,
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
  v_app RECORD;
  v_safe_decision TEXT;
BEGIN
  SELECT platform_role, account_status INTO v_caller_role, v_caller_status
  FROM public.profiles
  WHERE id = auth.uid();

  IF v_caller_role IS NULL OR v_caller_role NOT IN ('admin', 'super_admin') OR v_caller_status = 'SUSPENDED' THEN
    RAISE EXCEPTION 'Unauthorized: only active admin or super_admin can review role applications.';
  END IF;

  v_safe_decision := upper(trim(coalesce(p_decision, '')));
  IF v_safe_decision NOT IN ('APPROVED', 'REJECTED', 'SUSPENDED') THEN
    RAISE EXCEPTION 'Invalid decision. Must be APPROVED, REJECTED, or SUSPENDED.';
  END IF;

  SELECT * INTO v_app FROM public.role_applications WHERE id = p_application_id;
  IF v_app IS NULL THEN
    RAISE EXCEPTION 'Role application not found.';
  END IF;

  -- Prevent self-approval of role applications
  IF v_app.user_id = auth.uid() THEN
    RAISE EXCEPTION 'Self-approval is strictly forbidden.';
  END IF;

  -- Never allow role applications RPC to assign super_admin / admin / org_admin / moderator
  IF v_app.requested_role IN ('super_admin', 'admin', 'org_admin', 'moderator') THEN
    RAISE EXCEPTION 'Privileged roles cannot be granted via public role applications.';
  END IF;

  UPDATE public.role_applications
  SET
    status = v_safe_decision,
    reviewer_id = auth.uid(),
    reviewer_note = left(coalesce(p_reviewer_note, ''), 1000),
    reviewed_at = timezone('utc', now()),
    updated_at = timezone('utc', now())
  WHERE id = p_application_id;

  IF v_safe_decision = 'APPROVED' THEN
    UPDATE public.profiles
    SET
      platform_role = v_app.requested_role,
      role_approved = true,
      updated_at = timezone('utc', now())
    WHERE id = v_app.user_id
      AND account_status <> 'SUSPENDED'
      AND platform_role NOT IN ('admin', 'super_admin', 'org_admin', 'moderator');
  ELSIF v_safe_decision = 'SUSPENDED' THEN
    UPDATE public.profiles
    SET
      role_approved = false,
      updated_at = timezone('utc', now())
    WHERE id = v_app.user_id
      AND platform_role = v_app.requested_role;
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
    v_app.user_id,
    'ROLE_APPLICATION_' || v_safe_decision,
    'role_applications',
    p_application_id::text,
    'Role application for ' || v_app.requested_role || ' marked ' || v_safe_decision,
    jsonb_build_object('requested_role', v_app.requested_role, 'note', left(coalesce(p_reviewer_note, ''), 500))
  );

  RETURN jsonb_build_object('ok', true, 'status', v_safe_decision, 'requestedRole', v_app.requested_role);
END;
$$;

REVOKE ALL ON FUNCTION public.nestra_review_role_application(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nestra_review_role_application(UUID, TEXT, TEXT) TO authenticated;

-- 9. Server-side RPC for suspending / restoring accounts with immutable audit log
CREATE OR REPLACE FUNCTION public.nestra_admin_set_account_status(
  p_target_user_id UUID,
  p_status TEXT,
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
  v_target_role TEXT;
  v_safe_status TEXT;
BEGIN
  SELECT platform_role, account_status INTO v_caller_role, v_caller_status
  FROM public.profiles
  WHERE id = auth.uid();

  IF v_caller_role IS NULL OR v_caller_role NOT IN ('admin', 'super_admin') OR v_caller_status = 'SUSPENDED' THEN
    RAISE EXCEPTION 'Unauthorized: only active admin or super_admin can modify account status.';
  END IF;

  v_safe_status := upper(trim(coalesce(p_status, '')));
  IF v_safe_status NOT IN ('ACTIVE', 'SUSPENDED') THEN
    RAISE EXCEPTION 'Invalid status. Must be ACTIVE or SUSPENDED.';
  END IF;

  IF p_target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Administrators cannot suspend or modify their own account status.';
  END IF;

  SELECT platform_role INTO v_target_role FROM public.profiles WHERE id = p_target_user_id;
  IF v_target_role IS NULL THEN
    RAISE EXCEPTION 'Target profile not found.';
  END IF;

  IF v_target_role = 'super_admin' AND v_caller_role <> 'super_admin' THEN
    RAISE EXCEPTION 'Only super_admin can modify a super_admin account.';
  END IF;

  IF v_safe_status = 'SUSPENDED' THEN
    UPDATE public.profiles
    SET
      account_status = 'SUSPENDED',
      suspended_at = timezone('utc', now()),
      suspension_reason = left(coalesce(p_reason, ''), 500),
      updated_at = timezone('utc', now())
    WHERE id = p_target_user_id;
  ELSE
    UPDATE public.profiles
    SET
      account_status = 'ACTIVE',
      suspended_at = NULL,
      suspension_reason = NULL,
      updated_at = timezone('utc', now())
    WHERE id = p_target_user_id;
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
    p_target_user_id,
    'ACCOUNT_STATUS_' || v_safe_status,
    'profiles',
    p_target_user_id::text,
    'Account status set to ' || v_safe_status,
    jsonb_build_object('reason', left(coalesce(p_reason, ''), 500))
  );

  RETURN jsonb_build_object('ok', true, 'status', v_safe_status);
END;
$$;

REVOKE ALL ON FUNCTION public.nestra_admin_set_account_status(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nestra_admin_set_account_status(UUID, TEXT, TEXT) TO authenticated;
