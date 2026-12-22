/**
 * Canonical Permission Matrix 3.0 (Prompt 10 — BATCH 03–04 / N08 & N09)
 *
 * Strictly DENY-BY-DEFAULT with ABSOLUTE-DENY invariants evaluated BEFORE
 * every allow branch (so NO delegation grant, participant entry, org membership,
 * or admin role can bypass them!).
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
  grantId?: string;
  grantorUserId?: string;
  granteeUserId: string;
  entityType?: PermissionEntityType;
  organizationId?: string;
  workspaceId?: string;
  actions: readonly PermissionAction[];
  effectiveAt?: string;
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
  /** True when actor submitted the latest version/offer/appointment and tries to self-approve. */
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
const MODERATION_ROLES = new Set<string>(['moderator', 'admin', 'super_admin']);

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
  'moderator',
  'org_admin',
  'admin',
  'super_admin',
]);

const OWNER_ALLOWED_ACTIONS: Record<PermissionEntityType, readonly PermissionAction[]> = {
  DRAFT: ['READ', 'CREATE', 'UPDATE', 'DELETE'],
  FAVORITE: ['READ', 'CREATE', 'UPDATE', 'DELETE'],
  COMPARE_SET: ['READ', 'CREATE', 'UPDATE', 'DELETE', 'SHARE'],
  RENTAL_JOURNEY: ['READ', 'CREATE', 'UPDATE', 'DELETE', 'EXPORT'],
  MESSAGE: ['READ', 'CREATE'],
  APPOINTMENT: ['READ', 'CREATE', 'UPDATE', 'REVOKE'],
  OFFER: ['READ', 'CREATE', 'UPDATE', 'APPROVE', 'REVOKE'], // Self-approval blocked unconditionally by absolute-deny rule
  RENTAL_REQUEST: ['READ', 'CREATE', 'UPDATE', 'REVOKE', 'SHARE'],
  RENTAL_PASSPORT: ['READ', 'CREATE', 'UPDATE', 'DELETE', 'SHARE', 'REVOKE', 'EXPORT'],
  GROUP: ['READ', 'CREATE', 'UPDATE', 'DELETE', 'SHARE', 'REVOKE'],
  BROKER_LEAD: ['READ', 'CREATE', 'UPDATE', 'SHARE', 'REVOKE'],
  COMMISSION_STATEMENT: ['READ', 'EXPORT'], // Owner/broker can never self-approve or delete
  SERVICE_REQUEST: ['READ', 'CREATE', 'UPDATE', 'REVOKE'],
};

const PARTICIPANT_ALLOWED_ACTIONS: Partial<Record<PermissionEntityType, readonly PermissionAction[]>> = {
  MESSAGE: ['READ', 'CREATE'],
  APPOINTMENT: ['READ', 'UPDATE', 'REVOKE'],
  OFFER: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'], // Self-approval blocked unconditionally above
  RENTAL_REQUEST: ['READ', 'UPDATE'],
  GROUP: ['READ', 'UPDATE'],
  RENTAL_JOURNEY: ['READ'],
  SERVICE_REQUEST: ['READ', 'UPDATE', 'APPROVE'],
};

/**
 * N09 — Explicit role-specific organization permission maps.
 * Shared organization membership NEVER grants blanket READ/CREATE/UPDATE!
 */
const ROLE_ORG_SCOPES: Record<string, Partial<Record<PermissionEntityType, readonly PermissionAction[]>>> = {
  landlord: {
    APPOINTMENT: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
    OFFER: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
    RENTAL_REQUEST: ['READ', 'APPROVE', 'REVOKE'],
    BROKER_LEAD: ['READ', 'CREATE', 'UPDATE', 'SHARE', 'REVOKE'],
    COMMISSION_STATEMENT: ['READ', 'APPROVE', 'REVOKE', 'EXPORT'],
    SERVICE_REQUEST: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
  },
  owner: {
    APPOINTMENT: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
    OFFER: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
    RENTAL_REQUEST: ['READ', 'APPROVE', 'REVOKE'],
    BROKER_LEAD: ['READ', 'CREATE', 'UPDATE', 'SHARE', 'REVOKE'],
    COMMISSION_STATEMENT: ['READ', 'APPROVE', 'REVOKE', 'EXPORT'],
    SERVICE_REQUEST: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
  },
  property_owner: {
    APPOINTMENT: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
    OFFER: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
    RENTAL_REQUEST: ['READ', 'APPROVE', 'REVOKE'],
    BROKER_LEAD: ['READ', 'SHARE'],
    COMMISSION_STATEMENT: ['READ', 'APPROVE', 'REVOKE', 'EXPORT'],
    SERVICE_REQUEST: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
  },
  rental_operator: {
    APPOINTMENT: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
    OFFER: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
    RENTAL_REQUEST: ['READ', 'APPROVE', 'REVOKE'],
    BROKER_LEAD: ['READ', 'CREATE', 'UPDATE', 'SHARE', 'REVOKE'],
    COMMISSION_STATEMENT: ['READ', 'APPROVE', 'REVOKE', 'EXPORT'],
    SERVICE_REQUEST: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
  },
  operator: {
    APPOINTMENT: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
    OFFER: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
    RENTAL_REQUEST: ['READ', 'APPROVE', 'REVOKE'],
    BROKER_LEAD: ['READ', 'CREATE', 'UPDATE', 'SHARE', 'REVOKE'],
    COMMISSION_STATEMENT: ['READ', 'APPROVE', 'REVOKE', 'EXPORT'],
    SERVICE_REQUEST: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
  },
  master_tenant: {
    APPOINTMENT: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
    OFFER: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
    RENTAL_REQUEST: ['READ', 'APPROVE', 'REVOKE'],
    BROKER_LEAD: ['READ', 'SHARE'],
    SERVICE_REQUEST: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
  },
  property_manager: {
    APPOINTMENT: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
    OFFER: ['READ', 'UPDATE'],
    RENTAL_REQUEST: ['READ', 'APPROVE'],
    SERVICE_REQUEST: ['READ', 'UPDATE', 'APPROVE'],
  },
  building_manager: {
    APPOINTMENT: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
    SERVICE_REQUEST: ['READ', 'UPDATE', 'APPROVE'],
  },
  broker: {
    BROKER_LEAD: ['READ', 'CREATE', 'UPDATE', 'SHARE'],
    COMMISSION_STATEMENT: ['READ', 'EXPORT'], // Broker CANNOT approve commissions or edit appointments/listings
  },
  broker_agency: {
    BROKER_LEAD: ['READ', 'CREATE', 'UPDATE', 'SHARE', 'REVOKE'],
    COMMISSION_STATEMENT: ['READ', 'EXPORT'],
  },
  agency_owner: {
    BROKER_LEAD: ['READ', 'CREATE', 'UPDATE', 'SHARE', 'REVOKE'],
    COMMISSION_STATEMENT: ['READ', 'EXPORT'],
  },
  agency_manager: {
    BROKER_LEAD: ['READ', 'CREATE', 'UPDATE', 'SHARE', 'REVOKE'],
    COMMISSION_STATEMENT: ['READ', 'EXPORT'],
  },
  accountant: {
    COMMISSION_STATEMENT: ['READ', 'EXPORT'], // Accountant CANNOT read private messages, passports, or leads
  },
  service_provider: {
    SERVICE_REQUEST: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'], // Service provider CANNOT view passports/commissions/leads
  },
  org_admin: {
    APPOINTMENT: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
    OFFER: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
    RENTAL_REQUEST: ['READ', 'APPROVE', 'REVOKE'],
    BROKER_LEAD: ['READ', 'CREATE', 'UPDATE', 'SHARE', 'REVOKE'],
    COMMISSION_STATEMENT: ['READ', 'APPROVE', 'REVOKE', 'EXPORT'],
    SERVICE_REQUEST: ['READ', 'UPDATE', 'APPROVE', 'REVOKE'],
  },
};

const MODERATION_ALLOWED_ACTIONS: Partial<Record<PermissionEntityType, readonly PermissionAction[]>> = {
  RENTAL_JOURNEY: ['READ'],
  APPOINTMENT: ['READ', 'REVOKE'],
  OFFER: ['READ', 'REVOKE'],
  RENTAL_REQUEST: ['READ', 'REVOKE'],
  GROUP: ['READ', 'REVOKE'],
  BROKER_LEAD: ['READ', 'REVOKE'],
  SERVICE_REQUEST: ['READ', 'REVOKE'],
};

const ADMIN_ALLOWED_ACTIONS: Partial<Record<PermissionEntityType, readonly PermissionAction[]>> = {
  ...MODERATION_ALLOWED_ACTIONS,
  COMMISSION_STATEMENT: ['READ', 'APPROVE', 'REVOKE', 'EXPORT'], // Self-approval blocked unconditionally above!
};

export function authorizeEntityAction(
  actor: PermissionActor | null | undefined,
  action: PermissionAction,
  target: PermissionTarget | null | undefined,
  mode: 'DEMO_LOCAL' | 'CONNECTED_BETA' = 'DEMO_LOCAL'
): PermissionDecision {
  const boundary = mode === 'CONNECTED_BETA' ? 'SERVER_REQUIRED' : 'DEMO_LOCAL_SIMULATION';

  // ==========================================================
  // STEP 1: ABSOLUTE-DENY INVARIANTS (N08 — BEFORE every allow branch!)
  // ==========================================================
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
  const isOwner = hasOwner && target.ownerUserId === actor.userId;

  // Absolute self-approval prohibition (NO delegation / participant / org / admin bypass!)
  if (action === 'APPROVE') {
    if (target.isLastActor) {
      return { allowed: false, reasonCode: 'DENIED_SELF_APPROVAL', boundary };
    }
    if (target.entityType === 'COMMISSION_STATEMENT' && isOwner) {
      return { allowed: false, reasonCode: 'DENIED_SELF_APPROVAL', boundary };
    }
  }

  // Absolute prohibition: non-owner CANNOT re-SHARE a Rental Passport (even via delegation!)
  if (target.entityType === 'RENTAL_PASSPORT' && action === 'SHARE' && !isOwner) {
    return { allowed: false, reasonCode: 'DENIED_ROLE', boundary };
  }

  // Absolute private-entity isolation: DRAFT / FAVORITE / COMPARE_SET require valid owner + matching workspace
  if (PRIVATE_ONLY_ENTITIES.has(target.entityType)) {
    if (!hasOwner) {
      return { allowed: false, reasonCode: 'DENIED_MISSING_OWNER', boundary };
    }
    if (!isOwner) {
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
    return OWNER_ALLOWED_ACTIONS[target.entityType].includes(action)
      ? { allowed: true, reasonCode: 'OWNER', boundary }
      : { allowed: false, reasonCode: 'DENIED_ROLE', boundary };
  }

  // Check explicit delegation grant revocation/expiry BEFORE any fallback allow
  const matchingGrant = Array.isArray(target.delegationGrants)
    ? target.delegationGrants.find((g) => g && g.granteeUserId === actor.userId)
    : undefined;
  if (matchingGrant) {
    if (matchingGrant.revokedAt) {
      return { allowed: false, reasonCode: 'DENIED_GRANT_REVOKED', boundary };
    }
    if (matchingGrant.grantorUserId && matchingGrant.grantorUserId === actor.userId) {
      return { allowed: false, reasonCode: 'DENIED_SELF_APPROVAL', boundary };
    }
    if (matchingGrant.expiresAt) {
      const expMs = Date.parse(matchingGrant.expiresAt);
      if (!Number.isFinite(expMs) || expMs <= nowMs) {
        return { allowed: false, reasonCode: 'DENIED_GRANT_EXPIRED', boundary };
      }
    }
    const startTs = matchingGrant.effectiveAt || matchingGrant.grantedAt;
    if (startTs) {
      const startMs = Date.parse(startTs);
      if (!Number.isFinite(startMs) || startMs > nowMs) {
        return { allowed: false, reasonCode: 'DENIED_GRANT_EXPIRED', boundary };
      }
    }
    if (matchingGrant.entityType && matchingGrant.entityType !== target.entityType) {
      return { allowed: false, reasonCode: 'DENIED_SCOPE', boundary };
    }
    if (matchingGrant.organizationId && target.organizationId && matchingGrant.organizationId !== target.organizationId) {
      return { allowed: false, reasonCode: 'DENIED_CROSS_ORG', boundary };
    }
    if (matchingGrant.workspaceId && target.workspaceId && matchingGrant.workspaceId !== target.workspaceId) {
      return { allowed: false, reasonCode: 'DENIED_SCOPE', boundary };
    }
  }

  // ==========================================================
  // STEP 2: SCOPED ALLOW PATHS (strictly deny-by-default)
  // ==========================================================
  if (hasTargetWs && (!hasActorWs || actor.workspaceId !== target.workspaceId)) {
    const isExplicitParticipant = Array.isArray(target.participantUserIds) && target.participantUserIds.includes(actor.userId);
    const isOrgMember =
      typeof target.organizationId === 'string' &&
      target.organizationId.trim().length > 0 &&
      actor.organizationIds.includes(target.organizationId);
    if (!isExplicitParticipant && !isOrgMember && !MODERATION_ROLES.has(actor.role)) {
      return { allowed: false, reasonCode: hasActorWs ? 'DENIED_SCOPE' : 'DENIED_MISSING_WORKSPACE', boundary };
    }
  }

  // Owner scoped actions
  if (isOwner) {
    return OWNER_ALLOWED_ACTIONS[target.entityType].includes(action)
      ? { allowed: true, reasonCode: 'OWNER', boundary }
      : { allowed: false, reasonCode: 'DENIED_ROLE', boundary };
  }

  // Valid, non-revoked, non-expired structured delegation grant
  if (matchingGrant) {
    if (Array.isArray(matchingGrant.actions) && matchingGrant.actions.includes(action)) {
      return { allowed: true, reasonCode: 'DELEGATED', boundary };
    }
    return { allowed: false, reasonCode: 'DENIED_ROLE', boundary };
  }

  // Legacy delegatedToUserIds (least-privilege only)
  if (Array.isArray(target.delegatedToUserIds) && target.delegatedToUserIds.includes(actor.userId)) {
    if (
      action === 'READ' ||
      (target.entityType === 'BROKER_LEAD' && (action === 'UPDATE' || action === 'SHARE'))
    ) {
      return { allowed: true, reasonCode: 'DELEGATED', boundary };
    }
    return { allowed: false, reasonCode: 'DENIED_ROLE', boundary };
  }

  // Explicit participant scoped actions
  if (Array.isArray(target.participantUserIds) && target.participantUserIds.includes(actor.userId)) {
    const allowedParticipant = PARTICIPANT_ALLOWED_ACTIONS[target.entityType] || [];
    if (allowedParticipant.includes(action)) {
      return { allowed: true, reasonCode: 'PARTICIPANT', boundary };
    }
    return { allowed: false, reasonCode: 'DENIED_ROLE', boundary };
  }

  // N09 — Role-specific organization scopes (never blanket org access!)
  if (typeof target.organizationId === 'string' && target.organizationId.trim().length > 0) {
    if (actor.organizationIds.includes(target.organizationId)) {
      const roleScope = ROLE_ORG_SCOPES[actor.role]?.[target.entityType] || [];
      if (roleScope.includes(action)) {
        return { allowed: true, reasonCode: 'ORG_SCOPED_ROLE', boundary };
      }
      if (!MODERATION_ROLES.has(actor.role)) {
        return { allowed: false, reasonCode: 'DENIED_ROLE', boundary };
      }
    }
    if (!MODERATION_ROLES.has(actor.role)) {
      return { allowed: false, reasonCode: 'DENIED_CROSS_ORG', boundary };
    }
  }

  // Scoped Moderator / Admin actions (NO private entities, NO messages, NO passport!)
  if (MODERATION_ROLES.has(actor.role)) {
    const map = ADMIN_ROLES.has(actor.role) ? ADMIN_ALLOWED_ACTIONS : MODERATION_ALLOWED_ACTIONS;
    const allowedMod = map[target.entityType] || [];
    if (allowedMod.includes(action)) {
      return { allowed: true, reasonCode: 'ADMIN_MODERATION', boundary };
    }
    return { allowed: false, reasonCode: 'DENIED_ROLE', boundary };
  }

  // Default: DENY
  return { allowed: false, reasonCode: 'DENIED_CROSS_ACCOUNT', boundary };
}
