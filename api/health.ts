/**
 * Independent minimal Vercel Node.js health check function.
 * - ZERO external dependencies
 * - ZERO Supabase / payOS / database / shared application imports
 * - Never exposes secrets or environment values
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
  try {
    res.setHeader?.('Cache-Control', 'no-store');
    if (req.method !== 'GET') {
      res.status(405).json({
        service: 'NESTRA',
        status: 'METHOD_NOT_ALLOWED',
        error: 'Method Not Allowed. Use GET.',
      });
      return;
    }

    res.status(200).json({
      service: 'NESTRA',
      status: 'OK',
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(500).json({
      service: 'NESTRA',
      status: 'ERROR',
      error: 'Internal Server Error',
    });
  }
}
