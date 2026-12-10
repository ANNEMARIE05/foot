import { Beneficiary, Order, Ticket } from '@/types';

export type { Order };
import { ApiError, apiDownload, apiFetch } from '@/lib/api';
import { AuthResponse, isValidUuid, splitPhone, UserResponse } from '@/lib/authApi';
import { fetchCatalogueDetail } from '@/lib/catalogApi';

export interface CartHint {
  eventId: string;
  eventTitle: string;
  eventDate: string;
  venueName: string;
  categoryId: string;
  categoryName: string;
  zoneLabel?: string;
  competition?: string;
  price: number;
  quantity: number;
  siegeId?: string;
  selectedSeats?: string[];
  beneficiaryName?: string;
  beneficiaryPhone?: string;
  porteurType?: 'MOI' | 'TIERS';
  occupation?: 'NUMEROTE' | 'LIBRE';
  ligneId?: string;
  panierId?: string;
}

export interface SiegeResponse {
  id: string;
  code?: string | null;
  rang?: string | null;
  numero?: string | null;
  planElementId?: string | null;
  vip?: boolean;
  pmr?: boolean;
  gridX?: number | null;
  gridY?: number | null;
  statut?: 'DISPONIBLE' | 'BLOQUE' | 'HORS_SERVICE' | null;
  blocId?: string | null;
  blocLabel?: string | null;
  zoneId?: string | null;
  zoneLabel?: string | null;
}

export interface LignePanier {
  id: string;
  categorieId: string;
  categorieLabel?: string | null;
  categorieCode?: string | null;
  prixUnitaire?: number | null;
  siegeId?: string | null;
  siege?: SiegeResponse | null;
  quantite?: number | null;
  montant?: number | null;
  porteurType?: 'MOI' | 'TIERS' | null;
  porteurNom?: string | null;
  porteurPhone?: string | null;
  createdAt?: string | null;
}

export interface Panier {
  id: string;
  code?: string | null;
  userId?: string | null;
  sessionKey?: string | null;
  expiresAt?: string | null;
  ttlRestantSecondes?: number | null;
  sousTotal?: number | null;
  fraisService?: number | null;
  total?: number | null;
  statut?: 'ACTIF' | 'EXPIRE' | 'COMMANDE' | 'ABANDONNE' | null;
  lignes?: LignePanier[] | null;
}

export interface Commande {
  id: string;
  reference?: string | null;
  userId?: string | null;
  panierId?: string | null;
  montantHt?: number | null;
  fraisService?: number | null;
  montantTtc?: number | null;
  montantRembourse?: number | null;
  statut?: string | null;
  lignes?: {
    id?: string | null;
    categorieId?: string | null;
    categorieLabel?: string | null;
    siegeId?: string | null;
    quantite?: number | null;
    prixUnitaire?: number | null;
    porteurType?: 'MOI' | 'TIERS' | null;
    porteurNom?: string | null;
    porteurPhone?: string | null;
    evenementId?: string | null;
    matchId?: string | null;
  }[] | null;
  paiement?: Paiement | null;
  createdAt?: string | null;
}

export interface Billet {
  id: string;
  code?: string | null;
  userId?: string | null;
  categorieId?: string | null;
  categorieLabel?: string | null;
  evenementId?: string | null;
  matchId?: string | null;
  siegeId?: string | null;
  siege?: SiegeResponse | null;
  zoneLabel?: string | null;
  blocLabel?: string | null;
  rang?: string | null;
  siegeNumero?: string | null;
  porte?: string | null;
  porteurNom?: string | null;
  porteurPhone?: string | null;
  statut?: 'ACTIF' | 'UTILISE' | 'EXPIRE' | 'TRANSFERE' | 'REVOQUE' | string | null;
  createdAt?: string | null;
  ligneCommandeId?: string | null;
}

export interface Beneficiaire {
  id: string;
  firstname?: string | null;
  lastname?: string | null;
  phone?: string | null;
  indicatif?: string | null;
  email?: string | null;
  favori?: boolean | null;
}

export interface Paiement {
  id: string;
  commandeId?: string | null;
  commandeReference?: string | null;
  provider?: string | null;
  montant?: number | null;
  statut?: 'INITIE' | 'REUSSI' | 'ECHOUE' | 'REMBOURSE' | string | null;
  orderId?: string | null;
  paymentToken?: string | null;
  paymentUrl?: string | null;
  transactionId?: string | null;
  wallet?: string | null;
  statusId?: number | null;
  createdAt?: string | null;
}

export interface QrDisplayResponse {
  payload?: string;
  signature?: string;
  rot?: string;
  exp?: number;
  alg?: string;
  pdfUrl?: string;
  pdfExp?: number;
  image?: string;
  imageUrl?: string;
  qr?: string;
  data?: string;
}

export function readQrPayload(qr?: QrDisplayResponse | null) {
  if (!qr) return '';
  const row = qr as QrDisplayResponse & Record<string, unknown>;
  for (const key of ['payload', 'qr', 'data', 'token', 'contenu', 'content']) {
    const value = row[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

export function readQrImage(qr?: QrDisplayResponse | null) {
  if (!qr) return '';
  const row = qr as QrDisplayResponse & Record<string, unknown>;
  for (const key of ['imageUrl', 'qrImageUrl', 'image', 'qrImage']) {
    const value = row[key];
    if (typeof value !== 'string' || !value.trim()) continue;
    const picture = value.trim();
    if (picture.startsWith('data:') || picture.startsWith('blob:') || picture.startsWith('/')) return picture;
    if (picture.startsWith('http') && !picture.includes('api.qrserver.com')) return picture;
    if (/^[A-Za-z0-9+/=]+$/.test(picture) && picture.length > 80) return `data:image/png;base64,${picture}`;
  }
  return '';
}

const SESSION_KEY = 'ngticket-cart-session';
export const LAST_CHECKOUT_KEY = 'ngticket-last-checkout';
/** JSON PaiementResponse renvoyé par le PDT / dernier checkout (affichage sans query URL). */
export const PAYMENT_RETURN_KEY = 'ngticket-payment-return';

export function readStoredPaymentReturn(): Paiement | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(PAYMENT_RETURN_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Paiement;
  } catch {
    return null;
  }
}

export function readLastCheckout(): {
  commandeId?: string;
  reference?: string;
  paiementId?: string;
  statut?: string | null;
  total?: number;
} | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(LAST_CHECKOUT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as {
      commandeId?: string;
      reference?: string;
      paiementId?: string;
      statut?: string | null;
      total?: number;
    };
  } catch {
    return null;
  }
}

export function persistPaymentReturn(paiement: Paiement) {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(PAYMENT_RETURN_KEY, JSON.stringify(paiement));
    sessionStorage.setItem(
      LAST_CHECKOUT_KEY,
      JSON.stringify({
        commandeId: paiement.commandeId ?? undefined,
        reference: paiement.commandeReference ?? paiement.commandeId ?? undefined,
        paiementId: paiement.id,
        statut: paiement.statut,
        total: paiement.montant ?? undefined,
      })
    );
  } catch {
    // sessionStorage indisponible
  }
}

export function cartSessionKey() {
  if (typeof window === 'undefined') return '';
  const existing = localStorage.getItem(SESSION_KEY);
  if (existing) return existing;
  const next = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `sess-${Date.now()}`;
  localStorage.setItem(SESSION_KEY, next);
  return next;
}

function withSession(init: RequestInit = {}): RequestInit {
  const headers = new Headers(init.headers);
  if (typeof window !== 'undefined') headers.set('X-Session-Key', cartSessionKey());
  return { ...init, headers };
}

export function qrImageUrl(payload: string) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(payload)}`;
}

/** Secondes restantes avant expiration du QR (exp en secondes ou millisecondes epoch). */
export function qrSecondsRemaining(exp?: number | null, fallback = 45) {
  if (exp == null || !Number.isFinite(Number(exp))) return fallback;
  const raw = Number(exp);
  const ms = raw > 1e12 ? raw : raw * 1000;
  return Math.max(1, Math.round((ms - Date.now()) / 1000));
}

function orderStatus(statut?: string | null, _paiementStatut?: string | null): Order['status'] {
  if (statut === 'PAYEE') return 'paid';
  if (statut === 'REMBOURSEE') return 'refunded';
  if (statut === 'ANNULEE') return 'failed';
  return 'pending';
}

function paymentMethod(provider?: string | null, wallet?: string | null): Order['paymentMethod'] {
  const value = `${provider || ''} ${wallet || ''}`.toLowerCase();
  if (value.includes('mtn')) return 'mtn_momo';
  if (value.includes('orange') || value.includes('om')) return 'orange_money';
  return 'card';
}

function ticketStatus(statut?: string | null): Ticket['status'] {
  if (statut === 'UTILISE') return 'used';
  if (statut === 'TRANSFERE') return 'transferred';
  if (statut === 'EXPIRE' || statut === 'REVOQUE') return 'expired';
  return 'active';
}

function takeCartHint(ligne: LignePanier, pool: CartHint[]): CartHint | undefined {
  const byLine = pool.findIndex((item) => item.ligneId && item.ligneId === ligne.id);
  if (byLine >= 0) return pool.splice(byLine, 1)[0];

  if (ligne.siegeId) {
    const bySiege = pool.findIndex(
      (item) =>
        item.categoryId === ligne.categorieId &&
        item.siegeId &&
        item.siegeId === ligne.siegeId
    );
    if (bySiege >= 0) return pool.splice(bySiege, 1)[0];
  }

  const byCategory = pool.findIndex((item) => item.categoryId === ligne.categorieId);
  if (byCategory >= 0) return pool.splice(byCategory, 1)[0];

  return undefined;
}

export function mapPanier(panier: Panier, hints: CartHint[] = []): CartHint[] {
  const hintPool = [...hints];
  return (panier.lignes || []).map((ligne) => {
    const hint = takeCartHint(ligne, hintPool);
    const resolvedZone = ligne.siege?.zoneLabel || hint?.zoneLabel || '';
    const seatLabel = ligne.siege
      ? [
          ligne.siege.zoneLabel ? `Zone ${ligne.siege.zoneLabel}` : null,
          ligne.siege.blocLabel ? `Bloc ${ligne.siege.blocLabel}` : null,
          ligne.siege.rang ? `Rang ${ligne.siege.rang}` : null,
          ligne.siege.numero
            ? `Siège ${ligne.siege.numero}`
            : ligne.siege.code
              ? `Siège ${ligne.siege.code}`
              : null,
        ]
          .filter(Boolean)
          .join(' • ')
      : '';
    return {
      eventId: hint?.eventId || '',
      eventTitle: hint?.eventTitle || ligne.categorieLabel || 'Billet',
      eventDate: hint?.eventDate || '',
      venueName: hint?.venueName || '',
      categoryId: ligne.categorieId,
      categoryName: ligne.categorieLabel || hint?.categoryName || 'Place',
      zoneLabel: resolvedZone || undefined,
      competition: hint?.competition,
      price: Number(ligne.prixUnitaire || hint?.price || 0),
      quantity: Number(ligne.quantite || 1),
      siegeId: ligne.siegeId || hint?.siegeId,
      selectedSeats: seatLabel ? [seatLabel] : hint?.selectedSeats,
      beneficiaryName: ligne.porteurNom || hint?.beneficiaryName,
      beneficiaryPhone: ligne.porteurPhone || hint?.beneficiaryPhone,
      porteurType: ligne.porteurType || hint?.porteurType || (ligne.porteurNom ? 'TIERS' : 'MOI'),
      occupation: ligne.siegeId ? 'NUMEROTE' : hint?.occupation || 'LIBRE',
      ligneId: ligne.id,
      panierId: panier.id,
    };
  });
}

export function mapOrder(commande: Commande, customerName = 'Client'): Order {
  const lines = commande.lignes || [];
  const first = lines[0];
  const categoryLabel = lines.map((line) => line.categorieLabel).filter(Boolean).join(' · ');
  const p = commande.paiement;
  return {
    id: commande.id,
    orderNumber: commande.reference || commande.id,
    customerId: commande.userId || '',
    customerName,
    customerPhone: first?.porteurPhone || '',
    customerEmail: '',
    eventId: first?.evenementId || first?.matchId || '',
    eventTitle: categoryLabel || 'Commande',
    categoryLabel: categoryLabel || undefined,
    eventDate: '',
    ticketsCount: lines.reduce((sum, line) => sum + Number(line.quantite || 1), 0),
    amount: Number(commande.montantHt || 0),
    fees: Number(commande.fraisService || 0),
    totalAmount: Number(commande.montantTtc || 0),
    refundedAmount: commande.montantRembourse != null ? Number(commande.montantRembourse) : undefined,
    paymentMethod: paymentMethod(p?.provider, p?.wallet),
    status: orderStatus(commande.statut, p?.statut),
    createdAt: commande.createdAt || '',
    paiementId: p?.id || undefined,
    paymentStatus: p?.statut || undefined,
    paymentUrl: p?.paymentUrl || undefined,
    transactionId: p?.transactionId || undefined,
    gatewayOrderId: p?.orderId || undefined,
    provider: p?.provider || undefined,
    wallet: p?.wallet || undefined,
  };
}

export function mapTicket(billet: Billet): Ticket {
  const rawZone = billet.siege?.zoneLabel || billet.zoneLabel || '';
  const rawSeatParts = [
    billet.siege?.blocLabel || billet.blocLabel
      ? `Bloc ${billet.siege?.blocLabel || billet.blocLabel}`
      : null,
    billet.siege?.rang || billet.rang ? `Rang ${billet.siege?.rang || billet.rang}` : null,
    billet.siege?.numero || billet.siegeNumero
      ? `Siège ${billet.siege?.numero || billet.siegeNumero}`
      : billet.siege?.code
        ? `Siège ${billet.siege.code}`
        : billet.siegeId
          ? `Siège #${billet.siegeId.slice(0, 6).toUpperCase()}`
          : null,
  ].filter(Boolean);

  return {
    id: billet.id,
    ticketNumber: billet.code || billet.id,
    eventId: billet.evenementId || billet.matchId || '',
    eventTitle: billet.categorieLabel || billet.code || 'Billet',
    eventDate: (billet.createdAt || '').slice(0, 10),
    eventTime: '',
    venueName: '',
    city: '',
    categoryId: billet.categorieId || '',
    categoryName: billet.categorieLabel || '',
    competition: '',
    zone: rawZone,
    seat: rawSeatParts.join(' • '),
    gate: billet.porte || '',
    ticketsCount: 1,
    price: 0,
    holderName: billet.porteurNom || '',
    holderPhone: billet.porteurPhone || '',
    qrCodeUrl: '',
    status: ticketStatus(billet.statut),
    purchasedAt: billet.createdAt || '',
    orderId: billet.ligneCommandeId || '',
  };
}

export function formatTicketCode(raw?: string | null, dateHint?: string | null): string {
  const clean = (raw || '').trim();
  if (/^EVT-\d{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{2}$/i.test(clean)) {
    return clean.toUpperCase();
  }
  const yearMatch = (dateHint || '').match(/\d{4}/);
  const year = yearMatch ? yearMatch[0] : String(new Date().getFullYear());
  const alnum = clean.replace(/[^A-Za-z0-9]/g, '').toUpperCase().padEnd(10, '0');
  return `EVT-${year}-${alnum.slice(0, 4)}-${alnum.slice(4, 8)}-${alnum.slice(8, 10)}`;
}

export function mapBeneficiary(item: Beneficiaire): Beneficiary {
  return {
    id: item.id,
    name: [item.firstname, item.lastname].filter(Boolean).join(' ').trim() || 'Bénéficiaire',
    firstname: item.firstname || undefined,
    lastname: item.lastname || undefined,
    phone: `${item.indicatif || ''} ${item.phone || ''}`.trim(),
    rawPhone: item.phone || undefined,
    indicatif: item.indicatif || '+237',
    email: item.email || undefined,
    favori: Boolean(item.favori),
  };
}

async function readList<T>(path: string): Promise<T[]> {
  const data = await apiFetch<T[] | { content?: T[]; data?: T[] }>(path);
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.content)) return data.content;
  if (data && Array.isArray(data.data)) return data.data;
  return [];
}

export interface VenueZone {
  id: string;
  label?: string | null;
  orientation?: string | null;
  color?: string | null;
  occupation?: string | null;
}

/** GET /api/v1/zones/lieu/{lieuId} — Tribunes configurées sur le lieu. */
export async function fetchVenueZones(lieuId: string): Promise<VenueZone[]> {
  if (!isValidUuid(lieuId)) return [];
  return readList<VenueZone>(`/zones/lieu/${encodeURIComponent(lieuId)}`);
}

// ==========================================
// PANIERS (/api/v1/paniers)
// ==========================================

/** GET /api/v1/paniers/moi — Panier actif du compte connecté */
export async function fetchMyCart(): Promise<Panier | null> {
  try {
    return await apiFetch<Panier>('/paniers/moi', withSession());
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 204)) return null;
    throw error;
  }
}

/** GET /api/v1/paniers/session/{sessionKey} — Panier actif d'une session anonyme */
export async function fetchSessionCart(sessionKey = cartSessionKey()): Promise<Panier | null> {
  try {
    return await apiFetch<Panier>(`/paniers/session/${encodeURIComponent(sessionKey)}`, withSession());
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 204)) return null;
    throw error;
  }
}

/** GET /api/v1/paniers/{id} — Lire un panier (JWT ou X-Session-Key) */
export async function fetchCartById(panierId: string): Promise<Panier> {
  return apiFetch<Panier>(`/paniers/${encodeURIComponent(panierId)}`, withSession());
}

/** POST /api/v1/paniers — Créer ou reprendre un panier (JWT et/ou session anonyme) */
export async function ensureCart(loggedIn: boolean): Promise<Panier> {
  const key = cartSessionKey();
  if (loggedIn) {
    const current = await fetchMyCart();
    if (current?.id) return current;
    return apiFetch<Panier>(
      '/paniers',
      withSession({ method: 'POST', body: JSON.stringify({ sessionKey: key }) })
    );
  }
  try {
    const current = await fetchSessionCart(key);
    if (current?.id) return current;
  } catch (_ignored) {
    // Nouveau panier anonyme si session inexistante
  }
  return apiFetch<Panier>(
    '/paniers',
    withSession({ method: 'POST', body: JSON.stringify({ sessionKey: key }) })
  );
}

/** POST /api/v1/paniers/merge — Fusionner le panier anonyme dans le compte (après login) */
export async function mergeAnonymousCart() {
  return apiFetch<Panier>(
    '/paniers/merge',
    withSession({
      method: 'POST',
      body: JSON.stringify({ sessionKey: cartSessionKey() }),
    })
  );
}

/** POST /api/v1/paniers/{id}/lignes — Ajouter une ligne (hold atomique + plafond anti-revente) */
export async function addCartLine(
  panierId: string,
  categorieId: string,
  quantite: number,
  options?: {
    siegeId?: string | null;
    type?: 'MOI' | 'TIERS';
    nom?: string;
    phone?: string;
  }
) {
  const phone = options?.phone ? splitPhone(options.phone) : null;
  const payload: Record<string, unknown> = {
    categorieId,
    quantite,
    porteurType: options?.type || 'MOI',
  };
  if (isValidUuid(options?.siegeId)) {
    payload.siegeId = options!.siegeId.trim();
  }
  if (options?.nom) {
    payload.porteurNom = options.nom.trim();
  }
  if (phone && phone.phone) {
    payload.porteurPhone = `${phone.indicatif}${phone.phone}`;
  }
  return apiFetch<Panier>(
    `/paniers/${encodeURIComponent(panierId)}/lignes`,
    withSession({
      method: 'POST',
      body: JSON.stringify(payload),
    })
  );
}

/** PUT /api/v1/paniers/{id}/lignes/{ligneId} — Modifier la quantité (jauge libre uniquement) */
export async function updateCartLineQuantity(panierId: string, ligneId: string, quantite: number) {
  return apiFetch<Panier>(
    `/paniers/${encodeURIComponent(panierId)}/lignes/${encodeURIComponent(ligneId)}`,
    withSession({
      method: 'PUT',
      body: JSON.stringify({ quantite }),
    })
  );
}

/** DELETE /api/v1/paniers/{id}/lignes/{ligneId} — Retirer une ligne et libérer le hold */
export async function removeCartLine(panierId: string, ligneId: string) {
  return apiFetch<Panier>(
    `/paniers/${encodeURIComponent(panierId)}/lignes/${encodeURIComponent(ligneId)}`,
    withSession({ method: 'DELETE' })
  );
}

/** PUT /api/v1/paniers/{id}/lignes/{ligneId}/porteur — Nommer le porteur (MOI = acheteur, TIERS = nom + téléphone) */
export async function setLineHolder(
  panierId: string,
  ligneId: string,
  type: 'MOI' | 'TIERS',
  nom?: string,
  phone?: string
) {
  const parsed = phone ? splitPhone(phone) : null;
  const payload: Record<string, unknown> = { type };
  if (nom && nom.trim()) {
    payload.nom = nom.trim();
  }
  if (parsed && parsed.phone) {
    payload.phone = `${parsed.indicatif}${parsed.phone}`;
  }
  return apiFetch<LignePanier>(
    `/paniers/${encodeURIComponent(panierId)}/lignes/${encodeURIComponent(ligneId)}/porteur`,
    withSession({
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  );
}

/** POST /api/v1/paniers/{id}/recalculer — Recalculer les frais de service et relancer le TTL */
export async function recalculateCart(panierId: string): Promise<Panier> {
  return apiFetch<Panier>(
    `/paniers/${encodeURIComponent(panierId)}/recalculer`,
    withSession({ method: 'POST' })
  );
}

// ==========================================
// RÉSERVATIONS DE STOCK / HOLDS (/api/v1/holds)
// ==========================================

export interface HoldResponse {
  id: string;
  panierId?: string;
  userId?: string;
  sessionKey?: string;
  categorieId: string;
  categorieLabel?: string;
  siegeId?: string;
  siege?: SiegeResponse;
  quantite?: number;
  expiresAt?: string;
  expireAt?: string;
  statut?: 'ACTIF' | 'EXPIRE' | 'CONSOMME' | 'LIBERE';
}

/** POST /api/v1/holds — Hold atomique (verrou Redis + transaction PostgreSQL). 409 + équivalents si conflit. */
export async function createHold(input: {
  panierId: string;
  categorieId: string;
  siegeId?: string | null;
  quantite?: number;
}): Promise<HoldResponse> {
  const payload: Record<string, unknown> = {
    panierId: input.panierId,
    categorieId: input.categorieId,
    quantite: input.quantite ?? 1,
  };
  if (isValidUuid(input.siegeId)) {
    payload.siegeId = input.siegeId.trim();
  }
  return apiFetch<HoldResponse>('/holds', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** GET /api/v1/holds/equivalents?categorieId=...&siegeId=... — Places équivalentes (même tribune, sièges libres, proximité) */
export async function fetchEquivalentSeats(categorieId: string, siegeId?: string): Promise<SiegeResponse[]> {
  const params = new URLSearchParams({ categorieId });
  if (isValidUuid(siegeId)) params.set('siegeId', siegeId.trim());
  return readList<SiegeResponse>(`/holds/equivalents?${params.toString()}`);
}

/** GET /api/v1/holds/{id} — Lire un hold */
export async function getHold(id: string): Promise<HoldResponse> {
  return apiFetch<HoldResponse>(`/holds/${encodeURIComponent(id)}`);
}

/** DELETE /api/v1/holds/{id} — Libérer un hold actif */
export async function releaseHold(id: string): Promise<void> {
  await apiFetch(`/holds/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/** POST /api/v1/holds/{id}/consommer — Consommer un hold (checkout) */
export async function consumeHold(id: string): Promise<void> {
  await apiFetch(`/holds/${encodeURIComponent(id)}/consommer`, { method: 'POST' });
}

// ==========================================
// COMMANDES (/api/v1/commandes)
// ==========================================

/** POST /api/v1/commandes — Checkout : fige le panier en commande EN_ATTENTE */
export async function checkoutOrder(panierId: string) {
  return apiFetch<Commande>('/commandes', {
    method: 'POST',
    body: JSON.stringify({ panierId }),
  });
}

function lineEventId(
  line: NonNullable<Commande['lignes']>[number],
  categoryEvents: Map<string, string>
) {
  return (
    line.evenementId ||
    line.matchId ||
    (line.categorieId ? categoryEvents.get(line.categorieId) : '') ||
    ''
  );
}

/** Les lignes de commande n'exposent que la catégorie. Le nom d'événement passe par evenementId / matchId. */
async function resolveCategoryEventIds(categorieIds: string[]): Promise<Map<string, string>> {
  const unique = Array.from(new Set(categorieIds.filter(Boolean)));
  const entries = await Promise.all(
    unique.map(async (id) => {
      try {
        const cat = await apiFetch<{ evenementId?: string | null; matchId?: string | null }>(
          `/categories-billets/public/${encodeURIComponent(id)}`
        );
        const eventId = cat.evenementId || cat.matchId || '';
        return eventId ? ([id, eventId] as const) : null;
      } catch {
        return null;
      }
    })
  );
  return new Map(entries.filter((entry): entry is readonly [string, string] => Boolean(entry)));
}

async function enrichOrdersWithEvents(rows: Commande[], orders: Order[]): Promise<Order[]> {
  const categorieIds = rows.flatMap((row) =>
    (row.lignes || [])
      .filter((line) => !line.evenementId && !line.matchId)
      .map((line) => line.categorieId || '')
  );
  const categoryEvents = await resolveCategoryEventIds(categorieIds);
  const eventIds = Array.from(
    new Set(
      rows.flatMap((row) =>
        (row.lignes || []).map((line) => lineEventId(line, categoryEvents)).filter(Boolean)
      )
    )
  );
  if (eventIds.length === 0) return orders;
  const details = await Promise.all(
    eventIds.map((id) => fetchCatalogueDetail(id).catch(() => null))
  );
  const byId = new Map(details.filter(Boolean).map((d) => [d!.id, d!]));
  return orders.map((ord, idx) => {
    const raw = rows[idx];
    const lineEventIds = Array.from(
      new Set(
        (raw?.lignes || []).map((line) => lineEventId(line, categoryEvents)).filter(Boolean)
      )
    );
    const titles = lineEventIds
      .map((eid) => byId.get(eid)?.title)
      .filter((t): t is string => Boolean(t));
    const firstEvent = lineEventIds.length > 0 ? byId.get(lineEventIds[0]) : undefined;
    return {
      ...ord,
      eventId: lineEventIds[0] || ord.eventId,
      eventTitle: titles.length > 0 ? titles.join(' · ') : ord.eventTitle,
      eventDate: firstEvent?.date || ord.eventDate,
    };
  });
}

/** GET /api/v1/commandes/moi — Mes commandes */
export async function fetchMyOrders(customerName?: string) {
  const rows = await readList<Commande>('/commandes/moi');
  const mapped = rows.map((row) => mapOrder(row, customerName));
  return enrichOrdersWithEvents(rows, mapped);
}

/** GET /api/v1/commandes/{id} — Détail d'une commande (brut) */
export async function fetchRawCommandeById(id: string): Promise<Commande> {
  return apiFetch<Commande>(`/commandes/${encodeURIComponent(id)}`);
}

/** GET /api/v1/commandes/{id} — Détail d'une commande */
export async function fetchOrderById(id: string, customerName?: string): Promise<Order> {
  const commande = await fetchRawCommandeById(id);
  const mapped = mapOrder(commande, customerName);
  const [enriched] = await enrichOrdersWithEvents([commande], [mapped]);
  return enriched || mapped;
}

// ==========================================
// PAIEMENTS (/api/v1/paiements)
// ==========================================

/** POST /api/v1/paiements — Initier un paiement NGSER (retourne paymentUrl) */
export async function initPayment(commandeId: string) {
  return apiFetch<Paiement>('/paiements', {
    method: 'POST',
    body: JSON.stringify({ commandeId }),
  });
}

/** GET /api/v1/paiements/{id} — Statut d'un paiement (polling client) */
export async function fetchPayment(paiementId: string) {
  return apiFetch<Paiement>(`/paiements/${encodeURIComponent(paiementId)}`);
}

/** POST /api/v1/paiements/{id}/rafraichir — Interroger la gateway (check_payment_status) si l'IPN n'est pas arrivée */
export async function refreshPayment(paiementId: string) {
  return apiFetch<Paiement>(`/paiements/${encodeURIComponent(paiementId)}/rafraichir`, {
    method: 'POST',
  });
}

// ==========================================
// BILLETS (/api/v1/billets)
// ==========================================

/** GET /api/v1/billets/qr-public-key — Clé publique Ed25519 des QR (contrôle d'accès) */
export async function fetchQrPublicKey(): Promise<Record<string, string>> {
  return apiFetch<Record<string, string>>('/billets/qr-public-key');
}

/** GET /api/v1/billets/{id} — Détail d'un billet */
export async function fetchTicketById(ticketId: string): Promise<Ticket> {
  const billet = await apiFetch<Billet>(`/billets/${encodeURIComponent(ticketId)}`);
  return mapTicket(billet);
}

/** GET /api/v1/billets/{id}/qr — QR dynamique + URL PDF signée */
export async function fetchTicketQr(ticketId: string): Promise<QrDisplayResponse> {
  return apiFetch<QrDisplayResponse>(`/billets/${encodeURIComponent(ticketId)}/qr`);
}

/** GET /api/v1/billets/{id}/pdf — Télécharger le PDF A4 du billet (JWT propriétaire, ou query exp+sig) */
export async function downloadTicketPdf(
  ticketId: string,
  filename: string,
  options?: { exp?: number | string; sig?: string; pdfUrl?: string }
) {
  const params = new URLSearchParams();
  let exp = options?.exp;
  let sig = options?.sig;
  if ((!exp || !sig) && options?.pdfUrl) {
    try {
      const parsed = new URL(options.pdfUrl, 'http://localhost');
      if (!exp && parsed.searchParams.get('exp')) exp = parsed.searchParams.get('exp')!;
      if (!sig && parsed.searchParams.get('sig')) sig = parsed.searchParams.get('sig')!;
    } catch (_ignored) {
      // URL invalide ignorée
    }
  }
  if (exp != null) params.set('exp', String(exp));
  if (sig) params.set('sig', sig);
  const qs = params.toString();
  const hasSignedParams = Boolean(exp != null && sig);
  await apiDownload(
    `/billets/${encodeURIComponent(ticketId)}/pdf${qs ? `?${qs}` : ''}`,
    filename,
    !hasSignedParams
  );
}

/** POST /api/v1/billets/{id}/renvoyer — Renvoyer le billet par e-mail / SMS */
export async function resendTicket(ticketId: string): Promise<void> {
  await apiFetch(`/billets/${encodeURIComponent(ticketId)}/renvoyer`, { method: 'POST' });
}

/** GET /api/v1/billets/moi — Mes billets (filtrable par statut: ACTIF, UTILISE, EXPIRE, TRANSFERE, REVOQUE) */
export async function fetchMyTickets(
  statut?: 'ACTIF' | 'UTILISE' | 'EXPIRE' | 'TRANSFERE' | 'REVOQUE'
) {
  const qs = statut ? `?statut=${encodeURIComponent(statut)}` : '';
  const rows = await readList<Billet>(`/billets/moi${qs}`);
  const tickets = rows.map(mapTicket);
  const ids = Array.from(new Set(tickets.map((ticket) => ticket.eventId).filter(Boolean)));
  const details = await Promise.all(ids.map((id) => fetchCatalogueDetail(id).catch(() => null)));
  const byId = new Map(details.filter((item) => item).map((item) => [item!.id, item!]));
  const countByEvent = new Map<string, number>();
  for (const t of tickets) {
    if (t.eventId) countByEvent.set(t.eventId, (countByEvent.get(t.eventId) || 0) + 1);
  }
  const enriched = tickets.map((ticket) => {
    const event = byId.get(ticket.eventId);
    const sameEventCount = ticket.eventId ? countByEvent.get(ticket.eventId) || 1 : 1;
    if (!event) {
      return {
        ...ticket,
        seat: ticket.seat || 'Placement libre',
        ticketsCount: sameEventCount,
      };
    }
    const category = event.pricingCategories.find((item) => item.id === ticket.categoryId);
    const resolvedZone = ticket.zone || category?.zoneLabel || '';
    const resolvedSeat =
      ticket.seat ||
      (category?.occupation === 'NUMEROTE' ? 'Placement numéroté' : 'Placement libre');
    const resolvedGate =
      ticket.gate ||
      (resolvedZone ? `Accès ${resolvedZone}` : event.venueName ? `Accès ${event.venueName}` : '');
    return {
      ...ticket,
      eventTitle: event.title || ticket.eventTitle,
      eventDate: event.date || ticket.eventDate,
      eventTime: event.time || ticket.eventTime,
      venueName: event.venueName || ticket.venueName,
      city: event.city || ticket.city,
      categoryName: category?.name || ticket.categoryName,
      competition: event.competition || event.apiCategorie || ticket.competition || '',
      zone: resolvedZone,
      seat: resolvedSeat,
      gate: resolvedGate,
      ticketsCount: sameEventCount,
      price: category?.price || ticket.price,
    };
  });
  return Promise.all(
    enriched.map(async (ticket) => {
      if (ticket.status !== 'active') return ticket;
      try {
        const qr = await fetchTicketQr(ticket.id);
        const payload = readQrPayload(qr);
        const embedded = readQrImage(qr);
        return {
          ...ticket,
          qrCodeUrl: embedded || (payload ? await import('@/lib/qrCode').then((mod) => mod.toQrDataUrl(payload)).catch(() => '') : ticket.qrCodeUrl),
          pdfUrl: qr.pdfUrl || ticket.pdfUrl,
        };
      } catch {
        return ticket;
      }
    })
  );
}

// ==========================================
// BÉNÉFICIAIRES (/api/v1/beneficiaires)
// ==========================================

/** GET /api/v1/beneficiaires — Lister mes bénéficiaires */
export async function fetchMyBeneficiaries() {
  const rows = await readList<Beneficiaire>('/beneficiaires');
  return rows.map(mapBeneficiary);
}

/** GET /api/v1/beneficiaires/{id} — Détail d'un bénéficiaire */
export async function fetchBeneficiaryById(id: string) {
  const row = await apiFetch<Beneficiaire>(`/beneficiaires/${encodeURIComponent(id)}`);
  return mapBeneficiary(row);
}

/** POST /api/v1/beneficiaires — Ajouter un bénéficiaire (max 20, un seul favori par compte) */
export async function createBeneficiary(
  name: string,
  phone: string,
  options?: { email?: string; favori?: boolean }
) {
  const parts = name.trim().split(/\s+/);
  const parsed = splitPhone(phone);
  const payload: Record<string, unknown> = {
    firstname: parts[0] || name,
    lastname: parts.slice(1).join(' ') || parts[0] || name,
    phone: parsed.phone.replace(/^\+\d{1,3}/, ''),
    indicatif: parsed.indicatif,
  };
  if (options?.email && options.email.trim()) {
    payload.email = options.email.trim();
  }
  if (options?.favori != null) {
    payload.favori = options.favori;
  }
  const created = await apiFetch<Beneficiaire>('/beneficiaires', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return mapBeneficiary(created);
}

/** PUT /api/v1/beneficiaires/{id} — Mettre à jour un bénéficiaire */
export async function updateBeneficiary(
  id: string,
  input: {
    name?: string;
    firstname?: string;
    lastname?: string;
    phone: string;
    indicatif?: string;
    email?: string;
    favori?: boolean;
  }
) {
  const parts = (input.name || '').trim().split(/\s+/);
  const firstname = input.firstname?.trim() || parts[0] || 'Bénéficiaire';
  const lastname = input.lastname?.trim() || parts.slice(1).join(' ') || firstname;
  const parsed = splitPhone(input.phone, input.indicatif);
  const payload: Record<string, unknown> = {
    firstname,
    lastname,
    phone: parsed.phone.replace(/^\+\d{1,3}/, ''),
    indicatif: parsed.indicatif,
  };
  if (input.email && input.email.trim()) {
    payload.email = input.email.trim();
  }
  if (input.favori != null) {
    payload.favori = input.favori;
  }
  const updated = await apiFetch<Beneficiaire>(`/beneficiaires/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return mapBeneficiary(updated);
}

/** DELETE /api/v1/beneficiaires/{id} — Supprimer un bénéficiaire */
export async function deleteBeneficiary(id: string) {
  await apiFetch(`/beneficiaires/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

// ==========================================
// COMPTE (/api/v1/compte/moi)
// ==========================================

export interface UpdateProfileInput {
  name: string;
  email: string;
  bio?: string;
  location?: string;
  birthdate?: string;
  profilePicture?: File | null;
}

export interface UpdateNotificationConsentsInput {
  consentementPush?: boolean;
  consentementSms?: boolean;
}

/** PUT /api/v1/compte/moi — Mettre à jour mon profil (JSON ou multipart/form-data avec photo) */
export async function updateMyProfile(input: UpdateProfileInput): Promise<UserResponse> {
  const parts = input.name.trim().split(/\s+/);
  const dto: Record<string, unknown> = {
    firstname: parts[0] || input.name,
    lastname: parts.slice(1).join(' ') || parts[0] || input.name,
    email: input.email,
  };
  if (input.bio != null) dto.bio = input.bio;
  if (input.location != null) dto.location = input.location;
  if (input.birthdate != null) dto.birthdate = input.birthdate;

  if (input.profilePicture) {
    const formData = new FormData();
    formData.append(
      'data',
      new Blob([JSON.stringify(dto)], { type: 'application/json' })
    );
    formData.append('profilePicture', input.profilePicture);
    return apiFetch<UserResponse>('/compte/moi', {
      method: 'PUT',
      body: formData,
    });
  }

  return apiFetch<UserResponse>('/compte/moi', {
    method: 'PUT',
    body: JSON.stringify(dto),
  });
}

/** PUT /api/v1/compte/moi — Consentements push / SMS (champs absents = inchangés côté serveur). */
export async function updateMyNotificationConsents(
  input: UpdateNotificationConsentsInput
): Promise<UserResponse> {
  const dto: Record<string, boolean> = {};
  if (input.consentementPush !== undefined) dto.consentementPush = input.consentementPush;
  if (input.consentementSms !== undefined) dto.consentementSms = input.consentementSms;
  return apiFetch<UserResponse>('/compte/moi', {
    method: 'PUT',
    body: JSON.stringify(dto),
  });
}

// ==========================================
// TRANSFERTS (/api/v1/billets/{id}/transferts & /api/v1/transferts)
// ==========================================

export interface TransfertRow {
  id: string;
  billetId?: string;
  billetCode?: string;
  fromUserId?: string;
  toUserId?: string;
  toPhone?: string;
  toEmail?: string;
  nouveauBilletId?: string;
  nouveauCode?: string;
  inviteToken?: string;
  token?: string;
  qrOrigineRevoque?: boolean;
  statut?: 'EN_ATTENTE' | 'EFFECTUE' | 'ANNULE' | 'EXPIRE' | string;
  transferredAt?: string;
  expireAt?: string;
  createdAt?: string;
}

export interface InvitationTransfertResponse {
  transfertId?: string;
  toPhoneMasked?: string;
  toPhone?: string;
  offre?: string;
  statut?: string;
}

/** POST /api/v1/billets/{id}/transferts — Demander un transfert nominatif (gratuit) */
export async function requestTransfer(ticketId: string, phone: string, toEmail?: string) {
  const parsed = splitPhone(phone);
  const payload: Record<string, string> = {
    toPhone: `${parsed.indicatif}${parsed.phone.replace(/^\+\d{1,3}/, '')}`,
  };
  if (toEmail && toEmail.trim()) {
    payload.toEmail = toEmail.trim();
  }
  return apiFetch<TransfertRow>(`/billets/${encodeURIComponent(ticketId)}/transferts`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** GET /api/v1/transferts/moi — Mes transferts (envoyés et reçus) */
export async function fetchMyTransfers(): Promise<TransfertRow[]> {
  return readList<TransfertRow>('/transferts/moi');
}

/** POST /api/v1/transferts/{id}/confirmer — Accepter un transfert en attente */
export async function confirmTransfer(transfertId: string): Promise<TransfertRow> {
  return apiFetch<TransfertRow>(`/transferts/${encodeURIComponent(transfertId)}/confirmer`, {
    method: 'POST',
  });
}

/** POST /api/v1/transferts/{id}/annuler — Annuler un transfert en attente */
export async function cancelTransfer(transfertId: string): Promise<void> {
  await apiFetch(`/transferts/${encodeURIComponent(transfertId)}/annuler`, { method: 'POST' });
}

/** GET /api/v1/transferts/invitation/{token} — Aperçu public d'une invitation de transfert */
export async function getTransferInvitation(token: string): Promise<InvitationTransfertResponse> {
  return apiFetch<InvitationTransfertResponse>(`/transferts/invitation/${encodeURIComponent(token)}`);
}

/** POST /api/v1/transferts/invitation/{token}/inscrire — Inscription rapide du destinataire (téléphone figé) */
export async function acceptTransferInvitation(
  token: string,
  data: {
    firstName: string;
    lastName: string;
    indicatif: string;
    password: string;
    confirmPassword: string;
    acceptCgv: boolean;
    email?: string;
  }
): Promise<AuthResponse> {
  const payload: Record<string, unknown> = {
    firstName: data.firstName.trim(),
    lastName: data.lastName.trim(),
    indicatif: data.indicatif.trim(),
    password: data.password,
    confirmPassword: data.confirmPassword,
    acceptCgv: data.acceptCgv,
  };
  if (data.email && data.email.trim()) {
    payload.email = data.email.trim();
  }
  return apiFetch<AuthResponse>(`/transferts/invitation/${encodeURIComponent(token)}/inscrire`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
