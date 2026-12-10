/** Affiche l'heure sans secondes (ex. 20:00:00 → 20:00). */
export function formatEventTime(time?: string) {
  if (!time) return '';
  const trimmed = time.trim();
  const match = trimmed.match(/^(\d{1,2}:\d{2})(?::\d{2})?$/);
  if (match) return match[1];
  return trimmed;
}

export function formatEventDateTime(date?: string, time?: string) {
  const t = formatEventTime(time);
  if (!date) return t;
  return t ? `${date} · ${t}` : date;
}

/** Image locale par défaut selon la catégorie lorsqu'un événement/match n'a pas de visuel. */
export function getDefaultEventImage(event?: {
  category?: string;
  apiCategorie?: string;
  offerType?: string;
}): string {
  const apiCat = (event?.apiCategorie || '').toUpperCase();
  const cat = (event?.category || '').toLowerCase();
  if (apiCat === 'FESTIVAL') return '/images/defaults/festival.jpg';
  if (cat === 'basketball') return '/images/defaults/basketball.jpg';
  if (cat === 'concert' || apiCat === 'CONCERT') return '/images/defaults/concert.jpg';
  if (cat === 'theatre' || apiCat === 'SPECTACLE') return '/images/defaults/theatre.jpg';
  if (cat === 'culture' || apiCat === 'CONFERENCE') return '/images/defaults/culture.jpg';
  return '/images/defaults/football.jpg';
}
