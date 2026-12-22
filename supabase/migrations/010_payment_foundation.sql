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
