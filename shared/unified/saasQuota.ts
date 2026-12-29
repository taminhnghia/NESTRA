export interface SaaSQuotaSpec {
  code: 'starter' | 'growth' | 'enterprise';
  displayName: string;
  monthlyPriceVnd: null; // Kept null until owner approves commercial pricing
  maxBuildings: number;
  maxRooms: number;
  maxStaff: number;
}

export const SAAS_PLANS: Record<SaaSQuotaSpec['code'], SaaSQuotaSpec> = {
  starter: { code: 'starter', displayName: 'Starter (Beta)', monthlyPriceVnd: null, maxBuildings: 2, maxRooms: 40, maxStaff: 5 },
  growth: { code: 'growth', displayName: 'Growth (Beta)', monthlyPriceVnd: null, maxBuildings: 10, maxRooms: 300, maxStaff: 25 },
  enterprise: { code: 'enterprise', displayName: 'Enterprise (Beta)', monthlyPriceVnd: null, maxBuildings: 200, maxRooms: 10000, maxStaff: 250 },
};

export function checkQuotaExceeded(
  planCode: SaaSQuotaSpec['code'],
  metric: 'buildings' | 'rooms' | 'staff',
  currentCount: number
): { allowed: boolean; limit: number; current: number } {
  const plan = SAAS_PLANS[planCode] ?? SAAS_PLANS.starter;
  const limit = metric === 'buildings' ? plan.maxBuildings : metric === 'rooms' ? plan.maxRooms : plan.maxStaff;
  return { allowed: currentCount < limit, limit, current: currentCount };
}
