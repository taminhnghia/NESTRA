import type { DemoUser, PermissionKey, RoleKey } from '../types/domain';

export const ROLE_LABELS: Record<RoleKey, string> = {
  guest: 'Khách tham quan',
  seeker: 'Người tìm nhà',
  tenant: 'Khách thuê',
  roommate: 'Bạn ở ghép',
  property_owner: 'Chủ sở hữu',
  landlord: 'Chủ nhà trực tiếp',
  rental_operator: 'Đơn vị khai thác (Operator)',
  broker: 'Môi giới cá nhân',
  agency_owner: 'Chủ công ty môi giới',
  property_manager: 'Quản lý nhiều tòa nhà',
  building_manager: 'Quản lý một tòa nhà',
  receptionist: 'Lễ tân',
  security_staff: 'Bảo vệ',
  accountant: 'Kế toán',
  maintenance_staff: 'Nhân viên bảo trì',
  housekeeping: 'Vệ sinh / Buồng phòng',
  store_manager: 'Quản lý cửa hàng',
  store_staff: 'Nhân viên cửa hàng',
  delivery_staff: 'Nhân viên giao hàng',
  supplier: 'Nhà cung cấp',
  service_provider: 'Đơn vị dịch vụ',
  iot_admin: 'Quản trị IoT',
  org_admin: 'Quản trị tổ chức',
  moderator: 'Kiểm duyệt viên',
  admin: 'Admin nền tảng',
  super_admin: 'Super Admin',
};

const ALL_HOST_PERMS: PermissionKey[] = [
  'host:access',
  'rooms:manage',
  'rooms:confirm_availability',
  'booking:manage',
  'contracts:manage',
  'invoices:manage',
  'payments:record',
  'payments:refund',
  'meters:record',
  'maintenance:manage',
  'owners:manage',
  'master_lease:manage',
  'brokers:manage',
  'crm:manage',
  'commission:view',
  'commission:approve',
  'commission:pay',
  'payables:manage',
  'payables:approve',
  'finance:reports',
  'capex:manage',
];

export const ROLE_PERMISSIONS: Record<RoleKey, PermissionKey[]> = {
  guest: ['marketplace:read'],
  seeker: ['marketplace:read', 'booking:create'],
  tenant: ['marketplace:read', 'booking:create', 'tenant:access', 'maintenance:create'],
  roommate: ['marketplace:read', 'booking:create', 'tenant:access', 'maintenance:create'],
  property_owner: ['marketplace:read', 'owner:access', 'finance:reports'],
  landlord: ['marketplace:read', 'booking:create', 'owner:access', ...ALL_HOST_PERMS],
  rental_operator: ['marketplace:read', 'booking:create', ...ALL_HOST_PERMS],
  broker: ['marketplace:read', 'booking:create', 'broker:access', 'crm:manage', 'commission:view'],
  agency_owner: [
    'marketplace:read',
    'booking:create',
    'broker:access',
    'brokers:manage',
    'crm:manage',
    'commission:view',
    'finance:reports',
  ],
  property_manager: [
    'marketplace:read',
    'host:access',
    'rooms:manage',
    'rooms:confirm_availability',
    'booking:manage',
    'contracts:manage',
    'meters:record',
    'maintenance:manage',
    'owners:manage',
    'master_lease:manage',
    'crm:manage',
    'commission:view',
    'finance:reports',
  ],
  building_manager: [
    'marketplace:read',
    'host:access',
    'rooms:manage',
    'rooms:confirm_availability',
    'booking:manage',
    'contracts:manage',
    'meters:record',
    'maintenance:manage',
    'crm:manage',
  ],
  receptionist: ['marketplace:read', 'host:access', 'booking:manage'],
  security_staff: ['marketplace:read', 'host:access'],
  accountant: [
    'marketplace:read',
    'host:access',
    'invoices:manage',
    'payments:record',
    'payments:refund',
    'commission:view',
    'commission:pay',
    'payables:manage',
    'payables:approve',
    'finance:reports',
  ],
  maintenance_staff: ['marketplace:read', 'host:access', 'maintenance:manage'],
  housekeeping: ['marketplace:read', 'host:access', 'maintenance:manage'],
  store_manager: ['marketplace:read'],
  store_staff: ['marketplace:read'],
  delivery_staff: ['marketplace:read'],
  supplier: ['marketplace:read'],
  service_provider: ['marketplace:read'],
  iot_admin: ['marketplace:read', 'host:access'],
  org_admin: ['marketplace:read', 'booking:create', 'owner:access', ...ALL_HOST_PERMS],
  moderator: ['marketplace:read', 'admin:access', 'verify:moderate'],
  admin: [
    'marketplace:read',
    'booking:create',
    'booking:manage',
    'host:access',
    'owner:access',
    'broker:access',
    'brokers:manage',
    'owners:manage',
    'master_lease:manage',
    'crm:manage',
    'commission:view',
    'commission:approve',
    'commission:pay',
    'payables:manage',
    'payables:approve',
    'finance:reports',
    'capex:manage',
    'admin:access',
    'verify:moderate',
    'rooms:confirm_availability',
    'maintenance:manage',
  ],
  super_admin: [
    'marketplace:read',
    'booking:create',
    'booking:manage',
    'host:access',
    'owner:access',
    'broker:access',
    'rooms:manage',
    'rooms:confirm_availability',
    'contracts:manage',
    'invoices:manage',
    'payments:record',
    'payments:refund',
    'meters:record',
    'maintenance:create',
    'maintenance:manage',
    'tenant:access',
    'owners:manage',
    'master_lease:manage',
    'brokers:manage',
    'crm:manage',
    'commission:view',
    'commission:approve',
    'commission:pay',
    'payables:manage',
    'payables:approve',
    'finance:reports',
    'capex:manage',
    'admin:access',
    'verify:moderate',
    'brand:manage',
    'data:manage',
  ],
};

/** Returns all active roles held by a user (supports multi-role assignments!). */
export function getUserEffectiveRoles(user: DemoUser | null): RoleKey[] {
  if (!user) return ['guest'];
  const set = new Set<RoleKey>([user.role]);
  for (const a of user.roleAssignments || []) {
    if (a.active) set.add(a.role);
  }
  return Array.from(set);
}

export function hasPermission(user: DemoUser | null, permission: PermissionKey): boolean {
  if (!user) return permission === 'marketplace:read';
  return getUserEffectiveRoles(user).some((r) => ROLE_PERMISSIONS[r]?.includes(permission));
}

export function hasRole(user: DemoUser | null, allowedRoles: RoleKey[]): boolean {
  if (!user) return allowedRoles.includes('guest');
  return getUserEffectiveRoles(user).some((r) => allowedRoles.includes(r));
}

export function canAccessOrganization(user: DemoUser | null, organizationId: string): boolean {
  if (!user) return false;
  if (hasRole(user, ['admin', 'super_admin'])) return true;
  if (user.organizationIds.includes(organizationId)) return true;
  return (user.roleAssignments || []).some(
    (a) => a.active && a.organizationId === organizationId
  );
}

export function getAccessibleOrganizationIds(user: DemoUser | null, allOrgIds: string[]): string[] {
  if (!user) return [];
  if (hasRole(user, ['admin', 'super_admin'])) return allOrgIds;
  const assignedOrgs = (user.roleAssignments || [])
    .filter((a) => a.active && a.organizationId)
    .map((a) => a.organizationId as string);
  const allowed = new Set([...user.organizationIds, ...assignedOrgs]);
  return allOrgIds.filter((id) => allowed.has(id));
}
