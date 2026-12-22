/**
 * Canonical Permission Matrix 2.0 (Prompt 09 — BATCH 02 & N01)
 *
 * Strictly DENY-BY-DEFAULT across all 9 actions x 13 entity types.
 * - Rejects malformed actor / action / entityType inputs.
 * - Private entities (DRAFT, FAVORITE, COMPARE_SET) REQUIRE matching ownerUserId
 *   AND workspace match (if target specifies workspaceId, actor MUST match it).
 * - Never grants blanket permission based on shared organization, participant status,
 *   or admin role.
 * - Supports explicit delegation grants with expiry and revocation checks.
 *
 * Security boundary notice:
 *  - DEMO_LOCAL: client-side business simulation only (NOT a production boundary).
 *  - CONNECTED_BETA: MUST be re-enforced server-side via PostgreSQL + Firebase Auth JWT.
 */

export const PERMISSION_ACTIONS = [
  'READ',
  'CREATE',
  'UPDATE',
  'DELETE',
  'PUBLISH',
  'APPROVE',
  'REVOKE',
  'SHARE',
  'EXPORT',
] as const;

export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];

export const PERMISSION_ENTITY_TYPES = [
  'DRAFT',
  'FAVORITE',
  'COMPARE_SET',
  'RENTAL_JOURNEY',
  'MESSAGE',
  'APPOINTMENT',
  'OFFER',
  'RENTAL_REQUEST',
  'RENTAL_PASSPORT',
  'GROUP',
  'BROKER_LEAD',
  'COMMISSION_STATEMENT',
  'SERVICE_REQUEST',
] as const;

export type PermissionEntityType = (typeof PERMISSION_ENTITY_TYPES)[number];

export interface PermissionActor {
  userId: string;
  role: string;
  organizationIds: readonly string[];
  workspaceId?: string;
}

export interface PermissionDelegationGrant {
  granteeUserId: string;
  actions: readonly PermissionAction[];
  grantedAt?: string;
  expiresAt?: string;
  revokedAt?: string;
}

export interface PermissionTarget {
  entityType: PermissionEntityType;
  ownerUserId?: string;
  participantUserIds?: readonly string[];
  organizationId?: string;
  workspaceId?: string;
  delegatedToUserIds?: readonly string[];
  delegationGrants?: readonly PermissionDelegationGrant[];
  /** True when the actor submitted the latest version/offer and tries to self-approve. */
  isLastActor?: boolean;
  /** Optional evaluation clock for grant expiry checks. */
  nowMs?: number;
}

export type PermissionReasonCode =
  | 'OWNER'
  | 'ADMIN_MODERATION'
  | 'PARTICIPANT'
  | 'ORG_SCOPED_ROLE'
  | 'DELEGATED'
  | 'DENIED_INVALID_INPUT'
  | 'DENIED_MISSING_OWNER'
  | 'DENIED_MISSING_WORKSPACE'
  | 'DENIED_CROSS_ACCOUNT'
  | 'DENIED_CROSS_ORG'
  | 'DENIED_ROLE'
  | 'DENIED_SELF_APPROVAL'
  | 'DENIED_GRANT_EXPIRED'
  | 'DENIED_GRANT_REVOKED'
  | 'DENIED_SCOPE';

export interface PermissionDecision {
  allowed: boolean;
  reasonCode: PermissionReasonCode;
  boundary: 'DEMO_LOCAL_SIMULATION' | 'SERVER_REQUIRED';
}

const VALID_ACTIONS_SET = new Set<string>(PERMISSION_ACTIONS);
const VALID_ENTITIES_SET = new Set<string>(PERMISSION_ENTITY_TYPES);
const PRIVATE_ONLY_ENTITIES = new Set<PermissionEntityType>(['DRAFT', 'FAVORITE', 'COMPARE_SET']);
const ADMIN_ROLES = new Set<string>(['admin', 'super_admin']);
const KNOWN_ROLES = new Set<string>([
  'guest',
  'seeker',
  'tenant',
  'roommate',
  'property_owner',
  'landlord',
  'owner',
  'rental_operator',
  'operator',
  'master_tenant',
  'broker',
  'broker_agency',
  'agency_owner',
  'agency_manager',
  'property_manager',
  'building_manager',
  'accountant',
  'service_provider',
  'org_admin',
  'admin',
  'super_admin',
]);

const MANAGER_ROLES = new Set<string>([
  'landlord',
  'owner',
  'property_owner',
  'rental_operator',
  'operator',
  'master_tenant',
  'broker_agency',
  'agency_owner',
  'agency_manager',
  'property_manager',
  'org_admin',
]);

const OWNER_ALLOWED_ACTIONS: Record<PermissionEntityType, readonly PermissionAction[]> = {
  DRAFT: ['READ', 'CREATE', 'UPDATE', 'DELETE'],
  FAVORITE: ['READ', 'CREATE', 'UPDATE', 'DELETE'],
  COMPARE_SET: ['READ', 'CREATE', 'UPDATE', 'DELETE', 'SHARE'],
  RENTAL_JOURNEY: ['READ', 'CREATE', 'UPDATE', 'DELETE', 'EXPORT'],
  MESSAGE: ['READ', 'CREATE'],
  APPOINTMENT: ['READ', 'CREATE', 'UPDATE', 'REVOKE'],
  OFFER: ['READ', 'CREATE', 'UPDATE', 'APPROVE', 'REVOKE'], // APPROVE strictly blocked when isLastActor=true (no self-accept!)
  RENTAL_REQUEST: ['READ', 'CREATE', 'UPDATE', 'REVOKE', 'SHARE'],
  RENTAL_PASSPORT: ['READ', 'CREATE', 'UPDATE', 'DELETE', 'SHARE', 'REVOKE', 'EXPORT'],
  GROUP: ['READ', 'CREATE', 'UPDATE', 'DELETE', 'SHARE', 'REVOKE'],
  BROKER_LEAD: ['READ', 'CREATE', 'UPDATE', 'SHARE', 'REVOKE'],
  COMMISSION_STATEMENT: ['READ', 'EXPORT'], // Owner/broker can read/export own statement; CANNOT self-APPROVE/DELETE
  SERVICE_REQUEST: ['READ', 'CREATE', 'UPDATE', 'REVOKE'],
};

const PARTICIPANT_ALLOWED_ACTIONS: Partial<Record<PermissionEntityType, readonly PermissionAction[]>> = {
  MESSAGE: ['READ', 'CREATE'],
  APPOINTMENT: ['READ', 'UPDATE', 'REVOKE'],
  OFFER: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'], // APPROVE checked against isLastActor!
  RENTAL_REQUEST: ['READ', 'UPDATE'],
  GROUP: ['READ', 'UPDATE'],
  RENTAL_JOURNEY: ['READ'],
  SERVICE_REQUEST: ['READ', 'UPDATE', 'APPROVE'],
};

const ORG_ROLE_ALLOWED_ACTIONS: Partial<Record<PermissionEntityType, readonly PermissionAction[]>> = {
  APPOINTMENT: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
  OFFER: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
  RENTAL_REQUEST: ['READ', 'APPROVE', 'REVOKE'],
  BROKER_LEAD: ['READ', 'CREATE', 'UPDATE', 'SHARE', 'REVOKE'],
  COMMISSION_STATEMENT: ['READ', 'APPROVE', 'REVOKE', 'EXPORT'],
  SERVICE_REQUEST: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
};

const ADMIN_ALLOWED_ACTIONS: Partial<Record<PermissionEntityType, readonly PermissionAction[]>> = {
  RENTAL_JOURNEY: ['READ'],
  APPOINTMENT: ['READ', 'REVOKE'],
  OFFER: ['READ', 'REVOKE'],
  RENTAL_REQUEST: ['READ', 'REVOKE'],
  GROUP: ['READ', 'REVOKE'],
  BROKER_LEAD: ['READ', 'REVOKE'],
  COMMISSION_STATEMENT: ['READ', 'APPROVE', 'REVOKE', 'EXPORT'],
  SERVICE_REQUEST: ['READ', 'REVOKE'],
  // Admin CANNOT read/update/delete private DRAFT/FAVORITE/COMPARE_SET, MESSAGE, or RENTAL_PASSPORT
};

export function authorizeEntityAction(
  actor: PermissionActor | null | undefined,
  action: PermissionAction,
  target: PermissionTarget | null | undefined,
  mode: 'DEMO_LOCAL' | 'CONNECTED_BETA' = 'DEMO_LOCAL'
): PermissionDecision {
  const boundary = mode === 'CONNECTED_BETA' ? 'SERVER_REQUIRED' : 'DEMO_LOCAL_SIMULATION';

  // 1. Strict runtime validation (deny malformed input)
  if (
    !actor ||
    typeof actor !== 'object' ||
    typeof actor.userId !== 'string' ||
    !actor.userId.trim() ||
    typeof actor.role !== 'string' ||
    !Array.isArray(actor.organizationIds) ||
    !target ||
    typeof target !== 'object' ||
    typeof action !== 'string' ||
    !VALID_ACTIONS_SET.has(action) ||
    typeof target.entityType !== 'string' ||
    !VALID_ENTITIES_SET.has(target.entityType)
  ) {
    return { allowed: false, reasonCode: 'DENIED_INVALID_INPUT', boundary };
  }

  if (!KNOWN_ROLES.has(actor.role)) {
    return { allowed: false, reasonCode: 'DENIED_ROLE', boundary };
  }

  const nowMs = typeof target.nowMs === 'number' && Number.isFinite(target.nowMs) ? target.nowMs : Date.now();
  const hasOwner = typeof target.ownerUserId === 'string' && target.ownerUserId.trim().length > 0;
  const hasTargetWs = typeof target.workspaceId === 'string' && target.workspaceId.trim().length > 0;
  const hasActorWs = typeof actor.workspaceId === 'string' && actor.workspaceId.trim().length > 0;

  // 2. Private entities: strictly require ownerUserId + matching workspace (even admin denied!)
  if (PRIVATE_ONLY_ENTITIES.has(target.entityType)) {
    if (!hasOwner) {
      return { allowed: false, reasonCode: 'DENIED_MISSING_OWNER', boundary };
    }
    if (target.ownerUserId !== actor.userId) {
      return { allowed: false, reasonCode: 'DENIED_CROSS_ACCOUNT', boundary };
    }
    if (hasTargetWs) {
      if (!hasActorWs) {
        return { allowed: false, reasonCode: 'DENIED_MISSING_WORKSPACE', boundary };
      }
      if (target.workspaceId !== actor.workspaceId) {
        return { allowed: false, reasonCode: 'DENIED_SCOPE', boundary };
      }
    }
    const allowedOwner = OWNER_ALLOWED_ACTIONS[target.entityType];
    if (!allowedOwner.includes(action)) {
      return { allowed: false, reasonCode: 'DENIED_ROLE', boundary };
    }
    return { allowed: true, reasonCode: 'OWNER', boundary };
  }

  // 3. Explicit workspace isolation when target specifies workspaceId
  if (hasTargetWs && (!hasActorWs || actor.workspaceId !== target.workspaceId)) {
    // Allow explicit participants across workspaces (e.g., seeker <-> host negotiation)
    const isExplicitParticipant = Array.isArray(target.participantUserIds) && target.participantUserIds.includes(actor.userId);
    const isOrgMember =
      typeof target.organizationId === 'string' &&
      target.organizationId.trim().length > 0 &&
      actor.organizationIds.includes(target.organizationId);
    if (!isExplicitParticipant && !isOrgMember && !ADMIN_ROLES.has(actor.role)) {
      return { allowed: false, reasonCode: hasActorWs ? 'DENIED_SCOPE' : 'DENIED_MISSING_WORKSPACE', boundary };
    }
  }

  // 4. Owner rules (no self-approval on COMMISSION_STATEMENT or OFFER latest revision)
  if (hasOwner && target.ownerUserId === actor.userId) {
    if (action === 'APPROVE' && (target.entityType === 'COMMISSION_STATEMENT' || target.isLastActor)) {
      return { allowed: false, reasonCode: 'DENIED_SELF_APPROVAL', boundary };
    }
    if (OWNER_ALLOWED_ACTIONS[target.entityType].includes(action)) {
      return { allowed: true, reasonCode: 'OWNER', boundary };
    }
    return { allowed: false, reasonCode: 'DENIED_ROLE', boundary };
  }

  // 5. Explicit structured delegation grants (checked with revocation & expiry!)
  if (Array.isArray(target.delegationGrants)) {
    const grant = target.delegationGrants.find((g) => g && g.granteeUserId === actor.userId);
    if (grant) {
      if (grant.revokedAt) {
        return { allowed: false, reasonCode: 'DENIED_GRANT_REVOKED', boundary };
      }
      if (grant.expiresAt) {
        const expMs = Date.parse(grant.expiresAt);
        if (!Number.isFinite(expMs) || expMs <= nowMs) {
          return { allowed: false, reasonCode: 'DENIED_GRANT_EXPIRED', boundary };
        }
      }
      if (grant.grantedAt) {
        const grMs = Date.parse(grant.grantedAt);
        if (!Number.isFinite(grMs) || grMs > nowMs) {
          return { allowed: false, reasonCode: 'DENIED_GRANT_EXPIRED', boundary };
        }
      }
      // Recipients of RENTAL_PASSPORT cannot re-SHARE unless explicitly listed AND owner granted
      if (Array.isArray(grant.actions) && grant.actions.includes(action)) {
        if (target.entityType === 'RENTAL_PASSPORT' && action === 'SHARE') {
          return { allowed: false, reasonCode: 'DENIED_ROLE', boundary };
        }
        return { allowed: true, reasonCode: 'DELEGATED', boundary };
      }
      return { allowed: false, reasonCode: 'DENIED_ROLE', boundary };
    }
  }

  // Legacy delegatedToUserIds compatibility (least-privilege only; NEVER SHARE on RENTAL_PASSPORT)
  if (Array.isArray(target.delegatedToUserIds) && target.delegatedToUserIds.includes(actor.userId)) {
    if (
      action === 'READ' ||
      (target.entityType === 'BROKER_LEAD' && (action === 'UPDATE' || action === 'SHARE'))
    ) {
      return { allowed: true, reasonCode: 'DELEGATED', boundary };
    }
    return { allowed: false, reasonCode: 'DENIED_ROLE', boundary };
  }

  // 6. Explicit participants (strictly action-scoped; no self-approve!)
  if (Array.isArray(target.participantUserIds) && target.participantUserIds.includes(actor.userId)) {
    const allowedParticipant = PARTICIPANT_ALLOWED_ACTIONS[target.entityType] || [];
    if (action === 'APPROVE' && target.isLastActor) {
      return { allowed: false, reasonCode: 'DENIED_SELF_APPROVAL', boundary };
    }
    if (allowedParticipant.includes(action)) {
      return { allowed: true, reasonCode: 'PARTICIPANT', boundary };
    }
    return { allowed: false, reasonCode: 'DENIED_ROLE', boundary };
  }

  // 7. Organization-scoped operational records (no blanket org allow; never RENTAL_PASSPORT!)
  if (typeof target.organizationId === 'string' && target.organizationId.trim().length > 0) {
    if (actor.organizationIds.includes(target.organizationId)) {
      const allowedOrg = ORG_ROLE_ALLOWED_ACTIONS[target.entityType] || [];
      if (!allowedOrg.includes(action)) {
        return { allowed: false, reasonCode: 'DENIED_CROSS_ACCOUNT', boundary };
      }
      if ((action === 'APPROVE' || action === 'REVOKE' || action === 'EXPORT') && !MANAGER_ROLES.has(actor.role) && !ADMIN_ROLES.has(actor.role) && actor.role !== 'accountant') {
        return { allowed: false, reasonCode: 'DENIED_ROLE', boundary };
      }
      if (action === 'APPROVE' && target.isLastActor) {
        return { allowed: false, reasonCode: 'DENIED_SELF_APPROVAL', boundary };
      }
      return { allowed: true, reasonCode: 'ORG_SCOPED_ROLE', boundary };
    }
    if (!ADMIN_ROLES.has(actor.role)) {
      return { allowed: false, reasonCode: 'DENIED_CROSS_ORG', boundary };
    }
  }

  // 8. Scoped Admin moderation (explicit allowlist only — NOT blanket superuser access)
  if (ADMIN_ROLES.has(actor.role)) {
    const allowedAdmin = ADMIN_ALLOWED_ACTIONS[target.entityType] || [];
    if (allowedAdmin.includes(action)) {
      return { allowed: true, reasonCode: 'ADMIN_MODERATION', boundary };
    }
    return { allowed: false, reasonCode: 'DENIED_ROLE', boundary };
  }

  // Default: DENY
  return { allowed: false, reasonCode: 'DENIED_CROSS_ACCOUNT', boundary };
}
