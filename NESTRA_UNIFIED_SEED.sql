-- ============================================================================
-- NESTRA V4 UNIFIED — HARDENED MASTER EXPERIENCE DATA SEED (DEFAULT: MEDIUM)
-- Supabase Project: https://drtgwvhwjpqbxyhwxxua.supabase.co
--
-- DO NOT re-run NESTRA_UNIFIED_SETUP.sql (58 tables already verified ok:true).
--
-- SAFETY & DATA-INTEGRITY GUARANTEES:
--   1. DEFAULT tier is 'MEDIUM' (150 properties | 1,500 rooms | 750 listings).
--   2. ZERO `auth.users` rows created (never pollutes real Auth!).
--   3. Dynamically checks whether `public.user_profiles.id` has a foreign key
--      to `auth.users(id)`:
--        - If NO FK (standard NESTRA-Pro 001 schema): seeds domain-only
--          owner/broker profiles tagged `experience_batch_id = 'EXP_MASTER_V4'`.
--        - If FK EXISTS: skips synthetic `user_profiles` safely and keeps
--          `properties.owner_user_id = NULL` (never breaks FK or creates Auth).
--   4. City-accurate coordinates (`lat`, `lng`) AND matched `ward` per city
--      for TP. Hồ Chí Minh, Hà Nội, Đà Nẵng, Cần Thơ, Hải Phòng, and Huế.
--   5. Sample coordinates are NEVER marked verified:
--        - `buildings.location_confirmed = FALSE`, `location_updated_at = NULL`
--        - `listings.location_source = 'DEMO'`, `location_confirmed = FALSE`
--        - `listings.is_verified = FALSE`
--   6. Experience listings are STRICTLY isolated from the public marketplace:
--        - `listings.is_published = FALSE`, `published_at = NULL`
--   7. Experience organization (`nestra-exp-master-v4`) has `verified = FALSE`
--      and ZERO automatic `organization_memberships` for real users, so RLS
--      isolates all experience records from real workspaces.
--   8. Full cross-table consistency:
--        - Active contracts match `rooms.base_rent_vnd` / `deposit_vnd`.
--        - Room `OCCUPIED` iff covered by an active contract; remaining rooms
--          are `AVAILABLE` and prioritized first when generating listings.
--        - Every invoice's `period` falls strictly within its contract's
--          `[start_date, end_date]` window and joins exact `room_id`.
--        - Every `PAID` invoice has exactly 1 matching simulated payment
--          (`provider = 'MANUAL_ADJUSTMENT'`, `webhook_verified = FALSE`,
--          `provider_reference LIKE 'SIM-EXP-V4-%'`); `ISSUED` invoices have
--          `paid_vnd = 0` and zero payments.
--   9. Real payment & commercial flags remain OFF. Every row is tagged
--      `experience_batch_id = 'EXP_MASTER_V4'` and removable via
--      `NESTRA_UNIFIED_CLEANUP.sql`.
--  10. Built-in post-seed invariant checks run inside the same atomic DO block;
--      any violation raises an exception and rolls back cleanly.
--
-- TIER SELECTION (edit `v_tier` below only if needed):
--   * 'SMALL'  (Lightweight smoke test):
--       20 properties | 200 rooms | 120 listings | 20 owners | 20 brokers
--       160 contracts | 600 invoices | 400 simulated payments | 100 Mini Mart | 6 months
--   * 'MEDIUM' (DEFAULT — Live Pilot staging):
--       150 properties | 1,500 rooms | 750 listings | 75 owners | 75 brokers
--       1,200 contracts | 6,000 invoices | 3,500 simulated payments | 400 Mini Mart | 12 months
--   * 'FULL'   (Full-scale target — Supabase Pro/Dedicated recommended):
--       1,000 properties | 10,000 rooms | 5,000 listings | 500 owners | 500 brokers
--       8,000 contracts | 50,000 invoices | 30,000 simulated payments | 2,000 Mini Mart | 24 months
-- ============================================================================

DO $$
DECLARE
  v_tier TEXT := 'MEDIUM'; -- DEFAULT: 'MEDIUM' (options: 'SMALL', 'MEDIUM', 'FULL')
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

  v_profiles_require_auth_fk BOOLEAN := FALSE;
  v_profiles_seeded INT := 0;

  -- Strictly aligned city, ward, and center coordinate arrays (index 1..6)
  v_cities TEXT[] := ARRAY[
    'TP. Hồ Chí Minh',
    'Hà Nội',
    'Đà Nẵng',
    'Cần Thơ',
    'Hải Phòng',
    'Huế'
  ];
  v_base_lats DOUBLE PRECISION[] := ARRAY[
    10.776889,  -- TP. Hồ Chí Minh (District 1)
    21.028511,  -- Hà Nội (Ba Đình / Cầu Giấy)
    16.054407,  -- Đà Nẵng (Hải Châu)
    10.045162,  -- Cần Thơ (Ninh Kiều)
    20.844912,  -- Hải Phòng (Lê Chân)
    16.463713   -- Huế (Trung tâm)
  ];
  v_base_lngs DOUBLE PRECISION[] := ARRAY[
    106.700806, -- TP. Hồ Chí Minh
    105.804817, -- Hà Nội
    108.202167, -- Đà Nẵng
    105.746857, -- Cần Thơ
    106.688084, -- Hải Phòng
    107.590866  -- Huế
  ];
  v_wards_by_city TEXT[][] := ARRAY[
    ARRAY['Bến Nghé', 'Thảo Điền', 'Bình Thạnh'],
    ARRAY['Cầu Giấy', 'Đống Đa', 'Ba Đình'],
    ARRAY['Hải Châu', 'Sơn Trà', 'Thanh Khê'],
    ARRAY['Ninh Kiều', 'Cái Răng', 'Bình Thủy'],
    ARRAY['Lê Chân', 'Ngô Quyền', 'Hồng Bàng'],
    ARRAY['Phú Nhuận', 'Vĩnh Ninh', 'Phú Hội']
  ];

  -- Post-seed invariant counters
  v_bad_published INT;
  v_bad_verified_loc INT;
  v_bad_webhook_flag INT;
  v_bad_payos_provider INT;
  v_bad_room_status INT;
  v_bad_inv_contract INT;
  v_bad_inv_period INT;
  v_bad_inv_payment INT;
  v_bad_coords INT;
  v_memberships_count INT;
  v_sandbox_auth_count INT;
BEGIN
  IF v_tier = 'FULL' THEN
    v_props := 1000; v_rooms := 10000; v_listings := 5000; v_owners := 500; v_brokers := 500;
    v_contracts := 8000; v_invoices := 50000; v_payments := 30000; v_products := 2000; v_months := 24;
  ELSIF v_tier = 'MEDIUM' THEN
    v_props := 150; v_rooms := 1500; v_listings := 750; v_owners := 75; v_brokers := 75;
    v_contracts := 1200; v_invoices := 6000; v_payments := 3500; v_products := 400; v_months := 12;
  ELSIF v_tier = 'SMALL' THEN
    v_props := 20; v_rooms := 200; v_listings := 120; v_owners := 20; v_brokers := 20;
    v_contracts := 160; v_invoices := 600; v_payments := 400; v_products := 100; v_months := 6;
  ELSE
    RAISE EXCEPTION 'INVALID_TIER: v_tier must be SMALL, MEDIUM, or FULL (got %).', v_tier;
  END IF;

  -- Check if public.user_profiles.id has an FK referencing auth.users(id)
  IF to_regclass('auth.users') IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM pg_constraint con
      WHERE con.contype = 'f'
        AND con.conrelid = 'public.user_profiles'::regclass
        AND con.confrelid = 'auth.users'::regclass
    ) INTO v_profiles_require_auth_fk;
  END IF;

  -- 1. Dedicated Experience Organization (unverified, isolated by RLS)
  INSERT INTO public.organizations (id, name, slug, org_type, city, verified, experience_batch_id)
  VALUES (
    v_org_id,
    'NESTRA Experience Portfolio (' || v_tier || ')',
    'nestra-exp-master-v4',
    'property_management',
    'TP. Hồ Chí Minh',
    FALSE,
    v_batch
  )
  ON CONFLICT (id) DO NOTHING;

  -- 2. Domain-only owner & broker profiles ONLY when no FK to auth.users exists
  IF NOT v_profiles_require_auth_fk THEN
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

    v_profiles_seeded := v_owners + v_brokers;
    RAISE NOTICE 'user_profiles FK to auth.users: NONE detected — seeded % domain-only profiles (0 auth.users rows created).', v_profiles_seeded;
  ELSE
    RAISE NOTICE 'user_profiles FK to auth.users: DETECTED — skipped synthetic user_profiles and left properties.owner_user_id = NULL (0 auth.users rows created).';
  END IF;

  -- 3. Properties (city and ward matched strictly by city_idx)
  INSERT INTO public.properties (id, organization_id, owner_user_id, name, property_mode, city, ward, street_address, experience_batch_id)
  SELECT
    ('00000000-0000-4003-8000-' || lpad(i::text, 12, '0'))::uuid,
    v_org_id,
    CASE
      WHEN v_profiles_require_auth_fk THEN NULL
      ELSE ('00000000-0000-4001-8000-' || lpad((((i - 1) % v_owners) + 1)::text, 12, '0'))::uuid
    END,
    'Tài sản Trải nghiệm #' || i,
    (ARRAY['DIRECT_OWNED','MANAGED','MASTER_LEASE','SUBLEASE'])[(i % 4) + 1],
    v_cities[((i - 1) % 6) + 1],
    v_wards_by_city[((i - 1) % 6) + 1][(((i - 1) / 6) % 3) + 1],
    i || ' Đường Trải nghiệm (Mẫu)',
    v_batch
  FROM generate_series(1, v_props) AS s(i)
  ON CONFLICT (id) DO NOTHING;

  -- 4. Buildings (1:1 per property; city-accurate lat/lng, UNVERIFIED location)
  --    Offset range: ±0.0132 deg (~±1.4 km around each city center)
  INSERT INTO public.buildings (
    id, organization_id, property_id, name, slug, city, ward, street_address,
    lat, lng, location_confirmed, location_updated_at, floors_count, experience_batch_id
  )
  SELECT
    ('00000000-0000-4004-8000-' || lpad(i::text, 12, '0'))::uuid,
    v_org_id,
    ('00000000-0000-4003-8000-' || lpad(i::text, 12, '0'))::uuid,
    'Tòa nhà Trải nghiệm #' || i,
    'nestra-exp-b-' || i,
    v_cities[((i - 1) % 6) + 1],
    v_wards_by_city[((i - 1) % 6) + 1][(((i - 1) / 6) % 3) + 1],
    i || ' Đường Trải nghiệm (Mẫu)',
    round((v_base_lats[((i - 1) % 6) + 1] + (((i % 25) - 12) * 0.0011))::numeric, 6)::double precision,
    round((v_base_lngs[((i - 1) % 6) + 1] + ((((i / 25) % 25) - 12) * 0.0011))::numeric, 6)::double precision,
    FALSE,
    NULL,
    5,
    v_batch
  FROM generate_series(1, v_props) AS s(i)
  ON CONFLICT (id) DO NOTHING;

  -- 5. Rooms (10 rooms/building; 1..v_contracts occupied, rest AVAILABLE)
  INSERT INTO public.rooms (
    id, organization_id, building_id, code, floor_number, room_type, area_m2,
    max_occupants, base_rent_vnd, deposit_vnd, occupancy_status, experience_batch_id
  )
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
  ON CONFLICT DO NOTHING;

  -- 6. Listings — STRICTLY ISOLATED from public marketplace & UNVERIFIED coords
  --    Prioritizes AVAILABLE rooms first (indices v_contracts+1..v_rooms).
  INSERT INTO public.listings (
    id, organization_id, room_id, slug, title, description,
    is_verified, is_published, published_at, location_source,
    location_confirmed, location_updated_at, experience_batch_id
  )
  SELECT
    ('00000000-0000-4006-8000-' || lpad(i::text, 12, '0'))::uuid,
    v_org_id,
    (
      '00000000-0000-4005-8000-' || lpad(
        CASE
          WHEN i <= (v_rooms - v_contracts) THEN v_contracts + i
          ELSE i - (v_rooms - v_contracts)
        END::text,
        12,
        '0'
      )
    )::uuid,
    'nestra-exp-listing-' || i,
    '[TRẢI NGHIỆM] Phòng mẫu #' || i,
    'Tin trải nghiệm nội bộ NESTRA V4 Unified — tọa độ mẫu chưa xác minh, không hiển thị trên marketplace công khai.',
    FALSE,
    FALSE,
    NULL,
    'DEMO',
    FALSE,
    NULL,
    v_batch
  FROM generate_series(1, v_listings) AS s(i)
  ON CONFLICT (id) DO NOTHING;

  -- 7. Tenants (domain-only, user_id = NULL, ZERO auth.users created)
  INSERT INTO public.tenants (id, organization_id, user_id, full_name, email, phone_masked, status, experience_batch_id)
  SELECT
    ('00000000-0000-4007-8000-' || lpad(i::text, 12, '0'))::uuid,
    v_org_id,
    NULL,
    'Cư dân Trải nghiệm #' || i,
    'exp-tenant-' || i || '@sandbox.nestra.invalid',
    '098***' || lpad((i % 1000)::text, 3, '0'),
    'ACTIVE',
    v_batch
  FROM generate_series(1, v_contracts) AS s(i)
  ON CONFLICT (id) DO NOTHING;

  -- 8. Active Contracts (rent/deposit copied from room; start_date precedes all invoices)
  INSERT INTO public.contracts (
    id, organization_id, code, room_id, tenant_id, monthly_rent_vnd, deposit_vnd,
    start_date, end_date, status, experience_batch_id
  )
  SELECT
    ('00000000-0000-4008-8000-' || lpad(i::text, 12, '0'))::uuid,
    v_org_id,
    'EXP-HD-' || lpad(i::text, 6, '0'),
    r.id,
    ('00000000-0000-4007-8000-' || lpad(i::text, 12, '0'))::uuid,
    r.base_rent_vnd,
    r.deposit_vnd,
    (date_trunc('month', CURRENT_DATE) - (((v_months + 1) + (i % 3)) || ' months')::interval)::date,
    (CURRENT_DATE + ((180 + (i % 180)) || ' days')::interval)::date,
    'ACTIVE',
    v_batch
  FROM generate_series(1, v_contracts) AS s(i)
  JOIN public.rooms r
    ON r.id = ('00000000-0000-4005-8000-' || lpad(i::text, 12, '0'))::uuid
   AND r.organization_id = v_org_id
   AND r.experience_batch_id = v_batch
  ON CONFLICT (id) DO NOTHING;

  -- 9. Invoices (joined directly to contracts so room_id, rent & period window match 100%)
  INSERT INTO public.invoices (
    id, organization_id, code, contract_id, room_id, period, due_date,
    total_vnd, paid_vnd, discount_vnd, status, experience_batch_id
  )
  SELECT
    ('00000000-0000-4009-8000-' || lpad(i::text, 12, '0'))::uuid,
    v_org_id,
    'EXP-INV-' || lpad(i::text, 7, '0'),
    c.id,
    c.room_id,
    to_char(date_trunc('month', CURRENT_DATE) - ((((i - 1) / v_contracts) % v_months) || ' months')::interval, 'YYYY-MM'),
    (date_trunc('month', CURRENT_DATE) - ((((i - 1) / v_contracts) % v_months) || ' months')::interval + interval '4 days')::date,
    c.monthly_rent_vnd,
    CASE WHEN i <= v_payments THEN c.monthly_rent_vnd ELSE 0 END,
    0,
    CASE WHEN i <= v_payments THEN 'PAID' ELSE 'ISSUED' END,
    v_batch
  FROM generate_series(1, v_invoices) AS s(i)
  JOIN public.contracts c
    ON c.id = ('00000000-0000-4008-8000-' || lpad((((i - 1) % v_contracts) + 1)::text, 12, '0'))::uuid
   AND c.organization_id = v_org_id
   AND c.experience_batch_id = v_batch
  ON CONFLICT DO NOTHING;

  -- 10. Simulated Payments (joined directly to PAID invoices; NEVER PAYOS, NEVER webhook_verified)
  INSERT INTO public.payments (
    id, organization_id, invoice_id, amount_vnd, provider, provider_reference,
    webhook_verified, idempotency_key, paid_at, experience_batch_id
  )
  SELECT
    ('00000000-0000-4010-8000-' || lpad(i::text, 12, '0'))::uuid,
    v_org_id,
    inv.id,
    inv.paid_vnd,
    'MANUAL_ADJUSTMENT',
    'SIM-EXP-V4-' || lpad(i::text, 7, '0'),
    FALSE,
    'SIM-PAY-IDEM-V4-' || lpad(i::text, 7, '0'),
    LEAST(NOW(), (inv.due_date::timestamp + interval '10 hours') AT TIME ZONE 'UTC'),
    v_batch
  FROM generate_series(1, v_payments) AS s(i)
  JOIN public.invoices inv
    ON inv.id = ('00000000-0000-4009-8000-' || lpad(i::text, 12, '0'))::uuid
   AND inv.organization_id = v_org_id
   AND inv.experience_batch_id = v_batch
   AND inv.status = 'PAID'
   AND inv.paid_vnd > 0
  ON CONFLICT (id) DO NOTHING;

  -- 11. Mini Mart Products
  INSERT INTO public.minimart_products (
    id, organization_id, sku, name, cost_price_vnd, sale_price_vnd, stock_qty, active, experience_batch_id
  )
  SELECT
    ('00000000-0000-4011-8000-' || lpad(i::text, 12, '0'))::uuid,
    v_org_id,
    'EXP-SKU-' || lpad(i::text, 5, '0'),
    'Sản phẩm Mini Mart (Mẫu) #' || i,
    (10000 + (i % 50) * 1000)::bigint,
    (15000 + (i % 50) * 1500)::bigint,
    50 + (i % 100),
    TRUE,
    v_batch
  FROM generate_series(1, v_products) AS s(i)
  ON CONFLICT DO NOTHING;

  -- 12. Simulated Smart Devices (NEVER auto-lock doors on debt)
  INSERT INTO public.smart_devices (
    organization_id, building_id, device_code, category, zone, status,
    is_simulated, auto_lock_on_debt_forbidden, experience_batch_id
  )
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

  -- --------------------------------------------------------------------------
  -- POST-SEED SELF-VERIFICATION (rolls back automatically if anything fails)
  -- --------------------------------------------------------------------------
  SELECT COUNT(*) INTO v_bad_published
  FROM public.listings
  WHERE experience_batch_id = v_batch AND is_published = TRUE;
  IF v_bad_published > 0 THEN
    RAISE EXCEPTION 'SEED_INVARIANT_FAILED: % experience listings were published publicly.', v_bad_published;
  END IF;

  SELECT
    (SELECT COUNT(*) FROM public.buildings WHERE experience_batch_id = v_batch AND location_confirmed = TRUE)
    + (SELECT COUNT(*) FROM public.listings WHERE experience_batch_id = v_batch AND (location_confirmed = TRUE OR location_source <> 'DEMO' OR is_verified = TRUE))
  INTO v_bad_verified_loc;
  IF v_bad_verified_loc > 0 THEN
    RAISE EXCEPTION 'SEED_INVARIANT_FAILED: % sample locations/listings marked verified.', v_bad_verified_loc;
  END IF;

  SELECT COUNT(*) INTO v_bad_webhook_flag
  FROM public.payments
  WHERE experience_batch_id = v_batch AND webhook_verified = TRUE;
  SELECT COUNT(*) INTO v_bad_payos_provider
  FROM public.payments
  WHERE experience_batch_id = v_batch AND provider = 'PAYOS';
  IF v_bad_webhook_flag > 0 OR v_bad_payos_provider > 0 THEN
    RAISE EXCEPTION 'SEED_INVARIANT_FAILED: Simulated payments flagged webhook_verified=% or provider=PAYOS=%.', v_bad_webhook_flag, v_bad_payos_provider;
  END IF;

  -- Verify city-accurate coordinate bounding box for all 6 cities
  SELECT COUNT(*) INTO v_bad_coords
  FROM public.buildings b
  WHERE b.experience_batch_id = v_batch
    AND NOT (
      (b.city = 'TP. Hồ Chí Minh' AND b.lat BETWEEN 10.60 AND 10.95 AND b.lng BETWEEN 106.50 AND 106.90)
      OR (b.city = 'Hà Nội'       AND b.lat BETWEEN 20.85 AND 21.20 AND b.lng BETWEEN 105.60 AND 106.00)
      OR (b.city = 'Đà Nẵng'      AND b.lat BETWEEN 15.90 AND 16.20 AND b.lng BETWEEN 108.05 AND 108.40)
      OR (b.city = 'Cần Thơ'      AND b.lat BETWEEN 9.90  AND 10.20 AND b.lng BETWEEN 105.55 AND 105.90)
      OR (b.city = 'Hải Phòng'    AND b.lat BETWEEN 20.70 AND 21.00 AND b.lng BETWEEN 106.50 AND 106.90)
      OR (b.city = 'Huế'          AND b.lat BETWEEN 16.30 AND 16.65 AND b.lng BETWEEN 107.40 AND 107.80)
    );
  IF v_bad_coords > 0 THEN
    RAISE EXCEPTION 'SEED_INVARIANT_FAILED: % buildings have coordinates outside their declared city.', v_bad_coords;
  END IF;

  -- Verify room occupancy matches active contracts
  SELECT COUNT(*) INTO v_bad_room_status
  FROM public.rooms r
  WHERE r.experience_batch_id = v_batch
    AND (
      (r.occupancy_status = 'OCCUPIED' AND NOT EXISTS (
        SELECT 1 FROM public.contracts c WHERE c.room_id = r.id AND c.status = 'ACTIVE' AND c.experience_batch_id = v_batch
      ))
      OR (r.occupancy_status = 'AVAILABLE' AND EXISTS (
        SELECT 1 FROM public.contracts c WHERE c.room_id = r.id AND c.status = 'ACTIVE' AND c.experience_batch_id = v_batch
      ))
    );
  IF v_bad_room_status > 0 THEN
    RAISE EXCEPTION 'SEED_INVARIANT_FAILED: % rooms have occupancy_status inconsistent with active contracts.', v_bad_room_status;
  END IF;

  -- Verify invoices match contract room_id, fall inside contract dates, and match payments
  SELECT COUNT(*) INTO v_bad_inv_contract
  FROM public.invoices inv
  JOIN public.contracts c ON c.id = inv.contract_id
  WHERE inv.experience_batch_id = v_batch
    AND (inv.room_id <> c.room_id OR inv.total_vnd <> c.monthly_rent_vnd);
  IF v_bad_inv_contract > 0 THEN
    RAISE EXCEPTION 'SEED_INVARIANT_FAILED: % invoices mismatch contract room_id or monthly_rent_vnd.', v_bad_inv_contract;
  END IF;

  SELECT COUNT(*) INTO v_bad_inv_period
  FROM public.invoices inv
  JOIN public.contracts c ON c.id = inv.contract_id
  WHERE inv.experience_batch_id = v_batch
    AND (
      inv.due_date < c.start_date
      OR inv.due_date > c.end_date
      OR to_char(inv.due_date, 'YYYY-MM') <> inv.period
    );
  IF v_bad_inv_period > 0 THEN
    RAISE EXCEPTION 'SEED_INVARIANT_FAILED: % invoices fall outside contract period or mismatch due_date.', v_bad_inv_period;
  END IF;

  SELECT COUNT(*) INTO v_bad_inv_payment
  FROM public.invoices inv
  LEFT JOIN (
    SELECT invoice_id, SUM(amount_vnd) AS paid_sum, COUNT(*) AS pay_count
    FROM public.payments
    WHERE experience_batch_id = v_batch
    GROUP BY invoice_id
  ) p ON p.invoice_id = inv.id
  WHERE inv.experience_batch_id = v_batch
    AND (
      (inv.status = 'PAID' AND (COALESCE(p.paid_sum, 0) <> inv.total_vnd OR inv.paid_vnd <> inv.total_vnd OR COALESCE(p.pay_count, 0) <> 1))
      OR (inv.status = 'ISSUED' AND (COALESCE(p.paid_sum, 0) <> 0 OR inv.paid_vnd <> 0))
    );
  IF v_bad_inv_payment > 0 THEN
    RAISE EXCEPTION 'SEED_INVARIANT_FAILED: % invoices mismatch simulated payment totals/counts.', v_bad_inv_payment;
  END IF;

  SELECT COUNT(*) INTO v_memberships_count
  FROM public.organization_memberships
  WHERE organization_id = v_org_id;
  IF v_memberships_count > 0 THEN
    RAISE NOTICE 'NOTE: % existing organization_memberships attached to experience org %.', v_memberships_count, v_org_id;
  END IF;

  IF to_regclass('auth.users') IS NOT NULL THEN
    SELECT COUNT(*) INTO v_sandbox_auth_count
    FROM auth.users
    WHERE lower(email) LIKE '%@sandbox.nestra.invalid';
    IF v_sandbox_auth_count > 0 THEN
      RAISE EXCEPTION 'SEED_INVARIANT_FAILED: Detected % @sandbox.nestra.invalid rows inside auth.users.', v_sandbox_auth_count;
    END IF;
  END IF;

  RAISE NOTICE 'NESTRA_UNIFIED_SEED PASSED: tier=%, batch=%, props=%, rooms=%, listings=% (all unpublished/DEMO), contracts=%, invoices=%, payments=% (all MANUAL_ADJUSTMENT/unverified), minimart=%, user_profiles_seeded=%',
    v_tier, v_batch, v_props, v_rooms, v_listings, v_contracts, v_invoices, v_payments, v_products, v_profiles_seeded;
END;
$$;
