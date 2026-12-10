/** Session portail web : expiration après 24 h d'inactivité (scénario client 5.2). */

export const LAST_ACTIVITY_KEY = 'ngticket-last-activity';
export const WEB_SESSION_IDLE_MS = 24 * 60 * 60 * 1000;

export function readLastActivity(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const value = Number(localStorage.getItem(LAST_ACTIVITY_KEY) || 0);
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

export function touchWebActivity(at = Date.now()) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LAST_ACTIVITY_KEY, String(at));
  } catch {
    // Stockage indisponible
  }
}

export function clearWebActivity() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(LAST_ACTIVITY_KEY);
  } catch {
    // Stockage indisponible
  }
}

export function isWebSessionIdleExpired(at = Date.now()): boolean {
  const last = readLastActivity();
  if (last <= 0) return false;
  return at - last > WEB_SESSION_IDLE_MS;
}

export function remainingWebSessionMs(at = Date.now()): number {
  const last = readLastActivity();
  if (last <= 0) return WEB_SESSION_IDLE_MS;
  return Math.max(0, WEB_SESSION_IDLE_MS - (at - last));
}