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
      profile: 'DEMO',
      status: 'METHOD_NOT_ALLOWED',
      error: 'Method Not Allowed. Use GET.',
    });
    return;
  }

  res.status(200).json({
    service: 'NESTRA-DEMO',
    profile: 'DEMO',
    dataMode: 'DEMO_LOCAL',
    status: 'OK',
    timestamp: new Date().toISOString(),
  });
}
