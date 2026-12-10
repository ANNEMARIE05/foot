import { CartItem, PricingCategory } from '@/types';

/** Nombre de places déjà dans le panier pour un tarif donné. */
export function countSeatsInCartForCategory(
  cart: CartItem[],
  eventId: string,
  categoryId: string
): number {
  return cart
    .filter((item) => item.eventId === eventId && item.categoryId === categoryId)
    .reduce((sum, item) => sum + Math.max(1, item.quantity || 1), 0);
}

/** Sièges numérotés déjà tenus dans le panier pour ce tarif. */
export function heldSiegeIdsInCart(
  cart: CartItem[],
  eventId: string,
  categoryId: string
): Set<string> {
  return new Set(
    cart
      .filter(
        (item) =>
          item.eventId === eventId &&
          item.categoryId === categoryId &&
          item.siegeId
      )
      .map((item) => item.siegeId as string)
  );
}

/**
 * Places encore réservables pour ce tarif (stock catalogue + plafond compte − panier).
 */
export function remainingSeatsForCategory(
  cat: PricingCategory,
  eventMaxParCompte: number | undefined,
  cart: CartItem[],
  eventId: string
): number {
  const inCart = countSeatsInCartForCategory(cart, eventId, cat.id);
  const cap = cat.maxParCompte ?? eventMaxParCompte;
  const stock =
    cat.availableSeats != null && cat.availableSeats > 0
      ? cat.availableSeats
      : Number.POSITIVE_INFINITY;

  let limit = stock;
  if (cap != null && cap > 0) {
    limit = Math.min(limit, cap);
  }
  return Math.max(0, Math.floor(limit) - inCart);
}

/** Quantité max sélectionnable sur la fiche événement (0 = plus de place autorisée). */
export function maxSelectableQuantity(
  cat: PricingCategory,
  eventMaxParCompte: number | undefined,
  cart: CartItem[],
  eventId: string
): number {
  return remainingSeatsForCategory(cat, eventMaxParCompte, cart, eventId);
}

export function cartLineKey(item: CartItem, index: number): string {
  if (item.ligneId) return item.ligneId;
  if (item.siegeId) return `${item.categoryId}:${item.siegeId}`;
  return `${item.categoryId}:libre:${index}`;
}
