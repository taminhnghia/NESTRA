/**
 * Independent minimal Vercel Node.js health check function (NESTRA DEMO /demo).
 * - ZERO external dependencies
 * - ZERO secret reads (permanently locked to DEMO_LOCAL)
 */

interface MinimalApiReq {
  method?: string;
}

interface MinimalApiRes {
  status(code: number): MinimalApiRes;
  json(payload: unknown): void;
  setHeader?(name: string, value: string): void;
}

export default function handler(req: MinimalApiReq, res: MinimalApiRes): void {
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
    status: 'OK',
    deploymentProfile: 'DEMO',
    dataMode: 'DEMO_LOCAL',
    authReadiness: 'DEMO_LOCAL_ONLY',
    databaseReadiness: 'DISABLED_IN_DEMO',
    buildVersion: '3.1.0-beta.1-demo',
    timestamp: new Date().toISOString(),
  });
}
