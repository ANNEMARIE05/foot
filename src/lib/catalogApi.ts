import { Competition, Event, EventHighlight, PricingCategory, Venue } from '@/types';
import { apiFetch, hasAuthenticatedSession, mediaUrl } from '@/lib/api';

export interface CatalogueItem {
  type: 'EVENEMENT' | 'MATCH';
  id: string;
  code?: string;
  titre: string;
  visuelPath?: string | null;
  visualPath?: string | null;
  imagePath?: string | null;
  /** Titre marketing paramétrable (ex. « Gala des Légendes »), prioritaire sur `titre`. */
  titreAffichage?: string | null;
  /** Libellé de catégorie paramétrable (ex. « Match de foot »). */
  libelleCategorie?: string | null;
  categorie?: string | null;
  statut?: string | null;
  date?: string | null;
  heure?: string | null;
  lieuId?: string | null;
  lieuLabel?: string | null;
  ville?: string | null;
  phare?: boolean;
  phareNiveau?: string | null;
  phareBadge?: string | null;
  niveauMiseEnAvant?: string | null;
  ordreAffichage?: number | null;
  accroche?: string | null;
  libelleBouton?: string | null;
  prixMin?: number | null;
  prixMax?: number | null;
  dateOuvertureVente?: string | null;
  ouvertureVente?: string | null;
}

interface Artiste {
  id: string;
  nom: string;
  code?: string | null;
  type?: 'SOLO' | 'GROUPE' | 'DJ' | 'ORCHESTRE' | 'AUTRE' | string | null;
  visualPath?: string | null;
  bio?: string | null;
}

interface EvenementResponse {
  id: string;
  titre: string;
  code?: string | null;
  visualPath?: string | null;
  categorie?: string;
  description?: string | null;
  date?: string;
  heure?: string;
  dateFin?: string | null;
  heureFin?: string | null;
  heureOuverture?: string | null;
  jauge?: number | null;
  maxParCompte?: number | null;
  phare?: boolean;
  niveauMiseEnAvant?: string | null;
  ordreAffichage?: number | null;
  accroche?: string | null;
  libelleBouton?: string | null;
  lieuId?: string | null;
  lieuLabel?: string | null;
  artistes?: Artiste[];
  statut?: string;
}

interface MatchResponse {
  id: string;
  code?: string | null;
  competitionId?: string | null;
  competitionNom?: string | null;
  equipeDomicileId?: string | null;
  equipeDomicileNom?: string | null;
  equipeDomicileLogoPath?: string | null;
  equipeExterieurId?: string | null;
  equipeExterieurNom?: string | null;
  equipeExterieurLogoPath?: string | null;
  visualPath?: string | null;
  competitionLogoPath?: string | null;
  titreAffichage?: string | null;
  libelleCategorie?: string | null;
  journee?: number | null;
  tour?: string | null;
  date?: string;
  heure?: string;
  heureOuverture?: string | null;
  stadeId?: string | null;
  stadeLabel?: string | null;
  statut?: string;
  scoreDomicile?: number | null;
  scoreExterieur?: number | null;
  jauge?: number | null;
  maxParCompte?: number | null;
  phare?: boolean;
  niveauMiseEnAvant?: string | null;
  ordreAffichage?: number | null;
  accroche?: string | null;
  libelleBouton?: string | null;
}

export interface DisponibiliteCategorie {
  /** Présent sur DisponibiliteCategorieResponse (/catalogue/{type}/{id}) */
  categorieId?: string;
  /** Présent sur CategorieBilletResponse (/tarifs et /categories-billets/public/...) */
  id?: string;
  code?: string | null;
  label: string;
  prix?: number | null;
  quota?: number | null;
  vendus?: number | null;
  holds?: number | null;
  restants?: number | null;
  zoneId?: string | null;
  zoneLabel?: string | null;
  occupation?: 'NUMEROTE' | 'LIBRE' | null;
  typeTarif?: 'PLEIN_TARIF' | 'REDUIT' | 'INVITATION' | null;
  type?: 'PLEIN_TARIF' | 'REDUIT' | 'INVITATION' | null;
  maxParCompte?: number | null;
}

export interface QuotaResponse {
  id: string;
  categorieId: string;
  quantite?: number | null;
  vendus?: number | null;
  holds?: number | null;
  restants?: number | null;
}

interface CatalogueDetail {
  type: 'EVENEMENT' | 'MATCH';
  evenement?: EvenementResponse | null;
  match?: MatchResponse | null;
  prixMin?: number | null;
  prixMax?: number | null;
  disponibilites?: {
    jauge?: number | null;
    quotaTotal?: number | null;
    vendus?: number | null;
    holds?: number | null;
    restants?: number | null;
    categories?: DisponibiliteCategorie[];
  } | null;
}

const CATEGORY_COLORS = ['#FFB020', '#0B94D3', '#243A79', '#10B981', '#FF4B26', '#8B5CF6'];

function formatDate(iso?: string | null) {
  if (!iso) return '';
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

function mapStatus(statut?: string | null): Event['status'] {
  switch (statut) {
    case 'EN_VENTE':
      return 'on_sale';
    case 'COMPLET':
      return 'sold_out';
    case 'ANNULE':
      return 'cancelled';
    case 'JOUE':
      return 'finished';
    case 'PROGRAMME':
    case 'REPORTE':
      return 'upcoming';
    default:
      return 'upcoming';
  }
}

function mapCategory(type: 'EVENEMENT' | 'MATCH', categorie?: string | null): Event['category'] {
  if (type === 'MATCH') return 'football';
  switch ((categorie || '').toUpperCase()) {
    case 'CONCERT':
    case 'FESTIVAL':
      return 'concert';
    case 'SPECTACLE':
      return 'theatre';
    default:
      return 'culture';
  }
}

function fallbackImage(_category: Event['category']) {
  return '';
}

function mapHighlight(input: {
  phare?: boolean;
  niveauMiseEnAvant?: string | null;
  ordreAffichage?: number | null;
  accroche?: string | null;
  libelleBouton?: string | null;
  cultural?: boolean;
}): EventHighlight | undefined {
  const niveau = (input.niveauMiseEnAvant || (input.phare ? 'PHARE' : 'STANDARD')).toUpperCase();
  const level = niveau.includes('UNE') ? 'headline' : niveau.includes('PHARE') || input.phare ? 'phare' : 'standard';
  if (level === 'standard') return undefined;
  return {
    enabled: true,
    level,
    order: input.ordreAffichage || 1,
    startAt: '',
    endAt: '',
    tagline: input.accroche || '',
    ctaLabel: input.libelleBouton || (input.cultural ? 'Voir les événements' : 'Voir les matchs'),
    showOnMobile: true,
    notifySubscribers: false,
    validation: 'published',
    reinforced: {
      virtualQueue: false,
      ticketCap: 0,
      presaleRequired: false,
      maxTransfers: 0,
      stagedQuotas: false,
      antiBot: false,
    },
  };
}

function startsAt(date?: string | null, time?: string | null) {
  if (!date) return undefined;
  return `${date}T${time || '00:00'}`;
}

export function mapPricing(categories?: DisponibiliteCategorie[]): PricingCategory[] {
  return (categories || [])
    .map((category, index) => ({
      id: category.categorieId || category.id || '',
      name: category.label,
      code: category.code || undefined,
      price: Number(category.prix || 0),
      description: category.zoneLabel || '',
      availableSeats: Number(category.restants ?? category.quota ?? 0),
      color: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
      occupation: category.occupation || undefined,
      maxParCompte: category.maxParCompte ?? undefined,
      zoneId: category.zoneId || undefined,
      zoneLabel: category.zoneLabel || undefined,
      typeTarif: category.typeTarif || undefined,
      quota: category.quota != null ? Number(category.quota) : undefined,
      vendus: category.vendus != null ? Number(category.vendus) : undefined,
      holds: category.holds != null ? Number(category.holds) : undefined,
    }))
    .filter((cat) => Boolean(cat.id));
}

export function mapCatalogueItem(item: CatalogueItem): Event {
  const category = mapCategory(item.type, item.categorie);
  const image = mediaUrl(item.visuelPath || item.visualPath || item.imagePath) || fallbackImage(category);
  const price = Number(item.prixMin || 0);
  const priceMax = item.prixMax != null ? Number(item.prixMax) : undefined;
  return {
    id: item.id,
    code: item.code || undefined,
    title: item.titreAffichage?.trim() || item.titre,
    categoryLabel: item.libelleCategorie?.trim() || undefined,
    subtitle: item.code || undefined,
    category,
    apiCategorie: item.categorie || (item.type === 'MATCH' ? 'SPORT' : undefined),
    date: formatDate(item.date),
    time: item.heure || '',
    startsAt: startsAt(item.date, item.heure),
    venueId: item.lieuId || '',
    venueName: item.lieuLabel || '',
    city: item.ville || '',
    image,
    bannerImage: image,
    status: mapStatus(item.statut),
    offerType: item.type,
    featured: Boolean(item.phare) || (item.phareNiveau || item.niveauMiseEnAvant || '').toUpperCase().includes('PHARE'),
    isHot: Boolean(item.phare),
    phareBadge: item.phareBadge || undefined,
    highlight: mapHighlight({
      phare: item.phare,
      niveauMiseEnAvant: item.phareNiveau || item.niveauMiseEnAvant,
      ordreAffichage: item.ordreAffichage,
      accroche: item.accroche,
      libelleBouton: item.libelleBouton,
      cultural: category === 'concert' || category === 'theatre' || category === 'culture',
    }),
    priceStartingFrom: price,
    priceMax,
    totalSeats: 0,
    soldSeats: 0,
    description: '',
    doorsOpenTime: '',
    saleOpensAt: item.dateOuvertureVente || item.ouvertureVente || undefined,
    pricingCategories: [],
  };
}

export interface CatalogueFilter {
  type?: 'EVENEMENT' | 'MATCH';
  q?: string;
  ville?: string;
  categorie?: string;
  debut?: string;
  fin?: string;
  prixMin?: number;
  prixMax?: number;
  phare?: boolean;
}

/**
 * GET /catalogue : le paramètre query `filter` est obligatoire (objet JSON).
 * Les champs restent aussi éclatés (type, q, ville, …) comme dans le contrat.
 * Un `filter` absent ou vide fait lire un JSON tronqué côté API.
 */
function catalogueQuery(filter?: CatalogueFilter) {
  const body: Record<string, string | number | boolean> = {};
  const params = new URLSearchParams();
  if (filter?.type) {
    body.type = filter.type;
    params.set('type', filter.type);
  }
  if (filter?.q) {
    body.q = filter.q;
    params.set('q', filter.q);
  }
  if (filter?.ville) {
    body.ville = filter.ville;
    params.set('ville', filter.ville);
  }
  if (filter?.categorie) {
    body.categorie = filter.categorie;
    params.set('categorie', filter.categorie);
  }
  if (filter?.debut) {
    body.debut = filter.debut;
    params.set('debut', filter.debut);
  }
  if (filter?.fin) {
    body.fin = filter.fin;
    params.set('fin', filter.fin);
  }
  if (filter?.prixMin != null) {
    body.prixMin = filter.prixMin;
    params.set('prixMin', String(filter.prixMin));
  }
  if (filter?.prixMax != null) {
    body.prixMax = filter.prixMax;
    params.set('prixMax', String(filter.prixMax));
  }
  if (filter?.phare != null) {
    body.phare = filter.phare;
    params.set('phare', String(filter.phare));
  }
  params.set('filter', JSON.stringify(body));
  return `?${params.toString()}`;
}

export function mapCatalogueDetail(detail: CatalogueDetail, fallbackCity = ''): Event {
  const source = detail.type === 'MATCH' ? detail.match : detail.evenement;
  const category =
    detail.type === 'MATCH'
      ? 'football'
      : mapCategory('EVENEMENT', detail.evenement?.categorie);
  const visual = detail.type === 'MATCH'
    ? detail.match?.visualPath || detail.match?.competitionLogoPath
    : detail.evenement?.visualPath;
  const image = mediaUrl(visual) || fallbackImage(category);
  const dispo = detail.disponibilites;
  const pricing = mapPricing(dispo?.categories);
  const price = Number(detail.prixMin ?? pricing[0]?.price ?? 0);
  const priceMax = detail.prixMax != null ? Number(detail.prixMax) : undefined;
  const total = Number(dispo?.jauge || dispo?.quotaTotal || source?.jauge || 0);
  const sold = Number(dispo?.vendus || 0);
  const holdsSeats = dispo?.holds != null ? Number(dispo.holds) : undefined;
  const remainingSeats = dispo?.restants != null ? Number(dispo.restants) : undefined;
  const home = detail.match?.equipeDomicileNom || undefined;
  const away = detail.match?.equipeExterieurNom || undefined;
  const artistes = detail.evenement?.artistes?.map((artist) => artist.nom).filter(Boolean).join(', ');
  const rawVille =
    (detail as { ville?: string | null }).ville ||
    (source as { ville?: string | null } | undefined)?.ville ||
    fallbackCity;
  const rawSaleOpensAt =
    (detail as { dateOuvertureVente?: string | null; ouvertureVente?: string | null })
      .dateOuvertureVente ||
    (detail as { ouvertureVente?: string | null }).ouvertureVente ||
    (source as { dateOuvertureVente?: string | null } | undefined)?.dateOuvertureVente ||
    undefined;

  return {
    id: source?.id || '',
    code: source?.code || undefined,
    title:
      detail.match?.titreAffichage?.trim() ||
      (detail.type === 'MATCH' && home && away
        ? `${home} vs ${away}`
        : detail.evenement?.titre || home || 'Événement'),
    categoryLabel: detail.match?.libelleCategorie?.trim() || undefined,
    subtitle: artistes || detail.match?.competitionNom || undefined,
    category,
    apiCategorie: detail.type === 'MATCH' ? 'SPORT' : detail.evenement?.categorie || undefined,
    competition: detail.match?.competitionNom || undefined,
    journee: detail.match?.journee ?? undefined,
    tour: detail.match?.tour || undefined,
    date: formatDate(source?.date),
    dateFin: detail.evenement?.dateFin ? formatDate(detail.evenement.dateFin) : undefined,
    time: source?.heure || '',
    heureFin: detail.evenement?.heureFin || undefined,
    startsAt: startsAt(source?.date, source?.heure),
    venueId: detail.match?.stadeId || detail.evenement?.lieuId || '',
    venueName: detail.match?.stadeLabel || detail.evenement?.lieuLabel || '',
    city: rawVille || '',
    image,
    bannerImage: image,
    status: mapStatus(source?.statut),
    offerType: detail.type,
    teamHome: home
      ? { name: home, logo: mediaUrl(detail.match?.equipeDomicileLogoPath) || '', score: detail.match?.scoreDomicile ?? undefined }
      : undefined,
    teamAway: away
      ? { name: away, logo: mediaUrl(detail.match?.equipeExterieurLogoPath) || '', score: detail.match?.scoreExterieur ?? undefined }
      : undefined,
    priceStartingFrom: price,
    priceMax,
    totalSeats: total,
    soldSeats: sold,
    holdsSeats,
    remainingSeats,
    maxParCompte: source?.maxParCompte ?? undefined,
    description: detail.evenement?.description || '',
    featured: Boolean(source?.phare),
    isHot: Boolean(source?.phare),
    highlight: mapHighlight({
      phare: source?.phare,
      niveauMiseEnAvant: source?.niveauMiseEnAvant,
      ordreAffichage: source?.ordreAffichage,
      accroche: source?.accroche,
      libelleBouton: source?.libelleBouton,
      cultural: category !== 'football' && category !== 'basketball' && category !== 'tennis',
    }),
    doorsOpenTime: source?.heureOuverture || '',
    saleOpensAt: rawSaleOpensAt,
    pricingCategories: pricing,
  };
}

export function venuesFromEvents(events: Event[]): Venue[] {
  const seen = new Map<string, Venue>();
  for (const event of events) {
    if (!event.venueId) continue;
    const existing = seen.get(event.venueId);
    const eventZones = event.pricingCategories.map((cat) => ({
      id: cat.zoneId || cat.id,
      name: cat.zoneLabel || cat.name,
      capacity: cat.quota ?? cat.availableSeats ?? 0,
      category: cat.name,
      color: cat.color || '#243A79',
      gates: [],
    }));
    if (!existing) {
      const uniqueZones = Array.from(
        new Map(eventZones.map((z) => [z.id, z])).values()
      );
      seen.set(event.venueId, {
        id: event.venueId,
        name: event.venueName || 'Lieu',
        city: event.city,
        address: '',
        capacity: event.totalSeats,
        gatesCount: 0,
        zonesCount: uniqueZones.length,
        image: event.image,
        status: 'active',
        zones: uniqueZones,
      });
    } else {
      const mergedZones = new Map(existing.zones.map((z) => [z.id, z]));
      for (const z of eventZones) {
        if (!mergedZones.has(z.id)) mergedZones.set(z.id, z);
      }
      const nextZones = Array.from(mergedZones.values());
      seen.set(event.venueId, {
        ...existing,
        city: existing.city || event.city,
        capacity: Math.max(existing.capacity, event.totalSeats),
        zonesCount: nextZones.length,
        zones: nextZones,
      });
    }
  }
  return Array.from(seen.values());
}

export interface HeroItem {
  phareId?: string;
  type?: 'EVENEMENT' | 'MATCH' | null;
  offreId?: string | null;
  code?: string;
  titre?: string;
  niveau?: string | null;
  badge?: string | null;
  ordreAffichage?: number | null;
  heroTitre?: string | null;
  heroAccroche?: string | null;
  heroVisuelPath?: string | null;
  heroCtaLabel?: string | null;
  heroCtaUrl?: string | null;
  date?: string | null;
  heure?: string | null;
  ville?: string | null;
  lieuLabel?: string | null;
  repli?: boolean;
  complet?: boolean;
}

export function mapHeroItem(item: HeroItem): Event {
  const category = item.type === 'MATCH' ? 'football' : 'concert';
  const image = mediaUrl(item.heroVisuelPath) || fallbackImage(category);
  return {
    id: item.offreId || '',
    code: item.code || undefined,
    phareId: item.phareId,
    title: item.heroTitre || item.titre || 'Événement',
    subtitle: item.code || undefined,
    category,
    date: formatDate(item.date),
    time: item.heure || '',
    startsAt: startsAt(item.date, item.heure),
    venueId: '',
    venueName: item.lieuLabel || '',
    city: item.ville || '',
    image,
    bannerImage: image,
    status: 'on_sale',
    offerType: item.type || 'EVENEMENT',
    featured: true,
    isHot: (item.niveau || '').toUpperCase() === 'PHARE',
    phareBadge: item.badge || undefined,
    heroComplet: Boolean(item.complet),
    heroCtaUrl: item.heroCtaUrl || undefined,
    highlight: mapHighlight({
      phare: true,
      niveauMiseEnAvant: item.niveau,
      ordreAffichage: item.ordreAffichage,
      accroche: item.heroAccroche,
      libelleBouton: item.heroCtaLabel,
      cultural: category !== 'football',
    }),
    priceStartingFrom: 0,
    totalSeats: 0,
    soldSeats: 0,
    description: item.heroAccroche || '',
    doorsOpenTime: '',
    pricingCategories: [],
  };
}

export function mergeHero(events: Event[], heroes: Event[]) {
  if (!heroes.length) return events;
  const byId = new Map(events.map((event) => [event.id, event]));
  for (const hero of heroes) {
    const current = byId.get(hero.id);
    if (!current) {
      byId.set(hero.id, hero);
      continue;
    }
    byId.set(hero.id, {
      ...current,
      phareId: hero.phareId || current.phareId,
      phareBadge: hero.phareBadge || current.phareBadge,
      heroComplet: hero.heroComplet ?? current.heroComplet,
      heroCtaUrl: hero.heroCtaUrl || current.heroCtaUrl,
      image: hero.image || current.image,
      bannerImage: hero.bannerImage || current.bannerImage,
      featured: true,
      isHot: hero.isHot || current.isHot,
      highlight: hero.highlight || current.highlight,
      description: current.description || hero.description,
    });
  }
  return Array.from(byId.values());
}

function unwrapArray<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (raw && typeof raw === 'object') {
    const obj = raw as { content?: unknown; data?: unknown; items?: unknown };
    if (Array.isArray(obj.content)) return obj.content as T[];
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}

/** GET /api/v1/catalogue — Recherche unifiée (période, ville, catégorie, prix) */
export async function fetchCatalogue(filter?: CatalogueFilter): Promise<Event[]> {
  try {
    const raw = await apiFetch<CatalogueItem[] | { content?: CatalogueItem[] }>(
      `/catalogue${catalogueQuery(filter)}`
    );
    const items = unwrapArray<CatalogueItem>(raw);
    return items.filter((item) => Boolean(item.id)).map(mapCatalogueItem);
  } catch (_ignored) {
    return [];
  }
}

/** GET /api/v1/catalogue/hero?limit=5 — Carousel hero (hors Standard, plafond 5) */
export async function fetchHero(limit = 5): Promise<Event[]> {
  const { events } = await fetchHeroWithFallback(limit);
  return events;
}

/** GET /api/v1/catalogue/hero?limit=5 — Retourne les offres hero et l'éventuelle bannière de repli */
export async function fetchHeroWithFallback(
  limit = 5
): Promise<{ events: Event[]; fallback: HeroItem | null }> {
  const raw = await apiFetch<HeroItem[]>(`/catalogue/hero?limit=${limit}`);
  const items = unwrapArray<HeroItem>(raw);
  const fallback = items.find((item) => item.repli || !item.offreId) || null;
  const events = items.filter((item) => Boolean(item.offreId)).map(mapHeroItem);
  return { events, fallback };
}

/** GET /api/v1/categories-billets/public/evenement/{evenementId} — Tarifs publics d'un événement publié (sans JWT) */
export async function fetchPublicCategoriesByEvenement(evenementId: string): Promise<DisponibiliteCategorie[]> {
  const raw = await apiFetch<DisponibiliteCategorie[]>(
    `/categories-billets/public/evenement/${encodeURIComponent(evenementId)}`
  );
  return unwrapArray<DisponibiliteCategorie>(raw);
}

/** GET /api/v1/categories-billets/public/match/{matchId} — Tarifs publics d'un match publié (sans JWT) */
export async function fetchPublicCategoriesByMatch(matchId: string): Promise<DisponibiliteCategorie[]> {
  const raw = await apiFetch<DisponibiliteCategorie[]>(
    `/categories-billets/public/match/${encodeURIComponent(matchId)}`
  );
  return unwrapArray<DisponibiliteCategorie>(raw);
}

/** GET /api/v1/categories-billets/public/{id} — Détail public d'une catégorie (quota et restants) */
export async function fetchPublicCategoryById(id: string): Promise<DisponibiliteCategorie> {
  return apiFetch<DisponibiliteCategorie>(`/categories-billets/public/${encodeURIComponent(id)}`);
}

/** GET /api/v1/categories-billets/public/{id}/quota — Quota public d'une catégorie */
export async function fetchPublicCategoryQuota(id: string): Promise<QuotaResponse> {
  return apiFetch<QuotaResponse>(`/categories-billets/public/${encodeURIComponent(id)}/quota`);
}

/**
 * Tarifs et quotas publics d'un événement ou match publié :
 * Interroge /catalogue/{evenements|matchs}/{id}/tarifs puis replie sur /categories-billets/public/{evenement|match}/{id}.
 */
export async function fetchPublicTarifs(id: string, offerType?: 'EVENEMENT' | 'MATCH'): Promise<DisponibiliteCategorie[]> {
  const encoded = encodeURIComponent(id);
  const paths =
    offerType === 'MATCH'
      ? [`/catalogue/matchs/${encoded}/tarifs`, `/categories-billets/public/match/${encoded}`]
      : offerType === 'EVENEMENT'
        ? [`/catalogue/evenements/${encoded}/tarifs`, `/categories-billets/public/evenement/${encoded}`]
        : [
            `/catalogue/evenements/${encoded}/tarifs`,
            `/catalogue/matchs/${encoded}/tarifs`,
            `/categories-billets/public/evenement/${encoded}`,
            `/categories-billets/public/match/${encoded}`,
          ];

  for (const path of paths) {
    try {
      const raw = await apiFetch<DisponibiliteCategorie[]>(path);
      const list = unwrapArray<DisponibiliteCategorie>(raw);
      if (list.length > 0) return list;
    } catch (_ignored) {
      // Essai suivant
    }
  }
  return [];
}

/** GET /api/v1/catalogue/evenements/{id} ou /api/v1/catalogue/matchs/{id} */
export async function fetchCatalogueDetail(
  id: string,
  offerType?: 'EVENEMENT' | 'MATCH'
): Promise<Event | null> {
  let detail: CatalogueDetail | null = null;
  const encoded = encodeURIComponent(id);
  const orderedPaths =
    offerType === 'EVENEMENT'
      ? [`/catalogue/evenements/${encoded}`, `/catalogue/matchs/${encoded}`]
      : offerType === 'MATCH'
        ? [`/catalogue/matchs/${encoded}`, `/catalogue/evenements/${encoded}`]
        : [`/catalogue/evenements/${encoded}`, `/catalogue/matchs/${encoded}`];

  for (const path of orderedPaths) {
    try {
      const res = await apiFetch<CatalogueDetail>(path);
      if (res?.match || res?.evenement) {
        detail = res;
        break;
      }
    } catch (_ignored) {
      // Essai suivant
    }
  }
  if (!detail) return null;
  const mapped = mapCatalogueDetail(detail);
  const tarifs = await fetchPublicTarifs(id, detail.type);
  if (!tarifs.length) return mapped;
  const tarifsById = new Map(
    tarifs.map((t) => [t.categorieId || t.id || '', t])
  );
  if (mapped.pricingCategories.length) {
    return {
      ...mapped,
      pricingCategories: mapped.pricingCategories.map((cat) => {
        const rawTarif = tarifsById.get(cat.id);
        return {
          ...cat,
          maxParCompte: cat.maxParCompte ?? rawTarif?.maxParCompte ?? mapped.maxParCompte,
          occupation: cat.occupation || rawTarif?.occupation || undefined,
          typeTarif: cat.typeTarif || rawTarif?.typeTarif || undefined,
        };
      }),
    };
  }
  const pricing = mapPricing(tarifs);
  return {
    ...mapped,
    pricingCategories: pricing,
    priceStartingFrom: Number(pricing[0]?.price ?? mapped.priceStartingFrom),
  };
}

export function competitionsFromEvents(events: Event[]): Competition[] {
  const names = new Set(events.map((event) => event.competition).filter(Boolean) as string[]);
  return Array.from(names).map((name) => ({
    id: name,
    name,
    season: '',
    sport: 'football',
    organizer: '',
    status: 'ongoing',
    startDate: '',
    endDate: '',
    description: '',
    stadiums: '',
    matchesCount: events.filter((event) => event.competition === name).length,
    color: '#243A79',
  }));
}

/** POST /api/v1/catalogue/hero/{phareId}/impression — Statistique impression tuile hero (JWT requis) */
export async function trackHeroImpression(phareId: string): Promise<void> {
  if (!phareId || !hasAuthenticatedSession()) return;
  try {
    await apiFetch(`/catalogue/hero/${encodeURIComponent(phareId)}/impression`, { method: 'POST' });
  } catch (_ignored) {
    // Analytics impression best-effort
  }
}

/** POST /api/v1/catalogue/hero/{phareId}/clic-hero — Statistique clic sur tuile hero (JWT requis) */
export async function trackHeroClick(phareId: string): Promise<void> {
  if (!phareId || !hasAuthenticatedSession()) return;
  try {
    await apiFetch(`/catalogue/hero/${encodeURIComponent(phareId)}/clic-hero`, { method: 'POST' });
  } catch (_ignored) {
    // Analytics clic hero best-effort
  }
}

/** POST /api/v1/catalogue/hero/{phareId}/clic-cta — Statistique clic sur le bouton CTA hero (JWT requis) */
export async function trackHeroCtaClick(phareId: string): Promise<void> {
  if (!phareId || !hasAuthenticatedSession()) return;
  try {
    await apiFetch(`/catalogue/hero/${encodeURIComponent(phareId)}/clic-cta`, { method: 'POST' });
  } catch (_ignored) {
    // Analytics clic cta best-effort
  }
}
