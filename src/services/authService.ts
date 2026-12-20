import type { DemoUser, PermissionKey, RoleKey } from '../types/domain';

export const ROLE_LABELS: Record<RoleKey, string> = {
  guest: 'Khách tham quan',
  seeker: 'Người tìm phòng',
  tenant: 'Người thuê',
  landlord: 'Chủ nhà',
  property_manager: 'Quản lý tòa nhà',
  accountant: 'Kế toán',
  maintenance_staff: 'Nhân viên bảo trì',
  admin: 'Quản trị viên',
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
];

export const ROLE_PERMISSIONS: Record<RoleKey, PermissionKey[]> = {
  guest: ['marketplace:read'],
  seeker: ['marketplace:read', 'booking:create'],
  tenant: ['marketplace:read', 'booking:create', 'tenant:access', 'maintenance:create'],
  landlord: ['marketplace:read', 'booking:create', ...ALL_HOST_PERMS],
  property_manager: [
    'marketplace:read',
    'host:access',
    'rooms:manage',
    'rooms:confirm_availability',
    'booking:manage',
    'contracts:manage',
    'meters:record',
    'maintenance:manage',
  ],
  accountant: [
    'marketplace:read',
    'host:access',
    'invoices:manage',
    'payments:record',
    'payments:refund',
  ],
  maintenance_staff: ['marketplace:read', 'host:access', 'maintenance:manage'],
  admin: [
    'marketplace:read',
    'booking:create',
    'booking:manage',
    'host:access',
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
    'admin:access',
    'verify:moderate',
    'brand:manage',
    'data:manage',
  ],
};

export function hasPermission(user: DemoUser | null, permission: PermissionKey): boolean {
  if (!user) return permission === 'marketplace:read';
  return ROLE_PERMISSIONS[user.role].includes(permission);
}

export function hasRole(user: DemoUser | null, allowedRoles: RoleKey[]): boolean {
  if (!user) return allowedRoles.includes('guest');
  return allowedRoles.includes(user.role);
}

export function canAccessOrganization(user: DemoUser | null, organizationId: string): boolean {
  if (!user) return false;
  if (user.role === 'admin' || user.role === 'super_admin') return true;
  return user.organizationIds.includes(organizationId);
}

export function getAccessibleOrganizationIds(user: DemoUser | null, allOrgIds: string[]): string[] {
  if (!user) return [];
  if (user.role === 'admin' || user.role === 'super_admin') return allOrgIds;
  return allOrgIds.filter((id) => user.organizationIds.includes(id));
}
