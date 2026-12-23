/**
 * Independent minimal Vercel Node.js health check function (OFFICIAL / root).
 * - ZERO external dependencies
 * - ZERO Supabase / payOS / database / shared application imports
 * - Never exposes secret values or raw environment variables
 */

interface MinimalApiReq {
  method?: string;
}

interface MinimalApiRes {
  status(code: number): MinimalApiRes;
  json(payload: unknown): void;
  setHeader?(name: string, value: string): void;
}

const BUILD_VERSION = '3.1.0-beta.1';

function readEnv(key: string): string {
  return (process.env[key] || '').trim();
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

    const rawProfile = readEnv('DEPLOYMENT_PROFILE').toUpperCase();
    const rawDataMode = readEnv('VITE_DATA_MODE').toUpperCase();
    const deploymentProfile =
      rawProfile === 'DEMO' || rawProfile === 'OFFICIAL'
        ? rawProfile
        : rawProfile
        ? 'INVALID'
        : rawDataMode === 'CONNECTED_SUPABASE' || rawDataMode === 'CONNECTED'
        ? 'OFFICIAL'
        : 'OFFICIAL';

    const hasSupabaseUrl = Boolean(readEnv('VITE_SUPABASE_URL') || readEnv('SUPABASE_URL'));
    const hasPublishableKey = Boolean(readEnv('VITE_SUPABASE_PUBLISHABLE_KEY'));
    const hasSecretKey = Boolean(readEnv('SUPABASE_SECRET_KEY'));
    const hasDatabaseUrl = Boolean(readEnv('DATABASE_URL'));

    const isDemo = deploymentProfile === 'DEMO';
    const isInvalid = deploymentProfile === 'INVALID';
    const contradictory =
      (deploymentProfile === 'OFFICIAL' && rawDataMode === 'DEMO_LOCAL') ||
      (deploymentProfile === 'DEMO' && (rawDataMode === 'CONNECTED_SUPABASE' || rawDataMode === 'CONNECTED'));

    const dataMode =
      isInvalid || contradictory
        ? 'MISCONFIGURED'
        : isDemo
        ? 'DEMO_LOCAL'
        : 'CONNECTED_SUPABASE';

    const authReadiness =
      isDemo
        ? 'DEMO_LOCAL_ONLY'
        : hasSupabaseUrl && hasPublishableKey
        ? 'CONFIG_PRESENT'
        : 'NOT_CONFIGURED';

    const databaseReadiness =
      isDemo
        ? 'DISABLED_IN_DEMO'
        : (hasSupabaseUrl && hasSecretKey) || hasDatabaseUrl
        ? 'CONFIG_PRESENT'
        : 'NOT_CONFIGURED';

    res.status(200).json({
      service: 'NESTRA',
      status: isInvalid || contradictory ? 'MISCONFIGURED' : 'OK',
      deploymentProfile,
      dataMode,
      authReadiness,
      databaseReadiness,
      buildVersion: BUILD_VERSION,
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
