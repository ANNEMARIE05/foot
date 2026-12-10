'use client';

import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getMessaging, getToken, isSupported, onMessage, type Messaging } from 'firebase/messaging';
import {
  FCM_TOKEN_STORAGE_KEY,
  firebaseConfigFromEnv,
  firebaseVapidKey,
  isFirebaseConfigured,
} from '@/lib/firebase/config';
import { appendInAppNotification, readNotificationPrefs } from '@/lib/firebase/notificationPrefs';
import { sanitizeNotificationDestination } from '@/lib/safeRedirect';

let app: FirebaseApp | null = null;
let messaging: Messaging | null = null;

function getFirebaseApp() {
  if (!isFirebaseConfigured()) return null;
  if (app) return app;
  const config = firebaseConfigFromEnv();
  app = getApps().length ? getApps()[0]! : initializeApp(config);
  return app;
}

async function getMessagingInstance() {
  if (typeof window === 'undefined') return null;
  if (!(await isSupported())) return null;
  const firebaseApp = getFirebaseApp();
  if (!firebaseApp) return null;
  if (!messaging) messaging = getMessaging(firebaseApp);
  return messaging;
}

export async function registerFirebaseServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js', {
      scope: '/firebase-cloud-messaging-push-scope',
    });
    return reg;
  } catch {
    return null;
  }
}

export function readStoredFcmToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(FCM_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function clearStoredFcmToken() {
  try {
    localStorage.removeItem(FCM_TOKEN_STORAGE_KEY);
  } catch (_ignored) {
    // Suppression token FCM locale ignorée
  }
}

export async function requestFcmToken(options?: { force?: boolean }): Promise<string | null> {
  if (!isFirebaseConfigured()) return null;
  const prefs = readNotificationPrefs();
  if (!prefs.push && !options?.force) return null;

  const vapidKey = firebaseVapidKey();
  if (!vapidKey) {
    return null;
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return null;

  const swReg = await registerFirebaseServiceWorker();
  const msg = await getMessagingInstance();
  if (!msg) return null;

  const token = await getToken(msg, {
    vapidKey,
    serviceWorkerRegistration: swReg || undefined,
  });

  if (token) {
    localStorage.setItem(FCM_TOKEN_STORAGE_KEY, token);
  }
  return token || null;
}

export async function subscribeForegroundMessages(onToast?: (title: string, body: string) => void) {
  const msg = await getMessagingInstance();
  if (!msg) return () => undefined;

  return onMessage(msg, (payload) => {
    const title = payload.notification?.title || payload.data?.title || 'NGTICKET';
    const body = payload.notification?.body || payload.data?.body || '';
    const url = sanitizeNotificationDestination(payload.data?.url || payload.data?.link);
    appendInAppNotification({ title, body, url });
    onToast?.(title, body);
  });
}

export async function initClientMessaging(onToast?: (title: string, body: string) => void) {
  if (!isFirebaseConfigured()) return () => undefined;
  await registerFirebaseServiceWorker();
  const prefs = readNotificationPrefs();
  if (prefs.push) {
    await requestFcmToken().catch(() => null);
  }
  return subscribeForegroundMessages(onToast);
}
