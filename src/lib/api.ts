import { clearWebActivity, isWebSessionIdleExpired } from '@/lib/webSession';
import { getFriendlyErrorMessage, sanitizeErrorMessage } from './errorHandler';

export { getFriendlyErrorMessage, sanitizeErrorMessage } from './errorHandler';

/**
 * Client HTTP centralisé Front-Office NGTICKET.
 * L'hôte amont provient uniquement de NEXT_PUBLIC_API_URL / NEXT_APP_BASE_URL.
 * Dans le navigateur, toutes les requêtes passent par le proxy same-origin `/api/backend`,
 * qui gère les jetons JWT en cookies `HttpOnly` (remédiation NGT-016 : zéro JWT en localStorage).
 */

export class ApiError extends Error {
  status: number;
  code?: number | string;
  details?: Record<string, unknown>;
  traceId?: string;
  /** Corps brut renvoyé par l’API (409 : `details.equivalents`, ou équivalents à la racine). */
  payload?: unknown;

  constructor(
    message: string,
    status: number,
    options?: {
      code?: number | string;
      details?: Record<string, unknown>;
      traceId?: string;
      payload?: unknown;
    }
  ) {
    super(message);
    this.status = status;
    this.code = options?.code;
    this.details = options?.details;
    this.traceId = options?.traceId;
    this.payload = options?.payload;
  }
}

/** Clés historiques conservées uniquement pour purger tout reliquat localStorage. */
export const ACCESS_TOKEN_KEY = 'ngticket-access-token';
export const REFRESH_TOKEN_KEY = 'ngticket-refresh-token';

/** Cookie indicateur non sensible (sans JWT) signalant une session active côté navigateur. */
export const AUTH_FLAG_COOKIE = 'ngticket_auth';
export const HTTPONLY_TOKEN_SENTINEL = '__HTTPONLY_COOKIE__';
export const SKIP_AUTH_HEADER = 'x-ngticket-skip-auth';

/** Proxy Next.js vers NEXT_PUBLIC_API_URL (évite le CORS et isole les cookies HttpOnly). */
export const API_PROXY_PATH = '/api/backend';

let memoryAuthHint = false;

export function markSessionAuthenticated(active: boolean) {
  memoryAuthHint = active;
}

export function purgeLegacyStoredTokens() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    sessionStorage.removeItem(ACCESS_TOKEN_KEY);
    sessionStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch {
    // Stockage navigateur indisponible
  }
}

export function hasAuthenticatedSession(): boolean {
  if (memoryAuthHint) return true;
  if (typeof document === 'undefined') return false;
  return document.cookie
    .split(';')
    .some((part) => part.trim().startsWith(`${AUTH_FLAG_COOKIE}=1`));
}

export function apiPrefix() {
  return (process.env.NEXT_PUBLIC_API_PREFIX || '/api').replace(/\/$/, '');
}

export function apiOrigin() {
  return (process.env.NEXT_APP_BASE_URL || process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');
}

/** Chemin métier, sans hôte. Ex. `/catalogue` → `/api/v1/catalogue`. */
export function apiUrl(path: string) {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  const prefix = apiPrefix();
  if (normalized === prefix || normalized.startsWith(`${prefix}/`)) return normalized;
  if (/\/v\d+$/i.test(prefix)) return `${prefix}${normalized}`;
  return `${prefix}/v1${normalized}`;
}

/** URL d'appel. Dans le navigateur, le proxy same-origin évite le blocage CORS. */
export function apiFetchUrl(path: string) {
  const relative = apiUrl(path);
  if (typeof window !== 'undefined') {
    return `${API_PROXY_PATH}${relative}`;
  }
  const origin = apiOrigin();
  return origin ? `${origin}${relative}` : relative;
}

export function mediaUrl(path?: string | null) {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  const clean = path
    .replace(/^\/+/, '')
    .replace(/^api\/v\d+\/media\//i, '')
    .replace(/^media\//i, '');
  const relative = apiUrl(`/media/${clean}`);
  if (typeof window !== 'undefined') {
    return `${API_PROXY_PATH}${relative}`;
  }
  const origin = apiOrigin();
  return origin ? `${origin}${relative}` : relative;
}

/** @deprecated Conservé pour compatibilité : ne retourne jamais de JWT brut. */
export function readAccessToken() {
  return hasAuthenticatedSession() ? HTTPONLY_TOKEN_SENTINEL : null;
}

type ErrorBody = {
  error?: {
    code?: number | string;
    message?: string;
    details?: Record<string, unknown>;
    trace_id?: string;
  };
  message?: string;
  status?: string | number;
};

function errorMessage(data: unknown, status: number) {
  const body = data as ErrorBody | null;
  const details = body?.error?.details;
  const detailText =
    details && typeof details === 'object'
      ? Object.values(details)
          .flatMap((value) => (Array.isArray(value) ? value : [value]))
          .filter((value) => typeof value === 'string' && value.trim() !== '')
          .join(' ')
      : '';
  const rawMessage = body?.error?.message || body?.message || '';
  const candidate =
    detailText && (!rawMessage || /^validation failed$/i.test(rawMessage.trim()))
      ? detailText
      : rawMessage || detailText || '';

  return sanitizeErrorMessage(candidate, status);
}

function buildApiError(data: unknown, status: number): ApiError {
  const body = data && typeof data === 'object' ? (data as ErrorBody) : null;
  return new ApiError(errorMessage(data, status), status, {
    code: body?.error?.code ?? status,
    details: body?.error?.details,
    traceId: body?.error?.trace_id,
    payload: data,
  });
}

/** L'API renvoie parfois de l'UTF-8 relu en Latin-1 (« événements » → « Ã©vÃ©nements »). */
function repairMojibakeString(value: string): string {
  if (!/[ÃÂÅ]/.test(value)) return value;
  const bytes = new Uint8Array(value.length);
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code > 0xff) return value;
    bytes[i] = code;
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return value;
  }
}

function repairMojibake<T>(value: T): T {
  if (typeof value === 'string') return repairMojibakeString(value) as T;
  if (Array.isArray(value)) return value.map((item) => repairMojibake(item)) as T;
  if (value && typeof value === 'object') {
    const copy: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      copy[key] = repairMojibake(item);
    }
    return copy as T;
  }
  return value;
}

/** Corps vide, blanc ou tronqué : `JSON.parse` lève « Unexpected end of JSON input ». */
export function parseJsonSafe(text: string | null | undefined): unknown {
  if (text == null) return null;
  const trimmed = text.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

/** L'API renvoie `{ status, message, data }`. Les DTO métier sont dans `data`. */
export function unwrapApiData<T>(data: unknown): T {
  if (
    data &&
    typeof data === 'object' &&
    'data' in data &&
    ('message' in data || 'status' in data)
  ) {
    return (data as { data: T }).data;
  }
  return data as T;
}

/**
 * Endpoints publics (sans JWT dans la collection Postman Front-Office).
 * Partagé avec le proxy `/api/backend` pour éviter d'injecter un Bearer sur ces routes.
 */
export const PUBLIC_NOAUTH_PATHS = [
  '/auth/login',
  '/auth/refresh',
  '/auth/register',
  '/users/clients',
  '/auth/otp',
  '/auth/reset-password',
  '/transferts/invitation',
  '/categories-billets/public',
  '/holds/equivalents',
  '/billets/qr-public-key',
  '/paniers/session/',
  '/paiements/ngser/return',
];

export function isPublicNoAuthPath(path: string, method = 'GET') {
  if (PUBLIC_NOAUTH_PATHS.some((publicPath) => path.includes(publicPath))) {
    return true;
  }
  if (method.toUpperCase() === 'GET' && path.includes('/catalogue')) {
    return true;
  }
  // Visuels (affiches, logos) : chargés par des balises <img> sans en-tête Authorization.
  if (method.toUpperCase() === 'GET' && /\/media\//i.test(path)) {
    return true;
  }
  return false;
}

function assertWebSessionActive(path: string, method: string) {
  if (typeof window === 'undefined') return;
  if (isPublicNoAuthPath(path, method)) return;
  if (!hasAuthenticatedSession()) return;
  if (!isWebSessionIdleExpired()) return;
  markSessionAuthenticated(false);
  clearWebActivity();
  throw new ApiError(
    'Votre session a expiré après 24 heures d’inactivité. Veuillez vous reconnecter.',
    401,
    { code: 'SESSION_IDLE_EXPIRED' }
  );
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  _allowRefresh = true
): Promise<T> {
  const headers = new Headers(init.headers);
  const isForm = typeof FormData !== 'undefined' && init.body instanceof FormData;
  if (init.body && !isForm && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const method = (init.method || 'GET').toUpperCase();
  const isPublicAuth = isPublicNoAuthPath(path, method);
  if (isPublicAuth) {
    headers.set(SKIP_AUTH_HEADER, '1');
  }

  assertWebSessionActive(path, method);

  let response: Response;
  try {
    response = await fetch(apiFetchUrl(path), {
      ...init,
      headers,
      credentials: 'same-origin',
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(
      'Erreur de connexion. Impossible de joindre le serveur. Veuillez vérifier votre connexion internet et réessayer plus tard.',
      0,
      { code: 'NETWORK_ERROR' }
    );
  }

  if (
    response.status === 401 &&
    !isPublicAuth &&
    !path.includes('/notifications') &&
    !path.includes('/notification-token')
  ) {
    memoryAuthHint = false;
    purgeLegacyStoredTokens();
  }

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  let data: unknown = null;
  const trimmed = text.trim();
  if (trimmed) {
    try {
      data = repairMojibake(JSON.parse(trimmed));
    } catch {
      data = repairMojibake(trimmed);
    }
  }

  if (!response.ok) {
    throw buildApiError(data, response.status);
  }

  return unwrapApiData<T>(data);
}

export async function apiDownload(path: string, filename: string, includeAuth = true) {
  if (includeAuth) {
    assertWebSessionActive(path, 'GET');
  }
  const headers = new Headers();
  if (!includeAuth) {
    headers.set(SKIP_AUTH_HEADER, '1');
  }
  let response: Response;
  try {
    response = await fetch(apiFetchUrl(path), {
      headers,
      credentials: 'same-origin',
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(
      'Erreur de connexion. Impossible de télécharger le fichier. Veuillez vérifier votre connexion et réessayer.',
      0,
      { code: 'NETWORK_ERROR' }
    );
  }
  if (!response.ok) {
    const text = await response.text();
    const data = parseJsonSafe(text);
    throw buildApiError(data, response.status);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export interface StoredFile {
  publicUrl?: string | null;
  relativePath?: string | null;
}

/** POST /api/v1/media — Uploader un fichier (multipart/form-data, JWT obligatoire) */
export async function uploadMedia(file: File): Promise<StoredFile> {
  const formData = new FormData();
  formData.append('file', file);
  return apiFetch<StoredFile>('/media', {
    method: 'POST',
    body: formData,
  });
}
