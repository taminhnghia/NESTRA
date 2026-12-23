-- =============================================================================
-- NESTRA MASTER INITIALIZATION SCRIPT (FRESH EMPTY SUPABASE DATABASE ONLY)
-- =============================================================================
-- Official Domain: https://nestra.asia
-- Fallback Deployment: https://nestra-jet-eight.vercel.app
-- Migrations included: 001 -> 012 + 014 (013_demo_seed_optional.sql is OPTIONAL)
--
-- WARNING:
-- - Run this ONLY on a brand-new, empty Supabase PostgreSQL database.
-- - For partially migrated databases, run ONLY the missing individual files in
--   supabase/migrations/ in numeric order (001 -> 014).
-- - Contains ZERO DROP TABLE and ZERO TRUNCATE statements.
-- - Does NOT create fake user accounts or enable real payments.
-- =============================================================================


-- >>>>> BEGIN 001_core_identity.sql <<<<<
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

-- >>>>> END 001_core_identity.sql <<<<<

-- >>>>> BEGIN 002_organizations_permissions.sql <<<<<
-- NESTRA Migration 002: Organizations, Workspaces & Security Helper Functions

CREATE TABLE IF NOT EXISTS public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  operating_model TEXT NOT NULL DEFAULT 'DIRECT_LANDLORD'
    CHECK (operating_model IN ('DIRECT_LANDLORD', 'MASTER_LEASE', 'MANAGED_OPERATION', 'BROKER_AGENCY', 'SERVICE_PROVIDER')),
  owner_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  revision INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

DROP TRIGGER IF EXISTS trg_organizations_updated_at ON public.organizations;
CREATE TRIGGER trg_organizations_updated_at
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.nestra_set_updated_at();

CREATE TABLE IF NOT EXISTS public.organization_members (
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_key TEXT NOT NULL DEFAULT 'tenant' REFERENCES public.roles(key),
  active BOOLEAN NOT NULL DEFAULT true,
  invited_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  PRIMARY KEY (organization_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_org_members_user ON public.organization_members(user_id) WHERE active = true;

CREATE TABLE IF NOT EXISTS public.workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('RENTER', 'HOST', 'OWNER', 'BROKER', 'OPERATOR', 'SERVICE_PROVIDER', 'ADMIN')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (organization_id, slug)
);

CREATE TABLE IF NOT EXISTS public.workspace_members (
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_key TEXT NOT NULL DEFAULT 'seeker' REFERENCES public.roles(key),
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  PRIMARY KEY (workspace_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_ws_members_user ON public.workspace_members(user_id) WHERE active = true;

-- SECURITY DEFINER authorization helpers used inside RLS policies
CREATE OR REPLACE FUNCTION public.nestra_is_platform_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND platform_role IN ('admin', 'super_admin')
      AND role_approved = true
  );
$$;

CREATE OR REPLACE FUNCTION public.nestra_is_org_member(p_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organization_members m
    WHERE m.organization_id = p_org_id
      AND m.user_id = auth.uid()
      AND m.active = true
  ) OR EXISTS (
    SELECT 1 FROM public.organizations o
    WHERE o.id = p_org_id
      AND o.owner_user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.nestra_has_org_role(p_org_id UUID, p_roles TEXT[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organization_members m
    WHERE m.organization_id = p_org_id
      AND m.user_id = auth.uid()
      AND m.active = true
      AND m.role_key = ANY(p_roles)
  ) OR EXISTS (
    SELECT 1 FROM public.organizations o
    WHERE o.id = p_org_id
      AND o.owner_user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.nestra_is_workspace_member(p_ws_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id = p_ws_id
      AND wm.user_id = auth.uid()
      AND wm.active = true
  );
$$;

-- >>>>> END 002_organizations_permissions.sql <<<<<

-- >>>>> BEGIN 003_property_inventory.sql <<<<<
-- NESTRA Migration 003: Property Inventory (Integer VND, Normalized Hierarchy)

CREATE TABLE IF NOT EXISTS public.properties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL,
  owner_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  property_type TEXT NOT NULL DEFAULT 'APARTMENT'
    CHECK (property_type IN ('ROOM_HOUSE', 'APARTMENT', 'WHOLE_HOUSE', 'SERVICED_APARTMENT', 'DORMITORY', 'COMMERCIAL')),
  city TEXT NOT NULL,
  district TEXT NOT NULL,
  ward TEXT,
  address TEXT NOT NULL,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('DRAFT', 'ACTIVE', 'PAUSED', 'ARCHIVED')),
  revision INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.buildings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  property_id UUID REFERENCES public.properties(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  district TEXT NOT NULL,
  address TEXT NOT NULL,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  electricity_rate_vnd INTEGER NOT NULL DEFAULT 0 CHECK (electricity_rate_vnd >= 0),
  water_rate_vnd INTEGER NOT NULL DEFAULT 0 CHECK (water_rate_vnd >= 0),
  service_fee_vnd INTEGER NOT NULL DEFAULT 0 CHECK (service_fee_vnd >= 0),
  parking_fee_vnd INTEGER NOT NULL DEFAULT 0 CHECK (parking_fee_vnd >= 0),
  revision INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.floors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  building_id UUID NOT NULL REFERENCES public.buildings(id) ON DELETE CASCADE,
  floor_number INTEGER NOT NULL,
  label TEXT NOT NULL,
  UNIQUE (building_id, floor_number)
);

CREATE TABLE IF NOT EXISTS public.units (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  building_id UUID NOT NULL REFERENCES public.buildings(id) ON DELETE CASCADE,
  floor_id UUID REFERENCES public.floors(id) ON DELETE SET NULL,
  unit_code TEXT NOT NULL,
  UNIQUE (building_id, unit_code)
);

CREATE TABLE IF NOT EXISTS public.rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  building_id UUID NOT NULL REFERENCES public.buildings(id) ON DELETE CASCADE,
  unit_id UUID REFERENCES public.units(id) ON DELETE SET NULL,
  code TEXT NOT NULL,
  floor_number INTEGER NOT NULL DEFAULT 1,
  area_sqm NUMERIC(8,2) NOT NULL DEFAULT 20 CHECK (area_sqm > 0),
  monthly_rent_vnd BIGINT NOT NULL CHECK (monthly_rent_vnd >= 0),
  deposit_vnd BIGINT NOT NULL DEFAULT 0 CHECK (deposit_vnd >= 0),
  occupancy_mode TEXT NOT NULL DEFAULT 'WHOLE_ROOM' CHECK (occupancy_mode IN ('WHOLE_ROOM', 'PER_BED')),
  max_occupants INTEGER NOT NULL DEFAULT 2 CHECK (max_occupants >= 1),
  status TEXT NOT NULL DEFAULT 'AVAILABLE'
    CHECK (status IN ('AVAILABLE', 'RESERVED', 'OCCUPIED', 'MAINTENANCE', 'INACTIVE')),
  last_confirmed_at TIMESTAMPTZ,
  revision INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (building_id, code)
);

CREATE TABLE IF NOT EXISTS public.beds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  monthly_rent_vnd BIGINT NOT NULL CHECK (monthly_rent_vnd >= 0),
  status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'RESERVED', 'OCCUPIED', 'MAINTENANCE')),
  UNIQUE (room_id, code)
);

CREATE TABLE IF NOT EXISTS public.amenities (
  key TEXT PRIMARY KEY,
  label_vi TEXT NOT NULL,
  label_en TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'ROOM'
);

CREATE TABLE IF NOT EXISTS public.property_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  property_id UUID REFERENCES public.properties(id) ON DELETE CASCADE,
  building_id UUID REFERENCES public.buildings(id) ON DELETE CASCADE,
  room_id UUID REFERENCES public.rooms(id) ON DELETE CASCADE,
  storage_bucket TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  public_url TEXT,
  is_private BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.room_availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  bed_id UUID REFERENCES public.beds(id) ON DELETE CASCADE,
  available_from DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('AVAILABLE', 'HOLD', 'BOOKED', 'BLOCKED')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.pricing_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  building_id UUID REFERENCES public.buildings(id) ON DELETE CASCADE,
  room_id UUID REFERENCES public.rooms(id) ON DELETE CASCADE,
  min_lease_months INTEGER NOT NULL DEFAULT 6 CHECK (min_lease_months >= 1),
  monthly_rent_vnd BIGINT NOT NULL CHECK (monthly_rent_vnd >= 0),
  deposit_vnd BIGINT NOT NULL DEFAULT 0 CHECK (deposit_vnd >= 0),
  effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
  effective_to DATE
);

CREATE INDEX IF NOT EXISTS idx_buildings_org ON public.buildings(organization_id);
CREATE INDEX IF NOT EXISTS idx_rooms_building_status ON public.rooms(building_id, status);
CREATE INDEX IF NOT EXISTS idx_room_availability_room ON public.room_availability(room_id);

-- >>>>> END 003_property_inventory.sql <<<<<

-- >>>>> BEGIN 004_rental_marketplace.sql <<<<<
-- NESTRA Migration 004: Rental Marketplace, Favorites, Requests & Rental Passports

CREATE TABLE IF NOT EXISTS public.listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL,
  building_id UUID NOT NULL REFERENCES public.buildings(id) ON DELETE CASCADE,
  room_id UUID REFERENCES public.rooms(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL,
  district TEXT NOT NULL,
  monthly_rent_vnd BIGINT NOT NULL CHECK (monthly_rent_vnd > 0),
  deposit_vnd BIGINT NOT NULL DEFAULT 0 CHECK (deposit_vnd >= 0),
  is_verified BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'NEEDS_CONFIRMATION', 'PAUSED', 'UNAVAILABLE', 'REJECTED', 'ARCHIVED')),
  published_at TIMESTAMPTZ,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

DROP TRIGGER IF EXISTS trg_listings_updated_at ON public.listings;
CREATE TRIGGER trg_listings_updated_at
  BEFORE UPDATE ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.nestra_set_updated_at();

CREATE INDEX IF NOT EXISTS idx_listings_discovery ON public.listings(status, city, district, monthly_rent_vnd);
CREATE INDEX IF NOT EXISTS idx_listings_org ON public.listings(organization_id);

CREATE TABLE IF NOT EXISTS public.listing_publications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  published_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  channel TEXT NOT NULL DEFAULT 'NESTRA_MARKETPLACE',
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PAUSED', 'REVOKED')),
  published_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.listing_distribution_grants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  broker_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  granted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (listing_id, broker_user_id)
);

CREATE TABLE IF NOT EXISTS public.favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  room_id UUID REFERENCES public.rooms(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (user_id, listing_id)
);

CREATE TABLE IF NOT EXISTS public.compare_sets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT 'Danh sách so sánh',
  listing_ids UUID[] NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.saved_searches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  filters_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  alert_enabled BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.rental_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  city TEXT NOT NULL,
  districts TEXT[] NOT NULL DEFAULT '{}',
  max_budget_vnd BIGINT NOT NULL CHECK (max_budget_vnd > 0),
  move_in_date DATE,
  note TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'MATCHED', 'CLOSED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.rental_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  room_id UUID REFERENCES public.rooms(id) ON DELETE SET NULL,
  applicant_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  move_in_date DATE NOT NULL,
  lease_months INTEGER NOT NULL CHECK (lease_months >= 1),
  note TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'WITHDRAWN')),
  revision INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.rental_passports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  bio TEXT DEFAULT '',
  occupation TEXT DEFAULT '',
  monthly_income_band TEXT DEFAULT '',
  verification_level TEXT NOT NULL DEFAULT 'BASIC' CHECK (verification_level IN ('BASIC', 'SELF_DECLARED', 'VERIFIED')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.passport_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  passport_id UUID NOT NULL REFERENCES public.rental_passports(id) ON DELETE CASCADE,
  owner_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  shared_fields TEXT[] NOT NULL DEFAULT '{}',
  expires_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_passport_consents_recipient ON public.passport_consents(recipient_user_id) WHERE revoked_at IS NULL;

-- >>>>> END 004_rental_marketplace.sql <<<<<

-- >>>>> BEGIN 005_rental_transactions.sql <<<<<
-- NESTRA Migration 005: Appointments, Tours, Chat, Offers, Journeys & Rental Groups

CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  bed_id UUID REFERENCES public.beds(id) ON DELETE SET NULL,
  seeker_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  host_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  visit_date DATE NOT NULL,
  time_slot TEXT NOT NULL,
  visitor_name TEXT NOT NULL,
  visitor_phone TEXT NOT NULL,
  note TEXT DEFAULT '',
  host_note TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'CONFIRMED', 'DECLINED', 'RESCHEDULED', 'COMPLETED', 'CANCELLED')),
  idempotency_key TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (seeker_user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_appointments_org_status ON public.appointments(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_appointments_seeker ON public.appointments(seeker_user_id);

DROP TRIGGER IF EXISTS trg_appointments_updated_at ON public.appointments;
CREATE TRIGGER trg_appointments_updated_at
  BEFORE UPDATE ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.nestra_set_updated_at();

CREATE TABLE IF NOT EXISTS public.tour_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  tour_date DATE,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'ACTIVE', 'COMPLETED', 'CANCELLED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.tour_stops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_plan_id UUID NOT NULL REFERENCES public.tour_plans(id) ON DELETE CASCADE,
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  room_id UUID REFERENCES public.rooms(id) ON DELETE SET NULL,
  appointment_id UUID REFERENCES public.appointments(id) ON DELETE SET NULL,
  stop_order INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'PLANNED'
);

CREATE TABLE IF NOT EXISTS public.tour_room_selections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_stop_id UUID NOT NULL REFERENCES public.tour_stops(id) ON DELETE CASCADE,
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  bed_id UUID REFERENCES public.beds(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  listing_id UUID REFERENCES public.listings(id) ON DELETE SET NULL,
  room_id UUID REFERENCES public.rooms(id) ON DELETE SET NULL,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.conversation_members (
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_read_at TIMESTAMPTZ,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  attachment_path TEXT,
  idempotency_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (conversation_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_messages_conv_created ON public.messages(conversation_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.rental_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  seeker_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  proposed_rent_vnd BIGINT NOT NULL CHECK (proposed_rent_vnd > 0),
  proposed_deposit_vnd BIGINT NOT NULL DEFAULT 0 CHECK (proposed_deposit_vnd >= 0),
  move_in_date DATE NOT NULL,
  lease_months INTEGER NOT NULL DEFAULT 12 CHECK (lease_months >= 1),
  note TEXT DEFAULT '',
  last_actor_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'SUBMITTED'
    CHECK (status IN ('SUBMITTED', 'COUNTERED', 'ACCEPTED', 'REJECTED', 'WITHDRAWN', 'EXPIRED')),
  idempotency_key TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (seeker_user_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS public.rental_journeys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  room_id UUID REFERENCES public.rooms(id) ON DELETE SET NULL,
  stage TEXT NOT NULL DEFAULT 'DISCOVER',
  is_legal_contract_created BOOLEAN NOT NULL DEFAULT false,
  archived BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.rental_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  target_city TEXT,
  target_budget_vnd BIGINT CHECK (target_budget_vnd IS NULL OR target_budget_vnd > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.rental_group_members (
  group_id UUID NOT NULL REFERENCES public.rental_groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'MEMBER' CHECK (role IN ('LEAD', 'MEMBER')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  PRIMARY KEY (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.group_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.rental_groups(id) ON DELETE CASCADE,
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  vote TEXT NOT NULL CHECK (vote IN ('UP', 'DOWN', 'SHORTLIST')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (group_id, listing_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.expense_splits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.rental_groups(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  total_amount_vnd BIGINT NOT NULL CHECK (total_amount_vnd >= 0),
  split_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- >>>>> END 005_rental_transactions.sql <<<<<

-- >>>>> BEGIN 006_broker_operator.sql <<<<<
-- NESTRA Migration 006: Operator Authorizations, Brokers, Leads & Commissions
-- Non-payable in COMMERCIAL_MODE=DISABLED (no real fund transfers)

CREATE TABLE IF NOT EXISTS public.operator_authorizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  owner_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  operator_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  building_id UUID NOT NULL REFERENCES public.buildings(id) ON DELETE CASCADE,
  authorization_type TEXT NOT NULL CHECK (authorization_type IN ('MASTER_LEASE', 'MANAGED_OPERATION', 'EXCLUSIVE_LISTING')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  sublease_allowed BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('DRAFT', 'ACTIVE', 'EXPIRED', 'REVOKED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CHECK (end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS public.broker_agencies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  owner_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  verified BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.broker_profiles (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  agency_id UUID REFERENCES public.broker_agencies(id) ON DELETE SET NULL,
  license_code TEXT,
  referral_code TEXT NOT NULL UNIQUE,
  verified BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.broker_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  broker_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  listing_id UUID REFERENCES public.listings(id) ON DELETE SET NULL,
  lead_name TEXT NOT NULL,
  lead_phone_masked TEXT NOT NULL,
  protection_expires_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'PROTECTED', 'DISPUTED', 'CONVERTED', 'EXPIRED', 'CLOSED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.referral_attributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  broker_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  seeker_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE RESTRICT,
  dedupe_key TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CHECK (broker_user_id <> seeker_user_id)
);

CREATE TABLE IF NOT EXISTS public.commission_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  policy_code TEXT NOT NULL,
  name TEXT NOT NULL,
  percentage NUMERIC(6,3) NOT NULL DEFAULT 0 CHECK (percentage >= 0 AND percentage <= 100),
  fixed_amount_vnd BIGINT NOT NULL DEFAULT 0 CHECK (fixed_amount_vnd >= 0),
  active BOOLEAN NOT NULL DEFAULT true,
  effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
  effective_to DATE,
  UNIQUE (organization_id, policy_code)
);

CREATE TABLE IF NOT EXISTS public.commission_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  broker_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  attribution_id UUID REFERENCES public.referral_attributions(id) ON DELETE SET NULL,
  policy_id UUID REFERENCES public.commission_policies(id) ON DELETE SET NULL,
  amount_vnd BIGINT NOT NULL CHECK (amount_vnd >= 0),
  status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'APPROVED', 'REVERSED', 'NON_PAYABLE_DEMO')),
  payable_enabled BOOLEAN NOT NULL DEFAULT false,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  dedupe_key TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  -- Prevent broker self-approval at the database constraint level
  CHECK (approved_by IS NULL OR approved_by <> broker_user_id)
);

-- >>>>> END 006_broker_operator.sql <<<<<

-- >>>>> BEGIN 007_living_marketplace.sql <<<<<
-- NESTRA Migration 007: NESTRA Living Marketplace (Services & Products)

CREATE TABLE IF NOT EXISTS public.service_providers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  owner_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  city TEXT NOT NULL,
  description TEXT DEFAULT '',
  is_verified BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('PENDING', 'ACTIVE', 'PAUSED', 'SUSPENDED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.service_catalog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  price_from_vnd BIGINT NOT NULL DEFAULT 0 CHECK (price_from_vnd >= 0),
  price_unit TEXT NOT NULL DEFAULT 'JOB',
  active BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS public.service_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  city TEXT NOT NULL,
  preferred_date DATE,
  address TEXT NOT NULL,
  note TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'QUOTED', 'BOOKED', 'COMPLETED', 'CANCELLED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.service_request_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.service_requests(id) ON DELETE CASCADE,
  service_id UUID REFERENCES public.service_catalog(id) ON DELETE SET NULL,
  label TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1)
);

CREATE TABLE IF NOT EXISTS public.service_quotations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.service_requests(id) ON DELETE CASCADE,
  provider_id UUID NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  quoted_amount_vnd BIGINT NOT NULL CHECK (quoted_amount_vnd >= 0),
  note TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'SENT' CHECK (status IN ('SENT', 'ACCEPTED', 'DECLINED', 'EXPIRED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.service_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID REFERENCES public.service_requests(id) ON DELETE SET NULL,
  quotation_id UUID REFERENCES public.service_quotations(id) ON DELETE SET NULL,
  provider_id UUID NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  customer_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  scheduled_date DATE NOT NULL,
  agreed_amount_vnd BIGINT NOT NULL DEFAULT 0 CHECK (agreed_amount_vnd >= 0),
  payment_status TEXT NOT NULL DEFAULT 'DISABLED_PAY_LATER'
    CHECK (payment_status IN ('DISABLED_PAY_LATER', 'UNPAID', 'PAID_VERIFIED')),
  status TEXT NOT NULL DEFAULT 'CONFIRMED'
    CHECK (status IN ('PENDING', 'CONFIRMED', 'RESCHEDULED', 'COMPLETED', 'CANCELLED')),
  revision INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.service_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL UNIQUE REFERENCES public.service_bookings(id) ON DELETE CASCADE,
  provider_id UUID NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE,
  author_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.product_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name_vi TEXT NOT NULL,
  name_en TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.product_categories(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  price_vnd BIGINT NOT NULL CHECK (price_vnd >= 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  active BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS public.product_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  total_amount_vnd BIGINT NOT NULL CHECK (total_amount_vnd >= 0),
  status TEXT NOT NULL DEFAULT 'PENDING_PAYMENT_DISABLED'
    CHECK (status IN ('PENDING_PAYMENT_DISABLED', 'CONFIRMED', 'FULFILLED', 'CANCELLED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.product_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.product_orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL CHECK (quantity >= 1),
  unit_price_vnd BIGINT NOT NULL CHECK (unit_price_vnd >= 0)
);

-- >>>>> END 007_living_marketplace.sql <<<<<

-- >>>>> BEGIN 008_notifications_realtime.sql <<<<<
-- NESTRA Migration 008: Notifications, Audit Logs, Support, Moderation & Realtime

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  type TEXT NOT NULL DEFAULT 'SYSTEM',
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link_path TEXT,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_unread ON public.notifications(recipient_user_id, is_read, created_at DESC);

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'GENERAL',
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.moderation_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('LISTING', 'USER', 'REVIEW', 'MESSAGE')),
  target_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'REVIEWING', 'RESOLVED', 'DISMISSED')),
  resolved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  actor_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_org_created ON public.audit_logs(organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.integration_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source TEXT NOT NULL,
  event_type TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'RECEIVED' CHECK (status IN ('RECEIVED', 'PROCESSED', 'FAILED', 'IGNORED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.integration_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  provider_key TEXT NOT NULL,
  scope TEXT NOT NULL,
  granted BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (user_id, provider_key, scope)
);

CREATE TABLE IF NOT EXISTS public.mutation_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  idempotency_key TEXT NOT NULL,
  operation TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  result_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (actor_user_id, idempotency_key)
);

-- Configure Supabase Realtime publication selectively (NEVER expose every table globally)
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'messages',
    'appointments',
    'rental_offers',
    'notifications',
    'service_bookings',
    'room_availability'
  ] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
EXCEPTION WHEN undefined_object THEN
  RAISE NOTICE 'supabase_realtime publication not present in this PostgreSQL instance.';
END $$;

-- >>>>> END 008_notifications_realtime.sql <<<<<

-- >>>>> BEGIN 009_storage_policies.sql <<<<<
-- NESTRA Migration 009: Supabase Storage Buckets & RLS Policies
-- Public buckets hold approved public images only (5 MB max).
-- private-documents is strictly private; access requires authenticated ownership + short-lived signed URLs.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('listing-images', 'listing-images', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('property-images', 'property-images', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('provider-images', 'provider-images', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('product-images', 'product-images', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('private-documents', 'private-documents', false, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'application/pdf'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public read only on approved public buckets
DROP POLICY IF EXISTS nestra_public_images_read ON storage.objects;
CREATE POLICY nestra_public_images_read ON storage.objects
  FOR SELECT
  USING (bucket_id IN ('listing-images', 'property-images', 'provider-images', 'product-images', 'avatars'));

-- Authenticated users may upload/update/delete ONLY inside their own folder prefix (<auth.uid()>/...)
DROP POLICY IF EXISTS nestra_public_images_write ON storage.objects;
CREATE POLICY nestra_public_images_write ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('listing-images', 'property-images', 'provider-images', 'product-images', 'avatars')
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS nestra_public_images_update ON storage.objects;
CREATE POLICY nestra_public_images_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id IN ('listing-images', 'property-images', 'provider-images', 'product-images', 'avatars')
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS nestra_public_images_delete ON storage.objects;
CREATE POLICY nestra_public_images_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id IN ('listing-images', 'property-images', 'provider-images', 'product-images', 'avatars')
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Private documents: owner-scoped read/write/delete ONLY (never public!)
DROP POLICY IF EXISTS nestra_private_docs_select ON storage.objects;
CREATE POLICY nestra_private_docs_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'private-documents'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.nestra_is_platform_admin()
    )
  );

DROP POLICY IF EXISTS nestra_private_docs_insert ON storage.objects;
CREATE POLICY nestra_private_docs_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'private-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS nestra_private_docs_delete ON storage.objects;
CREATE POLICY nestra_private_docs_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'private-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- >>>>> END 009_storage_policies.sql <<<<<

-- >>>>> BEGIN 010_payment_foundation.sql <<<<<
-- NESTRA Migration 010: Commercial & payOS Payment Foundation
-- No escrow, no automatic fund splitting, no real payout, PAYMENT_MODE=DISABLED by default.
-- All amounts stored as BIGINT integer VND.

CREATE TABLE IF NOT EXISTS public.commercial_plans (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name_vi TEXT NOT NULL,
  name_en TEXT NOT NULL,
  monthly_price_vnd BIGINT NOT NULL CHECK (monthly_price_vnd >= 0),
  annual_price_vnd BIGINT NOT NULL CHECK (annual_price_vnd >= 0),
  active BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  plan_id TEXT NOT NULL REFERENCES public.commercial_plans(id),
  billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('MONTHLY', 'ANNUAL')),
  status TEXT NOT NULL DEFAULT 'INACTIVE'
    CHECK (status IN ('INACTIVE', 'TRIALING', 'ACTIVE', 'GRACE_PERIOD', 'CANCELLED', 'EXPIRED')),
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.payment_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code BIGINT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  provider TEXT NOT NULL DEFAULT 'PAYOS' CHECK (provider IN ('PAYOS', 'SANDBOX_LOCAL')),
  sku_code TEXT NOT NULL,
  amount_vnd BIGINT NOT NULL CHECK (amount_vnd > 0),
  currency TEXT NOT NULL DEFAULT 'VND' CHECK (currency = 'VND'),
  description TEXT NOT NULL,
  checkout_url TEXT,
  qr_code TEXT,
  provider_payment_link_id TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'PAID_VERIFIED', 'CANCELLED', 'EXPIRED', 'AMOUNT_MISMATCH', 'FAILED')),
  expires_at TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_order_id UUID NOT NULL REFERENCES public.payment_orders(id) ON DELETE RESTRICT,
  order_code BIGINT NOT NULL,
  provider_reference TEXT NOT NULL,
  amount_vnd BIGINT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('CHARGE', 'REFUND')),
  verified_by_webhook BOOLEAN NOT NULL DEFAULT false,
  raw_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (provider_reference, direction)
);

CREATE TABLE IF NOT EXISTS public.payment_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL DEFAULT 'PAYOS',
  event_key TEXT NOT NULL UNIQUE,
  order_code BIGINT,
  signature_valid BOOLEAN NOT NULL,
  is_sample BOOLEAN NOT NULL DEFAULT false,
  processing_status TEXT NOT NULL
    CHECK (processing_status IN ('SAMPLE_VERIFIED', 'PROCESSED', 'DUPLICATE', 'REJECTED_SIGNATURE', 'REJECTED_STATUS', 'AMOUNT_MISMATCH', 'ORDER_EXPIRED', 'ORDER_CANCELLED', 'ORDER_NOT_FOUND')),
  payload_json JSONB NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.payment_reconciliations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_order_id UUID NOT NULL REFERENCES public.payment_orders(id) ON DELETE RESTRICT,
  expected_amount_vnd BIGINT NOT NULL,
  received_amount_vnd BIGINT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('MATCHED', 'MISMATCH', 'MANUAL_REVIEW')),
  note TEXT DEFAULT '',
  reconciled_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.payment_refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_order_id UUID NOT NULL REFERENCES public.payment_orders(id) ON DELETE RESTRICT,
  requested_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  amount_vnd BIGINT NOT NULL CHECK (amount_vnd > 0),
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'REQUESTED' CHECK (status IN ('REQUESTED', 'APPROVED', 'REJECTED', 'COMPLETED_EXTERNAL')),
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CHECK (approved_by IS NULL OR approved_by <> requested_by)
);

CREATE TABLE IF NOT EXISTS public.payment_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_order_id UUID REFERENCES public.payment_orders(id) ON DELETE SET NULL,
  actor_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_payment_orders_user ON public.payment_orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_webhook_order_code ON public.payment_webhook_events(order_code);
CREATE INDEX IF NOT EXISTS idx_payment_audit_order ON public.payment_audit_logs(payment_order_id, created_at DESC);

-- >>>>> END 010_payment_foundation.sql <<<<<

-- >>>>> BEGIN 011_rls_policies.sql <<<<<
-- NESTRA Migration 011: Comprehensive Row Level Security (RLS) Policies
-- Zero public access to private business or personal tables.
-- Never disable RLS to fix API errors.

-- 1. Enable RLS across ALL exposed public tables
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'roles', 'permissions', 'role_permissions', 'profiles', 'access_grants',
    'organizations', 'organization_members', 'workspaces', 'workspace_members',
    'properties', 'buildings', 'floors', 'units', 'rooms', 'beds', 'amenities',
    'property_media', 'room_availability', 'pricing_rules',
    'listings', 'listing_publications', 'listing_distribution_grants',
    'favorites', 'compare_sets', 'saved_searches', 'rental_requests',
    'rental_applications', 'rental_passports', 'passport_consents',
    'appointments', 'tour_plans', 'tour_stops', 'tour_room_selections',
    'conversations', 'conversation_members', 'messages', 'rental_offers', 'rental_journeys',
    'rental_groups', 'rental_group_members', 'group_votes', 'expense_splits',
    'operator_authorizations', 'broker_agencies', 'broker_profiles',
    'broker_leads', 'referral_attributions', 'commission_policies', 'commission_records',
    'service_providers', 'service_catalog', 'service_requests', 'service_request_items',
    'service_quotations', 'service_bookings', 'service_reviews',
    'product_categories', 'products', 'product_orders', 'product_order_items',
    'notifications', 'support_tickets', 'moderation_reports', 'audit_logs',
    'integration_events', 'integration_consents', 'mutation_records',
    'commercial_plans', 'subscriptions', 'payment_orders', 'payment_transactions',
    'payment_webhook_events', 'payment_reconciliations', 'payment_refunds', 'payment_audit_logs'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

-- 2. Public reference catalogs (read-only)
DROP POLICY IF EXISTS roles_public_read ON public.roles;
CREATE POLICY roles_public_read ON public.roles FOR SELECT USING (true);

DROP POLICY IF EXISTS amenities_public_read ON public.amenities;
CREATE POLICY amenities_public_read ON public.amenities FOR SELECT USING (true);

DROP POLICY IF EXISTS product_categories_public_read ON public.product_categories;
CREATE POLICY product_categories_public_read ON public.product_categories FOR SELECT USING (true);

DROP POLICY IF EXISTS commercial_plans_public_read ON public.commercial_plans;
CREATE POLICY commercial_plans_public_read ON public.commercial_plans FOR SELECT USING (active = true OR public.nestra_is_platform_admin());

-- 3. Profiles (strict self read/update; platform admin read)
DROP POLICY IF EXISTS profiles_self_select ON public.profiles;
CREATE POLICY profiles_self_select ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.nestra_is_platform_admin());

DROP POLICY IF EXISTS profiles_self_update ON public.profiles;
CREATE POLICY profiles_self_update ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- 4. Organizations & Workspaces (member-scoped isolation)
DROP POLICY IF EXISTS orgs_member_select ON public.organizations;
CREATE POLICY orgs_member_select ON public.organizations FOR SELECT TO authenticated
  USING (public.nestra_is_org_member(id) OR public.nestra_is_platform_admin());

DROP POLICY IF EXISTS orgs_owner_insert ON public.organizations;
CREATE POLICY orgs_owner_insert ON public.organizations FOR INSERT TO authenticated
  WITH CHECK (owner_user_id = auth.uid());

DROP POLICY IF EXISTS orgs_owner_update ON public.organizations;
CREATE POLICY orgs_owner_update ON public.organizations FOR UPDATE TO authenticated
  USING (owner_user_id = auth.uid() OR public.nestra_is_platform_admin());

DROP POLICY IF EXISTS org_members_select ON public.organization_members;
CREATE POLICY org_members_select ON public.organization_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.nestra_is_org_member(organization_id) OR public.nestra_is_platform_admin());

DROP POLICY IF EXISTS workspaces_member_select ON public.workspaces;
CREATE POLICY workspaces_member_select ON public.workspaces FOR SELECT TO authenticated
  USING (public.nestra_is_workspace_member(id) OR public.nestra_is_org_member(organization_id) OR public.nestra_is_platform_admin());

DROP POLICY IF EXISTS ws_members_select ON public.workspace_members;
CREATE POLICY ws_members_select ON public.workspace_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.nestra_is_workspace_member(workspace_id) OR public.nestra_is_platform_admin());

-- 5. Public Listing Discovery (anon + authenticated can read PUBLISHED only)
DROP POLICY IF EXISTS listings_public_read ON public.listings;
CREATE POLICY listings_public_read ON public.listings FOR SELECT
  USING (
    status = 'PUBLISHED'
    OR (auth.uid() IS NOT NULL AND public.nestra_is_org_member(organization_id))
    OR (auth.uid() IS NOT NULL AND public.nestra_is_platform_admin())
  );

DROP POLICY IF EXISTS listings_org_insert ON public.listings;
CREATE POLICY listings_org_insert ON public.listings FOR INSERT TO authenticated
  WITH CHECK (public.nestra_has_org_role(organization_id, ARRAY['landlord', 'property_owner', 'rental_operator', 'org_admin']));

DROP POLICY IF EXISTS listings_org_update ON public.listings;
CREATE POLICY listings_org_update ON public.listings FOR UPDATE TO authenticated
  USING (public.nestra_has_org_role(organization_id, ARRAY['landlord', 'property_owner', 'rental_operator', 'org_admin']) OR public.nestra_is_platform_admin());

-- 6. Property Inventory (org-isolated; public read only when linked to published listing)
DROP POLICY IF EXISTS properties_org_all ON public.properties;
CREATE POLICY properties_org_all ON public.properties FOR ALL TO authenticated
  USING (public.nestra_is_org_member(organization_id) OR owner_user_id = auth.uid() OR public.nestra_is_platform_admin())
  WITH CHECK (public.nestra_is_org_member(organization_id) OR owner_user_id = auth.uid());

DROP POLICY IF EXISTS buildings_org_all ON public.buildings;
CREATE POLICY buildings_org_all ON public.buildings FOR ALL TO authenticated
  USING (public.nestra_is_org_member(organization_id) OR public.nestra_is_platform_admin())
  WITH CHECK (public.nestra_is_org_member(organization_id));

DROP POLICY IF EXISTS rooms_select ON public.rooms;
CREATE POLICY rooms_select ON public.rooms FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.listings l WHERE l.room_id = rooms.id AND l.status = 'PUBLISHED')
    OR (auth.uid() IS NOT NULL AND public.nestra_is_org_member(organization_id))
    OR (auth.uid() IS NOT NULL AND public.nestra_is_platform_admin())
  );

DROP POLICY IF EXISTS rooms_org_write ON public.rooms;
CREATE POLICY rooms_org_write ON public.rooms FOR ALL TO authenticated
  USING (public.nestra_is_org_member(organization_id))
  WITH CHECK (public.nestra_is_org_member(organization_id));

-- 7. Personal Marketplace Items (strict owner isolation)
DROP POLICY IF EXISTS favorites_self_all ON public.favorites;
CREATE POLICY favorites_self_all ON public.favorites FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS compare_sets_self_all ON public.compare_sets;
CREATE POLICY compare_sets_self_all ON public.compare_sets FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS saved_searches_self_all ON public.saved_searches;
CREATE POLICY saved_searches_self_all ON public.saved_searches FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS rental_requests_self_all ON public.rental_requests;
CREATE POLICY rental_requests_self_all ON public.rental_requests FOR ALL TO authenticated
  USING (user_id = auth.uid() OR public.nestra_is_platform_admin())
  WITH CHECK (user_id = auth.uid());

-- 8. Rental Passports & Consent-gated sharing
DROP POLICY IF EXISTS passports_read_with_consent ON public.rental_passports;
CREATE POLICY passports_read_with_consent ON public.rental_passports FOR SELECT TO authenticated
  USING (
    owner_user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.passport_consents c
      WHERE c.passport_id = rental_passports.id
        AND c.recipient_user_id = auth.uid()
        AND c.revoked_at IS NULL
        AND (c.expires_at IS NULL OR c.expires_at > timezone('utc', now()))
    )
  );

DROP POLICY IF EXISTS passports_self_write ON public.rental_passports;
CREATE POLICY passports_self_write ON public.rental_passports FOR ALL TO authenticated
  USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());

DROP POLICY IF EXISTS passport_consents_scoped ON public.passport_consents;
CREATE POLICY passport_consents_scoped ON public.passport_consents FOR ALL TO authenticated
  USING (owner_user_id = auth.uid() OR recipient_user_id = auth.uid())
  WITH CHECK (owner_user_id = auth.uid());

-- 9. Appointments, Applications, Offers (party-scoped ONLY)
DROP POLICY IF EXISTS appointments_party_select ON public.appointments;
CREATE POLICY appointments_party_select ON public.appointments FOR SELECT TO authenticated
  USING (seeker_user_id = auth.uid() OR public.nestra_is_org_member(organization_id) OR public.nestra_is_platform_admin());

DROP POLICY IF EXISTS rental_applications_party_all ON public.rental_applications;
CREATE POLICY rental_applications_party_all ON public.rental_applications FOR ALL TO authenticated
  USING (applicant_user_id = auth.uid() OR public.nestra_is_org_member(organization_id) OR public.nestra_is_platform_admin())
  WITH CHECK (applicant_user_id = auth.uid() OR public.nestra_is_org_member(organization_id));

DROP POLICY IF EXISTS rental_offers_party_select ON public.rental_offers;
CREATE POLICY rental_offers_party_select ON public.rental_offers FOR SELECT TO authenticated
  USING (seeker_user_id = auth.uid() OR public.nestra_is_org_member(organization_id) OR public.nestra_is_platform_admin());

-- 10. Conversations & Messages (strict conversation membership ONLY)
DROP POLICY IF EXISTS conversations_member_select ON public.conversations;
CREATE POLICY conversations_member_select ON public.conversations FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.conversation_members cm WHERE cm.conversation_id = conversations.id AND cm.user_id = auth.uid())
  );

DROP POLICY IF EXISTS conv_members_select ON public.conversation_members;
CREATE POLICY conv_members_select ON public.conversation_members FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.conversation_members cm WHERE cm.conversation_id = conversation_members.conversation_id AND cm.user_id = auth.uid())
  );

DROP POLICY IF EXISTS messages_member_select ON public.messages;
CREATE POLICY messages_member_select ON public.messages FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.conversation_members cm WHERE cm.conversation_id = messages.conversation_id AND cm.user_id = auth.uid())
  );

DROP POLICY IF EXISTS messages_member_insert ON public.messages;
CREATE POLICY messages_member_insert ON public.messages FOR INSERT TO authenticated
  WITH CHECK (
    sender_user_id = auth.uid()
    AND EXISTS (SELECT 1 FROM public.conversation_members cm WHERE cm.conversation_id = messages.conversation_id AND cm.user_id = auth.uid())
  );

-- 11. Commissions & Broker Leads (prevent cross-broker/org leakage)
DROP POLICY IF EXISTS broker_leads_scoped ON public.broker_leads;
CREATE POLICY broker_leads_scoped ON public.broker_leads FOR ALL TO authenticated
  USING (broker_user_id = auth.uid() OR public.nestra_is_org_member(organization_id) OR public.nestra_is_platform_admin())
  WITH CHECK (broker_user_id = auth.uid() OR public.nestra_is_org_member(organization_id));

DROP POLICY IF EXISTS commission_records_select ON public.commission_records;
CREATE POLICY commission_records_select ON public.commission_records FOR SELECT TO authenticated
  USING (broker_user_id = auth.uid() OR public.nestra_is_org_member(organization_id) OR public.nestra_is_platform_admin());

-- 12. Living Marketplace (public providers/services/products; private requests/bookings)
DROP POLICY IF EXISTS service_providers_public_read ON public.service_providers;
CREATE POLICY service_providers_public_read ON public.service_providers FOR SELECT
  USING (status = 'ACTIVE' OR (auth.uid() IS NOT NULL AND public.nestra_is_org_member(organization_id)));

DROP POLICY IF EXISTS service_catalog_public_read ON public.service_catalog;
CREATE POLICY service_catalog_public_read ON public.service_catalog FOR SELECT
  USING (active = true OR (auth.uid() IS NOT NULL AND public.nestra_is_org_member(organization_id)));

DROP POLICY IF EXISTS products_public_read ON public.products;
CREATE POLICY products_public_read ON public.products FOR SELECT
  USING (active = true OR (auth.uid() IS NOT NULL AND public.nestra_is_org_member(organization_id)));

DROP POLICY IF EXISTS service_requests_scoped ON public.service_requests;
CREATE POLICY service_requests_scoped ON public.service_requests FOR ALL TO authenticated
  USING (requester_user_id = auth.uid() OR public.nestra_is_platform_admin())
  WITH CHECK (requester_user_id = auth.uid());

DROP POLICY IF EXISTS service_bookings_scoped ON public.service_bookings;
CREATE POLICY service_bookings_scoped ON public.service_bookings FOR SELECT TO authenticated
  USING (customer_user_id = auth.uid() OR public.nestra_is_org_member(organization_id) OR public.nestra_is_platform_admin());

-- 13. Notifications & Support (strict self isolation)
DROP POLICY IF EXISTS notifications_self_all ON public.notifications;
CREATE POLICY notifications_self_all ON public.notifications FOR ALL TO authenticated
  USING (recipient_user_id = auth.uid()) WITH CHECK (recipient_user_id = auth.uid());

DROP POLICY IF EXISTS support_tickets_self_all ON public.support_tickets;
CREATE POLICY support_tickets_self_all ON public.support_tickets FOR ALL TO authenticated
  USING (user_id = auth.uid() OR public.nestra_is_platform_admin())
  WITH CHECK (user_id = auth.uid());

-- 14. Payments (STRICTLY read-only for owner/admin; ALL mutations go through server service role!)
DROP POLICY IF EXISTS payment_orders_read_only ON public.payment_orders;
CREATE POLICY payment_orders_read_only ON public.payment_orders FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.nestra_is_platform_admin());

DROP POLICY IF EXISTS payment_tx_read_only ON public.payment_transactions;
CREATE POLICY payment_tx_read_only ON public.payment_transactions FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.payment_orders o
      WHERE o.id = payment_transactions.payment_order_id
        AND (o.user_id = auth.uid() OR public.nestra_is_platform_admin())
    )
  );

DROP POLICY IF EXISTS payment_webhook_admin_read ON public.payment_webhook_events;
CREATE POLICY payment_webhook_admin_read ON public.payment_webhook_events FOR SELECT TO authenticated
  USING (public.nestra_is_platform_admin());

DROP POLICY IF EXISTS payment_reconciliations_admin_read ON public.payment_reconciliations;
CREATE POLICY payment_reconciliations_admin_read ON public.payment_reconciliations FOR SELECT TO authenticated
  USING (public.nestra_is_platform_admin());

DROP POLICY IF EXISTS payment_refunds_scoped_read ON public.payment_refunds;
CREATE POLICY payment_refunds_scoped_read ON public.payment_refunds FOR SELECT TO authenticated
  USING (requested_by = auth.uid() OR public.nestra_is_platform_admin());

DROP POLICY IF EXISTS payment_audit_logs_scoped_read ON public.payment_audit_logs;
CREATE POLICY payment_audit_logs_scoped_read ON public.payment_audit_logs FOR SELECT TO authenticated
  USING (
    public.nestra_is_platform_admin()
    OR (
      payment_order_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.payment_orders o
        WHERE o.id = payment_audit_logs.payment_order_id AND o.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS audit_logs_scoped_read ON public.audit_logs;
CREATE POLICY audit_logs_scoped_read ON public.audit_logs FOR SELECT TO authenticated
  USING (
    public.nestra_is_platform_admin()
    OR (organization_id IS NOT NULL AND public.nestra_is_org_member(organization_id))
  );

-- >>>>> END 011_rls_policies.sql <<<<<

-- >>>>> BEGIN 012_database_functions.sql <<<<<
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

-- >>>>> END 012_database_functions.sql <<<<<

-- >>>>> BEGIN 014_payment_security_p0.sql <<<<<
-- NESTRA Migration 014: P0 Payment Webhook Security & Atomic Processing RPC
-- Additive, idempotent migration (NO DROP TABLE, NO TRUNCATE).
-- Fixes:
-- 1) Invalid signatures are logged in payment_webhook_security_logs (NEVER squatting event_key in payment_webhook_events).
-- 2) Atomic PostgreSQL transaction RPC locks payment_orders FOR UPDATE and prevents overwriting PAID_VERIFIED.
-- 3) Event reservation in payment_webhook_events happens INSIDE the transaction so DB errors roll back cleanly.
-- 4) Only service_role may execute nestra_process_payos_webhook.

-- 1. Dedicated security log table for invalid/malformed webhook deliveries
CREATE TABLE IF NOT EXISTS public.payment_webhook_security_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL DEFAULT 'PAYOS',
  order_code BIGINT,
  reason TEXT NOT NULL CHECK (reason IN ('INVALID_SIGNATURE', 'MALFORMED_PAYLOAD', 'REPLAY_SUSPECTED')),
  signature_prefix TEXT,
  source_hint TEXT,
  minimized_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  received_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_payment_webhook_sec_order_code
  ON public.payment_webhook_security_logs(order_code, received_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_webhook_sec_reason
  ON public.payment_webhook_security_logs(reason, received_at DESC);

ALTER TABLE public.payment_webhook_security_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS payment_webhook_sec_admin_read ON public.payment_webhook_security_logs;
CREATE POLICY payment_webhook_sec_admin_read
  ON public.payment_webhook_security_logs
  FOR SELECT TO authenticated
  USING (public.nestra_is_platform_admin());

-- Ensure NO client-side write policies exist on payment_webhook_security_logs
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.payment_webhook_security_logs FROM PUBLIC, anon, authenticated;

-- 2. Atomic payOS webhook processing RPC (called ONLY by Vercel server via service_role AFTER HMAC verification)
CREATE OR REPLACE FUNCTION public.nestra_process_payos_webhook(
  p_event_key TEXT,
  p_order_code BIGINT,
  p_reference TEXT,
  p_received_amount_vnd BIGINT,
  p_currency TEXT,
  p_envelope_code TEXT,
  p_data_code TEXT,
  p_success BOOLEAN,
  p_minimized_payload JSONB,
  p_now TIMESTAMPTZ DEFAULT timezone('utc', now())
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.payment_orders%ROWTYPE;
  v_existing_event public.payment_webhook_events%ROWTYPE;
  v_norm_currency TEXT := upper(coalesce(trim(p_currency), 'VND'));
  v_norm_env_code TEXT := coalesce(nullif(trim(p_envelope_code), ''), '00');
  v_norm_data_code TEXT := coalesce(nullif(trim(p_data_code), ''), '00');
  v_ref TEXT := coalesce(nullif(trim(p_reference), ''), p_event_key);
  v_status TEXT;
  v_http_status INTEGER;
  v_recon_status TEXT := NULL;
  v_next_order_status TEXT := NULL;
  v_message TEXT;
  v_duplicate BOOLEAN := false;
BEGIN
  IF coalesce(trim(p_event_key), '') = '' THEN
    RAISE EXCEPTION 'event_key is required';
  END IF;

  -- Check if this verified event was already committed (fast idempotency path)
  SELECT * INTO v_existing_event
  FROM public.payment_webhook_events
  WHERE event_key = p_event_key;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'httpStatus', 200,
      'processingStatus', 'DUPLICATE',
      'duplicate', true,
      'message', 'Duplicate webhook delivery acknowledged idempotently.'
    );
  END IF;

  -- Lock order row to prevent concurrent race conditions
  SELECT * INTO v_order
  FROM public.payment_orders
  WHERE order_code = p_order_code
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.payment_webhook_events (
      provider, event_key, order_code, signature_valid, is_sample, processing_status, payload_json
    ) VALUES (
      'PAYOS', p_event_key, p_order_code, true, false, 'ORDER_NOT_FOUND', coalesce(p_minimized_payload, '{}'::jsonb)
    )
    ON CONFLICT (event_key) DO NOTHING;

    RETURN jsonb_build_object(
      'httpStatus', 404,
      'processingStatus', 'ORDER_NOT_FOUND',
      'duplicate', false,
      'message', format('Order %s not found.', p_order_code)
    );
  END IF;

  -- NEVER let an older, failed, or duplicate webhook overwrite PAID_VERIFIED!
  IF v_order.status = 'PAID_VERIFIED' THEN
    INSERT INTO public.payment_webhook_events (
      provider, event_key, order_code, signature_valid, is_sample, processing_status, payload_json
    ) VALUES (
      'PAYOS', p_event_key, p_order_code, true, false, 'DUPLICATE', coalesce(p_minimized_payload, '{}'::jsonb)
    )
    ON CONFLICT (event_key) DO NOTHING;

    INSERT INTO public.payment_audit_logs (
      payment_order_id, actor_user_id, action, summary, metadata_json
    ) VALUES (
      v_order.id, NULL, 'WEBHOOK_DUPLICATE_PAID_PROTECTED',
      'Order already PAID_VERIFIED; webhook ignored without downgrading status.',
      jsonb_build_object('event_key', p_event_key, 'reference', v_ref)
    );

    RETURN jsonb_build_object(
      'httpStatus', 200,
      'processingStatus', 'DUPLICATE',
      'duplicate', true,
      'nextOrderStatus', 'PAID_VERIFIED',
      'message', 'Order already marked PAID_VERIFIED.'
    );
  END IF;

  -- Evaluate provider status code
  IF p_success IS FALSE OR v_norm_env_code <> '00' OR v_norm_data_code <> '00' THEN
    v_http_status := 422;
    v_status := 'REJECTED_STATUS';
    v_recon_status := 'MANUAL_REVIEW';
    v_next_order_status := 'FAILED';
    v_message := format('Payment status not successful (code=%s, dataCode=%s).', v_norm_env_code, v_norm_data_code);

  -- Evaluate exact integer VND amount and currency match
  ELSIF p_received_amount_vnd IS NULL OR p_received_amount_vnd <> v_order.amount_vnd OR v_norm_currency <> 'VND' THEN
    v_http_status := 409;
    v_status := 'AMOUNT_MISMATCH';
    v_recon_status := 'MISMATCH';
    v_next_order_status := 'AMOUNT_MISMATCH';
    v_message := format('Amount/currency mismatch: expected %s VND, got %s %s.', v_order.amount_vnd, coalesce(p_received_amount_vnd::text, 'null'), v_norm_currency);

  -- Protect cancelled orders from auto-activation
  ELSIF v_order.status = 'CANCELLED' THEN
    v_http_status := 409;
    v_status := 'ORDER_CANCELLED';
    v_recon_status := 'MANUAL_REVIEW';
    v_next_order_status := NULL;
    v_message := 'Payment arrived for a cancelled order — flagged for manual reconciliation.';

  -- Protect expired orders from auto-activation
  ELSIF v_order.status = 'EXPIRED' OR (v_order.expires_at IS NOT NULL AND v_order.expires_at < p_now) THEN
    v_http_status := 409;
    v_status := 'ORDER_EXPIRED';
    v_recon_status := 'MANUAL_REVIEW';
    v_next_order_status := 'EXPIRED';
    v_message := 'Payment arrived after order expiration — flagged for manual reconciliation.';

  -- Verified success!
  ELSE
    v_http_status := 200;
    v_status := 'PROCESSED';
    v_recon_status := 'MATCHED';
    v_next_order_status := 'PAID_VERIFIED';
    v_message := 'Webhook verified and reconciled atomically.';
  END IF;

  -- Reserve event_key atomically inside the SAME transaction as all mutations
  INSERT INTO public.payment_webhook_events (
    provider, event_key, order_code, signature_valid, is_sample, processing_status, payload_json
  ) VALUES (
    'PAYOS', p_event_key, p_order_code, true, false, v_status, coalesce(p_minimized_payload, '{}'::jsonb)
  );

  IF v_next_order_status IS NOT NULL THEN
    UPDATE public.payment_orders
    SET
      status = v_next_order_status,
      paid_at = CASE WHEN v_next_order_status = 'PAID_VERIFIED' THEN p_now ELSE paid_at END,
      updated_at = p_now
    WHERE id = v_order.id
      AND status <> 'PAID_VERIFIED';
  END IF;

  IF v_recon_status IS NOT NULL THEN
    INSERT INTO public.payment_reconciliations (
      payment_order_id, expected_amount_vnd, received_amount_vnd, status, note, reconciled_at
    ) VALUES (
      v_order.id, v_order.amount_vnd, coalesce(p_received_amount_vnd, 0), v_recon_status, v_message, p_now
    );
  END IF;

  IF v_next_order_status = 'PAID_VERIFIED' THEN
    INSERT INTO public.payment_transactions (
      payment_order_id, order_code, provider_reference, amount_vnd, direction, verified_by_webhook, raw_code
    ) VALUES (
      v_order.id, p_order_code, v_ref, v_order.amount_vnd, 'CHARGE', true, v_norm_env_code
    )
    ON CONFLICT (provider_reference, direction) DO NOTHING;
  END IF;

  INSERT INTO public.payment_audit_logs (
    payment_order_id, actor_user_id, action, summary, metadata_json
  ) VALUES (
    v_order.id, NULL, 'WEBHOOK_' || v_status, v_message,
    jsonb_build_object('event_key', p_event_key, 'reference', v_ref, 'reconciliation_status', v_recon_status)
  );

  RETURN jsonb_build_object(
    'httpStatus', v_http_status,
    'processingStatus', v_status,
    'duplicate', v_duplicate,
    'reconciliationStatus', v_recon_status,
    'nextOrderStatus', v_next_order_status,
    'message', v_message
  );

EXCEPTION
  WHEN unique_violation THEN
    -- Concurrent duplicate event delivery hit event_key UNIQUE constraint safely
    RETURN jsonb_build_object(
      'httpStatus', 200,
      'processingStatus', 'DUPLICATE',
      'duplicate', true,
      'message', 'Concurrent duplicate webhook delivery acknowledged idempotently.'
    );
END;
$$;

-- Strict least-privilege RPC grants: ONLY service_role may execute
REVOKE ALL ON FUNCTION public.nestra_process_payos_webhook(
  TEXT, BIGINT, TEXT, BIGINT, TEXT, TEXT, TEXT, BOOLEAN, JSONB, TIMESTAMPTZ
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.nestra_process_payos_webhook(
  TEXT, BIGINT, TEXT, BIGINT, TEXT, TEXT, TEXT, BOOLEAN, JSONB, TIMESTAMPTZ
) TO service_role;

-- Harden direct write privileges on payment ledger tables from anon/authenticated
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.payment_orders FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.payment_transactions FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.payment_webhook_events FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.payment_reconciliations FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.payment_audit_logs FROM PUBLIC, anon, authenticated;

-- >>>>> END 014_payment_security_p0.sql <<<<<

-- >>>>> BEGIN 015_payment_webhook_strict_p0.sql <<<<<
-- NESTRA Migration 015: Mega 18 Strict Payment Webhook Reconciliation
-- Additive, idempotent update to nestra_process_payos_webhook.
-- NO DROP TABLE, NO TRUNCATE TABLE.
-- Fixes:
-- 1) Stops defaulting missing p_envelope_code, p_data_code, or p_currency to '00'/'VND'.
-- 2) Reserves registration sample order_code = 123 so it can never mutate real orders.
-- 3) Rejects non-positive payment amounts explicitly.
-- 4) Requires explicit signed transaction status p_data_code = '00' before marking PAID_VERIFIED.

CREATE OR REPLACE FUNCTION public.nestra_process_payos_webhook(
  p_event_key TEXT,
  p_order_code BIGINT,
  p_reference TEXT,
  p_received_amount_vnd BIGINT,
  p_currency TEXT,
  p_envelope_code TEXT,
  p_data_code TEXT,
  p_success BOOLEAN,
  p_minimized_payload JSONB,
  p_now TIMESTAMPTZ DEFAULT timezone('utc', now())
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.payment_orders%ROWTYPE;
  v_existing_event public.payment_webhook_events%ROWTYPE;
  v_norm_currency TEXT := upper(coalesce(trim(p_currency), ''));
  v_norm_env_code TEXT := coalesce(trim(p_envelope_code), '');
  v_norm_data_code TEXT := coalesce(trim(p_data_code), '');
  v_ref TEXT := coalesce(nullif(trim(p_reference), ''), p_event_key);
  v_status TEXT;
  v_http_status INTEGER;
  v_recon_status TEXT := NULL;
  v_next_order_status TEXT := NULL;
  v_message TEXT;
  v_duplicate BOOLEAN := false;
BEGIN
  IF coalesce(trim(p_event_key), '') = '' THEN
    RAISE EXCEPTION 'event_key is required';
  END IF;

  -- Never allow reserved registration sample orderCode to mutate real orders
  IF p_order_code IS NULL OR p_order_code <= 0 OR p_order_code = 123 THEN
    RETURN jsonb_build_object(
      'httpStatus', 422,
      'processingStatus', 'REJECTED_STATUS',
      'duplicate', false,
      'reconciliationStatus', 'MANUAL_REVIEW',
      'message', 'Invalid or reserved sample order_code rejected.'
    );
  END IF;

  -- Fast idempotency path for already committed events
  SELECT * INTO v_existing_event
  FROM public.payment_webhook_events
  WHERE event_key = p_event_key;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'httpStatus', 200,
      'processingStatus', 'DUPLICATE',
      'duplicate', true,
      'message', 'Duplicate webhook delivery acknowledged idempotently.'
    );
  END IF;

  -- Lock order row to prevent concurrent race conditions
  SELECT * INTO v_order
  FROM public.payment_orders
  WHERE order_code = p_order_code
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.payment_webhook_events (
      provider, event_key, order_code, signature_valid, is_sample, processing_status, payload_json
    ) VALUES (
      'PAYOS', p_event_key, p_order_code, true, false, 'ORDER_NOT_FOUND', coalesce(p_minimized_payload, '{}'::jsonb)
    )
    ON CONFLICT (event_key) DO NOTHING;

    RETURN jsonb_build_object(
      'httpStatus', 404,
      'processingStatus', 'ORDER_NOT_FOUND',
      'duplicate', false,
      'message', format('Order %s not found.', p_order_code)
    );
  END IF;

  -- Protect PAID_VERIFIED from downgrade or replay
  IF v_order.status = 'PAID_VERIFIED' THEN
    INSERT INTO public.payment_webhook_events (
      provider, event_key, order_code, signature_valid, is_sample, processing_status, payload_json
    ) VALUES (
      'PAYOS', p_event_key, p_order_code, true, false, 'DUPLICATE', coalesce(p_minimized_payload, '{}'::jsonb)
    )
    ON CONFLICT (event_key) DO NOTHING;

    INSERT INTO public.payment_audit_logs (
      payment_order_id, actor_user_id, action, summary, metadata_json
    ) VALUES (
      v_order.id, NULL, 'WEBHOOK_DUPLICATE_PAID_PROTECTED',
      'Order already PAID_VERIFIED; webhook ignored without downgrading status.',
      jsonb_build_object('event_key', p_event_key, 'reference', v_ref)
    );

    RETURN jsonb_build_object(
      'httpStatus', 200,
      'processingStatus', 'DUPLICATE',
      'duplicate', true,
      'nextOrderStatus', 'PAID_VERIFIED',
      'message', 'Order already marked PAID_VERIFIED.'
    );
  END IF;

  -- Strictly require explicit signed data.code = '00' and reject unsigned failure signals
  IF v_norm_data_code <> '00' OR p_success IS FALSE OR (v_norm_env_code <> '' AND v_norm_env_code <> '00') THEN
    v_http_status := 422;
    v_status := 'REJECTED_STATUS';
    v_recon_status := 'MANUAL_REVIEW';
    v_next_order_status := 'FAILED';
    v_message := format('Payment status not explicitly successful (dataCode=%s).', coalesce(nullif(v_norm_data_code, ''), 'MISSING'));

  -- Require exact positive integer VND amount and explicit currency
  ELSIF p_received_amount_vnd IS NULL OR p_received_amount_vnd <= 0 OR p_received_amount_vnd <> v_order.amount_vnd OR v_norm_currency <> 'VND' THEN
    v_http_status := 409;
    v_status := 'AMOUNT_MISMATCH';
    v_recon_status := 'MISMATCH';
    v_next_order_status := 'AMOUNT_MISMATCH';
    v_message := format('Amount/currency mismatch: expected %s VND, got %s %s.', v_order.amount_vnd, coalesce(p_received_amount_vnd::text, 'null'), coalesce(nullif(v_norm_currency, ''), 'MISSING'));

  ELSIF v_order.status = 'CANCELLED' THEN
    v_http_status := 409;
    v_status := 'ORDER_CANCELLED';
    v_recon_status := 'MANUAL_REVIEW';
    v_next_order_status := NULL;
    v_message := 'Payment arrived for a cancelled order — flagged for manual reconciliation.';

  ELSIF v_order.status = 'EXPIRED' OR (v_order.expires_at IS NOT NULL AND v_order.expires_at < p_now) THEN
    v_http_status := 409;
    v_status := 'ORDER_EXPIRED';
    v_recon_status := 'MANUAL_REVIEW';
    v_next_order_status := 'EXPIRED';
    v_message := 'Payment arrived after order expiration — flagged for manual reconciliation.';

  ELSE
    v_http_status := 200;
    v_status := 'PROCESSED';
    v_recon_status := 'MATCHED';
    v_next_order_status := 'PAID_VERIFIED';
    v_message := 'Webhook verified and reconciled atomically.';
  END IF;

  INSERT INTO public.payment_webhook_events (
    provider, event_key, order_code, signature_valid, is_sample, processing_status, payload_json
  ) VALUES (
    'PAYOS', p_event_key, p_order_code, true, false, v_status, coalesce(p_minimized_payload, '{}'::jsonb)
  );

  IF v_next_order_status IS NOT NULL THEN
    UPDATE public.payment_orders
    SET
      status = v_next_order_status,
      paid_at = CASE WHEN v_next_order_status = 'PAID_VERIFIED' THEN p_now ELSE paid_at END,
      updated_at = p_now
    WHERE id = v_order.id
      AND status <> 'PAID_VERIFIED';
  END IF;

  IF v_recon_status IS NOT NULL THEN
    INSERT INTO public.payment_reconciliations (
      payment_order_id, expected_amount_vnd, received_amount_vnd, status, note, reconciled_at
    ) VALUES (
      v_order.id, v_order.amount_vnd, coalesce(p_received_amount_vnd, 0), v_recon_status, v_message, p_now
    );
  END IF;

  IF v_next_order_status = 'PAID_VERIFIED' THEN
    INSERT INTO public.payment_transactions (
      payment_order_id, order_code, provider_reference, amount_vnd, direction, verified_by_webhook, raw_code
    ) VALUES (
      v_order.id, p_order_code, v_ref, v_order.amount_vnd, 'CHARGE', true, v_norm_data_code
    )
    ON CONFLICT (provider_reference, direction) DO NOTHING;
  END IF;

  INSERT INTO public.payment_audit_logs (
    payment_order_id, actor_user_id, action, summary, metadata_json
  ) VALUES (
    v_order.id, NULL, 'WEBHOOK_' || v_status, v_message,
    jsonb_build_object('event_key', p_event_key, 'reference', v_ref, 'reconciliation_status', v_recon_status)
  );

  RETURN jsonb_build_object(
    'httpStatus', v_http_status,
    'processingStatus', v_status,
    'duplicate', v_duplicate,
    'reconciliationStatus', v_recon_status,
    'nextOrderStatus', v_next_order_status,
    'message', v_message
  );

EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object(
      'httpStatus', 200,
      'processingStatus', 'DUPLICATE',
      'duplicate', true,
      'message', 'Concurrent duplicate webhook delivery acknowledged idempotently.'
    );
END;
$$;

REVOKE ALL ON FUNCTION public.nestra_process_payos_webhook(
  TEXT, BIGINT, TEXT, BIGINT, TEXT, TEXT, TEXT, BOOLEAN, JSONB, TIMESTAMPTZ
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.nestra_process_payos_webhook(
  TEXT, BIGINT, TEXT, BIGINT, TEXT, TEXT, TEXT, BOOLEAN, JSONB, TIMESTAMPTZ
) TO service_role;
-- >>>>> END 015_payment_webhook_strict_p0.sql <<<<<
