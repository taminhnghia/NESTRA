import type { ActiveWorkspace, DemoUser, RoleKey, UnifiedDatabaseState, WorkspaceKind } from '../types/domain';
import { getUserEffectiveRoles, ROLE_PERMISSIONS } from './authService';

function kindForRole(role: RoleKey): WorkspaceKind {
  switch (role) {
    case 'admin':
    case 'super_admin':
      return 'ADMIN';
    case 'property_owner':
      return 'OWNER';
    case 'broker':
    case 'agency_owner':
      return 'BROKER';
    case 'service_provider':
    case 'supplier':
      return 'SERVICE_PROVIDER';
    case 'landlord':
    case 'rental_operator':
    case 'property_manager':
    case 'building_manager':
    case 'org_admin':
    case 'accountant':
    case 'receptionist':
    case 'maintenance_staff':
    case 'housekeeping':
      return 'HOST';
    default:
      return 'RENTER';
  }
}

const WORKSPACE_LABELS: Record<WorkspaceKind, { vi: string; en: string }> = {
  RENTER: { vi: 'Người tìm thuê / Người thuê', en: 'Renter Workspace' },
  HOST: { vi: 'Quản lý phòng & Chủ nhà', en: 'Host Workspace' },
  OWNER: { vi: 'Chủ sở hữu tài sản', en: 'Owner Portal' },
  BROKER: { vi: 'Môi giới & Cộng tác', en: 'Broker Workspace' },
  SERVICE_PROVIDER: { vi: 'Nhà cung cấp dịch vụ', en: 'Service Provider' },
  ADMIN: { vi: 'Quản trị hệ thống', en: 'Admin Console' },
};

/**
 * Computes ALL authorized workspaces for a single user identity (never grants unauthorized roles).
 */
export function getAvailableWorkspacesForUser(
  user: DemoUser,
  state?: UnifiedDatabaseState,
  isDemo: boolean = true
): ActiveWorkspace[] {
  const roles = getUserEffectiveRoles(user);
  const out: ActiveWorkspace[] = [];
  const seenKinds = new Set<string>();

  for (const role of roles) {
    const kind = kindForRole(role);
    const orgId = user.organizationIds[0] || '';
    const key = `${kind}:${orgId}`;
    if (seenKinds.has(key)) continue;
    seenKinds.add(key);

    const org = orgId && state ? state.organizations.find((o) => o.id === orgId) : undefined;
    const base = WORKSPACE_LABELS[kind];
    out.push({
      id: `ws-${user.id}-${kind.toLowerCase()}${orgId ? `-${orgId}` : ''}`,
      kind,
      role,
      organizationId: orgId,
      labelVi: org && kind === 'HOST' ? `${base.vi} (${org.name})` : base.vi,
      labelEn: org && kind === 'HOST' ? `${base.en} (${org.name})` : base.en,
      permissions: ROLE_PERMISSIONS[role] || ['marketplace:read'],
      isDemo,
    });
  }

  return out;
}

export function resolveActiveWorkspace(
  user: DemoUser,
  preferredWorkspaceId: string | undefined,
  state?: UnifiedDatabaseState,
  isDemo: boolean = true
): ActiveWorkspace {
  const list = getAvailableWorkspacesForUser(user, state, isDemo);
  if (preferredWorkspaceId) {
    const found = list.find((w) => w.id === preferredWorkspaceId);
    if (found) return found;
  }
  return list[0];
}

export function switchWorkspaceSafe(
  user: DemoUser,
  targetWorkspaceId: string,
  state?: UnifiedDatabaseState,
  isDemo: boolean = true
): { ok: true; workspace: ActiveWorkspace } | { ok: false; error: string } {
  const allowed = getAvailableWorkspacesForUser(user, state, isDemo);
  const target = allowed.find((w) => w.id === targetWorkspaceId);
  if (!target) {
    return { ok: false, error: 'Tài khoản hiện tại không có quyền chuyển sang không gian làm việc này.' };
  }
  return { ok: true, workspace: target };
}

export function defaultRouteForWorkspace(kind: WorkspaceKind): string {
  switch (kind) {
    case 'HOST':
      return '/host';
    case 'OWNER':
      return '/owner/dashboard';
    case 'BROKER':
      return '/broker/dashboard';
    case 'ADMIN':
      return '/admin';
    case 'SERVICE_PROVIDER':
      return '/dich-vu';
    default:
      return '/hanh-trinh-thue';
  }
}
