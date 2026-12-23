import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { and, desc, eq } from 'drizzle-orm';
import {
  withRlsContext,
  masterLeases,
  commissionPolicies,
  approvalRequests,
  approvalSteps,
  settlementStatements,
  contracts,
} from './src/db/index.ts';
import { upsertAuthenticatedUser, getUserOrgMembership } from './src/db/users.ts';
import { requireAuth, type AuthenticatedRequest } from './src/middleware/auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3000);
const DEFAULT_ORG_ID = 'org-nestra-saigon';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Minimal security headers for API & HTML responses
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

function pickString(v: unknown, maxLen = 200): string {
  if (typeof v !== 'string') return '';
  return v.trim().slice(0, maxLen);
}

function pickInt(v: unknown, min = 0, max = 100_000_000_000): number | null {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return null;
  const rounded = Math.round(n);
  if (rounded < min || rounded > max) return null;
  return rounded;
}

function resolveOrgId(req: Request): string {
  const fromQuery = pickString(req.query.organizationId, 80);
  const fromHeader = pickString(req.headers['x-organization-id'], 80);
  const candidate = fromQuery || fromHeader || DEFAULT_ORG_ID;
  return /^[a-zA-Z0-9_-]{3,80}$/.test(candidate) ? candidate : DEFAULT_ORG_ID;
}

function isDbConfigured(): boolean {
  return Boolean(process.env.SQL_HOST && process.env.SQL_USER && process.env.SQL_DB_NAME);
}

// Health endpoint (no DB probe on startup/health)
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'nestra-platform' });
});

// Non-secret runtime status for Admin System Status panel (§16–§17)
app.get('/api/system/status', (_req: Request, res: Response) => {
  const dbConfigured = isDbConfigured();
  const firebaseAdminConfigured = Boolean(process.env.FIREBASE_PROJECT_ID);
  const paymentWebhookConfigured = Boolean(process.env.PAYMENT_WEBHOOK_SECRET);
  const dataMode = process.env.VITE_DATA_MODE === 'CONNECTED' ? 'CONNECTED' : 'DEMO_LOCAL';
  const deploymentEnv = process.env.DEPLOY_ENV || (isProduction ? 'PREVIEW' : 'DEVELOPMENT');
  res.json({
    appVersion: '3.1.0-beta.1',
    deploymentEnv,
    dataMode,
    schemaVersion: 8,
    dbConfigured,
    firebaseAdminConfigured,
    paymentWebhookConfigured,
    notificationsMode: 'IN_APP_DEMO_ONLY',
    storageStatus: 'NOT_CONFIGURED',
    nestraProSyncStatus: 'DECOUPLED_INTERFACE_ONLY',
    timestamp: new Date().toISOString(),
  });
});

// Payment webhook skeleton (NEVER trusts client-side redirect PAID spoofing)
app.post('/api/payments/webhook', (req: Request, res: Response) => {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET;
  const sig = pickString(req.headers['x-webhook-signature'], 200);
  const eventId = pickString(req.body?.eventId, 120);
  if (!secret || !isDbConfigured()) {
    res.status(503).json({
      error: 'SERVICE_NOT_CONFIGURED',
      message: 'Payment webhook secret or PostgreSQL is not configured. Demo Sandbox payments stay local.',
    });
    return;
  }
  if (!sig || !eventId) {
    res.status(401).json({
      error: 'WEBHOOK_SIGNATURE_REQUIRED',
      message: 'Missing verified webhook signature or eventId. Client-side PAID updates are rejected.',
    });
    return;
  }
  res.status(501).json({
    error: 'PAYMENT_WEBHOOK_MIGRATION_REQUIRED',
    message: 'Attach provider HMAC verification and V2.2 payments SQL migration before accepting live webhooks.',
  });
});

// Connected multi-user viewings API skeleton (strictly 503 when PostgreSQL is not configured — NO silent fallback)
app.get('/api/viewings', requireAuth, async (_req: AuthenticatedRequest, res: Response) => {
  if (!isDbConfigured()) {
    res.status(503).json({
      error: 'SERVICE_NOT_CONFIGURED',
      message: 'PostgreSQL is not configured for CONNECTED mode viewings.',
    });
    return;
  }
  res.status(501).json({
    error: 'VIEWINGS_TABLE_MIGRATION_REQUIRED',
    message: 'Run the V1.6 viewings SQL migration before serving live viewing requests.',
  });
});

app.post('/api/viewings', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const idempotencyKey = pickString(req.headers['idempotency-key'], 120);
  if (!idempotencyKey || idempotencyKey.length < 8) {
    res.status(400).json({ error: 'Idempotency-Key header (min 8 chars) is required.' });
    return;
  }
  const body = req.body || {};
  const listingId = pickString(body.listingId, 100);
  const roomId = pickString(body.roomId, 100);
  const visitDate = pickString(body.visitDate || body.preferredDate, 20);
  const timeSlot = pickString(body.timeSlot, 40);
  if (!listingId || !roomId || !visitDate || !timeSlot) {
    res.status(400).json({ error: 'listingId, roomId, visitDate, and timeSlot are required.' });
    return;
  }
  if (!isDbConfigured()) {
    res.status(503).json({
      error: 'SERVICE_NOT_CONFIGURED',
      message: 'PostgreSQL is not configured. Silent fallback to DEMO_LOCAL is disabled.',
    });
    return;
  }
  res.status(501).json({
    error: 'VIEWINGS_TABLE_MIGRATION_REQUIRED',
    message: 'Run the V1.6 viewings SQL migration before creating live viewing requests.',
  });
});

app.post('/api/viewings/:id/decision', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const viewingId = pickString(req.params.id, 100);
  const body = req.body || {};
  const decision = pickString(body.decision || body.status, 30);
  const allowed = new Set(['CONFIRMED', 'DECLINED', 'RESCHEDULED', 'COMPLETED', 'CANCELLED']);
  if (!viewingId || !allowed.has(decision)) {
    res.status(400).json({ error: 'Valid viewing id and decision are required.' });
    return;
  }
  if (!isDbConfigured()) {
    res.status(503).json({
      error: 'SERVICE_NOT_CONFIGURED',
      message: 'PostgreSQL is not configured. Silent fallback to DEMO_LOCAL is disabled.',
    });
    return;
  }
  res.status(501).json({
    error: 'VIEWINGS_TABLE_MIGRATION_REQUIRED',
    message: 'Run the V1.6 viewings SQL migration before updating live viewing decisions.',
  });
});

// Authenticated user sync & profile
app.get('/api/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const authUser = req.authUser!;
    const result = await upsertAuthenticatedUser({
      uid: authUser.uid,
      email: authUser.email,
      displayName: authUser.displayName,
      photoUrl: authUser.picture,
    });
    res.json({
      user: {
        id: result.user.id,
        email: result.user.email,
        displayName: result.user.displayName,
        platformRole: result.user.platformRole,
        photoUrl: result.user.photoUrl,
      },
      memberships: result.memberships,
    });
  } catch (error) {
    console.error('[api/me]', error);
    res.status(500).json({ error: 'Unable to load account profile.' });
  }
});

// Bootstrap ERP records scoped by PostgreSQL RLS
app.get('/api/erp/bootstrap', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = req.authUser!.uid;
    const organizationId = resolveOrgId(req);
    const membership = await getUserOrgMembership(uid, organizationId);
    if (!membership) {
      res.status(403).json({ error: 'Forbidden for this organization.' });
      return;
    }

    const payload = await withRlsContext({ userUid: uid, organizationId }, async (tx) => {
      const [leases, policies, approvals, steps, settlements, tenantContracts] = await Promise.all([
        tx.select().from(masterLeases).where(eq(masterLeases.organizationId, organizationId)).orderBy(desc(masterLeases.updatedAt)),
        tx.select().from(commissionPolicies).where(eq(commissionPolicies.organizationId, organizationId)).orderBy(desc(commissionPolicies.updatedAt)),
        tx.select().from(approvalRequests).where(eq(approvalRequests.organizationId, organizationId)).orderBy(desc(approvalRequests.createdAt)),
        tx.select().from(approvalSteps).where(eq(approvalSteps.organizationId, organizationId)),
        tx.select().from(settlementStatements).where(eq(settlementStatements.organizationId, organizationId)).orderBy(desc(settlementStatements.period)),
        tx.select().from(contracts).where(eq(contracts.organizationId, organizationId)).orderBy(desc(contracts.updatedAt)),
      ]);
      return { leases, policies, approvals, steps, settlements, contracts: tenantContracts };
    });

    res.json({ organizationId, role: membership.role, ...payload });
  } catch (error) {
    console.error('[api/erp/bootstrap]', error);
    res.status(500).json({ error: 'Unable to load ERP data.' });
  }
});

// Create / Update Master Lease (RLS-scoped)
app.post('/api/master-leases', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = req.authUser!.uid;
    const body = req.body || {};
    const organizationId = pickString(body.organizationId, 80) || resolveOrgId(req);
    const membership = await getUserOrgMembership(uid, organizationId);
    if (!membership) {
      res.status(403).json({ error: 'Forbidden for this organization.' });
      return;
    }

    const id = pickString(body.id, 100) || `ml-${Date.now()}`;
    const contractCode = pickString(body.contractCode, 60);
    const ownerId = pickString(body.ownerId, 100);
    const buildingId = pickString(body.buildingId, 100);
    const startDate = pickString(body.startDate, 20);
    const endDate = pickString(body.endDate, 20);
    const monthlyRent = pickInt(body.monthlyRent, 1, 50_000_000_000);
    const depositPaidAmount = pickInt(body.depositPaidAmount ?? 0, 0, 50_000_000_000) ?? 0;

    if (!contractCode || !ownerId || !buildingId || !startDate || !endDate || !monthlyRent || endDate <= startDate) {
      res.status(400).json({ error: 'Invalid master lease fields.' });
      return;
    }

    const allowedStatuses = new Set(['DRAFT', 'PENDING_APPROVAL', 'ACTIVE', 'EXPIRING_SOON', 'TERMINATED']);
    const statusRaw = pickString(body.status, 30) || 'DRAFT';
    const status = allowedStatuses.has(statusRaw) ? statusRaw : 'DRAFT';

    const saved = await withRlsContext({ userUid: uid, organizationId }, async (tx) => {
      const [row] = await tx
        .insert(masterLeases)
        .values({
          id,
          organizationId,
          contractCode,
          ownerId,
          ownerName: pickString(body.ownerName, 160),
          buildingId,
          buildingName: pickString(body.buildingName, 160),
          scopesJson: Array.isArray(body.scopes) ? body.scopes : [{ buildingId, scopeKind: 'WHOLE_BUILDING' }],
          startDate,
          endDate,
          monthlyRent,
          paymentCycle: pickString(body.paymentCycle, 30) || 'MONTHLY',
          dueDay: pickInt(body.dueDay ?? 5, 1, 28) ?? 5,
          prepaidMonths: pickInt(body.prepaidMonths ?? 0, 0, 24) ?? 0,
          depositPaidAmount,
          depositPaidHeld: pickInt(body.depositPaidHeld ?? depositPaidAmount, 0, 50_000_000_000) ?? depositPaidAmount,
          rentFreeDays: pickInt(body.rentFreeDays ?? 0, 0, 365) ?? 0,
          renovationGraceDays: pickInt(body.renovationGraceDays ?? 0, 0, 365) ?? 0,
          escalationType: pickString(body.escalationType, 30) || 'NONE',
          escalationValue: Number.isFinite(Number(body.escalationValue)) ? Number(body.escalationValue) : 0,
          escalationCapPercent: Number.isFinite(Number(body.escalationCapPercent)) ? Number(body.escalationCapPercent) : null,
          subleaseAllowed: body.subleaseAllowed !== false,
          renovationAllowed: body.renovationAllowed !== false,
          status,
          version: pickInt(body.version ?? 1, 1, 999) ?? 1,
          notes: pickString(body.notes, 1000) || null,
          createdBy: uid,
        })
        .onConflictDoUpdate({
          target: masterLeases.id,
          set: {
            contractCode,
            ownerId,
            ownerName: pickString(body.ownerName, 160),
            buildingId,
            buildingName: pickString(body.buildingName, 160),
            scopesJson: Array.isArray(body.scopes) ? body.scopes : [{ buildingId, scopeKind: 'WHOLE_BUILDING' }],
            startDate,
            endDate,
            monthlyRent,
            paymentCycle: pickString(body.paymentCycle, 30) || 'MONTHLY',
            dueDay: pickInt(body.dueDay ?? 5, 1, 28) ?? 5,
            depositPaidAmount,
            depositPaidHeld: pickInt(body.depositPaidHeld ?? depositPaidAmount, 0, 50_000_000_000) ?? depositPaidAmount,
            rentFreeDays: pickInt(body.rentFreeDays ?? 0, 0, 365) ?? 0,
            escalationType: pickString(body.escalationType, 30) || 'NONE',
            escalationValue: Number.isFinite(Number(body.escalationValue)) ? Number(body.escalationValue) : 0,
            escalationCapPercent: Number.isFinite(Number(body.escalationCapPercent)) ? Number(body.escalationCapPercent) : null,
            subleaseAllowed: body.subleaseAllowed !== false,
            renovationAllowed: body.renovationAllowed !== false,
            status,
            version: pickInt(body.version ?? 1, 1, 999) ?? 1,
            notes: pickString(body.notes, 1000) || null,
            updatedAt: new Date(),
          },
        })
        .returning();
      return row;
    });

    res.status(201).json({ masterLease: saved });
  } catch (error) {
    console.error('[api/master-leases]', error);
    res.status(500).json({ error: 'Unable to save master lease.' });
  }
});

// Create / Update Commission Policy (RLS-scoped)
app.post('/api/commission-policies', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = req.authUser!.uid;
    const body = req.body || {};
    const organizationId = pickString(body.organizationId, 80) || resolveOrgId(req);
    const membership = await getUserOrgMembership(uid, organizationId);
    if (!membership) {
      res.status(403).json({ error: 'Forbidden for this organization.' });
      return;
    }

    const id = pickString(body.id, 100) || `cpol-${Date.now()}`;
    const policyCode = pickString(body.policyCode, 60);
    const name = pickString(body.name, 160);
    const commissionType = pickString(body.commissionType, 50) || 'COM02_PERCENT_FIRST_MONTH';
    const calculationBasis = pickString(body.calculationBasis, 40) || 'FIRST_MONTH_RENT';
    const percentage = Number(body.percentage ?? 0);

    if (!policyCode || !name || !Number.isFinite(percentage) || percentage < 0 || percentage > 200) {
      res.status(400).json({ error: 'Invalid commission policy fields.' });
      return;
    }

    const saved = await withRlsContext({ userUid: uid, organizationId }, async (tx) => {
      const [row] = await tx
        .insert(commissionPolicies)
        .values({
          id,
          organizationId,
          policyCode,
          name,
          version: pickInt(body.version ?? 1, 1, 999) ?? 1,
          scopeType: pickString(body.scopeType, 30) || 'ORGANIZATION',
          scopeId: pickString(body.scopeId, 100) || null,
          commissionType,
          calculationBasis,
          percentage,
          fixedAmount: pickInt(body.fixedAmount ?? 0, 0, 5_000_000_000) ?? 0,
          campaignBonus: pickInt(body.campaignBonus ?? 0, 0, 5_000_000_000) ?? 0,
          minContractMonths: pickInt(body.minContractMonths ?? 6, 1, 120) ?? 6,
          requireSignedContract: body.requireSignedContract !== false,
          requireMoveIn: Boolean(body.requireMoveIn),
          requireFirstMonthPaid: body.requireFirstMonthPaid !== false,
          holdingDays: pickInt(body.holdingDays ?? 0, 0, 365) ?? 0,
          priority: pickInt(body.priority ?? 10, 0, 1000) ?? 10,
          stackable: Boolean(body.stackable),
          active: body.active !== false,
          effectiveFrom: pickString(body.effectiveFrom, 20) || new Date().toISOString().slice(0, 10),
          effectiveTo: pickString(body.effectiveTo, 20) || null,
          splitsJson: Array.isArray(body.splits) ? body.splits : null,
          notes: pickString(body.notes, 1000) || null,
          createdBy: uid,
        })
        .onConflictDoUpdate({
          target: commissionPolicies.id,
          set: {
            policyCode,
            name,
            version: pickInt(body.version ?? 1, 1, 999) ?? 1,
            scopeType: pickString(body.scopeType, 30) || 'ORGANIZATION',
            commissionType,
            calculationBasis,
            percentage,
            fixedAmount: pickInt(body.fixedAmount ?? 0, 0, 5_000_000_000) ?? 0,
            campaignBonus: pickInt(body.campaignBonus ?? 0, 0, 5_000_000_000) ?? 0,
            minContractMonths: pickInt(body.minContractMonths ?? 6, 1, 120) ?? 6,
            priority: pickInt(body.priority ?? 10, 0, 1000) ?? 10,
            active: body.active !== false,
            effectiveFrom: pickString(body.effectiveFrom, 20) || new Date().toISOString().slice(0, 10),
            effectiveTo: pickString(body.effectiveTo, 20) || null,
            splitsJson: Array.isArray(body.splits) ? body.splits : null,
            notes: pickString(body.notes, 1000) || null,
            updatedAt: new Date(),
          },
        })
        .returning();
      return row;
    });

    res.status(201).json({ policy: saved });
  } catch (error) {
    console.error('[api/commission-policies]', error);
    res.status(500).json({ error: 'Unable to save commission policy.' });
  }
});

// Create multi-level ApprovalRequest with 3 default stages
app.post('/api/approval-requests', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const authUser = req.authUser!;
    const body = req.body || {};
    const organizationId = pickString(body.organizationId, 80) || resolveOrgId(req);
    const membership = await getUserOrgMembership(authUser.uid, organizationId);
    if (!membership) {
      res.status(403).json({ error: 'Forbidden for this organization.' });
      return;
    }

    const title = pickString(body.title, 200);
    const entityType = pickString(body.entityType, 40);
    const entityId = pickString(body.entityId, 100);
    const allowedTypes = new Set(['MASTER_LEASE', 'COMMISSION', 'PAYABLE', 'OWNER_SETTLEMENT', 'LEAD_DISPUTE', 'RENOVATION']);
    if (!title || !entityId || !allowedTypes.has(entityType)) {
      res.status(400).json({ error: 'Invalid approval request fields.' });
      return;
    }

    const id = pickString(body.id, 100) || `apr-${Date.now()}`;
    const requestCode = `APR-${String(Date.now()).slice(-6)}`;
    const amount = body.amount !== undefined && body.amount !== null ? pickInt(body.amount, 0, 100_000_000_000) : null;

    const result = await withRlsContext({ userUid: authUser.uid, organizationId }, async (tx) => {
      const [created] = await tx
        .insert(approvalRequests)
        .values({
          id,
          organizationId,
          requestCode,
          entityType,
          entityId,
          title,
          description: pickString(body.description, 1000),
          amount,
          currentLevel: 1,
          totalLevels: 3,
          status: 'PENDING',
          requestedBy: authUser.uid,
          requestedByName: authUser.displayName,
        })
        .returning();

      const stepsToCreate = [
        { id: `${id}-l1`, requestId: id, organizationId, level: 1, requiredRole: 'operations_manager', stepTitle: 'Duyệt vận hành (Cấp 1)', status: 'PENDING' },
        { id: `${id}-l2`, requestId: id, organizationId, level: 2, requiredRole: 'accountant', stepTitle: 'Kiểm soát tài chính (Cấp 2)', status: 'PENDING' },
        { id: `${id}-l3`, requestId: id, organizationId, level: 3, requiredRole: 'org_admin', stepTitle: 'Phê duyệt giám đốc (Cấp 3)', status: 'PENDING' },
      ];
      const steps = await tx.insert(approvalSteps).values(stepsToCreate).returning();
      return { request: created, steps };
    });

    res.status(201).json(result);
  } catch (error) {
    console.error('[api/approval-requests]', error);
    res.status(500).json({ error: 'Unable to create approval request.' });
  }
});

// Multi-level Approval decision (server-side state transition)
app.post('/api/approval-requests/:id/decision', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const authUser = req.authUser!;
    const requestId = pickString(req.params.id, 100);
    const body = req.body || {};
    const organizationId = pickString(body.organizationId, 80) || resolveOrgId(req);
    const decision = body.decision === 'APPROVED' ? 'APPROVED' : body.decision === 'REJECTED' ? 'REJECTED' : null;
    const comment = pickString(body.comment, 500);

    if (!requestId || !decision) {
      res.status(400).json({ error: 'Invalid decision payload.' });
      return;
    }
    if (decision === 'REJECTED' && comment.length < 3) {
      res.status(400).json({ error: 'Rejection requires a clear reason note.' });
      return;
    }

    const membership = await getUserOrgMembership(authUser.uid, organizationId);
    if (!membership) {
      res.status(403).json({ error: 'Forbidden for this organization.' });
      return;
    }

    const outcome = await withRlsContext({ userUid: authUser.uid, organizationId }, async (tx) => {
      const [existing] = await tx
        .select()
        .from(approvalRequests)
        .where(and(eq(approvalRequests.id, requestId), eq(approvalRequests.organizationId, organizationId)));
      if (!existing) return { status: 404 as const, error: 'Approval request not found.' };
      if (existing.status !== 'PENDING') return { status: 409 as const, error: 'Request is already finalized.' };

      const now = new Date();
      await tx
        .update(approvalSteps)
        .set({
          status: decision,
          decidedBy: authUser.uid,
          decidedByName: authUser.displayName,
          decidedAt: now,
          comment: comment || null,
        })
        .where(
          and(
            eq(approvalSteps.requestId, requestId),
            eq(approvalSteps.level, existing.currentLevel)
          )
        );

      const isFinalApprove = decision === 'APPROVED' && existing.currentLevel >= existing.totalLevels;
      const nextStatus = decision === 'REJECTED' ? 'REJECTED' : isFinalApprove ? 'APPROVED' : 'PENDING';
      const nextLevel = decision === 'APPROVED' && !isFinalApprove ? existing.currentLevel + 1 : existing.currentLevel;

      const [updated] = await tx
        .update(approvalRequests)
        .set({
          status: nextStatus,
          currentLevel: nextLevel,
          decidedBy: nextStatus !== 'PENDING' ? authUser.uid : null,
          decidedAt: nextStatus !== 'PENDING' ? now : null,
          decisionNote: comment || existing.decisionNote,
          updatedAt: now,
        })
        .where(eq(approvalRequests.id, requestId))
        .returning();

      const steps = await tx
        .select()
        .from(approvalSteps)
        .where(eq(approvalSteps.requestId, requestId));

      return { status: 200 as const, request: updated, steps };
    });

    if (outcome.status !== 200) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json({ request: outcome.request, steps: outcome.steps });
  } catch (error) {
    console.error('[api/approval-requests/decision]', error);
    res.status(500).json({ error: 'Unable to record approval decision.' });
  }
});

// Unknown API routes return clean JSON 404
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API route not found.' });
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Centralized error handler returning safe JSON
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[server] Unhandled error:', err.message);
    res.status(500).json({ error: 'Internal server error.' });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NESTRA server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
