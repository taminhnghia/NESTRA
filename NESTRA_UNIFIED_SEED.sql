-- ============================================================================
-- NESTRA V4 UNIFIED — MULTI-TIER IDEMPOTENT EXPERIENCE DATA SEED
-- Supabase Project: https://drtgwvhwjpqbxyhwxxua.supabase.co
--
-- SAFETY GUARANTEES:
--   * ZERO `auth.users` rows created (never pollutes real Auth!).
--   * Every single seeded row is tagged with `experience_batch_id = 'EXP_MASTER_V4'`.
--   * Safe to re-run (`ON CONFLICT DO NOTHING`).
--   * Can be completely removed using `NESTRA_UNIFIED_CLEANUP.sql`.
--   * All simulated payments are strictly marked `provider_reference LIKE 'SIM-%'`.
--
-- TIER SELECTION (edit `v_tier` below before executing):
--   * 'SMALL'  (DEFAULT — Supabase Free safe, ~2s):
--       20 properties | 200 rooms | 120 listings | 20 owners | 20 brokers
--       160 contracts | 600 invoices | 400 simulated payments | 100 Mini Mart | 6 months
--   * 'MEDIUM' (Higher staging test):
--       150 properties | 1,500 rooms | 750 listings | 75 owners | 75 brokers
--       1,200 contracts | 6,000 invoices | 3,500 simulated payments | 400 Mini Mart | 12 months
--   * 'FULL'   (Exact full-scale target — Supabase Pro/Dedicated recommended):
--       1,000 properties | 10,000 rooms | 5,000 listings | 500 owners | 500 brokers
--       8,000 contracts | 50,000 invoices | 30,000 simulated payments | 2,000 Mini Mart | 24 months
-- ============================================================================

DO $$
DECLARE
  v_tier TEXT := 'SMALL'; -- Change to 'MEDIUM' or 'FULL' as needed
  v_batch TEXT := 'EXP_MASTER_V4';
  v_org_id UUID := '00000000-0000-4000-8000-000000000001'::uuid;

  v_props INT;
  v_rooms INT;
  v_listings INT;
  v_owners INT;
  v_brokers INT;
  v_contracts INT;
  v_invoices INT;
  v_payments INT;
  v_products INT;
  v_months INT;
  v_cities TEXT[] := ARRAY['TP. Hồ Chí Minh','Hà Nội','Đà Nẵng','Cần Thơ','Hải Phòng','Huế'];
  v_wards TEXT[] := ARRAY['Bến Nghé','Thảo Điền','Bình Thạnh','Cầu Giấy','Đống Đa','Hải Châu','Ninh Kiều','Lê Chân'];
BEGIN
  IF v_tier = 'FULL' THEN
    v_props := 1000; v_rooms := 10000; v_listings := 5000; v_owners := 500; v_brokers := 500;
    v_contracts := 8000; v_invoices := 50000; v_payments := 30000; v_products := 2000; v_months := 24;
  ELSIF v_tier = 'MEDIUM' THEN
    v_props := 150; v_rooms := 1500; v_listings := 750; v_owners := 75; v_brokers := 75;
    v_contracts := 1200; v_invoices := 6000; v_payments := 3500; v_products := 400; v_months := 12;
  ELSE
    v_props := 20; v_rooms := 200; v_listings := 120; v_owners := 20; v_brokers := 20;
    v_contracts := 160; v_invoices := 600; v_payments := 400; v_products := 100; v_months := 6;
  END IF;

  -- 1. Dedicated Experience Organization (isolated from real orgs)
  INSERT INTO public.organizations (id, name, slug, org_type, city, experience_batch_id)
  VALUES (v_org_id, 'NESTRA Experience Portfolio (' || v_tier || ')', 'nestra-exp-master-v4', 'property_management', 'TP. Hồ Chí Minh', v_batch)
  ON CONFLICT (id) DO NOTHING;

  -- 2. Domain-only owner & broker profiles (ZERO auth.users rows created!)
  INSERT INTO public.user_profiles (id, email, full_name, phone_masked, experience_batch_id)
  SELECT
    ('00000000-0000-4001-8000-' || lpad(i::text, 12, '0'))::uuid,
    'exp-owner-' || i || '@sandbox.nestra.invalid',
    'Chủ sở hữu Trải nghiệm #' || i,
    '090***' || lpad((i % 1000)::text, 3, '0'),
    v_batch
  FROM generate_series(1, v_owners) AS s(i)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_profiles (id, email, full_name, phone_masked, experience_batch_id)
  SELECT
    ('00000000-0000-4002-8000-' || lpad(i::text, 12, '0'))::uuid,
    'exp-broker-' || i || '@sandbox.nestra.invalid',
    'Môi giới Trải nghiệm #' || i,
    '091***' || lpad((i % 1000)::text, 3, '0'),
    v_batch
  FROM generate_series(1, v_brokers) AS s(i)
  ON CONFLICT (id) DO NOTHING;

  -- 3. Properties (1,000 target in FULL)
  INSERT INTO public.properties (id, organization_id, owner_user_id, name, property_mode, city, ward, street_address, experience_batch_id)
  SELECT
    ('00000000-0000-4003-8000-' || lpad(i::text, 12, '0'))::uuid,
    v_org_id,
    ('00000000-0000-4001-8000-' || lpad((((i - 1) % v_owners) + 1)::text, 12, '0'))::uuid,
    'Tài sản NESTRA #' || i,
    (ARRAY['DIRECT_OWNED','MANAGED','MASTER_LEASE','SUBLEASE'])[(i % 4) + 1],
    v_cities[(i % array_length(v_cities, 1)) + 1],
    v_wards[(i % array_length(v_wards, 1)) + 1],
    i || ' Đường Trải nghiệm',
    v_batch
  FROM generate_series(1, v_props) AS s(i)
  ON CONFLICT (id) DO NOTHING;

  -- 4. Buildings (1:1 per property for clean hierarchy)
  INSERT INTO public.buildings (id, organization_id, property_id, name, slug, city, ward, street_address, lat, lng, location_confirmed, floors_count, experience_batch_id)
  SELECT
    ('00000000-0000-4004-8000-' || lpad(i::text, 12, '0'))::uuid,
    v_org_id,
    ('00000000-0000-4003-8000-' || lpad(i::text, 12, '0'))::uuid,
    'Tòa nhà NESTRA #' || i,
    'nestra-exp-b-' || i,
    v_cities[(i % array_length(v_cities, 1)) + 1],
    v_wards[(i % array_length(v_wards, 1)) + 1],
    i || ' Đường Trải nghiệm',
    10.762622 + ((i % 200) - 100) * 0.0012,
    106.660172 + ((i % 200) - 100) * 0.0012,
    TRUE,
    5,
    v_batch
  FROM generate_series(1, v_props) AS s(i)
  ON CONFLICT (id) DO NOTHING;

  -- 5. Rooms (10,000 target in FULL — 10 rooms/building)
  INSERT INTO public.rooms (id, organization_id, building_id, code, floor_number, room_type, area_m2, max_occupants, base_rent_vnd, deposit_vnd, occupancy_status, experience_batch_id)
  SELECT
    ('00000000-0000-4005-8000-' || lpad(i::text, 12, '0'))::uuid,
    v_org_id,
    ('00000000-0000-4004-8000-' || lpad((((i - 1) % v_props) + 1)::text, 12, '0'))::uuid,
    'P' || lpad((((i - 1) / v_props) + 1)::text, 2, '0') || '-' || lpad((((i - 1) % v_props) + 1)::text, 4, '0'),
    ((i - 1) % 5) + 1,
    (ARRAY['phong-tro','studio','can-ho','duplex'])[(i % 4) + 1],
    (18 + (i % 35))::numeric(6,2),
    1 + (i % 3),
    (2500000 + (i % 45) * 150000)::bigint,
    (2500000 + (i % 45) * 150000)::bigint,
    CASE WHEN i <= v_contracts THEN 'OCCUPIED' ELSE 'AVAILABLE' END,
    v_batch
  FROM generate_series(1, v_rooms) AS s(i)
  ON CONFLICT (id) DO NOTHING;

  -- 6. Listings (5,000 target in FULL)
  INSERT INTO public.listings (id, organization_id, room_id, slug, title, description, is_verified, is_published, location_source, location_confirmed, experience_batch_id)
  SELECT
    ('00000000-0000-4006-8000-' || lpad(i::text, 12, '0'))::uuid,
    v_org_id,
    ('00000000-0000-4005-8000-' || lpad(i::text, 12, '0'))::uuid,
    'nestra-exp-listing-' || i,
    'Phòng đẹp đầy đủ tiện nghi #' || i,
    'Tin trải nghiệm NESTRA V4 Unified (không phải tin giao dịch thật).',
    (i % 2 = 0),
    TRUE,
    'MANUAL_CONFIRMED',
    TRUE,
    v_batch
  FROM generate_series(1, v_listings) AS s(i)
  ON CONFLICT (id) DO NOTHING;

  -- 7. Tenants (domain-only, zero auth.users created)
  INSERT INTO public.tenants (id, organization_id, full_name, email, phone_masked, status, experience_batch_id)
  SELECT
    ('00000000-0000-4007-8000-' || lpad(i::text, 12, '0'))::uuid,
    v_org_id,
    'Cư dân Trải nghiệm #' || i,
    'exp-tenant-' || i || '@sandbox.nestra.invalid',
    '098***' || lpad((i % 1000)::text, 3, '0'),
    'ACTIVE',
    v_batch
  FROM generate_series(1, v_contracts) AS s(i)
  ON CONFLICT (id) DO NOTHING;

  -- 8. Contracts (8,000 target in FULL — unique room_id avoids active overlap)
  INSERT INTO public.contracts (id, organization_id, code, room_id, tenant_id, monthly_rent_vnd, deposit_vnd, start_date, end_date, status, experience_batch_id)
  SELECT
    ('00000000-0000-4008-8000-' || lpad(i::text, 12, '0'))::uuid,
    v_org_id,
    'EXP-HD-' || lpad(i::text, 6, '0'),
    ('00000000-0000-4005-8000-' || lpad(i::text, 12, '0'))::uuid,
    ('00000000-0000-4007-8000-' || lpad(i::text, 12, '0'))::uuid,
    (2500000 + (i % 45) * 150000)::bigint,
    (2500000 + (i % 45) * 150000)::bigint,
    (CURRENT_DATE - ((i % (v_months * 20)) || ' days')::interval)::date,
    (CURRENT_DATE + ((180 + (i % 180)) || ' days')::interval)::date,
    'ACTIVE',
    v_batch
  FROM generate_series(1, v_contracts) AS s(i)
  ON CONFLICT (id) DO NOTHING;

  -- 9. Invoices (50,000 target in FULL across up to 24 months)
  INSERT INTO public.invoices (id, organization_id, code, contract_id, room_id, period, due_date, total_vnd, paid_vnd, discount_vnd, status, experience_batch_id)
  SELECT
    ('00000000-0000-4009-8000-' || lpad(i::text, 12, '0'))::uuid,
    v_org_id,
    'EXP-INV-' || lpad(i::text, 7, '0'),
    ('00000000-0000-4008-8000-' || lpad((((i - 1) % v_contracts) + 1)::text, 12, '0'))::uuid,
    ('00000000-0000-4005-8000-' || lpad((((i - 1) % v_contracts) + 1)::text, 12, '0'))::uuid,
    to_char(CURRENT_DATE - ((((i - 1) / v_contracts) % v_months) || ' months')::interval, 'YYYY-MM'),
    (date_trunc('month', CURRENT_DATE - ((((i - 1) / v_contracts) % v_months) || ' months')::interval) + interval '5 days')::date,
    (2500000 + (i % 45) * 150000)::bigint,
    CASE WHEN i <= v_payments THEN (2500000 + (i % 45) * 150000)::bigint ELSE 0 END,
    0,
    CASE WHEN i <= v_payments THEN 'PAID' ELSE 'ISSUED' END,
    v_batch
  FROM generate_series(1, v_invoices) AS s(i)
  ON CONFLICT DO NOTHING;

  -- 10. Simulated Payments (30,000 target in FULL — strictly marked SIM-)
  INSERT INTO public.payments (id, organization_id, invoice_id, amount_vnd, provider, provider_reference, idempotency_key, experience_batch_id)
  SELECT
    ('00000000-0000-4010-8000-' || lpad(i::text, 12, '0'))::uuid,
    v_org_id,
    ('00000000-0000-4009-8000-' || lpad(i::text, 12, '0'))::uuid,
    (2500000 + (i % 45) * 150000)::bigint,
    'BANK_TRANSFER',
    'SIM-EXP-V4-' || lpad(i::text, 7, '0'),
    'SIM-PAY-IDEM-V4-' || lpad(i::text, 7, '0'),
    v_batch
  FROM generate_series(1, v_payments) AS s(i)
  ON CONFLICT (id) DO NOTHING;

  -- 11. Mini Mart Products (2,000 target in FULL)
  INSERT INTO public.minimart_products (id, organization_id, sku, name, cost_price_vnd, sale_price_vnd, stock_qty, active, experience_batch_id)
  SELECT
    ('00000000-0000-4011-8000-' || lpad(i::text, 12, '0'))::uuid,
    v_org_id,
    'EXP-SKU-' || lpad(i::text, 5, '0'),
    'Sản phẩm Mini Mart #' || i,
    (10000 + (i % 50) * 1000)::bigint,
    (15000 + (i % 50) * 1500)::bigint,
    50 + (i % 100),
    TRUE,
    v_batch
  FROM generate_series(1, v_products) AS s(i)
  ON CONFLICT DO NOTHING;

  -- 12. Simulated Smart Devices (NEVER auto-lock doors on debt)
  INSERT INTO public.smart_devices (organization_id, building_id, device_code, category, zone, status, is_simulated, auto_lock_on_debt_forbidden, experience_batch_id)
  SELECT
    v_org_id,
    ('00000000-0000-4004-8000-' || lpad(i::text, 12, '0'))::uuid,
    'SIM-IOT-GATE-' || lpad(i::text, 4, '0'),
    'SMART_LOCK',
    'GATE',
    'ONLINE',
    TRUE,
    TRUE,
    v_batch
  FROM generate_series(1, LEAST(v_props, 50)) AS s(i)
  ON CONFLICT (organization_id, device_code) DO NOTHING;

  RAISE NOTICE 'NESTRA_UNIFIED_SEED complete: tier=%, batch=%, props=%, rooms=%, listings=%, contracts=%, invoices=%, payments=%, minimart=%',
    v_tier, v_batch, v_props, v_rooms, v_listings, v_contracts, v_invoices, v_payments, v_products;
END;
$$;
