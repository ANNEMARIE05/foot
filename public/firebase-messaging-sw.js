/* Service worker FCM — NGTICKET front-office (SDK auto-hébergé + validation stricte d'URL) */
importScripts('/firebase-sw-config.js');
importScripts('/vendor/firebase/firebase-app-compat.js');
importScripts('/vendor/firebase/firebase-messaging-compat.js');

const DEFAULT_NOTIFICATION_PATH = '/compte?tab=notifications';
const ALLOWED_STATIC_PATHS = new Set([
  '/',
  '/catalogue',
  '/panier',
  '/paiement',
  '/paiement/retour',
  '/paiement/statut',
  '/confirmation',
  '/compte',
  '/compte/billets',
  '/compte/transferts',
  '/infos',
]);
const ALLOWED_DYNAMIC_PATTERNS = [
  /^\/evenement\/[A-Za-z0-9._~%-]{1,128}$/,
  /^\/transfert\/invitation\/[A-Za-z0-9._~%-]{1,256}$/,
  /^\/transferts\/invitation\/[A-Za-z0-9._~%-]{1,256}$/,
];

function hasControlCharacters(str) {
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function stripTrailingSlashes(path) {
  let end = path.length;
  while (end > 1 && path.charCodeAt(end - 1) === 47 /* '/' */) {
    end -= 1;
  }
  return end === path.length ? path : path.slice(0, end);
}

function isAllowedNotificationPath(pathname) {
  if (ALLOWED_STATIC_PATHS.has(pathname)) return true;
  return ALLOWED_DYNAMIC_PATTERNS.some((pattern) => pattern.test(pathname));
}

function resolveSafeNotificationUrl(rawUrl) {
  const fallback = new URL(DEFAULT_NOTIFICATION_PATH, self.location.origin).href;
  if (!rawUrl || typeof rawUrl !== 'string') return fallback;

  const trimmed = rawUrl.trim();
  if (
    !trimmed ||
    trimmed.length > 512 ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\') ||
    hasControlCharacters(trimmed) ||
    /^\/(%2f|%5c)/i.test(trimmed)
  ) {
    return fallback;
  }

  let parsed;
  try {
    parsed = new URL(trimmed, self.location.origin);
  } catch {
    return fallback;
  }

  if (
    parsed.origin !== self.location.origin ||
    (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') ||
    parsed.username ||
    parsed.password
  ) {
    return fallback;
  }

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(parsed.pathname);
  } catch {
    return fallback;
  }

  if (
    !decodedPath.startsWith('/') ||
    decodedPath.startsWith('//') ||
    decodedPath.includes('\\') ||
    decodedPath.split('/').some((seg) => seg === '..' || seg === '.')
  ) {
    return fallback;
  }

  const normalizedPath =
    parsed.pathname.length > 1 ? stripTrailingSlashes(parsed.pathname) : '/';

  if (!isAllowedNotificationPath(normalizedPath)) {
    return fallback;
  }

  parsed.pathname = normalizedPath;
  return parsed.href;
}

if (self.FIREBASE_SW_CONFIG && self.FIREBASE_SW_CONFIG.apiKey && typeof firebase !== 'undefined') {
  firebase.initializeApp(self.FIREBASE_SW_CONFIG);
  const messaging = firebase.messaging();

  messaging.onBackgroundMessage((payload) => {
    const title = payload.notification?.title || payload.data?.title || 'NGTICKET';
    const options = {
      body: payload.notification?.body || payload.data?.body || '',
      icon: '/favicon.ico',
      badge: '/favicon.ico',
      data: payload.data || {},
      tag: payload.data?.tag || payload.messageId || 'ngticket',
    };
    return self.registration.showNotification(title, options);
  });
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const rawTarget = event.notification.data?.url || event.notification.data?.link;
  const safeTargetUrl = resolveSafeNotificationUrl(rawTarget);

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (
          typeof client.url === 'string' &&
          client.url.startsWith(self.location.origin) &&
          'focus' in client &&
          'navigate' in client
        ) {
          return client.navigate(safeTargetUrl).then(() => client.focus());
        }
      }
      if (clients.openWindow) return clients.openWindow(safeTargetUrl);
    })
  );
});
