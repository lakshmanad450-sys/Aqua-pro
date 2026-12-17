export type SwimmerNotificationType =
  | 'workout'
  | 'top5'
  | 'coach-message'
  | 'profile';

export interface SwimmerNotification {
  id: string;
  swimmerId: 'all' | string;
  type: SwimmerNotificationType;
  title: string;
  message: string;
  createdAt: number;
  dateISO: string;
  readBy: string[];
}

export const STORAGE_NOTIFICATIONS_KEY =
  'aquapulse_pro_swimmer_notifications_v1';

export function loadSwimmerNotifications(): SwimmerNotification[] {
  try {
    const raw = localStorage.getItem(STORAGE_NOTIFICATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSwimmerNotifications(
  notifications: SwimmerNotification[]
) {
  localStorage.setItem(
    STORAGE_NOTIFICATIONS_KEY,
    JSON.stringify(notifications.slice(0, 500))
  );
}

export function addSwimmerNotification(
  notification: Omit<SwimmerNotification, 'id' | 'createdAt' | 'readBy'>
) {
  const next: SwimmerNotification = {
    ...notification,
    id: `notice-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now(),
    readBy: [],
  };
  const notifications = [next, ...loadSwimmerNotifications()];
  saveSwimmerNotifications(notifications);
  return next;
}

export function getNotificationsForSwimmer(
  swimmerId: string
): SwimmerNotification[] {
  return loadSwimmerNotifications()
    .filter(
      (notification) =>
        notification.swimmerId === 'all' ||
        notification.swimmerId === swimmerId
    )
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function markSwimmerNotificationRead(
  notificationId: string,
  swimmerId: string
) {
  const notifications = loadSwimmerNotifications().map((notification) => {
    if (
      notification.id !== notificationId ||
      notification.readBy.includes(swimmerId)
    ) {
      return notification;
    }
    return {
      ...notification,
      readBy: [...notification.readBy, swimmerId],
    };
  });
  saveSwimmerNotifications(notifications);
}
