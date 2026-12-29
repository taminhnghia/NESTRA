import { SAAS_PLANS } from '../../shared/unified/saasQuota.js';
import { resolveUnifiedCaller } from '../_lib/unifiedSupabaseService.js';

interface ApiReq {
  headers?: Record<string, string | string[] | undefined>;
}

interface ApiRes {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => { json: (body: unknown) => void };
}

/**
 * Real Supabase-connected SaaS plans & live organization usage endpoint.
 * Commercial pricing stays null until owner explicitly approves launch pricing.
 */
export default async function handler(req: ApiReq, res: ApiRes) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const auth = await resolveUnifiedCaller(req.headers, { requireOrg: false });
  if (!auth.ok) {
    res.status(auth.status).json({ ok: false, code: auth.code, error: auth.error });
    return;
  }

  const { data: dbPlans, error: planErr } = await auth.caller.client
    .from('subscription_plans')
    .select('code, display_name, monthly_price_vnd, max_buildings, max_rooms, max_staff, max_storage_mb, entitlements, active')
    .eq('active', true);

  let usage: { buildings: number; rooms: number; staff: number } | null = null;
  if (auth.caller.organizationId) {
    const [bRes, rRes, sRes] = await Promise.all([
      auth.caller.client.from('buildings').select('id', { count: 'exact', head: true }).eq('organization_id', auth.caller.organizationId).is('deleted_at', null),
      auth.caller.client.from('rooms').select('id', { count: 'exact', head: true }).eq('organization_id', auth.caller.organizationId).is('deleted_at', null),
      auth.caller.client.from('organization_memberships').select('id', { count: 'exact', head: true }).eq('organization_id', auth.caller.organizationId).eq('status', 'ACTIVE'),
    ]);
    usage = {
      buildings: bRes.count ?? 0,
      rooms: rRes.count ?? 0,
      staff: sRes.count ?? 0,
    };
  }

  res.status(200).json({
    ok: true,
    commercialEnabled: process.env.COMMERCIAL_ENABLED === 'true',
    source: !planErr && dbPlans?.length ? 'SUPABASE_LIVE' : 'POLICY_FALLBACK',
    plans: !planErr && dbPlans?.length ? dbPlans : Object.values(SAAS_PLANS),
    usage,
  });
}
