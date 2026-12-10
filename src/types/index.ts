export interface PricingCategory {
  id: string;
  name: string;
  code?: string;
  price: number;
  description: string;
  availableSeats: number;
  color: string;
  occupation?: 'NUMEROTE' | 'LIBRE';
  maxParCompte?: number;
  zoneId?: string;
  zoneLabel?: string;
  typeTarif?: 'PLEIN_TARIF' | 'REDUIT' | 'INVITATION';
  quota?: number;
  vendus?: number;
  holds?: number;
}

export type HighlightLevel = 'standard' | 'headline' | 'phare';
export type HighlightValidation = 'draft' | 'pending' | 'published';

export interface EventHighlight {
  enabled: boolean;
  level: HighlightLevel;
  order: number;
  startAt: string;
  endAt: string;
  tagline: string;
  ctaLabel: string;
  showOnMobile: boolean;
  notifySubscribers: boolean;
  validation: HighlightValidation;
  reinforced: {
    virtualQueue: boolean;
    ticketCap: number;
    presaleRequired: boolean;
    maxTransfers: number;
    stagedQuotas: boolean;
    antiBot: boolean;
  };
}

export interface Event {
  id: string;
  code?: string;
  title: string;
  subtitle?: string;
  category: 'football' | 'tennis' | 'basketball' | 'concert' | 'theatre' | 'culture';
  /** Catégorie API : CONCERT, SPECTACLE, CONFERENCE, FESTIVAL ou SPORT. */
  apiCategorie?: string;
  /** Libellé de catégorie affiché (paramétrable côté API), ex. « Match de foot ». */
  categoryLabel?: string;
  competition?: string;
  date: string;
  time: string;
  dateFin?: string;
  heureFin?: string;
  startsAt?: string;
  venueId: string;
  venueName: string;
  city: string;
  image: string;
  bannerImage?: string;
  status: 'draft' | 'upcoming' | 'on_sale' | 'sold_out' | 'finished' | 'cancelled';
  teamHome?: { name: string; logo: string; score?: number; countryCode?: string };
  teamAway?: { name: string; logo: string; score?: number; countryCode?: string };
  priceStartingFrom: number;
  priceMax?: number;
  totalSeats: number;
  soldSeats: number;
  holdsSeats?: number;
  remainingSeats?: number;
  maxParCompte?: number;
  journee?: number;
  tour?: string;
  description: string;
  featured?: boolean;
  isHot?: boolean;
  phareId?: string;
  phareBadge?: string;
  /** Offre hero complète (file d’attente / revente) — slide conservée, badge « Complet ». */
  heroComplet?: boolean;
  heroCtaUrl?: string;
  offerType?: 'EVENEMENT' | 'MATCH';
  highlight?: EventHighlight;
  doorsOpenTime: string;
  saleOpensAt?: string;
  pricingCategories: PricingCategory[];
}

export type CompetitionStatus = 'upcoming' | 'ongoing' | 'inscriptions' | 'finished';

export interface Competition {
  id: string;
  name: string;
  season: string;
  sport: string;
  organizer: string;
  status: CompetitionStatus;
  startDate: string;
  endDate: string;
  description: string;
  stadiums: string;
  matchesCount: number;
  color: string;
}

export interface Venue {
  id: string;
  name: string;
  city: string;
  address: string;
  capacity: number;
  gatesCount: number;
  zonesCount: number;
  image: string;
  status: 'active' | 'maintenance' | 'inactive';
  zones: {
    id: string;
    name: string;
    capacity: number;
    category: string;
    color: string;
    gates: string[];
  }[];
}

export interface Ticket {
  id: string;
  ticketNumber: string;
  eventId: string;
  eventTitle: string;
  eventDate: string;
  eventTime: string;
  venueName: string;
  city: string;
  categoryId?: string;
  categoryName: string;
  competition?: string;
  zone: string;
  seat: string;
  gate: string;
  ticketsCount?: number;
  price: number;
  holderName: string;
  holderPhone: string;
  qrCodeUrl: string;
  pdfUrl?: string;
  status: 'active' | 'used' | 'expired' | 'transferred';
  purchasedAt: string;
  orderId: string;
  transferredTo?: {
    name: string;
    phone: string;
    date: string;
  };
  transferCount?: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  eventId: string;
  eventTitle: string;
  /** Libellé tarifaire (VIP, Tribune…), distinct du nom de l'événement. */
  categoryLabel?: string;
  eventDate: string;
  ticketsCount: number;
  amount: number;
  fees: number;
  totalAmount: number;
  refundedAmount?: number;
  paymentMethod: 'orange_money' | 'mtn_momo' | 'card';
  status: 'paid' | 'pending' | 'failed' | 'refunded';
  createdAt: string;
  paiementId?: string;
  paymentStatus?: 'INITIE' | 'REUSSI' | 'ECHOUE' | 'REMBOURSE' | string;
  paymentUrl?: string;
  transactionId?: string;
  gatewayOrderId?: string;
  provider?: string;
  wallet?: string;
}

export interface PaymentTransaction {
  id: string;
  transactionRef: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  method: 'orange_money' | 'mtn_momo' | 'card';
  amount: number;
  fee: number;
  date: string;
  status: 'success' | 'pending' | 'failed' | 'refunded';
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar: string;
  registeredDate: string;
  ordersCount: number;
  totalSpent: number;
  status: 'active' | 'suspended';
}

export interface SAVTicket {
  id: string;
  caseNumber: string;
  customerName: string;
  customerPhone: string;
  eventTitle: string;
  type: 'remboursement' | 'annulation' | 'reemission' | 'transfert_bloque';
  amount: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected' | 'processed';
}

export interface SupervisionIncident {
  id: string;
  incidentNumber: string;
  time: string;
  gate: string;
  zone: string;
  severity: 'low' | 'medium' | 'critical';
  description: string;
  assignedTeam: string;
  status: 'open' | 'investigating' | 'resolved';
}

export interface Beneficiary {
  id: string;
  name: string;
  firstname?: string;
  lastname?: string;
  phone: string;
  rawPhone?: string;
  indicatif?: string;
  email?: string;
  favori?: boolean;
}

export interface CartItem {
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
