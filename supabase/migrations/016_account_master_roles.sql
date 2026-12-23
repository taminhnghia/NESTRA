-- NESTRA Migration 016: Account Master Role Reconciliation (Additive / Non-destructive)
-- Reconciles public.roles with the canonical 20-account-role master + deferred extension keys.
-- SAFE: Uses INSERT ... ON CONFLICT (key) DO NOTHING; never resets or modifies existing accounts/data.

INSERT INTO public.roles (key, label_vi, label_en, is_privileged) VALUES
  ('guest', 'Khách tham quan', 'Guest Visitor', false),
  ('roommate', 'Bạn ở ghép', 'Roommate', false),
  ('property_manager', 'Quản lý nhiều tòa nhà', 'Property Manager', false),
  ('building_manager', 'Quản lý một tòa nhà', 'Building Manager', false),
  ('receptionist', 'Lễ tân', 'Receptionist', false),
  ('security_staff', 'Bảo vệ', 'Security Staff', false),
  ('accountant', 'Kế toán', 'Accountant', false),
  ('maintenance_staff', 'Nhân viên bảo trì', 'Maintenance Staff', false),
  ('housekeeping', 'Vệ sinh / Buồng phòng', 'Housekeeping', false),
  ('store_manager', 'Quản lý cửa hàng', 'Store Manager', false),
  ('store_staff', 'Nhân viên cửa hàng', 'Store Staff', false),
  ('delivery_staff', 'Nhân viên giao hàng', 'Delivery Staff', false),
  ('supplier', 'Nhà cung cấp', 'Supplier', false),
  ('iot_admin', 'Quản trị IoT (Bị khóa ở BETA)', 'IoT Admin (Disabled in BETA)', true)
ON CONFLICT (key) DO NOTHING;
