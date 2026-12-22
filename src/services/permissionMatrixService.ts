/**
 * Canonical Permission Matrix Service (BATCH 05 — Privacy & Authorization)
 *
 * Centralizes READ / CREATE / UPDATE / DELETE / PUBLISH / APPROVE / REVOKE / SHARE / EXPORT
 * checks across core marketplace entities.
 *
 * Security boundary notice:
 *  - DEMO_LOCAL: enforces client-side business simulation only (NOT a production boundary).
 *  - CONNECTED: MUST be re-enforced server-side with PostgreSQL isolation + Firebase Auth JWT.
 */

export type PermissionAction =
  | 'READ'
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'PUBLISH'
  | 'APPROVE'
  | 'REVOKE'
  | 'SHARE'
  | 'EXPORT';

export type PermissionEntityType =
  | 'DRAFT'
  | 'FAVORITE'
  | 'COMPARE_SET'
  | 'RENTAL_JOURNEY'
  | 'MESSAGE'
  | 'APPOINTMENT'
  | 'OFFER'
  | 'RENTAL_REQUEST'
  | 'RENTAL_PASSPORT'
  | 'GROUP'
  | 'BROKER_LEAD'
  | 'COMMISSION_STATEMENT'
  | 'SERVICE_REQUEST';

export interface PermissionActor {
  userId: string;
  role: string;
  organizationIds: readonly string[];
  workspaceId?: string;
}

export interface PermissionTarget {
  entityType: PermissionEntityType;
  ownerUserId?: string;
  participantUserIds?: readonly string[];
  organizationId?: string;
  workspaceId?: string;
  delegatedToUserIds?: readonly string[];
}

export interface PermissionDecision {
  allowed: boolean;
  reasonCode: 'OWNER' | 'ADMIN' | 'PARTICIPANT' | 'ORG_MEMBER' | 'DELEGATED' | 'DENIED_CROSS_ACCOUNT' | 'DENIED_ROLE' | 'DENIED_SCOPE';
  boundary: 'DEMO_LOCAL_SIMULATION' | 'SERVER_REQUIRED';
}

const ADMIN_ROLES = new Set(['admin', 'super_admin']);
const PRIVATE_ONLY_ENTITIES = new Set<PermissionEntityType>(['DRAFT', 'FAVORITE', 'COMPARE_SET']);

export function authorizeEntityAction(
  actor: PermissionActor | null | undefined,
  action: PermissionAction,
  target: PermissionTarget,
  mode: 'DEMO_LOCAL' | 'CONNECTED_BETA' = 'DEMO_LOCAL'
): PermissionDecision {
  const boundary = mode === 'CONNECTED_BETA' ? 'SERVER_REQUIRED' : 'DEMO_LOCAL_SIMULATION';

  if (!actor || !actor.userId?.trim()) {
    return { allowed: false, reasonCode: 'DENIED_SCOPE', boundary };
  }

  // Strictly private user entities: even workspace switch or non-admin peers are denied
  if (PRIVATE_ONLY_ENTITIES.has(target.entityType)) {
    if (target.ownerUserId && target.ownerUserId !== actor.userId) {
      return { allowed: false, reasonCode: 'DENIED_CROSS_ACCOUNT', boundary };
    }
    if (target.workspaceId && actor.workspaceId && target.workspaceId !== actor.workspaceId) {
      return { allowed: false, reasonCode: 'DENIED_SCOPE', boundary };
    }
    return { allowed: true, reasonCode: 'OWNER', boundary };
  }

  // Owner always allowed for self-owned actions (except platform-level APPROVE on commissions)
  if (target.ownerUserId && target.ownerUserId === actor.userId) {
    if (target.entityType === 'COMMISSION_STATEMENT' && action === 'APPROVE') {
      return { allowed: false, reasonCode: 'DENIED_ROLE', boundary };
    }
    return { allowed: true, reasonCode: 'OWNER', boundary };
  }

  // Admin roles allowed for moderation/approval/support read (not editing private drafts above)
  if (ADMIN_ROLES.has(actor.role)) {
    return { allowed: true, reasonCode: 'ADMIN', boundary };
  }

  // Explicit participants (messages, appointments, offers, groups, journeys)
  if (target.participantUserIds?.includes(actor.userId)) {
    if (action === 'DELETE' && target.entityType === 'GROUP') {
      return { allowed: false, reasonCode: 'DENIED_ROLE', boundary };
    }
    return { allowed: true, reasonCode: 'PARTICIPANT', boundary };
  }

  // Delegated permission grants (e.g., passport view, authorized broker lead)
  if (target.delegatedToUserIds?.includes(actor.userId)) {
    if (action === 'READ' || action === 'SHARE' || (target.entityType === 'BROKER_LEAD' && action === 'UPDATE')) {
      return { allowed: true, reasonCode: 'DELEGATED', boundary };
    }
    return { allowed: false, reasonCode: 'DENIED_ROLE', boundary };
  }

  // Organization members for operational records (listings/leads/commissions/services)
  if (target.organizationId && actor.organizationIds.includes(target.organizationId)) {
    if (target.entityType === 'RENTAL_PASSPORT') {
      return { allowed: false, reasonCode: 'DENIED_CROSS_ACCOUNT', boundary };
    }
    if (action === 'EXPORT' || action === 'APPROVE' || action === 'REVOKE') {
      const managerRoles = new Set(['landlord', 'owner', 'operator', 'master_tenant', 'broker_agency', 'agency_manager']);
      if (!managerRoles.has(actor.role)) {
        return { allowed: false, reasonCode: 'DENIED_ROLE', boundary };
      }
    }
    return { allowed: true, reasonCode: 'ORG_MEMBER', boundary };
  }

  return { allowed: false, reasonCode: 'DENIED_CROSS_ACCOUNT', boundary };
}
