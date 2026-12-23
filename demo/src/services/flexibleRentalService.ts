import type {
  AvailabilityWindowFilter,
  CalendarRoomAvailabilityStatus,
  FlexibleRentalOption,
  Room,
  RoomCalendarEntry,
  UnifiedDatabaseState,
} from '../types/domain';

function daysBetween(nowMs: number, dateStr?: string): number | null {
  if (!dateStr) return null;
  const parsed = Date.parse(dateStr);
  if (Number.isNaN(parsed)) return null;
  return Math.ceil((parsed - nowMs) / (1000 * 60 * 60 * 24));
}

function mapRoomStatusToCalendar(
  room: Room,
  isListedPublished: boolean
): CalendarRoomAvailabilityStatus {
  if (!isListedPublished) return 'UNPUBLISHED';
  if (room.status === 'AVAILABLE') return 'AVAILABLE';
  if (room.status === 'AVAILABLE_SOON') return 'AVAILABLE_FROM_DATE';
  if (room.status === 'RESERVED') return 'RESERVED';
  if (room.status === 'MAINTENANCE') return 'MAINTENANCE';
  if (room.status === 'INACTIVE') return 'BLOCKED';
  if (room.status === 'OCCUPIED') {
    return room.availableFromDate ? 'AVAILABLE_FROM_DATE' : 'OCCUPIED';
  }
  return 'OCCUPIED';
}

function classifyWindowBucket(
  status: CalendarRoomAvailabilityStatus,
  availableFromDate: string | undefined,
  nowMs: number
): Exclude<AvailabilityWindowFilter, 'ALL'> {
  if (status === 'AVAILABLE') return 'NOW';
  if (!availableFromDate) return 'UNKNOWN_DATE';
  const diff = daysBetween(nowMs, availableFromDate);
  if (diff === null) return 'UNKNOWN_DATE';
  if (diff <= 0) return 'NOW';
  if (diff <= 7) return 'WITHIN_7D';
  if (diff <= 15) return 'WITHIN_15D';
  if (diff <= 30) return 'WITHIN_30D';
  return 'UNKNOWN_DATE';
}

/**
 * Builds public, privacy-safe availability calendar entries for a building.
 * NEVER exposes personal tenant names or private contract end dates.
 */
export function buildBuildingAvailabilityCalendar(
  state: UnifiedDatabaseState,
  buildingId: string,
  nowIso: string = new Date().toISOString()
): RoomCalendarEntry[] {
  const nowMs = Date.parse(nowIso) || Date.now();
  const rooms = state.rooms.filter((r) => r.buildingId === buildingId);

  return rooms.map((room) => {
    const unit = state.listingUnits.find((u) => u.roomId === room.id);
    const listing = unit ? state.listings.find((l) => l.id === unit.listingId) : undefined;
    const isPublished = listing ? listing.status === 'PUBLISHED' : true;
    const status = mapRoomStatusToCalendar(room, isPublished);
    // Use room.availableFromDate explicitly published by host; NEVER leak Contract.endDate
    const publicAvailableFrom = room.availableFromDate;
    const windowBucket = classifyWindowBucket(status, publicAvailableFrom, nowMs);

    return {
      roomId: room.id,
      roomCode: room.code,
      buildingId: room.buildingId,
      listingId: listing?.id,
      status,
      availableFromDate: publicAvailableFrom,
      windowBucket,
      monthlyRent: room.baseRent,
      depositAmount: room.depositAmount,
      area: room.area,
      lastConfirmedAt: room.lastConfirmedAt,
      isDemo: true,
    };
  });
}

export function filterCalendarEntries(
  entries: RoomCalendarEntry[],
  windowFilter: AvailabilityWindowFilter
): RoomCalendarEntry[] {
  if (windowFilter === 'ALL') return entries;
  if (windowFilter === 'WITHIN_30D') {
    return entries.filter((e) =>
      e.windowBucket === 'NOW' ||
      e.windowBucket === 'WITHIN_7D' ||
      e.windowBucket === 'WITHIN_15D' ||
      e.windowBucket === 'WITHIN_30D'
    );
  }
  if (windowFilter === 'WITHIN_15D') {
    return entries.filter((e) =>
      e.windowBucket === 'NOW' ||
      e.windowBucket === 'WITHIN_7D' ||
      e.windowBucket === 'WITHIN_15D'
    );
  }
  if (windowFilter === 'WITHIN_7D') {
    return entries.filter((e) => e.windowBucket === 'NOW' || e.windowBucket === 'WITHIN_7D');
  }
  return entries.filter((e) => e.windowBucket === windowFilter);
}

export interface FlexibleTermComparison {
  option: FlexibleRentalOption;
  termMonths: number;
  monthlyRent: number;
  moveInCash: number;
  totalPeriodCost: number;
  effectiveMonthlyAverage: number;
  estimatedSavingsVsMonthly: number;
}

export function getFlexibleOptionsForRoom(
  state: UnifiedDatabaseState,
  roomId: string
): FlexibleRentalOption[] {
  const existing = (state.flexibleRentalPlans || []).filter(
    (p) => p.roomId === roomId && p.active
  );
  if (existing.length > 0) return existing;

  const room = state.rooms.find((r) => r.id === roomId);
  if (!room) return [];
  const base = room.baseRent;
  return [
    {
      id: `flex-dyn-${room.id}-1_3m`,
      roomId: room.id,
      termType: 'SHORT_1_3M',
      labelVi: 'Ngắn hạn 1–3 tháng',
      labelEn: 'Short-term 1–3 months',
      minMonths: 1,
      maxMonths: 3,
      monthlyRent: Math.round(base * 1.1),
      depositAmount: base,
      advanceMonths: 1,
      discountPercent: 0,
      cancellationPolicyVi: 'Báo trước 15 ngày (ước tính mẫu).',
      cancellationPolicyEn: '15-day notice (demo estimate).',
      active: true,
    },
    {
      id: `flex-dyn-${room.id}-6_12m`,
      roomId: room.id,
      termType: 'LONG_6_12M',
      labelVi: 'Tiêu chuẩn 6–12 tháng',
      labelEn: 'Standard 6–12 months',
      minMonths: 6,
      maxMonths: 12,
      monthlyRent: base,
      depositAmount: room.depositAmount,
      advanceMonths: 1,
      discountPercent: 0,
      cancellationPolicyVi: 'Báo trước 30 ngày (ước tính mẫu).',
      cancellationPolicyEn: '30-day notice (demo estimate).',
      active: true,
    },
    {
      id: `flex-dyn-${room.id}-12plus`,
      roomId: room.id,
      termType: 'YEARLY_PLUS',
      labelVi: 'Dài hạn 12+ tháng (giảm 5%)',
      labelEn: '12+ months (5% off)',
      minMonths: 12,
      maxMonths: 24,
      monthlyRent: Math.round(base * 0.95),
      depositAmount: room.depositAmount,
      advanceMonths: 1,
      discountPercent: 5,
      cancellationPolicyVi: 'Báo trước 45 ngày (ước tính mẫu).',
      cancellationPolicyEn: '45-day notice (demo estimate).',
      active: true,
    },
  ];
}

export function compareFlexibleRentalOptions(
  options: FlexibleRentalOption[],
  monthlyUtilitiesEstimate: number,
  chosenMonths?: number
): FlexibleTermComparison[] {
  const baselineMonthly =
    options.reduce((max, o) => Math.max(max, o.monthlyRent), 0) || 0;

  return options.map((option) => {
    const termMonths = Math.max(
      option.minMonths,
      Math.min(option.maxMonths, chosenMonths ?? option.maxMonths)
    );
    const monthlyAllIn = option.monthlyRent + Math.max(0, Math.round(monthlyUtilitiesEstimate));
    const moveInCash = option.depositAmount + option.monthlyRent * option.advanceMonths;
    const totalPeriodCost = monthlyAllIn * termMonths;
    const effectiveMonthlyAverage = Math.round(totalPeriodCost / Math.max(1, termMonths));
    const estimatedSavingsVsMonthly = Math.max(
      0,
      (baselineMonthly - option.monthlyRent) * termMonths
    );

    return {
      option,
      termMonths,
      monthlyRent: option.monthlyRent,
      moveInCash,
      totalPeriodCost,
      effectiveMonthlyAverage,
      estimatedSavingsVsMonthly,
    };
  });
}

export interface MultiRoomCompareItem {
  roomId: string;
  monthlyRent: number;
  estimatedTotalMonthly: number;
  moveInCash: number;
  commuteMinutes?: number;
  matchScore: number;
  badges: Array<'cheapestRent' | 'lowestTotalMonthly' | 'closest' | 'bestMatch' | 'lowestMoveIn'>;
}

export function computeMultiRoomCompareBadges(
  items: Omit<MultiRoomCompareItem, 'badges'>[]
): MultiRoomCompareItem[] {
  if (items.length === 0) return [];
  const minRent = Math.min(...items.map((i) => i.monthlyRent));
  const minTotal = Math.min(...items.map((i) => i.estimatedTotalMonthly));
  const minMoveIn = Math.min(...items.map((i) => i.moveInCash));
  const maxScore = Math.max(...items.map((i) => i.matchScore));
  const validCommutes = items
    .map((i) => i.commuteMinutes)
    .filter((v): v is number => typeof v === 'number');
  const minCommute = validCommutes.length > 0 ? Math.min(...validCommutes) : undefined;

  return items.map((item) => {
    const badges: MultiRoomCompareItem['badges'] = [];
    if (item.monthlyRent === minRent) badges.push('cheapestRent');
    if (item.estimatedTotalMonthly === minTotal) badges.push('lowestTotalMonthly');
    if (item.moveInCash === minMoveIn) badges.push('lowestMoveIn');
    if (minCommute !== undefined && item.commuteMinutes === minCommute) badges.push('closest');
    if (item.matchScore === maxScore) badges.push('bestMatch');
    return { ...item, badges };
  });
}
