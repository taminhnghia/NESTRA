import {
  getServerPaymentHealthSnapshot,
  getServerSupabaseEnvConfig,
} from '../_lib/paymentEnv.js';
import {
  classifySafeErrorCategory,
  createRequestId,
  logSafeServerEvent,
} from '../_lib/paymentLogger.js';

interface ApiReq {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
}

interface ApiRes {
  status(code: number): ApiRes;
  json(payload: unknown): void;
  setHeader?(name: string, value: string): void;
}

/**
 * GET /api/payment/health
 * Isolated non-secret diagnostic endpoint.
 * - ZERO imports of payosService, supabaseServer, @payos/node, or @supabase/supabase-js.
 * - Returns HTTP 200 JSON even when Supabase or payOS credentials are missing.
 * - Returns only safe configuration status and missing variable names.
 */
export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  const requestId = createRequestId(req.headers?.['x-request-id'] ?? req.headers?.['x-vercel-id']);
  res.setHeader?.('Cache-Control', 'no-store');
  res.setHeader?.('X-Request-Id', requestId);

  try {
    if (req.method !== 'GET') {
      res.status(405).json({
        error: 'Method Not Allowed. Use GET.',
        code: 'METHOD_NOT_ALLOWED',
        requestId,
      });
      return;
    }

    const supabaseEnv = getServerSupabaseEnvConfig();
    const paymentHealth = getServerPaymentHealthSnapshot();

    res.status(200).json({
      service: 'NESTRA',
      status: 'OK',
      requestId,
      checkedAt: new Date().toISOString(),
      serverSupabaseStatus: supabaseEnv.configured ? 'CONFIG_PRESENT' : 'NOT_CONFIGURED',
      serverSupabaseMissingVars: supabaseEnv.missingVars,
      ...paymentHealth,
      webhookVerified: false,
      paymentTested: false,
      paymentActivated: paymentHealth.paymentReadinessStatus === 'LIVE_APPROVED',
    });
  } catch (err) {
    const category = classifySafeErrorCategory(err);
    logSafeServerEvent('error', category, requestId, { route: '/api/payment/health' });
    res.status(500).json({
      service: 'NESTRA',
      status: 'ERROR',
      code: category,
      requestId,
      error: 'Unable to evaluate payment configuration status.',
    });
  }
}
