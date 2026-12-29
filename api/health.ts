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

    const rawServerProfile = readEnv('DEPLOYMENT_PROFILE').toUpperCase();
    const rawViteProfile = readEnv('VITE_DEPLOYMENT_PROFILE').toUpperCase();
    const rawDataMode = readEnv('VITE_DATA_MODE').toUpperCase();

    const isKnownProfile = (v: string): v is 'DEMO' | 'OFFICIAL' => v === 'DEMO' || v === 'OFFICIAL';
    const isKnownDataMode = (v: string): boolean =>
      v === '' || v === 'DEMO_LOCAL' || v === 'CONNECTED_SUPABASE' || v === 'CONNECTED';

    const conflictingProfiles =
      Boolean(rawServerProfile) && Boolean(rawViteProfile) && rawServerProfile !== rawViteProfile;
    const rawProfile = rawServerProfile || rawViteProfile;
    const invalidExplicitProfile = Boolean(rawProfile) && !isKnownProfile(rawProfile);
    const invalidDataMode = !isKnownDataMode(rawDataMode);

    const deploymentProfile: 'DEMO' | 'OFFICIAL' | 'INVALID' =
      conflictingProfiles || invalidExplicitProfile || invalidDataMode
        ? 'INVALID'
        : isKnownProfile(rawProfile)
        ? rawProfile
        : rawDataMode === 'DEMO_LOCAL'
        ? 'DEMO'
        : 'OFFICIAL';

    const hasSupabaseUrl = Boolean(readEnv('VITE_SUPABASE_URL') || readEnv('SUPABASE_URL'));
    const publishableKey = readEnv('VITE_SUPABASE_PUBLISHABLE_KEY') || readEnv('SUPABASE_PUBLISHABLE_KEY');
    const secretKey = readEnv('SUPABASE_SECRET_KEY');
    const hasPublishableKey = Boolean(publishableKey && !publishableKey.startsWith('sb_secret_'));
    const secretKeyMisconfigured = Boolean(
      secretKey && (secretKey.startsWith('sb_publishable_') || secretKey === publishableKey)
    );
    const hasSecretKey = Boolean(secretKey && !secretKeyMisconfigured);
    const hasDatabaseUrl = Boolean(readEnv('DATABASE_URL'));

    const isDemo = deploymentProfile === 'DEMO';
    const isInvalid = deploymentProfile === 'INVALID';
    const contradictory =
      (deploymentProfile === 'OFFICIAL' && rawDataMode === 'DEMO_LOCAL') ||
      (deploymentProfile === 'DEMO' && (rawDataMode === 'CONNECTED_SUPABASE' || rawDataMode === 'CONNECTED'));
    const misconfigured = isInvalid || contradictory || (!isDemo && secretKeyMisconfigured);

    const dataMode = misconfigured
      ? 'MISCONFIGURED'
      : isDemo
      ? 'DEMO_LOCAL'
      : 'CONNECTED_SUPABASE';

    const authReadiness = misconfigured
      ? 'MISCONFIGURED'
      : isDemo
      ? 'DEMO_LOCAL_ONLY'
      : hasSupabaseUrl && hasPublishableKey
      ? 'CONFIG_PRESENT'
      : 'NOT_CONFIGURED';

    const databaseReadiness = misconfigured
      ? 'MISCONFIGURED'
      : isDemo
      ? 'DISABLED_IN_DEMO'
      : (hasSupabaseUrl && hasSecretKey) || hasDatabaseUrl
      ? 'CONFIG_PRESENT'
      : 'NOT_CONFIGURED';

    res.status(200).json({
      service: 'NESTRA',
      edition: 'V4 Unified',
      unifiedVersion: '4.0.0-pilot.1',
      status: misconfigured ? 'MISCONFIGURED' : 'OK',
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
