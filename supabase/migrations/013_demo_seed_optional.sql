-- NESTRA Migration 013: OPTIONAL Reference Catalog Seed (NO fake user accounts, NO mixed live/demo data)
-- Safe to run multiple times (ON CONFLICT DO NOTHING).
-- All commercial plans remain active = false while COMMERCIAL_MODE = DISABLED.

INSERT INTO public.amenities (key, label_vi, label_en, category) VALUES
  ('wifi', 'Wi-Fi tốc độ cao', 'High-speed Wi-Fi', 'CONNECTIVITY'),
  ('ac', 'Máy lạnh', 'Air Conditioning', 'COMFORT'),
  ('parking', 'Chỗ để xe', 'Parking', 'BUILDING'),
  ('elevator', 'Thang máy', 'Elevator', 'BUILDING'),
  ('washing_machine', 'Máy giặt', 'Washing Machine', 'APPLIANCE'),
  ('kitchen', 'Bếp riêng', 'Private Kitchen', 'APPLIANCE'),
  ('balcony', 'Ban công', 'Balcony', 'ROOM'),
  ('security_247', 'An ninh 24/7', '24/7 Security', 'SAFETY')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.product_categories (slug, name_vi, name_en) VALUES
  ('moving', 'Chuyển nhà trọn gói', 'Moving Services'),
  ('cleaning', 'Vệ sinh phòng', 'Cleaning'),
  ('internet', 'Lắp đặt Internet', 'Internet Setup'),
  ('furniture', 'Nội thất sinh hoạt', 'Living Furniture')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.commercial_plans (id, code, name_vi, name_en, monthly_price_vnd, annual_price_vnd, active) VALUES
  ('plan-free', 'NESTRA_FREE', 'Miễn phí Beta', 'Beta Free', 0, 0, false),
  ('plan-landlord-pro', 'PRO_LANDLORD', 'Chủ nhà Chuyên nghiệp', 'Pro Landlord', 299000, 2990000, false),
  ('plan-broker-pro', 'PRO_BROKER', 'Môi giới Chuyên nghiệp', 'Pro Broker', 399000, 3990000, false),
  ('plan-operator', 'OPERATOR_PRO', 'Đơn vị Vận hành', 'Operator Suite', 999000, 9990000, false)
ON CONFLICT (id) DO NOTHING;
