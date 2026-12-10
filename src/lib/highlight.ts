import { Event } from '@/types';
import { isShowEvent } from '@/lib/eventKind';

/** Plafond hero catalogue (hors niveau Standard). */
export const HERO_LIMIT = 5;

export function isSportEvent(event: Event) {
  return !isShowEvent(event.category);
}

export function isPublishedPhare(event: Event) {
  if (event.highlight) {
    return (
      event.highlight.enabled &&
      event.highlight.level === 'phare' &&
      event.highlight.validation === 'published'
    );
  }
  return Boolean(event.featured);
}

export function isPublishedHeadline(event: Event) {
  return Boolean(
    event.highlight?.enabled &&
      event.highlight.validation === 'published' &&
      event.highlight.level === 'headline'
  );
}

/** Éligible au bandeau hero : publié, niveau phare ou à la une (pas Standard). */
export function isHeroEligible(event: Event) {
  if (event.highlight) {
    return (
      event.highlight.enabled &&
      event.highlight.validation === 'published' &&
      (event.highlight.level === 'phare' || event.highlight.level === 'headline')
    );
  }
  return Boolean(event.featured);
}

function byOrder(a: Event, b: Event) {
  return (a.highlight?.order ?? 99) - (b.highlight?.order ?? 99);
}

export function selectShowcase(events: Event[]) {
  const eligible = events.filter(isHeroEligible).sort(byOrder);
  let hero = eligible.slice(0, HERO_LIMIT);

  if (hero.length === 0) {
    const fallback = events
      .filter((event) => event.highlight?.level !== 'standard')
      .slice(0, HERO_LIMIT);
    hero = fallback.length ? fallback : events.slice(0, HERO_LIMIT);
  }

  const heroIds = new Set(hero.map((event) => event.id));
  const headlines = [
    ...eligible.filter((event) => !heroIds.has(event.id)),
    ...events.filter(isPublishedHeadline).filter((event) => !heroIds.has(event.id)),
  ].sort(byOrder);

  return {
    hero,
    headlines,
    usingFallback: eligible.length === 0,
  };
}

export function heroActionLabel(event: Event) {
  if (event.highlight?.ctaLabel?.trim()) return event.highlight.ctaLabel.trim();
  return isShowEvent(event.category) ? 'Voir les événements' : 'Voir les matchs';
}

/** Libellé badge hero : priorité au champ API badge (ex. Complet, Phare, À la une). */
export function heroBadgeLabel(event: Event): string {
  const fromApi = event.phareBadge?.trim();
  if (fromApi) return fromApi;
  return (event.competition || event.category).toUpperCase();
}

/** Visuel hero catalogue (bannière ou affiche) — pas de placeholder. */
export function hasHeroVisual(event: Event): boolean {
  return Boolean((event.bannerImage || event.image || '').trim());
}

/** Compte les mises en avant publiées (hors Standard) pour le plafond back-office. */
export function countPublishedHighlights(events: Event[], excludeId?: string) {
  return events.filter(
    (event) =>
      event.id !== excludeId &&
      event.highlight?.enabled &&
      event.highlight.validation === 'published' &&
      event.highlight.level !== 'standard'
  ).length;
}
