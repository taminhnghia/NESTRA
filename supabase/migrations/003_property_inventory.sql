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
