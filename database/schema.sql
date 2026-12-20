-- NESTRA PostgreSQL Schema (Production-Ready Blueprint)
-- Money stored as BIGINT integer VND (no floating point)
-- UUID primary keys, organization isolation, audit timestamps

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Organizations & Users
CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  plan_code TEXT NOT NULL DEFAULT 'FREE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  phone TEXT,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'seeker',
  organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Properties, Buildings & Rooms
CREATE TABLE buildings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  district TEXT NOT NULL,
  address TEXT NOT NULL,
  floors INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  building_id UUID NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  floor INTEGER NOT NULL DEFAULT 1,
  area_sqm NUMERIC(6,2) NOT NULL CHECK (area_sqm > 0),
  base_rent_vnd BIGINT NOT NULL CHECK (base_rent_vnd >= 0),
  deposit_vnd BIGINT NOT NULL DEFAULT 0 CHECK (deposit_vnd >= 0),
  status TEXT NOT NULL DEFAULT 'AVAILABLE'
    CHECK (status IN ('AVAILABLE', 'AVAILABLE_SOON', 'RESERVED', 'OCCUPIED', 'MAINTENANCE', 'INACTIVE')),
  last_confirmed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (building_id, code)
);

-- Marketplace Listings
CREATE TABLE listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID REFERENCES rooms(id) ON DELETE SET NULL,
  organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('phong-tro', 'nha-nguyen-can', 'can-ho', 'o-ghep')),
  price_vnd BIGINT NOT NULL CHECK (price_vnd >= 0),
  deposit_vnd BIGINT NOT NULL DEFAULT 0,
  area_sqm NUMERIC(6,2) NOT NULL,
  city TEXT NOT NULL,
  district TEXT NOT NULL,
  address TEXT NOT NULL,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  has_video_review BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Contracts & Deposits (Deposit separated from rent revenue)
CREATE TABLE contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  tenant_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  monthly_rent_vnd BIGINT NOT NULL CHECK (monthly_rent_vnd >= 0),
  deposit_held_vnd BIGINT NOT NULL DEFAULT 0 CHECK (deposit_held_vnd >= 0),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL CHECK (end_date >= start_date),
  status TEXT NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('DRAFT', 'PENDING_SIGNATURE', 'ACTIVE', 'EXPIRING_SOON', 'TERMINATED', 'EXPIRED'))
);

-- Utility Meter Readings
CREATE TABLE meter_readings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  meter_type TEXT NOT NULL CHECK (meter_type IN ('ELECTRICITY', 'WATER')),
  prev_reading NUMERIC(10,2) NOT NULL CHECK (prev_reading >= 0),
  curr_reading NUMERIC(10,2) NOT NULL CHECK (curr_reading >= prev_reading),
  unit_price_vnd BIGINT NOT NULL CHECK (unit_price_vnd >= 0),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Invoices & Payments
CREATE TABLE invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  contract_id UUID NOT NULL REFERENCES contracts(id) ON DELETE RESTRICT,
  period TEXT NOT NULL, -- YYYY-MM
  total_vnd BIGINT NOT NULL CHECK (total_vnd >= 0),
  paid_vnd BIGINT NOT NULL DEFAULT 0 CHECK (paid_vnd >= 0),
  due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'ISSUED'
    CHECK (status IN ('DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'CANCELLED')),
  UNIQUE (contract_id, period)
);

-- Maintenance Tickets
CREATE TABLE maintenance_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  reporter_id UUID REFERENCES users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'Trung bình',
  status TEXT NOT NULL DEFAULT 'OPEN'
    CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'CANCELLED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Brand Configuration (Super Admin editable)
CREATE TABLE brand_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  brand_name TEXT NOT NULL DEFAULT 'NESTRA',
  tagline_vi TEXT NOT NULL DEFAULT 'Tổ ấm thông minh. Cuộc sống tốt hơn.',
  tagline_en TEXT NOT NULL DEFAULT 'Smarter Homes. Better Living.',
  support_email TEXT NOT NULL DEFAULT 'hotro@nestra.vn',
  hotline TEXT NOT NULL DEFAULT '1900 6868',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable Row Level Security (configure policies per deployment)
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE maintenance_tickets ENABLE ROW LEVEL SECURITY;
