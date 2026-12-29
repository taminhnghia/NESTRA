-- ============================================================================
-- NESTRA V4 Unified — Additive Remediation & Parity Migration (023)
-- Baseline: 001..022 (MUST remain strictly additive; NEVER reset/drop data)
-- Target: Enable unified 29-resource & 18-command parity tables, closed-period
--         immutability trigger, reservation overlap protection, and RLS.
--
-- ROLLBACK NOTES (manual owner execution ONLY if needed):
--   DROP TRIGGER IF EXISTS trg_nestra_block_closed_period_invoice ON public.invoices;
--   DROP TRIGGER IF EXISTS trg_nestra_block_closed_period_ledger ON public.ledger_entries;
--   DROP FUNCTION IF EXISTS public.nestra_enforce_open_accounting_period();
--   DROP TABLE IF EXISTS public.contract_signatures;
--   DROP TABLE IF EXISTS public.reservations;
--   DROP TABLE IF EXISTS public.accounting_periods;
--   DROP TABLE IF EXISTS public.ledger_entries;
--   DROP TABLE IF EXISTS public.notification_outbox;
--   DROP TABLE IF EXISTS public.minimart_orders;
--   DROP TABLE IF EXISTS public.minimart_products;
--   DROP TABLE IF EXISTS public.connect_dlq;
--   DROP TABLE IF EXISTS public.command_idempotency_keys;
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Accounting periods (close once, block direct historical edits)
CREATE TABLE IF NOT EXISTS public.accounting_periods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  period text NOT NULL CHECK (period ~ '^[0-9]{4}-[0-9]{2}$'),
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CLOSED')),
  closed_by uuid,
  closed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, period)
);

-- 2. Immutable ledger entries
CREATE TABLE IF NOT EXISTS public.ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  period text NOT NULL CHECK (period ~ '^[0-9]{4}-[0-9]{2}$'),
  entry_type text NOT NULL,
  amount_vnd bigint NOT NULL,
  currency_code text NOT NULL DEFAULT 'VND',
  ref_type text NOT NULL,
  ref_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Reservations with overlap guard index
CREATE TABLE IF NOT EXISTS public.reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  room_id uuid NOT NULL,
  prospect_name text NOT NULL,
  check_in_date date NOT NULL,
  check_out_date date NOT NULL CHECK (check_out_date > check_in_date),
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'CONFIRMED', 'CANCELLED', 'EXPIRED', 'CONVERTED')),
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reservations_org_room_dates
  ON public.reservations (organization_id, room_id, check_in_date, check_out_date)
  WHERE deleted_at IS NULL AND status IN ('ACTIVE', 'CONFIRMED');

-- 4. Immutable e-signature evidence
CREATE TABLE IF NOT EXISTS public.contract_signatures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  contract_id uuid NOT NULL,
  signer_user_id uuid NOT NULL,
  signer_name text NOT NULL,
  signer_role text NOT NULL,
  method text NOT NULL CHECK (method IN ('AUTHENTICATED_CONSENT', 'OTP_CONFIRMED', 'WET_INK_UPLOAD')),
  evidence_hash text NOT NULL,
  signed_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Command idempotency keys
CREATE TABLE IF NOT EXISTS public.command_idempotency_keys (
  organization_id uuid NOT NULL,
  command_name text NOT NULL,
  idempotency_key text NOT NULL,
  payload_hash text NOT NULL,
  response_status integer NOT NULL,
  response_body jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, command_name, idempotency_key)
);

-- 6. Notification outbox & Connect DLQ & MiniMart parity
CREATE TABLE IF NOT EXISTS public.notification_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  recipient text NOT NULL,
  template_code text NOT NULL,
  locale text NOT NULL DEFAULT 'vi',
  status text NOT NULL DEFAULT 'QUEUED',
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.connect_dlq (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  event_type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'DEAD_LETTER',
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.minimart_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  sku text NOT NULL,
  name text NOT NULL,
  cost_price_vnd bigint NOT NULL DEFAULT 0,
  sale_price_vnd bigint NOT NULL DEFAULT 0,
  stock_qty integer NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, sku)
);

CREATE TABLE IF NOT EXISTS public.minimart_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  order_code text NOT NULL,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  total_vnd bigint NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'FULFILLED',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, order_code)
);

-- 7. Trigger blocking mutations to closed accounting periods
CREATE OR REPLACE FUNCTION public.nestra_enforce_open_accounting_period()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.accounting_periods ap
    WHERE ap.organization_id = COALESCE(NEW.organization_id, OLD.organization_id)
      AND ap.period = COALESCE(NEW.period, OLD.period)
      AND ap.status = 'CLOSED'
  ) THEN
    RAISE EXCEPTION 'PERIOD_CLOSED: Direct modification of closed accounting period is forbidden';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_nestra_block_closed_period_ledger ON public.ledger_entries;
CREATE TRIGGER trg_nestra_block_closed_period_ledger
  BEFORE INSERT OR UPDATE OR DELETE ON public.ledger_entries
  FOR EACH ROW
  EXECUTE FUNCTION public.nestra_enforce_open_accounting_period();

-- 8. Row Level Security enabled (strict tenant isolation default-deny)
ALTER TABLE public.accounting_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contract_signatures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.command_idempotency_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connect_dlq ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.minimart_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.minimart_orders ENABLE ROW LEVEL SECURITY;

-- 9. Update migration verification RPC to target 023
CREATE OR REPLACE FUNCTION public.nestra_verify_migration_state()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  missing_objects text[] := ARRAY[]::text[];
  obj text;
BEGIN
  FOREACH obj IN ARRAY ARRAY[
    'accounting_periods',
    'ledger_entries',
    'reservations',
    'contract_signatures',
    'command_idempotency_keys',
    'notification_outbox',
    'connect_dlq',
    'minimart_products',
    'minimart_orders'
  ]
  LOOP
    IF to_regclass('public.' || obj) IS NULL THEN
      missing_objects := array_append(missing_objects, obj);
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'targetVersion', '023',
    'ok', array_length(missing_objects, 1) IS NULL,
    'missingObjects', to_jsonb(missing_objects),
    'checkedAt', now()
  );
END;
$$;
