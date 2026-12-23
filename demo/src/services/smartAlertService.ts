import type {
  MarketplaceListingView,
  SmartAlertFrequency,
  SmartAlertRule,
  SmartAlertTriggerType,
  UnifiedDatabaseState,
} from '../types/domain';
import { calculateListingTrueCost, DEFAULT_USER_COST_PROFILE } from './costCalculatorService';

/**
 * Local-only smart alert evaluator.
 * NOTE: In DEMO_LOCAL mode, alerts evaluate on-demand in the browser — there is NO background cron when the browser is closed.
 */
export function evaluateSmartAlertRuleLocally(
  rule: SmartAlertRule,
  listings: MarketplaceListingView[],
  nowIso: string = new Date().toISOString()
): { matchedListingIds: string[]; summary: string; evaluatedAt: string } {
  if (!rule.enabled || rule.frequency === 'PAUSED') {
    return {
      matchedListingIds: [],
      summary: 'Cảnh báo đang tạm dừng.',
      evaluatedAt: nowIso,
    };
  }

  const matched = listings.filter((l) => {
    if (l.roomStatus !== 'AVAILABLE' && l.roomStatus !== 'AVAILABLE_SOON') return false;
    if (rule.city && l.city.toLowerCase() !== rule.city.toLowerCase()) return false;
    if (rule.keyword) {
      const kw = rule.keyword.trim().toLowerCase();
      const hay = `${l.title} ${l.description} ${l.address} ${l.district}`.toLowerCase();
      if (!hay.includes(kw)) return false;
    }
    if (rule.maxTotalMonthlyVnd && rule.maxTotalMonthlyVnd > 0) {
      const cost = calculateListingTrueCost(l, DEFAULT_USER_COST_PROFILE);
      if (cost.hasIncompleteInfo || cost.monthlyEstimatedTotal > rule.maxTotalMonthlyVnd) return false;
    }
    return true;
  });

  return {
    matchedListingIds: matched.map((m) => m.id),
    summary: `Tìm thấy ${matched.length} phòng khớp khi kiểm tra cục bộ (không chạy nền khi đóng trình duyệt).`,
    evaluatedAt: nowIso,
  };
}

export function createSmartAlertRule(
  state: UnifiedDatabaseState,
  input: {
    userId: string;
    name: string;
    triggerType: SmartAlertTriggerType;
    frequency: SmartAlertFrequency;
    city?: string;
    maxTotalMonthlyVnd?: number;
    keyword?: string;
  },
  nowIso: string = new Date().toISOString()
): { ok: true; nextState: UnifiedDatabaseState; rule: SmartAlertRule } | { ok: false; error: string } {
  if (!input.name.trim()) return { ok: false, error: 'Vui lòng nhập tên cảnh báo.' };
  const rule: SmartAlertRule = {
    id: `sal-${Date.now()}`,
    userId: input.userId,
    name: input.name.trim(),
    triggerType: input.triggerType,
    frequency: input.frequency,
    city: input.city?.trim() || undefined,
    maxTotalMonthlyVnd: input.maxTotalMonthlyVnd,
    keyword: input.keyword?.trim() || undefined,
    enabled: input.frequency !== 'PAUSED',
    matchedCount: 0,
    createdAt: nowIso,
  };
  return {
    ok: true,
    rule,
    nextState: {
      ...state,
      smartAlertRules: [rule, ...(state.smartAlertRules || [])],
      updatedAt: nowIso,
    },
  };
}
