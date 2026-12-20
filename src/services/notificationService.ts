import type { DemoUser, NotificationItem, UnifiedDatabaseState } from '../types/domain';

export function addNotification(
  state: UnifiedDatabaseState,
  input: Omit<NotificationItem, 'id' | 'read' | 'createdAt'>,
  nowIso: string = new Date().toISOString()
): UnifiedDatabaseState {
  const item: NotificationItem = {
    ...input,
    id: `ntf-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    read: false,
    createdAt: nowIso,
  };
  return {
    ...state,
    notifications: [item, ...state.notifications],
  };
}

export function getNotificationsForUser(
  state: UnifiedDatabaseState,
  user: DemoUser
): NotificationItem[] {
  return state.notifications.filter(
    (n) =>
      n.recipientUserId === user.id ||
      n.recipientUserId === '*' ||
      (user.role === 'super_admin' || user.role === 'admin')
  );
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
