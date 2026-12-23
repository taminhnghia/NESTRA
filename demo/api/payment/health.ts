interface ApiReq {
  method?: string;
}

interface ApiRes {
  status(code: number): ApiRes;
  json(payload: unknown): void;
  setHeader?(name: string, value: string): void;
}

/**
 * GET /api/payment/health (NESTRA DEMO standalone)
 * Permanently locked to DISABLED. Zero payment SDK, zero Supabase client,
 * zero secret env reads — physically isolated from production credentials.
 */
export default function handler(req: ApiReq, res: ApiRes): void {
  res.setHeader?.('Cache-Control', 'no-store');
  res.setHeader?.('X-Robots-Tag', 'noindex, nofollow');
  if (req.method !== 'GET') {
    res.status(405).json({
      service: 'NESTRA-DEMO',
      status: 'METHOD_NOT_ALLOWED',
      error: 'Method Not Allowed. Use GET.',
    });
    return;
  }

  res.status(200).json({
    service: 'NESTRA-DEMO',
    deploymentProfile: 'DEMO',
    demoDomain: 'https://demo.nestra.asia',
    status: 'OK',
    paymentMode: 'DISABLED',
    enabled: false,
    liveLinkCreationAllowed: false,
    realEmailAllowed: false,
    payosConfigStatus: 'DISABLED_IN_DEMO',
    serverSupabaseStatus: 'DISABLED_IN_DEMO',
    flags: {
      checkoutEnabled: false,
      depositPaymentEnabled: false,
      rentPaymentEnabled: false,
      servicePaymentEnabled: false,
      webhookEnabled: false,
      refundEnabled: false,
    },
    checkedAt: new Date().toISOString(),
  });
}
