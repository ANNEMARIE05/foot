import { ApiError } from '@/lib/api';
import { SiegeResponse } from '@/lib/commerceApi';

const STOCK_CONFLICT =
  /si[eè]ge|stock|indisponible|d[ée]j[àa]\s+(pris|r[ée]serv)|conflit|plus disponible|[ée]puis|hold|quantit[ée]\s+demand/i;

/** 409 contrat (stock déjà pris) ou règle métier dont le message décrit un conflit de place. */
export function isStockConflict(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  if (error.status === 409) return true;
  if (error.status !== 422 && error.status !== 400) return false;
  return STOCK_CONFLICT.test(`${error.message} ${String(error.code ?? '')}`);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export function normalizeSiege(raw: unknown): SiegeResponse | null {
  if (typeof raw === 'string') {
    const id = raw.trim();
    return id ? { id } : null;
  }
  const row = asRecord(raw);
  if (!row) return null;
  const nested = asRecord(row.siege);
  const source = nested || row;
  const id = String(source.id || row.siegeId || row.id || '').trim();
  if (!id) return null;
  const statut = typeof source.statut === 'string' ? source.statut : null;
  return {
    id,
    code: (source.code as string) ?? null,
    rang: (source.rang as string) ?? null,
    numero: source.numero != null ? String(source.numero) : null,
    planElementId: (source.planElementId as string) ?? null,
    vip: Boolean(source.vip),
    pmr: Boolean(source.pmr),
    gridX: typeof source.gridX === 'number' ? source.gridX : null,
    gridY: typeof source.gridY === 'number' ? source.gridY : null,
    statut: (statut as SiegeResponse['statut']) ?? null,
    blocId: (source.blocId as string) ?? null,
    blocLabel: (source.blocLabel as string) ?? null,
    zoneId: (source.zoneId as string) ?? null,
    zoneLabel: (source.zoneLabel as string) ?? null,
  };
}

const SEAT_KEYS = [
  'equivalents',
  'equivalentSeats',
  'siegesEquivalents',
  'placesEquivalentes',
  'suggestions',
  'alternatives',
  'propositions',
  'sieges',
  'seats',
  'places',
  'data',
  'content',
  'error',
  'details',
];

function collectSeatNodes(value: unknown, into: unknown[], depth = 0) {
  if (depth > 5 || value == null) return;
  if (Array.isArray(value)) {
    value.forEach((item) => into.push(item));
    return;
  }
  const row = asRecord(value);
  if (!row) return;
  SEAT_KEYS.forEach((key) => {
    if (key in row) collectSeatNodes(row[key], into, depth + 1);
  });
}

/** Sièges de repli portés par le 409 (`error.details.equivalents`) ou par un corps voisin. */
export function extractEquivalentSeats(error: unknown): SiegeResponse[] {
  if (!(error instanceof ApiError)) return [];
  const bag: unknown[] = [];
  collectSeatNodes(error.details, bag);
  collectSeatNodes(error.payload, bag);
  const seen = new Set<string>();
  const seats: SiegeResponse[] = [];
  bag.forEach((item) => {
    const seat = normalizeSiege(item);
    if (!seat || seen.has(seat.id)) return;
    seen.add(seat.id);
    seats.push(seat);
  });
  return seats;
}

export function isSeatAvailable(seat: SiegeResponse): boolean {
  const statut = (seat.statut || '').toUpperCase();
  if (!statut) return true;
  return !/OCCUP|VENDU|RESERV|HOLD|BLOQ|INDISP|PRIS/.test(statut);
}

/** Fusionne les listes (corps 409, sièges déjà affichés, GET /holds/equivalents) en écartant la place prise. */
export function mergeEquivalentSeats(lists: SiegeResponse[][], excludedIds: Set<string>): SiegeResponse[] {
  const seen = new Set<string>();
  const merged: SiegeResponse[] = [];
  lists.forEach((list) => {
    list.forEach((raw) => {
      const seat = normalizeSiege(raw);
      if (!seat || seen.has(seat.id) || excludedIds.has(seat.id) || !isSeatAvailable(seat)) return;
      seen.add(seat.id);
      merged.push(seat);
    });
  });
  return merged;
}

/** Les meilleures places sont les plus proches du siège qui vient d’être pris. */
export function rankEquivalentSeats(seats: SiegeResponse[], origin?: SiegeResponse | null): SiegeResponse[] {
  if (origin?.gridX == null || origin?.gridY == null) return seats;
  const originX = origin.gridX;
  const originY = origin.gridY;
  const distance = (seat: SiegeResponse) =>
    seat.gridX == null || seat.gridY == null
      ? Number.POSITIVE_INFINITY
      : Math.hypot(seat.gridX - originX, seat.gridY - originY);
  return [...seats].sort((a, b) => distance(a) - distance(b));
}
