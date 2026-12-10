import { ApiError, apiFetch } from '@/lib/api';

export interface AuthResponse {
  token?: string | null;
  refreshToken?: string | null;
  mfaRequired?: boolean;
  otpRequired?: boolean;
}

export interface ProfilResponse {
  id: string;
  label?: string | null;
  code?: string | null;
  description?: string | null;
  status?: boolean;
  deleted?: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface UserInfoResponse {
  id?: string;
  firstname?: string | null;
  lastname?: string | null;
  bio?: string | null;
  location?: string | null;
  birthdate?: string | null;
  profilePicture?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface UserResponse {
  id: string;
  email?: string | null;
  phone?: string | null;
  indicatif?: string | null;
  firstLogin?: boolean;
  mfaEnabled?: boolean;
  status?: boolean;
  deleted?: boolean;
  consentementPush?: boolean;
  consentementSms?: boolean;
  consentementPushAt?: string | null;
  consentementSmsAt?: string | null;
  profil?: ProfilResponse | null;
  info?: UserInfoResponse | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export type OtpPurpose =
  | 'AUTHENTIFICATION'
  | 'REINITIALISATION_MOT_PASSE'
  | 'ACTIVATION_COMPTE'
  | 'CHANGEMENT_TELEPHONE';

export const PASSWORD_POLICY =
  /^(?=.*[0-9])(?=.*[a-z])(?=.*[A-Z])(?=.*[@#$%^&+=!*?._-])(?=\S+$).{8,20}$/;

export function evaluatePasswordRules(password: string) {
  const length = password.length >= 8 && password.length <= 20 && !/\s/.test(password);
  const upper = /[A-Z]/.test(password);
  const lower = /[a-z]/.test(password);
  const digit = /[0-9]/.test(password);
  const symbol = /[@#$%^&+=!*?._-]/.test(password);
  return {
    length,
    upper,
    lower,
    digit,
    symbol,
    digitOrSymbol: digit || symbol,
    valid: length && upper && lower && (digit || symbol),
  };
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value?: string | null): value is string {
  return Boolean(value && UUID_REGEX.test(value.trim()));
}

export const DEFAULT_INDICATIF = '+237';

const KNOWN_DIALING_CODES = [
  '237', '225', '221', '226', '223', '228', '229',
  '241', '242', '243', '224', '227', '235', '236',
  '212', '213', '216', '33', '32', '41', '44', '1',
];

/**
 * Exemple national à saisir à côté de l'indicatif.
 * Le 0 de troncature est omis quand il ne fait pas partie du numéro
 * (Gabon, RDC, France). Il est conservé en Côte d'Ivoire et au Bénin.
 */
export const INDICATIF_OPTIONS = [
  { value: '+237', label: '+237 (CM)', placeholder: '6 90 00 00 00' },
  { value: '+225', label: '+225 (CI)', placeholder: '07 00 00 00 00' },
  { value: '+221', label: '+221 (SN)', placeholder: '77 000 00 00' },
  { value: '+226', label: '+226 (BF)', placeholder: '70 00 00 00' },
  { value: '+223', label: '+223 (ML)', placeholder: '70 00 00 00' },
  { value: '+228', label: '+228 (TG)', placeholder: '90 00 00 00' },
  { value: '+229', label: '+229 (BJ)', placeholder: '01 90 00 00 00' },
  { value: '+241', label: '+241 (GA)', placeholder: '74 00 00 00' },
  { value: '+242', label: '+242 (CG)', placeholder: '06 000 00 00' },
  { value: '+243', label: '+243 (CD)', placeholder: '81 000 00 00' },
  { value: '+33', label: '+33 (FR)', placeholder: '6 12 34 56 78' },
];

export function phonePlaceholder(indicatif?: string | null): string {
  const normalized = (indicatif || '').trim();
  return (
    INDICATIF_OPTIONS.find((opt) => opt.value === normalized)?.placeholder ?? '6 90 00 00 00'
  );
}

export function splitPhone(raw: string, explicitIndicatif?: string) {
  const trimmed = (raw || '').trim();
  const normalizedExplicit = explicitIndicatif
    ? `+${explicitIndicatif.replace(/\D/g, '')}`
    : '';

  // Normalise un éventuel préfixe international 00 en +
  const intlNormalized = trimmed.replace(/^00(\d)/, '+$1');
  const hasPlus = intlNormalized.startsWith('+');
  const digits = intlNormalized.replace(/\D/g, '');

  if (normalizedExplicit && normalizedExplicit.length > 1) {
    const codeDigits = normalizedExplicit.slice(1);
    if (digits.startsWith(codeDigits) && digits.length > codeDigits.length + 6) {
      return { indicatif: normalizedExplicit, phone: digits.slice(codeDigits.length) };
    }
    return { indicatif: normalizedExplicit, phone: digits || trimmed };
  }

  if (hasPlus && digits.length > 6) {
    for (const code of KNOWN_DIALING_CODES) {
      if (digits.startsWith(code) && digits.length > code.length + 5) {
        return { indicatif: `+${code}`, phone: digits.slice(code.length) };
      }
    }
    const fallbackMatch = `+${digits}`.match(/^(\+\d{1,3})(\d{6,})$/);
    if (fallbackMatch) {
      return { indicatif: fallbackMatch[1], phone: fallbackMatch[2] };
    }
  }

  if (digits.startsWith('237') && digits.length > 9) {
    return { indicatif: '+237', phone: digits.slice(3) };
  }
  if (digits.startsWith('225') && digits.length > 10) {
    return { indicatif: '+225', phone: digits.slice(3) };
  }

  return { indicatif: DEFAULT_INDICATIF, phone: digits || trimmed.replace(/\s/g, '') };
}

export function formatE164Phone(raw: string, explicitIndicatif?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  const hasIntlPrefix = trimmed.startsWith('+') || trimmed.startsWith('00');
  const parsed = hasIntlPrefix ? splitPhone(trimmed) : splitPhone(trimmed, explicitIndicatif);
  const cleanDigits = parsed.phone.replace(/\D/g, '');
  if (!cleanDigits) return '';
  return `${parsed.indicatif}${cleanDigits}`;
}

function readCartSessionKey(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    return localStorage.getItem('ngticket-cart-session') || undefined;
  } catch {
    return undefined;
  }
}

/** POST /api/v1/auth/login — Connexion client (email ou téléphone + mot de passe) */
export async function loginRequest(
  identifier: string,
  password: string,
  notificationToken?: string | null,
  sessionKey?: string | null
) {
  const trimmed = identifier.trim();
  const isEmail = trimmed.includes('@');
  const { phone } = splitPhone(trimmed);
  const resolvedSession = sessionKey ?? readCartSessionKey();
  const extras: Record<string, string> = {};
  if (notificationToken != null && notificationToken !== '') {
    extras.notificationToken = notificationToken;
  }
  if (resolvedSession) {
    extras.sessionKey = resolvedSession;
  }
  return apiFetch<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(
      isEmail
        ? { email: trimmed, login: trimmed, password, ...extras }
        : { phone, login: phone, password, ...extras }
    ),
  });
}

/** POST /api/v1/auth/refresh — Renouveler l'access token */
export async function refreshTokenRequest(refreshToken: string) {
  return apiFetch<AuthResponse>('/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({ token: refreshToken }),
  });
}

/** GET /api/v1/auth/verify — Vérifier l'access token */
export async function verifyTokenRequest() {
  return apiFetch<boolean>('/auth/verify');
}

/** GET /api/v1/auth/me — Utilisateur courant */
export async function meRequest() {
  return apiFetch<UserResponse>('/auth/me');
}

/** GET /api/v1/compte/moi — Fiche civile + e-mail + téléphone du JWT courant */
export async function fetchMyProfile(): Promise<UserResponse> {
  try {
    return await apiFetch<UserResponse>('/compte/moi');
  } catch {
    return meRequest();
  }
}

/** POST /api/v1/auth/logout — Révoquer la session */
export async function logoutRequest() {
  return apiFetch<string>('/auth/logout', { method: 'POST' });
}

export interface RegisterClientInput {
  email?: string;
  phone: string;
  indicatif?: string;
  password: string;
  confirmPassword: string;
  firstName: string;
  lastName: string;
  acceptCgv?: boolean;
  /** Optionnel : non requis pour l'inscription client */
  profilId?: string | null;
}

function buildRegisterPayload(input: RegisterClientInput) {
  const { indicatif, phone } = splitPhone(input.phone, input.indicatif);
  const payload: Record<string, string | boolean> = {
    phone: String(phone),
    indicatif: String(indicatif),
    password: input.password,
    confirmPassword: input.confirmPassword,
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    acceptCgv: input.acceptCgv ?? true,
  };
  if (input.email && input.email.trim() !== '') {
    payload.email = String(input.email).trim();
  }
  // profilId n'est jamais obligatoire pour un client : on ne l'envoie que s'il s'agit d'un UUID valide
  if (isValidUuid(input.profilId)) {
    payload.profilId = input.profilId.trim();
  }
  return payload;
}

/**
 * POST /api/v1/auth/register — Inscription client (téléphone + mot de passe + CGV).
 * Compte CLIENT inactif jusqu'à POST /auth/otp/verify (ACTIVATION_COMPTE).
 * Fallback automatique sur l'alias POST /api/v1/users/clients si nécessaire.
 */
export async function registerClient(input: RegisterClientInput) {
  const payload = buildRegisterPayload(input);
  try {
    return await apiFetch<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  } catch (error) {
    // Repli sur l'alias /users/clients uniquement si /auth/register renvoie 404/405
    if (error && typeof error === 'object' && 'status' in error) {
      const status = (error as { status: number }).status;
      if (status === 404 || status === 405) {
        return apiFetch<AuthResponse>('/users/clients', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
    }
    throw error;
  }
}

/** POST /api/v1/users/clients — Alias d'inscription publique client */
export async function registerClientPublic(input: RegisterClientInput) {
  const payload = buildRegisterPayload(input);
  return apiFetch<AuthResponse>('/users/clients', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** POST /api/v1/compte/moi/telephone/otp — Demander un OTP pour changer de téléphone */
export async function requestPhoneChange(rawPhone: string, explicitIndicatif?: string) {
  const { indicatif, phone } = splitPhone(rawPhone, explicitIndicatif);
  return apiFetch<Record<string, string>>('/compte/moi/telephone/otp', {
    method: 'POST',
    body: JSON.stringify({ nouveauTelephone: phone, indicatif }),
  });
}

/** PUT /api/v1/compte/moi/telephone — Confirmer le nouveau téléphone après OTP */
export async function confirmPhoneChange(rawPhone: string, code: string, explicitIndicatif?: string) {
  const { indicatif, phone } = splitPhone(rawPhone, explicitIndicatif);
  return apiFetch<UserResponse>('/compte/moi/telephone', {
    method: 'PUT',
    body: JSON.stringify({ nouveauTelephone: phone, indicatif, code }),
  });
}

/** POST /api/v1/auth/otp — Demander un OTP */
export async function requestOtp(identifier: string, purpose: OtpPurpose) {
  const trimmed = identifier.trim();
  const isEmail = trimmed.includes('@');
  const { phone } = splitPhone(trimmed);
  return apiFetch<string>('/auth/otp', {
    method: 'POST',
    body: JSON.stringify(
      isEmail
        ? { email: trimmed, login: trimmed, purpose }
        : { phone, login: phone, purpose }
    ),
  });
}

/** POST /api/v1/auth/otp/verify — Vérifier un OTP */
export async function verifyOtp(
  identifier: string,
  code: string,
  purpose: OtpPurpose,
  notificationToken?: string | null,
  sessionKey?: string | null
) {
  const trimmed = identifier.trim();
  const isEmail = trimmed.includes('@');
  const { phone } = splitPhone(trimmed);
  const resolvedSession = sessionKey ?? readCartSessionKey();
  const extras: Record<string, string> = {};
  if (notificationToken != null && notificationToken !== '') {
    extras.notificationToken = notificationToken;
  }
  if (resolvedSession) {
    extras.sessionKey = resolvedSession;
  }
  return apiFetch<AuthResponse>('/auth/otp/verify', {
    method: 'POST',
    body: JSON.stringify(
      isEmail
        ? { email: trimmed, login: trimmed, code, purpose, ...extras }
        : { phone, login: phone, code, purpose, ...extras }
    ),
  });
}

/**
 * POST /api/v1/auth/otp/verify — Activation du compte destinataire créé sur invitation de transfert.
 * Envoie le numéro complet ayant reçu le SMS (ex. +2250759215725) ou l'e-mail, jamais le numéro masqué.
 */
export async function verifyTransferActivationOtp(input: {
  phone?: string;
  email?: string;
  code: string;
}) {
  const payload: Record<string, string> = {
    code: input.code.trim(),
    purpose: 'ACTIVATION_COMPTE',
  };
  if (input.phone && input.phone.trim()) {
    payload.phone = input.phone.trim();
  } else if (input.email && input.email.trim()) {
    payload.email = input.email.trim();
  }
  return apiFetch<AuthResponse>('/auth/otp/verify', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** POST /api/v1/auth/otp — Renvoi du code OTP d'activation (parcours invitation de transfert) */
export async function resendTransferActivationOtp(input: { phone?: string; email?: string }) {
  const payload: Record<string, string> = {
    purpose: 'ACTIVATION_COMPTE',
  };
  if (input.phone && input.phone.trim()) {
    payload.phone = input.phone.trim();
  } else if (input.email && input.email.trim()) {
    payload.email = input.email.trim();
  }
  return apiFetch<string>('/auth/otp', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/**
 * Changement de mot de passe depuis le profil connecté.
 * Ancien mot de passe + nouveau mot de passe, sans OTP.
 * PUT /api/v1/users/{id}/password, puis PUT /api/v1/compte/moi/mot-de-passe si la première route est absente.
 */
export async function changePassword(
  userId: string,
  input: { oldPassword: string; newPassword: string; confirmPassword: string }
) {
  const body = JSON.stringify({
    oldPassword: input.oldPassword,
    newPassword: input.newPassword,
    confirmPassword: input.confirmPassword,
  });
  try {
    return await apiFetch<void>(`/users/${encodeURIComponent(userId)}/password`, {
      method: 'PUT',
      body,
    });
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 0;
    if (status !== 404 && status !== 405) throw error;
  }
  return apiFetch<void>('/compte/moi/mot-de-passe', {
    method: 'PUT',
    body,
  });
}

/** POST /api/v1/auth/reset-password — Réinitialiser le mot de passe après OTP */
export async function resetPassword(input: {
  identifier: string;
  code: string;
  password: string;
  passwordConfirm: string;
}) {
  const trimmed = input.identifier.trim();
  const isEmail = trimmed.includes('@');
  const { phone } = splitPhone(trimmed);
  return apiFetch<string>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(
      isEmail
        ? {
            email: trimmed,
            login: trimmed,
            code: input.code,
            password: input.password,
            passwordConfirm: input.passwordConfirm,
          }
        : {
            phone,
            login: phone,
            code: input.code,
            password: input.password,
            passwordConfirm: input.passwordConfirm,
          }
    ),
  });
}
