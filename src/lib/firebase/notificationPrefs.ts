export type NotificationPrefs = {
  push: boolean;
  sms: boolean;
  email: boolean;
  purchase: boolean;
  reminder: boolean;
  alert: boolean;
};

export const NOTIF_PREFS_KEY = 'ngticket-notif-prefs';
export const NOTIF_INBOX_KEY = 'ngticket-notif-inbox';

export const defaultNotificationPrefs = (): NotificationPrefs => ({
  push: false,
  sms: false,
  email: true,
  purchase: true,
  reminder: true,
  alert: true,
});

export function readNotificationPrefs(): NotificationPrefs {
  if (typeof window === 'undefined') return defaultNotificationPrefs();
  try {
    const raw = localStorage.getItem(NOTIF_PREFS_KEY);
    if (!raw) return defaultNotificationPrefs();
    return { ...defaultNotificationPrefs(), ...JSON.parse(raw) };
  } catch {
    return defaultNotificationPrefs();
  }
}

export function writeNotificationPrefs(prefs: NotificationPrefs) {
  localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(prefs));
}

export interface InAppNotification {
  id: string;
  title: string;
  body: string;
  at: string;
  read: boolean;
  url?: string;
}

export function appendInAppNotification(entry: Omit<InAppNotification, 'id' | 'at' | 'read'>) {
  if (typeof window === 'undefined') return;
  const suffix = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID().slice(0, 8)
    : Date.now().toString(36);
  const item: InAppNotification = {
    ...entry,
    id: `${Date.now()}-${suffix}`,
    at: new Date().toISOString(),
    read: false,
  };
  try {
    const prev = readInAppNotifications();
    const next = [item, ...prev].slice(0, 50);
    localStorage.setItem(NOTIF_INBOX_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('ngticket-notif-inbox', { detail: item }));
  } catch (_ignored) {
    // Sauvegarde notification in-app locale ignorée
  }
}

export function readInAppNotifications(): InAppNotification[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(NOTIF_INBOX_KEY);
    return raw ? (JSON.parse(raw) as InAppNotification[]) : [];
  } catch {
    return [];
  }
}

export function markInAppNotificationsRead(ids?: string[]) {
  const all = readInAppNotifications();
  const idSet = ids ? new Set(ids) : null;
  const next = all.map((n) =>
    idSet ? (idSet.has(n.id) ? { ...n, read: true } : n) : { ...n, read: true }
  );
  localStorage.setItem(NOTIF_INBOX_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent('ngticket-notif-inbox'));
}
