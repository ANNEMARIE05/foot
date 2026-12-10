/** Limitation des tentatives de connexion (scénario client 5.2). */

const THROTTLE_KEY_PREFIX = 'ngticket-login-throttle:';
const MAX_COOLDOWN_SECONDS = 120;
const BASE_COOLDOWN_SECONDS = 15;
const CAPTCHA_AFTER_FAILURES = 5;

export type LoginThrottleState = {
  failures: number;
  cooldownUntil: number;
};

export function loginThrottleKey(identifier: string): string {
  return `${THROTTLE_KEY_PREFIX}${identifier.trim().toLowerCase()}`;
}

export function readLoginThrottle(identifier: string): LoginThrottleState {
  if (!identifier.trim() || typeof window === 'undefined') {
    return { failures: 0, cooldownUntil: 0 };
  }
  try {
    const raw = sessionStorage.getItem(loginThrottleKey(identifier));
    if (!raw) return { failures: 0, cooldownUntil: 0 };
    const parsed = JSON.parse(raw) as LoginThrottleState;
    return {
      failures: Math.max(0, Number(parsed.failures) || 0),
      cooldownUntil: Math.max(0, Number(parsed.cooldownUntil) || 0),
    };
  } catch {
    return { failures: 0, cooldownUntil: 0 };
  }
}

export function writeLoginThrottle(identifier: string, state: LoginThrottleState) {
  if (!identifier.trim() || typeof window === 'undefined') return;
  try {
    const idle =
      state.failures <= 0 && (state.cooldownUntil <= 0 || state.cooldownUntil <= Date.now());
    if (idle) {
      sessionStorage.removeItem(loginThrottleKey(identifier));
      return;
    }
    sessionStorage.setItem(loginThrottleKey(identifier), JSON.stringify(state));
  } catch {
    // SessionStorage indisponible
  }
}

export function captchaRequiredForFailures(failures: number): boolean {
  return failures >= CAPTCHA_AFTER_FAILURES;
}

export function cooldownSecondsRemaining(cooldownUntil: number, at = Date.now()): number {
  if (cooldownUntil <= at) return 0;
  return Math.ceil((cooldownUntil - at) / 1000);
}

export function nextCooldownMs(failureCount: number): number {
  // Le captcha protège à partir de 5 échecs. Un blocage temporel ne s'applique qu'au-delà de 10 échecs consécutifs.
  if (failureCount < 10) return 0;
  const exponent = failureCount - 10;
  const seconds = Math.min(MAX_COOLDOWN_SECONDS, BASE_COOLDOWN_SECONDS * Math.pow(2, exponent));
  return seconds * 1000;
}

export function applyFailedLoginAttempt(
  identifier: string,
  state: LoginThrottleState,
  at = Date.now()
): LoginThrottleState {
  const failures = state.failures + 1;
  const cooldownMs = nextCooldownMs(failures);
  const next: LoginThrottleState = {
    failures,
    cooldownUntil: cooldownMs > 0 ? at + cooldownMs : 0,
  };
  writeLoginThrottle(identifier, next);
  return next;
}

export function resetLoginThrottle(identifier: string) {
  writeLoginThrottle(identifier, { failures: 0, cooldownUntil: 0 });
}