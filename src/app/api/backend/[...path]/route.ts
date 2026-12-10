import { NextRequest, NextResponse } from 'next/server';
import {
  apiOrigin,
  apiUrl,
  AUTH_FLAG_COOKIE,
  HTTPONLY_TOKEN_SENTINEL,
  isPublicNoAuthPath,
  parseJsonSafe,
  SKIP_AUTH_HEADER,
  unwrapApiData,
} from '@/lib/api';

export const dynamic = 'force-dynamic';

const AT_COOKIE = 'ngticket_at';
const RT_COOKIE = 'ngticket_rt';
const AT_MAX_AGE_SECONDS = 60 * 60; // 1 heure (access token court)
const RT_MAX_AGE_SECONDS = 60 * 60 * 24; // 24 heures max sur le Web (Scénario 5.2 #4 & NGT-016)

const HOP_BY_HOP = [
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailers',
  'transfer-encoding',
  'upgrade',
  'host',
  'origin',
  'referer',
  'content-length',
  'cookie',
  SKIP_AUTH_HEADER,
];

function isSecureRequest(request: NextRequest): boolean {
  if (process.env.COOKIE_SECURE === 'true') return true;
  if (process.env.COOKIE_SECURE === 'false') return false;
  const xfProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  if (xfProto) return xfProto === 'https';
  return request.nextUrl.protocol === 'https:';
}

function isSameOriginMutation(request: NextRequest): boolean {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;

  const expectedHost = (
    request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ||
    request.headers.get('host') ||
    request.nextUrl.host
  ).toLowerCase();

  const originHeader = request.headers.get('origin');
  if (originHeader) {
    try {
      return new URL(originHeader).host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }

  const secFetchSite = request.headers.get('sec-fetch-site')?.toLowerCase();
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
    return false;
  }

  return true;
}

function setAccessTokenCookie(response: NextResponse, request: NextRequest, accessToken: string) {
  const secure = isSecureRequest(request);
  response.cookies.set(AT_COOKIE, accessToken, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: AT_MAX_AGE_SECONDS,
  });
}

function setAuthCookies(
  response: NextResponse,
  request: NextRequest,
  accessToken: string,
  refreshToken?: string | null
) {
  setAccessTokenCookie(response, request, accessToken);
  const secure = isSecureRequest(request);
  if (refreshToken) {
    response.cookies.set(RT_COOKIE, refreshToken, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      path: '/api/backend',
      maxAge: RT_MAX_AGE_SECONDS,
    });
  }
  response.cookies.set(AUTH_FLAG_COOKIE, '1', {
    httpOnly: false,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: RT_MAX_AGE_SECONDS,
  });
}

function clearAuthCookies(response: NextResponse, request: NextRequest) {
  const secure = isSecureRequest(request);
  response.cookies.set(AT_COOKIE, '', {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  response.cookies.set(RT_COOKIE, '', {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/api/backend',
    maxAge: 0,
  });
  response.cookies.set(AUTH_FLAG_COOKIE, '', {
    httpOnly: false,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

function isAuthIssuingPath(upstreamPath: string): boolean {
  return (
    upstreamPath.includes('/auth/login') ||
    upstreamPath.includes('/auth/register') ||
    upstreamPath.includes('/users/clients') ||
    upstreamPath.includes('/auth/otp/verify') ||
    upstreamPath.includes('/auth/refresh') ||
    /\/transferts\/invitation\/[^/]+\/inscrire$/i.test(upstreamPath)
  );
}

function isSessionTerminatingPath(upstreamPath: string, method: string): boolean {
  if (upstreamPath.includes('/auth/logout')) return true;
  if (method === 'DELETE' && upstreamPath.endsWith('/compte/moi')) return true;
  return false;
}

type RotatedTokens = { token: string; refreshToken?: string | null };

const inflightRefreshes = new Map<string, Promise<RotatedTokens | null>>();
const recentRotations = new Map<string, { result: RotatedTokens; expiresAt: number }>();

async function tryRefreshUpstreamTokens(
  origin: string,
  refreshToken: string
): Promise<RotatedTokens | null> {
  const now = Date.now();
  const cached = recentRotations.get(refreshToken);
  if (cached && cached.expiresAt > now) {
    return cached.result;
  }

  const existing = inflightRefreshes.get(refreshToken);
  if (existing) {
    return existing;
  }

  const task = (async (): Promise<RotatedTokens | null> => {
    try {
      const refreshTarget = `${origin}${apiUrl('/auth/refresh')}`;
      const res = await fetch(refreshTarget, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: refreshToken }),
        redirect: 'manual',
      });
      if (!res.ok) return null;
      const text = await res.text();
      const parsed = parseJsonSafe(text);
      const auth = unwrapApiData<{ token?: string | null; refreshToken?: string | null }>(parsed);
      if (!auth?.token || typeof auth.token !== 'string') return null;
      const rotated: RotatedTokens = { token: auth.token, refreshToken: auth.refreshToken };
      recentRotations.set(refreshToken, { result: rotated, expiresAt: Date.now() + 5000 });
      return rotated;
    } catch {
      return null;
    } finally {
      inflightRefreshes.delete(refreshToken);
    }
  })();

  inflightRefreshes.set(refreshToken, task);
  return task;
}

function copySafeUpstreamHeaders(upstream: Response): Headers {
  const responseHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (!HOP_BY_HOP.includes(lower) && lower !== 'set-cookie') {
      responseHeaders.set(key, value);
    }
  });
  return responseHeaders;
}

async function proxy(request: NextRequest, path: string[]) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json(
      { message: 'Requête cross-origin refusée.' },
      { status: 403 }
    );
  }

  const origin = apiOrigin();
  if (!origin) {
    return NextResponse.json(
      {
        message:
          'Service temporairement indisponible. Veuillez réessayer plus tard.',
      },
      { status: 503 }
    );
  }

  const suffix = path.map(encodeURIComponent).join('/');
  const upstreamPath = `/${suffix}`;
  const search = request.nextUrl.search || '';
  const target = `${origin}${upstreamPath}${search}`;
  const method = request.method.toUpperCase();

  const skipAuth = request.headers.get(SKIP_AUTH_HEADER) === '1';
  const isPublic = isPublicNoAuthPath(upstreamPath, method);

  const headers = new Headers();
  request.headers.forEach((value, key) => {
    if (!HOP_BY_HOP.includes(key.toLowerCase())) {
      headers.set(key, value);
    }
  });

  let accessCookie = request.cookies.get(AT_COOKIE)?.value;
  const refreshCookie = request.cookies.get(RT_COOKIE)?.value;
  let rotatedTokens: RotatedTokens | null = null;

  if (!skipAuth && !isPublic && !accessCookie && refreshCookie && !upstreamPath.includes('/auth/refresh')) {
    rotatedTokens = await tryRefreshUpstreamTokens(origin, refreshCookie);
    if (rotatedTokens?.token) {
      accessCookie = rotatedTokens.token;
    }
  }

  if (!skipAuth && !isPublic && !headers.has('authorization') && accessCookie) {
    headers.set('authorization', `Bearer ${accessCookie}`);
  }

  const hasBody = method !== 'GET' && method !== 'HEAD';
  let body: BodyInit | undefined;
  if (hasBody) {
    if (upstreamPath.includes('/auth/refresh')) {
      const rawText = await request.text();
      const parsedBody = parseJsonSafe(rawText) as { token?: string } | null;
      const providedToken =
        parsedBody?.token && parsedBody.token !== HTTPONLY_TOKEN_SENTINEL
          ? parsedBody.token
          : refreshCookie;
      if (!providedToken) {
        const unauthorized = NextResponse.json({ message: 'Session expirée.' }, { status: 401 });
        clearAuthCookies(unauthorized, request);
        return unauthorized;
      }
      body = JSON.stringify({ token: providedToken });
      headers.set('Content-Type', 'application/json');
    } else {
      body = await request.arrayBuffer();
    }
  }

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method,
      headers,
      body: hasBody ? body : undefined,
      redirect: 'manual',
    });
  } catch {
    return NextResponse.json(
      { message: 'Erreur de connexion. Impossible de joindre le serveur. Veuillez vérifier votre connexion et réessayer plus tard.' },
      { status: 502 }
    );
  }

  // Rafraîchissement transparent côté serveur sur 401 via cookie HttpOnly de refresh
  if (upstream.status === 401 && !skipAuth && !isPublic && refreshCookie && !rotatedTokens) {
    rotatedTokens = await tryRefreshUpstreamTokens(origin, refreshCookie);
    if (rotatedTokens?.token) {
      const retryHeaders = new Headers(headers);
      retryHeaders.set('authorization', `Bearer ${rotatedTokens.token}`);
      try {
        upstream = await fetch(target, {
          method,
          headers: retryHeaders,
          body: hasBody ? body : undefined,
          redirect: 'manual',
        });
      } catch {
        // Conserve la réponse 401 initiale en cas d'échec réseau au retry
      }
    }
  }

  const responseHeaders = copySafeUpstreamHeaders(upstream);

  // Purge systématique des cookies à la déconnexion ou suppression de compte
  if (isSessionTerminatingPath(upstreamPath, method)) {
    const response = new NextResponse(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
    clearAuthCookies(response, request);
    return response;
  }

  // Conversion des JWT émis par le backend en cookies HttpOnly sans exposition au JS
  if (upstream.ok && isAuthIssuingPath(upstreamPath)) {
    const rawText = await upstream.text();
    const parsed = parseJsonSafe(rawText);
    if (parsed && typeof parsed === 'object') {
      const record = parsed as Record<string, unknown>;
      const container =
        record.data && typeof record.data === 'object'
          ? (record.data as Record<string, unknown>)
          : record;
      const issuedToken = typeof container.token === 'string' ? container.token.trim() : '';
      const issuedRefresh =
        typeof container.refreshToken === 'string' ? container.refreshToken.trim() : null;

      if (issuedToken) {
        container.token = HTTPONLY_TOKEN_SENTINEL;
        if ('refreshToken' in container) {
          container.refreshToken = null;
        }
        responseHeaders.delete('content-encoding');
        const response = NextResponse.json(parsed, {
          status: upstream.status,
          statusText: upstream.statusText,
          headers: responseHeaders,
        });
        setAuthCookies(response, request, issuedToken, issuedRefresh || refreshCookie);
        return response;
      }
    }

    const passthrough = new NextResponse(rawText, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
    return passthrough;
  }

  const finalResponse = new NextResponse(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });

  const isOptionalNotificationEndpoint =
    upstreamPath.includes('/notifications') || upstreamPath.includes('/notification-token');

  if (rotatedTokens?.token) {
    // Rotation silencieuse : on renouvelle l’access token sans prolonger la fenêtre d’inactivité web (5.2 #4).
    setAccessTokenCookie(finalResponse, request, rotatedTokens.token);
  } else if (upstream.status === 401 && !skipAuth && !isPublic && !isOptionalNotificationEndpoint) {
    clearAuthCookies(finalResponse, request);
  }

  return finalResponse;
}

type RouteContext = { params: Promise<{ path: string[] }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  return proxy(request, path || []);
}

export async function POST(request: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  return proxy(request, path || []);
}

export async function PUT(request: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  return proxy(request, path || []);
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  return proxy(request, path || []);
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  return proxy(request, path || []);
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}
