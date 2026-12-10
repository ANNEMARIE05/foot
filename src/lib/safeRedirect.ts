/**
 * Validation stricte des destinations de redirection internes (remédiation NGT-022 & NGT-015).
 * Refuse les URL relatives au protocole (`//example.com`), antislashs (`/\example.com`),
 * origines externes, schémas dangereux (`javascript:`, `data:`), traversées (`..`),
 * ainsi que les routes d'authentification ou d'API pour prévenir toute boucle.
 */

const INTERNAL_ORIGIN = 'https://ngticket.internal';
const MAX_REDIRECT_LENGTH = 512;

const ALLOWED_STATIC_PATHS = new Set([
  '/',
  '/catalogue',
  '/panier',
  '/paiement',
  '/paiement/retour',
  '/paiement/statut',
  '/payment/callback',
  '/confirmation',
  '/compte',
  '/compte/billets',
  '/compte/transferts',
  '/infos',
]);

const ALLOWED_DYNAMIC_PATTERNS: RegExp[] = [
  /^\/evenement\/[A-Za-z0-9._~%-]{1,128}$/,
  /^\/transfert\/invitation\/[A-Za-z0-9._~%-]{1,256}$/,
  /^\/transferts\/invitation\/[A-Za-z0-9._~%-]{1,256}$/,
];

function hasControlCharacters(str: string): boolean {
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function stripTrailingSlashes(path: string): string {
  let end = path.length;
  while (end > 1 && path.charCodeAt(end - 1) === 47 /* '/' */) {
    end -= 1;
  }
  return end === path.length ? path : path.slice(0, end);
}

export function isAllowedInternalPathname(pathname: string): boolean {
  if (ALLOWED_STATIC_PATHS.has(pathname)) {
    return true;
  }
  return ALLOWED_DYNAMIC_PATTERNS.some((pattern) => pattern.test(pathname));
}

export function sanitizeInternalRedirect(
  raw: string | null | undefined,
  fallback = '/compte'
): string {
  if (!raw || typeof raw !== 'string') {
    return fallback;
  }

  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed.length > MAX_REDIRECT_LENGTH ||
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\') ||
    hasControlCharacters(trimmed) ||
    /^\/(%2f|%5c)/i.test(trimmed)
  ) {
    return fallback;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed, INTERNAL_ORIGIN);
  } catch {
    return fallback;
  }

  if (parsed.origin !== INTERNAL_ORIGIN || parsed.username || parsed.password) {
    return fallback;
  }

  let decodedPathname: string;
  try {
    decodedPathname = decodeURIComponent(parsed.pathname);
  } catch {
    return fallback;
  }

  if (
    !decodedPathname.startsWith('/') ||
    decodedPathname.startsWith('//') ||
    decodedPathname.includes('\\') ||
    decodedPathname.split('/').some((seg) => seg === '..' || seg === '.') ||
    hasControlCharacters(decodedPathname)
  ) {
    return fallback;
  }

  const normalizedPathname =
    parsed.pathname.length > 1 ? stripTrailingSlashes(parsed.pathname) : '/';

  if (!isAllowedInternalPathname(normalizedPathname)) {
    return fallback;
  }

  return `${normalizedPathname}${parsed.search}${parsed.hash}`;
}

/**
 * Valide l'URL cible d'une notification FCM (chemin relatif ou URL absolue de même origine).
 * Retourne `undefined` si la destination est externe, malformée ou hors liste blanche.
 */
export function sanitizeNotificationDestination(
  raw: string | null | undefined,
  currentOrigin?: string
): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('//') || trimmed.includes('\\')) return undefined;

  let candidate = trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    const allowedOrigin =
      currentOrigin || (typeof window !== 'undefined' ? window.location.origin : '');
    if (!allowedOrigin) return undefined;
    try {
      const parsed = new URL(trimmed);
      if (parsed.origin !== allowedOrigin) return undefined;
      candidate = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
      return undefined;
    }
  }

  const safe = sanitizeInternalRedirect(candidate, '');
  return safe || undefined;
}

