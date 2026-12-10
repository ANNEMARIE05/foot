import { isValidUuid } from '@/lib/authApi';

/** Préfixe des références publiques. Le vrai identifiant n’apparaît pas dans l’adresse. */
const PREFIX = 'e-';
const KEY = [0x4e, 0x47, 0x54, 0x4b, 0x31, 0x39, 0x32, 0x34];
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function mask(bytes: Uint8Array): Uint8Array {
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i += 1) {
    const twist = (i * 0x5b + 0xa7) & 0xff;
    out[i] = bytes[i] ^ KEY[i % KEY.length] ^ twist;
  }
  return out;
}

function uuidToBytes(id: string): Uint8Array | null {
  const hex = id.trim().replace(/-/g, '').toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(hex)) return null;
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 16; i += 1) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function bytesToUuid(bytes: Uint8Array): string {
  const hex = Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function bytesToToken(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const triple = (b0 << 16) | (b1 << 8) | b2;
    out += B64[(triple >> 18) & 63];
    out += B64[(triple >> 12) & 63];
    if (i + 1 < bytes.length) out += B64[(triple >> 6) & 63];
    if (i + 2 < bytes.length) out += B64[triple & 63];
  }
  return out;
}

function tokenToBytes(token: string): Uint8Array | null {
  if (!token || token.length % 4 === 1) return null;
  const bytes: number[] = [];
  for (let i = 0; i < token.length; i += 4) {
    const c0 = B64.indexOf(token[i]);
    const c1 = B64.indexOf(token[i + 1] || '');
    const c2 = token[i + 2] ? B64.indexOf(token[i + 2]) : -1;
    const c3 = token[i + 3] ? B64.indexOf(token[i + 3]) : -1;
    if (c0 < 0 || c1 < 0 || (token[i + 2] && c2 < 0) || (token[i + 3] && c3 < 0)) return null;
    const triple = (c0 << 18) | (c1 << 12) | ((c2 < 0 ? 0 : c2) << 6) | (c3 < 0 ? 0 : c3);
    bytes.push((triple >> 16) & 255);
    if (c2 >= 0) bytes.push((triple >> 8) & 255);
    if (c3 >= 0) bytes.push(triple & 255);
  }
  return bytes.length ? new Uint8Array(bytes) : null;
}

/** Masque un identifiant pour l’URL. Un code déjà public est laissé tel quel. */
export function encodeEventRef(id: string): string {
  const bytes = uuidToBytes(id);
  if (!bytes) return id;
  return `${PREFIX}${bytesToToken(mask(bytes))}`;
}

function decodeMaskedRef(value: string): string | null {
  if (!value.startsWith(PREFIX)) return null;
  const bytes = tokenToBytes(value.slice(PREFIX.length));
  if (!bytes || bytes.length !== 16) return null;
  const id = bytesToUuid(mask(bytes));
  return isValidUuid(id) ? id : null;
}

/** Retrouve l’identifiant réel à partir de l’URL, qu’elle soit masquée ou encore brute. */
export function resolveEventId(ref: string): string | null {
  const value = (ref || '').trim();
  if (!value) return null;
  if (isValidUuid(value)) return value;
  return decodeMaskedRef(value);
}

export function eventPath(id: string): string {
  return `/evenement/${encodeEventRef(id)}`;
}

/** Lien de réservation : accessible sans compte connecté (authentification demandée à l'étape Panier). */
export function reserveHref(
  id: string,
  _auth?: { authReady: boolean; isLoggedIn: boolean }
): string {
  return eventPath(id);
}
