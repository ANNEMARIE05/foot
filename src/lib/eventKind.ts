import { Event } from '@/types';

export function isShowEvent(category?: Event['category'] | string) {
  return category === 'concert' || category === 'theatre' || category === 'culture';
}

const HALL_NAME =
  /palais\s+de\s+la\s+culture|palais\s+des\s+congr[eè]s|salle\s+de\s+spectacle|auditorium|\bopéra\b|\bopera\b|th[eé]âtre/i;
const STADIUM_NAME = /\bstade\b|stadium/i;

export function isHallVenue(venueName?: string) {
  return HALL_NAME.test(venueName || '');
}

export function isStadiumVenue(venueName?: string) {
  return STADIUM_NAME.test(venueName || '');
}

/** Plan de salle (scène, orchestre) ou plan de stade (terrain, tribunes). */
export function usesHallPlan(event: { category?: string; venueName?: string; offerType?: string }) {
  if (isHallVenue(event.venueName)) return true;
  if (isStadiumVenue(event.venueName) || event.offerType === 'MATCH') return false;
  return isShowEvent(event.category);
}

export function isMatchEvent(event: Pick<Event, 'category' | 'offerType' | 'teamHome' | 'teamAway' | 'title'>) {
  if (event.offerType === 'MATCH') return true;
  if (event.offerType === 'EVENEMENT') return false;
  if (isShowEvent(event.category)) return false;
  return Boolean(event.teamHome || event.teamAway || /\s+vs\s+/i.test(event.title));
}

export type ShowEventTheme = {
  gradient: string;
  badgeClass: string;
  glow: string;
  label: string;
};

export function getShowEventTheme(category?: Event['category'] | string): ShowEventTheme {
  if (category === 'theatre') {
    return {
      gradient: 'from-rose-950 via-rose-900 to-slate-950',
      badgeClass: 'bg-rose-500/90',
      glow: 'bg-rose-400/25',
      label: 'Spectacle',
    };
  }
  if (category === 'culture') {
    return {
      gradient: 'from-cyan-950 via-teal-900 to-slate-950',
      badgeClass: 'bg-cyan-500/90',
      glow: 'bg-cyan-400/20',
      label: 'Culture',
    };
  }
  return {
    gradient: 'from-violet-950 via-purple-900 to-slate-950',
    badgeClass: 'bg-violet-500/90',
    glow: 'bg-fuchsia-400/20',
    label: 'Concert',
  };
}

export function getShowCategoryLabel(event: Pick<Event, 'category' | 'apiCategorie'>) {
  return (event.apiCategorie || getShowEventTheme(event.category).label).toUpperCase();
}

export function getEventStatusLabel(status: Event['status']) {
  if (status === 'on_sale') return 'En vente';
  if (status === 'upcoming') return 'Bientôt en vente';
  if (status === 'sold_out') return 'Complet';
  if (status === 'finished') return 'Terminé';
  if (status === 'cancelled') return 'Annulé';
  return 'Brouillon';
}

export function getEventDemandBadge(event: Event) {
  if (event.status === 'sold_out') return { label: 'Complet', tone: 'rose' as const };
  if (event.status === 'cancelled') return { label: 'Annulé', tone: 'rose' as const };
  if (event.status === 'finished') return { label: 'Terminé', tone: 'sky' as const };
  if (event.status === 'upcoming') return { label: 'Bientôt en vente', tone: 'sky' as const };
  if (event.remainingSeats != null) {
    if (event.remainingSeats <= 0) return { label: 'Complet', tone: 'rose' as const };
    if (event.remainingSeats < 20) return { label: 'Dernières places', tone: 'amber' as const };
    if (event.remainingSeats < 100) return { label: 'Forte demande', tone: 'orange' as const };
  }
  if (event.totalSeats > 0) {
    const remaining = event.remainingSeats ?? event.totalSeats - event.soldSeats;
    const fillRate = event.soldSeats / event.totalSeats;
    if (remaining <= 0) return { label: 'Complet', tone: 'rose' as const };
    if (remaining < 20 || fillRate >= 0.9) return { label: 'Dernières places', tone: 'amber' as const };
    if (remaining < 100 || fillRate >= 0.75) return { label: 'Forte demande', tone: 'orange' as const };
  }
  if (event.isHot) {
    return { label: 'Forte demande', tone: 'orange' as const };
  }
  return { label: 'En vente', tone: 'emerald' as const };
}
