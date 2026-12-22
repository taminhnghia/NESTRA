-- NESTRA Migration 001: Core Identity & RBAC Catalog
-- Target: Supabase PostgreSQL (execute in SQL Editor in sequence 001 -> 012)
-- Status: Reproducible / Non-destructive (IF NOT EXISTS)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE OR REPLACE FUNCTION public.nestra_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.roles (
  key TEXT PRIMARY KEY,
  label_vi TEXT NOT NULL,
  label_en TEXT NOT NULL,
  is_privileged BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

INSERT INTO public.roles (key, label_vi, label_en, is_privileged) VALUES
  ('seeker', 'Người tìm thuê', 'Rental Seeker', false),
  ('tenant', 'Khách thuê', 'Tenant', false),
  ('property_owner', 'Chủ sở hữu', 'Property Owner', false),
  ('landlord', 'Chủ nhà trực tiếp', 'Landlord', false),
  ('rental_operator', 'Đơn vị vận hành', 'Rental Operator', false),
  ('broker', 'Môi giới cá nhân', 'Broker', false),
  ('agency_owner', 'Sàn môi giới', 'Broker Agency', false),
  ('service_provider', 'Đối tác dịch vụ đời sống', 'Service Provider', false),
  ('org_admin', 'Quản trị tổ chức', 'Organization Admin', true),
  ('moderator', 'Kiểm duyệt viên', 'Moderator', true),
  ('admin', 'Quản trị nền tảng', 'Platform Admin', true),
  ('super_admin', 'Siêu quản trị', 'Super Admin', true)
ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.permissions (
  key TEXT PRIMARY KEY,
  description TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_key TEXT NOT NULL REFERENCES public.roles(key) ON DELETE CASCADE,
  permission_key TEXT NOT NULL REFERENCES public.permissions(key) ON DELETE CASCADE,
  PRIMARY KEY (role_key, permission_key)
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  phone TEXT,
  avatar_url TEXT,
  platform_role TEXT NOT NULL DEFAULT 'seeker' REFERENCES public.roles(key),
  requested_role TEXT DEFAULT 'seeker',
  role_approved BOOLEAN NOT NULL DEFAULT false,
  preferred_language TEXT NOT NULL DEFAULT 'vi' CHECK (preferred_language IN ('vi', 'en')),
  is_verified BOOLEAN NOT NULL DEFAULT false,
  revision INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.nestra_set_updated_at();

-- Prevent users from self-escalating platform_role or role_approved via client API
CREATE OR REPLACE FUNCTION public.nestra_guard_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.platform_role IN ('admin', 'super_admin')
  ) THEN
    IF NEW.platform_role IS DISTINCT FROM OLD.platform_role THEN
      RAISE EXCEPTION 'Unauthorized role mutation: platform_role requires authorized approval.';
    END IF;
    IF NEW.role_approved IS DISTINCT FROM OLD.role_approved THEN
      RAISE EXCEPTION 'Unauthorized role approval mutation.';
    END IF;
    IF NEW.is_verified IS DISTINCT FROM OLD.is_verified THEN
      RAISE EXCEPTION 'Unauthorized verification mutation.';
    END IF;
  END IF;
  NEW.revision = OLD.revision + 1;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_guard_escalation ON public.profiles;
CREATE TRIGGER trg_profiles_guard_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.nestra_guard_profile_privilege_escalation();

-- Auto-create safe profile on Supabase Auth signup.
-- Never grants privileged roles from user-editable raw_user_meta_data.
CREATE OR REPLACE FUNCTION public.nestra_handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_requested TEXT;
  v_safe_role TEXT := 'seeker';
BEGIN
  v_requested := lower(coalesce(NEW.raw_user_meta_data->>'requested_role', 'seeker'));
  IF v_requested IN ('seeker', 'tenant', 'property_owner', 'landlord', 'rental_operator', 'broker', 'agency_owner', 'service_provider') THEN
    v_safe_role := v_requested;
  END IF;

  INSERT INTO public.profiles (id, email, full_name, phone, platform_role, requested_role, role_approved)
  VALUES (
    NEW.id,
    lower(NEW.email),
    coalesce(nullif(trim(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1)),
    nullif(trim(coalesce(NEW.raw_user_meta_data->>'phone', '')), ''),
    'seeker',
    v_safe_role,
    false
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.nestra_handle_new_auth_user();

CREATE TABLE IF NOT EXISTS public.access_grants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  scope_type TEXT NOT NULL CHECK (scope_type IN ('PLATFORM', 'ORGANIZATION', 'WORKSPACE', 'BUILDING', 'ROOM')),
  scope_id TEXT NOT NULL,
  permission_key TEXT NOT NULL,
  granted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_access_grants_user ON public.access_grants(user_id) WHERE revoked_at IS NULL;
