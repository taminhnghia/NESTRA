import type { DemoUser, NotificationGroupKey, NotificationItem, UnifiedDatabaseState, UserNotificationPreference } from '../types/domain';

export function addNotification(
  state: UnifiedDatabaseState,
  input: Omit<NotificationItem, 'id' | 'read' | 'createdAt'>,
  nowIso: string = new Date().toISOString()
): UnifiedDatabaseState {
  // Deduplicate notifications sharing the same dedupeKey for the same recipient
  if (input.dedupeKey) {
    const duplicate = state.notifications.some(
      (n) => n.recipientUserId === input.recipientUserId && n.dedupeKey === input.dedupeKey
    );
    if (duplicate) return state;
  }

  const item: NotificationItem = {
    ...input,
    id: `ntf-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    read: false,
    archived: false,
    createdAt: nowIso,
  };
  return {
    ...state,
    notifications: [item, ...state.notifications],
  };
}

export function inferNotificationGroup(n: NotificationItem): NotificationGroupKey {
  if (n.groupKey) return n.groupKey;
  if (n.linkPath?.startsWith('/tin-nhan')) return 'CHAT';
  if (n.linkPath?.startsWith('/de-nghi-gia')) return 'OFFER';
  if (n.linkPath?.startsWith('/yeu-cau-thue')) return 'RENTAL_REQUEST';
  if (n.linkPath?.startsWith('/o-ghep')) return 'ROOMMATE';
  if (n.linkPath?.startsWith('/dich-vu')) return 'LIVING_SERVICE';
  if (n.linkPath?.startsWith('/ho-so-thue')) return 'PASSPORT';
  if (n.linkPath?.startsWith('/hanh-trinh-xem-phong') || n.linkPath?.startsWith('/lich-xem/ke-hoach')) return 'TOUR';
  switch (n.type) {
    case 'BOOKING':
      return 'VIEWING';
    case 'VERIFY':
      return 'MODERATION';
    case 'MAINTENANCE':
      return 'AVAILABILITY';
    default:
      return 'SYSTEM';
  }
}

export function getNotificationsForUser(
  state: UnifiedDatabaseState,
  user: DemoUser,
  options?: { includeArchived?: boolean; groupKey?: NotificationGroupKey | 'ALL' }
): NotificationItem[] {
  const pref = getUserNotificationPreference(state, user.id);
  return state.notifications
    .filter((n) => {
      const visible =
        n.recipientUserId === user.id ||
        n.recipientUserId === '*' ||
        user.role === 'super_admin' ||
        user.role === 'admin';
      if (!visible) return false;
      if (!options?.includeArchived && n.archived) return false;
      const g = inferNotificationGroup(n);
      if (options?.groupKey && options.groupKey !== 'ALL' && g !== options.groupKey) return false;
      if (pref.mutedGroups.includes(g) && n.recipientUserId !== '*') return false;
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function markNotificationRead(
  state: UnifiedDatabaseState,
  notificationId: string
): UnifiedDatabaseState {
  return {
    ...state,
    notifications: state.notifications.map((n) =>
      n.id === notificationId ? { ...n, read: true } : n
    ),
  };
}

export function toggleArchiveNotification(
  state: UnifiedDatabaseState,
  notificationId: string
): UnifiedDatabaseState {
  return {
    ...state,
    notifications: state.notifications.map((n) =>
      n.id === notificationId ? { ...n, archived: !n.archived } : n
    ),
  };
}

export function markAllNotificationsReadForUser(
  state: UnifiedDatabaseState,
  user: DemoUser
): UnifiedDatabaseState {
  const visibleIds = new Set(getNotificationsForUser(state, user).map((n) => n.id));
  return {
    ...state,
    notifications: state.notifications.map((n) =>
      visibleIds.has(n.id) ? { ...n, read: true } : n
    ),
  };
}

export function getUserNotificationPreference(
  state: UnifiedDatabaseState,
  userId: string
): UserNotificationPreference {
  const found = (state.notificationPreferences || []).find((p) => p.userId === userId);
  if (found) return found;
  return {
    userId,
    mutedGroups: [],
    inAppEnabled: true,
    emailEnabled: false,
    smsEnabled: false,
    zaloEnabled: false,
    updatedAt: state.updatedAt || new Date().toISOString(),
  };
}

export function saveUserNotificationPreference(
  state: UnifiedDatabaseState,
  userId: string,
  patch: { mutedGroups?: NotificationGroupKey[]; inAppEnabled?: boolean },
  nowIso: string = new Date().toISOString()
): UnifiedDatabaseState {
  const existing = getUserNotificationPreference(state, userId);
  const next: UserNotificationPreference = {
    ...existing,
    mutedGroups: patch.mutedGroups ? Array.from(new Set(patch.mutedGroups)) : existing.mutedGroups,
    inAppEnabled: patch.inAppEnabled ?? existing.inAppEnabled,
    // Always false in DEMO mode — honest channel capability
    emailEnabled: false,
    smsEnabled: false,
    zaloEnabled: false,
    updatedAt: nowIso,
  };
  const rest = (state.notificationPreferences || []).filter((p) => p.userId !== userId);
  return {
    ...state,
    notificationPreferences: [next, ...rest],
    updatedAt: nowIso,
  };
}
