import { getServerPaymentHealthSnapshot } from '../_lib/payosService';
import { getServerSupabaseEnv } from '../_lib/supabaseServer';

interface ApiReq {
  method?: string;
}

interface ApiRes {
  status(code: number): ApiRes;
  json(payload: unknown): void;
}

/**
 * GET /api/payment/health
 * Non-secret diagnostic endpoint for Admin Payment Center.
 * Never returns API keys, tokens, checksums, or database connection strings.
 */
export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method Not Allowed. Use GET.' });
    return;
  }

  const supabaseEnv = getServerSupabaseEnv();
  const paymentHealth = getServerPaymentHealthSnapshot();

  res.status(200).json({
    checkedAt: new Date().toISOString(),
    serverSupabaseStatus: supabaseEnv.configured ? 'CONFIG_PRESENT' : 'NOT_CONFIGURED',
    ...paymentHealth,
    webhookVerified: false,
    paymentTested: false,
    paymentActivated: paymentHealth.paymentActivationStatus === 'CONNECTED',
  });
}
