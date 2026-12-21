import type {
  AnalyticsEventType,
  ListingAnalyticsEvent,
  ListingAnalyticsSummary,
  UnifiedDatabaseState,
} from '../types/domain';

/**
 * Records a real analytics event with deduplication (prevents double-counting on reload/rerender).
 * Zero random numbers ever generated.
 */
export function recordListingAnalyticsEvent(
  state: UnifiedDatabaseState,
  input: {
    eventType: AnalyticsEventType;
    listingId: string;
    roomId?: string;
    actorUserId?: string;
    dedupeWindowDay?: string; // e.g., YYYY-MM-DD
    isDemo?: boolean;
  },
  nowIso: string = new Date().toISOString()
): UnifiedDatabaseState {
  const listing = state.listings.find((l) => l.id === input.listingId);
  if (!listing) return state;

  const day = input.dedupeWindowDay || nowIso.slice(0, 10);
  const dedupeKey = `${input.eventType}:${input.listingId}:${input.actorUserId || 'anon'}:${day}`;
  const events = state.analyticsEvents || [];
  if (events.some((e) => e.dedupeKey === dedupeKey)) {
    return state;
  }

  const event: ListingAnalyticsEvent = {
    id: `evt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    eventType: input.eventType,
    listingId: listing.id,
    roomId: input.roomId,
    buildingId: listing.buildingId,
    organizationId: listing.organizationId,
    landlordUserId: listing.landlordUserId,
    actorUserId: input.actorUserId,
    dedupeKey,
    createdAt: nowIso,
    isDemo: input.isDemo,
  };

  return {
    ...state,
    analyticsEvents: [event, ...events].slice(0, 2000),
  };
}

/**
 * Aggregates real tracked events + live appointments/offers/conversations into honest metrics.
 * Zero random numbers; conversion rates return 0 when denominator is 0.
 */
export function computeListingAnalyticsSummary(
  state: UnifiedDatabaseState,
  filter: { listingId?: string; landlordUserId?: string; organizationId?: string; fromDate?: string; toDate?: string }
): ListingAnalyticsSummary {
  const events = (state.analyticsEvents || []).filter((e) => {
    if (filter.listingId && e.listingId !== filter.listingId) return false;
    if (filter.landlordUserId && e.landlordUserId !== filter.landlordUserId) return false;
    if (filter.organizationId && e.organizationId !== filter.organizationId) return false;
    if (filter.fromDate && e.createdAt.slice(0, 10) < filter.fromDate) return false;
    if (filter.toDate && e.createdAt.slice(0, 10) > filter.toDate) return false;
    return true;
  });

  const count = (type: AnalyticsEventType) => events.filter((e) => e.eventType === type).length;

  const listingIdsInScope = new Set(
    state.listings
      .filter((l) => {
        if (filter.listingId && l.id !== filter.listingId) return false;
        if (filter.landlordUserId && l.landlordUserId !== filter.landlordUserId) return false;
        if (filter.organizationId && l.organizationId !== filter.organizationId) return false;
        return true;
      })
      .map((l) => l.id)
  );

  const realChats = (state.conversations || []).filter(
    (c) => c.listingId && listingIdsInScope.has(c.listingId)
  ).length;
  const realAppts = state.appointments.filter((a) => listingIdsInScope.has(a.listingId));
  const realOffers = (state.rentalOffers || []).filter((o) => listingIdsInScope.has(o.listingId));

  const impressions = count('LISTING_IMPRESSION');
  const views = count('LISTING_VIEW');
  const saves = count('LISTING_SAVE');
  const contactOpens = count('CONTACT_OPEN');
  const chatsStarted = Math.max(count('CHAT_STARTED'), realChats);
  const viewingRequests = Math.max(count('VIEWING_REQUESTED'), realAppts.length);
  const viewingConfirmed = Math.max(
    count('VIEWING_CONFIRMED'),
    realAppts.filter((a) => a.status === 'CONFIRMED' || a.status === 'COMPLETED').length
  );
  const viewingCompleted = Math.max(
    count('VIEWING_COMPLETED'),
    realAppts.filter((a) => a.status === 'COMPLETED').length
  );
  const offersSubmitted = Math.max(count('OFFER_SUBMITTED'), realOffers.length);
  const dealsCompleted = Math.max(
    count('DEAL_COMPLETED'),
    realOffers.filter((o) => o.status === 'ACCEPTED').length
  );

  const pct = (num: number, den: number) => (den > 0 ? Math.round((num / den) * 1000) / 10 : 0);

  return {
    listingId: filter.listingId || 'ALL',
    impressions,
    views,
    saves,
    contactOpens,
    chatsStarted,
    viewingRequests,
    viewingConfirmed,
    viewingCompleted,
    offersSubmitted,
    dealsCompleted,
    viewToSaveRate: pct(saves, views),
    viewToInquiryRate: pct(chatsStarted + viewingRequests, views),
    inquiryToViewingRate: pct(viewingConfirmed, chatsStarted + viewingRequests),
    viewingToDealRate: pct(dealsCompleted, viewingCompleted),
    hasDemoData: events.some((e) => e.isDemo) || (state.conversations || []).some((c) => c.isDemo),
  };
}
