'use client';

import { useEffect } from 'react';

const RELOAD_GUARD_KEY = 'ngticket-chunk-reload-ts';
const RELOAD_COOLDOWN_MS = 15_000;

export function isChunkLoadFailure(errorOrMessage: unknown): boolean {
  if (!errorOrMessage) return false;
  const name =
    typeof errorOrMessage === 'object' && 'name' in errorOrMessage
      ? String((errorOrMessage as { name?: unknown }).name || '')
      : '';
  const message =
    typeof errorOrMessage === 'string'
      ? errorOrMessage
      : typeof errorOrMessage === 'object' && 'message' in errorOrMessage
        ? String((errorOrMessage as { message?: unknown }).message || '')
        : '';

  return (
    name === 'ChunkLoadError' ||
    /Loading chunk [\w-]+ failed/i.test(message) ||
    /ChunkLoadError/i.test(message) ||
    /Failed to fetch dynamically imported module/i.test(message) ||
    /Importing a module script failed/i.test(message)
  );
}

export function tryRecoverFromChunkError(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const now = Date.now();
    const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
    if (last && now - last < RELOAD_COOLDOWN_MS) {
      return false;
    }
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(now));
  } catch {
    // sessionStorage indisponible
  }
  window.location.reload();
  return true;
}

export function ChunkErrorListener() {
  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      if (isChunkLoadFailure(event.error || event.message)) {
        tryRecoverFromChunkError();
      }
    };

    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      if (isChunkLoadFailure(event.reason)) {
        tryRecoverFromChunkError();
      }
    };

    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onUnhandledRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onUnhandledRejection);
    };
  }, []);

  return null;
}

