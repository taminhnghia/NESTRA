import {
  pgTable,
  pgPolicy,
  text,
  integer,
  boolean,
  doublePrecision,
  timestamp,
  jsonb,
  primaryKey,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const users = pgTable(
  'users',
  {
    id: text('id').primaryKey(), // Firebase Auth UID
    email: text('email').notNull(),
    displayName: text('display_name').notNull(),
    platformRole: text('platform_role').notNull().default('USER'), // USER | ADMIN | SUPER_ADMIN
    photoUrl: text('photo_url'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('users_email_idx').on(table.email)]
);

export const organizations = pgTable('organizations', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull(),
  operatingModel: text('operating_model').notNull().default('MASTER_LEASE'),
  createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const organizationMembers = pgTable(
  'organization_members',
  {
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text('role').notNull().default('operator_staff'),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.organizationId, table.userId] })]
);

export const masterLeases = pgTable(
  'master_leases',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    contractCode: text('contract_code').notNull(),
    ownerId: text('owner_id').notNull(),
    ownerName: text('owner_name').notNull().default(''),
    buildingId: text('building_id').notNull(),
    buildingName: text('building_name').notNull().default(''),
    scopesJson: jsonb('scopes_json').notNull(),
    startDate: text('start_date').notNull(),
    endDate: text('end_date').notNull(),
    monthlyRent: integer('monthly_rent').notNull(),
    paymentCycle: text('payment_cycle').notNull().default('MONTHLY'),
    dueDay: integer('due_day').notNull().default(5),
    prepaidMonths: integer('prepaid_months').notNull().default(0),
    depositPaidAmount: integer('deposit_paid_amount').notNull().default(0),
    depositPaidHeld: integer('deposit_paid_held').notNull().default(0),
    rentFreeDays: integer('rent_free_days').notNull().default(0),
    renovationGraceDays: integer('renovation_grace_days').notNull().default(0),
    escalationType: text('escalation_type').notNull().default('NONE'),
    escalationValue: doublePrecision('escalation_value').notNull().default(0),
    escalationCapPercent: doublePrecision('escalation_cap_percent'),
    subleaseAllowed: boolean('sublease_allowed').notNull().default(true),
    renovationAllowed: boolean('renovation_allowed').notNull().default(true),
    status: text('status').notNull().default('DRAFT'),
    version: integer('version').notNull().default(1),
    notes: text('notes'),
    createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('master_leases_org_idx').on(table.organizationId),
    pgPolicy('master_leases_org_isolation', {
      for: 'all',
      using: sql`${table.organizationId} = current_setting('app.current_org_id', true) AND EXISTS (SELECT 1 FROM organization_members m WHERE m.organization_id = ${table.organizationId} AND m.user_id = current_setting('app.current_user_uid', true) AND m.active = true)`,
      withCheck: sql`${table.organizationId} = current_setting('app.current_org_id', true) AND EXISTS (SELECT 1 FROM organization_members m WHERE m.organization_id = ${table.organizationId} AND m.user_id = current_setting('app.current_user_uid', true) AND m.active = true)`,
    }),
  ]
);

export const commissionPolicies = pgTable(
  'commission_policies',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    policyCode: text('policy_code').notNull(),
    name: text('name').notNull(),
    version: integer('version').notNull().default(1),
    scopeType: text('scope_type').notNull().default('ORGANIZATION'),
    scopeId: text('scope_id'),
    commissionType: text('commission_type').notNull(),
    calculationBasis: text('calculation_basis').notNull(),
    percentage: doublePrecision('percentage').notNull().default(0),
    fixedAmount: integer('fixed_amount').notNull().default(0),
    campaignBonus: integer('campaign_bonus').notNull().default(0),
    minimumAmount: integer('minimum_amount'),
    maximumAmount: integer('maximum_amount'),
    minContractMonths: integer('min_contract_months').notNull().default(6),
    requireSignedContract: boolean('require_signed_contract').notNull().default(true),
    requireMoveIn: boolean('require_move_in').notNull().default(false),
    requireFirstMonthPaid: boolean('require_first_month_paid').notNull().default(true),
    holdingDays: integer('holding_days').notNull().default(0),
    priority: integer('priority').notNull().default(10),
    stackable: boolean('stackable').notNull().default(false),
    active: boolean('active').notNull().default(true),
    effectiveFrom: text('effective_from').notNull(),
    effectiveTo: text('effective_to'),
    splitsJson: jsonb('splits_json'),
    notes: text('notes'),
    createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('commission_policies_org_idx').on(table.organizationId),
    pgPolicy('commission_policies_org_isolation', {
      for: 'all',
      using: sql`${table.organizationId} = current_setting('app.current_org_id', true) AND EXISTS (SELECT 1 FROM organization_members m WHERE m.organization_id = ${table.organizationId} AND m.user_id = current_setting('app.current_user_uid', true) AND m.active = true)`,
      withCheck: sql`${table.organizationId} = current_setting('app.current_org_id', true) AND EXISTS (SELECT 1 FROM organization_members m WHERE m.organization_id = ${table.organizationId} AND m.user_id = current_setting('app.current_user_uid', true) AND m.active = true)`,
    }),
  ]
);

export const approvalRequests = pgTable(
  'approval_requests',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    requestCode: text('request_code').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    amount: integer('amount'),
    currentLevel: integer('current_level').notNull().default(1),
    totalLevels: integer('total_levels').notNull().default(3),
    status: text('status').notNull().default('PENDING'),
    requestedBy: text('requested_by').notNull(),
    requestedByName: text('requested_by_name').notNull(),
    decidedBy: text('decided_by'),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    decisionNote: text('decision_note'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('approval_requests_org_idx').on(table.organizationId),
    pgPolicy('approval_requests_org_isolation', {
      for: 'all',
      using: sql`${table.organizationId} = current_setting('app.current_org_id', true) AND EXISTS (SELECT 1 FROM organization_members m WHERE m.organization_id = ${table.organizationId} AND m.user_id = current_setting('app.current_user_uid', true) AND m.active = true)`,
      withCheck: sql`${table.organizationId} = current_setting('app.current_org_id', true) AND EXISTS (SELECT 1 FROM organization_members m WHERE m.organization_id = ${table.organizationId} AND m.user_id = current_setting('app.current_user_uid', true) AND m.active = true)`,
    }),
  ]
);

export const approvalSteps = pgTable(
  'approval_steps',
  {
    id: text('id').primaryKey(),
    requestId: text('request_id')
      .notNull()
      .references(() => approvalRequests.id, { onDelete: 'cascade' }),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    level: integer('level').notNull(),
    requiredRole: text('required_role').notNull(),
    stepTitle: text('step_title').notNull(),
    status: text('status').notNull().default('PENDING'),
    decidedBy: text('decided_by'),
    decidedByName: text('decided_by_name'),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    comment: text('comment'),
  },
  (table) => [
    index('approval_steps_req_idx').on(table.requestId),
    pgPolicy('approval_steps_org_isolation', {
      for: 'all',
      using: sql`${table.organizationId} = current_setting('app.current_org_id', true) AND EXISTS (SELECT 1 FROM organization_members m WHERE m.organization_id = ${table.organizationId} AND m.user_id = current_setting('app.current_user_uid', true) AND m.active = true)`,
      withCheck: sql`${table.organizationId} = current_setting('app.current_org_id', true) AND EXISTS (SELECT 1 FROM organization_members m WHERE m.organization_id = ${table.organizationId} AND m.user_id = current_setting('app.current_user_uid', true) AND m.active = true)`,
    }),
  ]
);

export const settlementStatements = pgTable(
  'settlement_statements',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    settlementCode: text('settlement_code').notNull(),
    ownerId: text('owner_id').notNull(),
    buildingId: text('building_id').notNull(),
    period: text('period').notNull(),
    model: text('model').notNull(),
    eligibleRevenue: integer('eligible_revenue').notNull().default(0),
    eligibleExpenses: integer('eligible_expenses').notNull().default(0),
    depositsExcluded: integer('deposits_excluded').notNull().default(0),
    managementFeeAmount: integer('management_fee_amount').notNull().default(0),
    ownerAmount: integer('owner_amount').notNull().default(0),
    operatorAmount: integer('operator_amount').notNull().default(0),
    status: text('status').notNull().default('PENDING_APPROVAL'),
    isFrozen: boolean('is_frozen').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('settlement_statements_org_idx').on(table.organizationId),
    pgPolicy('settlement_statements_org_isolation', {
      for: 'all',
      using: sql`${table.organizationId} = current_setting('app.current_org_id', true) AND EXISTS (SELECT 1 FROM organization_members m WHERE m.organization_id = ${table.organizationId} AND m.user_id = current_setting('app.current_user_uid', true) AND m.active = true)`,
      withCheck: sql`${table.organizationId} = current_setting('app.current_org_id', true) AND EXISTS (SELECT 1 FROM organization_members m WHERE m.organization_id = ${table.organizationId} AND m.user_id = current_setting('app.current_user_uid', true) AND m.active = true)`,
    }),
  ]
);

export const contracts = pgTable(
  'contracts',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    contractCode: text('contract_code').notNull(),
    roomId: text('room_id').notNull(),
    buildingName: text('building_name').notNull(),
    roomCode: text('room_code').notNull(),
    tenantUserId: text('tenant_user_id'),
    tenantName: text('tenant_name').notNull(),
    monthlyRent: integer('monthly_rent').notNull(),
    depositHeld: integer('deposit_held').notNull().default(0),
    startDate: text('start_date').notNull(),
    endDate: text('end_date').notNull(),
    status: text('status').notNull().default('ACTIVE'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('contracts_org_idx').on(table.organizationId),
    pgPolicy('contracts_org_isolation', {
      for: 'all',
      using: sql`${table.organizationId} = current_setting('app.current_org_id', true) AND (${table.tenantUserId} = current_setting('app.current_user_uid', true) OR EXISTS (SELECT 1 FROM organization_members m WHERE m.organization_id = ${table.organizationId} AND m.user_id = current_setting('app.current_user_uid', true) AND m.active = true))`,
      withCheck: sql`${table.organizationId} = current_setting('app.current_org_id', true) AND EXISTS (SELECT 1 FROM organization_members m WHERE m.organization_id = ${table.organizationId} AND m.user_id = current_setting('app.current_user_uid', true) AND m.active = true)`,
    }),
  ]
);
