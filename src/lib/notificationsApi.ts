import { apiFetch } from '@/lib/api';
import { readStoredFcmToken, requestFcmToken } from '@/lib/firebase/messaging';
import { readNotificationPrefs } from '@/lib/firebase/notificationPrefs';

/** Token FCM à joindre au login / OTP si disponible. */
export async function resolveNotificationTokenForAuth(): Promise<string | null> {
  const prefs = readNotificationPrefs();
  if (!prefs.push) return readStoredFcmToken();
  const existing = readStoredFcmToken();
  if (existing) return existing;
  return requestFcmToken().catch(() => null);
}

/** Ré-enregistre le token après connexion (login déjà envoyé au besoin). */
export async function syncNotificationTokenWithBackend() {
  const prefs = readNotificationPrefs();
  if (!prefs.push) return;
  const token = readStoredFcmToken() || (await requestFcmToken().catch(() => null));
  if (!token) return;
  try {
    await apiFetch('/compte/moi/notification-token', {
      method: 'PUT',
      body: JSON.stringify({ notificationToken: token }),
    });
  } catch (_ignored) {
    // Endpoint optionnel selon version API
  }
}

export interface BackendNotification {
  id: string;
  titre: string;
  corps?: string;
  message?: string;
  priorite?: 'P1' | 'P2' | 'P3' | string;
  topic?: string;
  type?: string;
  lue: boolean;
  createdAt: string;
}

/**
 * GET /api/v1/notifications — Notifications de l'utilisateur
 * Sans since : centre in-app. Avec since : delta de polling (mobile, contrôle).
 */
export async function fetchMyNotifications(since?: string): Promise<BackendNotification[]> {
  try {
    const qs = since ? `?since=${encodeURIComponent(since)}` : '';
    const data = await apiFetch<unknown>(`/notifications${qs}`);
    const list: BackendNotification[] = Array.isArray(data)
      ? (data as BackendNotification[])
      : data && typeof data === 'object' && 'content' in data && Array.isArray((data as { content: unknown }).content)
        ? (data as { content: BackendNotification[] }).content
        : [];
    return list.map((item) => ({
      ...item,
      message: item.message || item.corps || '',
      corps: item.corps || item.message || '',
    }));
  } catch (_ignored) {
    return [];
  }
}

/** POST /api/v1/notifications/{id}/lue — Marquer une notification comme lue */
export async function markNotificationRead(id: string): Promise<void> {
  try {
    await apiFetch(`/notifications/${encodeURIComponent(id)}/lue`, { method: 'POST' });
  } catch (_ignored) {
    // Échec acquittement notification ignoré
  }
}
