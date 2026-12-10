'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import ClientNavbar from '@/components/layout/ClientNavbar';
import ClientFooter from '@/components/layout/ClientFooter';
import { useApp } from '@/context/AppContext';
import { useCatalog } from '@/context/CatalogContext';
import InteractiveStadium3D, { formatRemainingBracket } from '@/components/stadium/InteractiveStadium3D';
import ConcertPosterBooking from '@/components/concert/ConcertPosterBooking';
import BookingStepper from '@/components/layout/BookingStepper';
import { getEventStatusLabel, isMatchEvent, isShowEvent, usesHallPlan } from '@/lib/eventKind';
import { formatEventDateTime, formatEventTime, getDefaultEventImage } from '@/lib/eventDisplay';
import { getEventTeams } from '@/lib/teamFlags';
import { EventMatchTeams } from '@/components/ui/TeamFlag';
import { SeatMapSkeleton } from '@/components/ui/Skeleton';
import { Spinner } from '@/components/ui/Spinner';
import { PricingCategory } from '@/types';
import { ensureSaleAccess } from '@/lib/salesWindowApi';
import { isValidUuid } from '@/lib/authApi';
import { encodeEventRef, resolveEventId } from '@/lib/eventRef';
import { fetchEquivalentSeats, SiegeResponse } from '@/lib/commerceApi';
import {
  countSeatsInCartForCategory,
  heldSiegeIdsInCart,
  maxSelectableQuantity,
  remainingSeatsForCategory,
} from '@/lib/bookingLimits';
import {
  extractEquivalentSeats,
  isSeatAvailable,
  isStockConflict,
  mergeEquivalentSeats,
  rankEquivalentSeats,
} from '@/lib/stockConflict';
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Clock,
  ShieldCheck,
  CheckCircle2,
  ShoppingBag,
  Sparkles,
  Users,
} from 'lucide-react';

export default function EventDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen app-canvas flex items-center justify-center">
          <span className="w-5 h-5 border-2 border-slate-300 border-t-[#1E3A8A] rounded-full animate-spin" />
        </div>
      }
    >
      <EventDetailContent />
    </Suspense>
  );
}

function EventDetailContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isPreview = searchParams.get('preview') === '1';
  const preselectedCatParam = searchParams.get('cat') || '';
  const { addToCart, cart, user, authReady, cartCountdown } = useApp();
  const catalog = useCatalog();
  const rawRef = String(params.id || '');
  const tokenId = resolveEventId(rawRef);
  const codeMatch = !tokenId
    ? catalog.events.find((item) => item.code && item.code === rawRef)
    : undefined;
  const eventId = tokenId || codeMatch?.id || '';

  const event = eventId ? catalog.getEvent(eventId) : undefined;

  const [selectedCategory, setSelectedCategory] = useState<PricingCategory | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [selectedSeat, setSelectedSeat] = useState('');
  const [selectedSiegeId, setSelectedSiegeId] = useState<string | undefined>(undefined);
  const [equivalentSeats, setEquivalentSeats] = useState<SiegeResponse[]>([]);
  const [seatsLoading, setSeatsLoading] = useState(false);
  const [seatNotice, setSeatNotice] = useState<string | null>(null);
  const [addedToast, setAddedToast] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);
  const [queueMessage, setQueueMessage] = useState<string | null>(null);
  const [addingToCart, setAddingToCart] = useState(false);
  const [queueModal, setQueueModal] = useState<{
    position: number;
    total?: number;
    estimatedMinutes: number;
  } | null>(null);
  const [substitutionModal, setSubstitutionModal] = useState<SiegeResponse[] | null>(null);
  const [substitutionCategories, setSubstitutionCategories] = useState<PricingCategory[] | null>(null);
  const [substitutionOpen, setSubstitutionOpen] = useState(false);
  const [substitutionLoading, setSubstitutionLoading] = useState(false);

  const [detailChecked, setDetailChecked] = useState(false);

  const { ready, refreshEvent } = catalog;
  // Les visiteurs non connectés peuvent consulter les places et constituer un panier anonyme (Scénarios 5.4, 5.6, 5.8)
  const canBook = true;

  useEffect(() => {
    if (!eventId || !isValidUuid(rawRef)) return;
    const canonical = encodeEventRef(eventId);
    if (canonical === rawRef) return;
    router.replace(`/evenement/${canonical}${isPreview ? '?preview=1' : ''}`);
  }, [eventId, rawRef, isPreview, router]);

  const hasInitialPricing = (event?.pricingCategories.length ?? 0) > 0;

  useEffect(() => {
    if (!ready || !eventId || !canBook) return;
    let cancelled = false;
    if (!hasInitialPricing) setDetailChecked(false);
    refreshEvent(eventId)
      .then(async (found) => {
        if (cancelled) return;
        if (!found || found.pricingCategories.length === 0) {
          setSelectedCategory(null);
          return;
        }
        const firstAvailable =
          (preselectedCatParam
            ? found.pricingCategories.find((c) => c.id === preselectedCatParam)
            : undefined) ||
          found.pricingCategories.find((c) => c.availableSeats > 0) ||
          found.pricingCategories[0];
        setSelectedCategory((prev) => prev || firstAvailable);
        setSelectedSeat('');
        setSelectedSiegeId(undefined);
        // Vérification proactive de la salle d'attente virtuelle (Scénario 5.4 #3)
        await ensureSaleAccess(found, (status) => {
          if (cancelled) return;
          const pos = Number(status.position ?? 1);
          if (!status.admis && pos > 1) {
            setQueueModal({
              position: pos,
              total: status.taille ? Number(status.taille) : undefined,
              estimatedMinutes: Math.max(1, Math.ceil(pos / 25)),
            });
          } else {
            setQueueModal(null);
          }
        }).catch(() => undefined);
        if (!cancelled) setQueueModal(null);
      })
      .finally(() => {
        if (!cancelled) setDetailChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, [eventId, ready, refreshEvent, canBook, hasInitialPricing, preselectedCatParam]);

  const numbered = selectedCategory?.occupation === 'NUMEROTE';

  const remainingForCategory = (cat: PricingCategory | null) => {
    if (!cat || !event) return 0;
    return remainingSeatsForCategory(cat, event.maxParCompte, cart, event.id);
  };

  const maxAllowedForCategory = (cat: PricingCategory | null) => {
    if (!cat || !event) return 0;
    return maxSelectableQuantity(cat, event.maxParCompte, cart, event.id);
  };

  const loadAvailableSeats = useCallback(async () => {
    if (
      !event ||
      !selectedCategory ||
      selectedCategory.occupation !== 'NUMEROTE' ||
      !isValidUuid(selectedCategory.id)
    ) {
      setEquivalentSeats([]);
      return;
    }
    setSeatsLoading(true);
    try {
      const rows = await fetchEquivalentSeats(selectedCategory.id);
      const held = heldSiegeIdsInCart(cart, event.id, selectedCategory.id);
      setEquivalentSeats(rows.filter((seat) => isSeatAvailable(seat) && !held.has(seat.id)));
      setSeatNotice(null);
    } catch {
      setEquivalentSeats([]);
    } finally {
      setSeatsLoading(false);
    }
  }, [cart, event, selectedCategory]);

  useEffect(() => {
    if (!selectedCategory || selectedCategory.occupation !== 'NUMEROTE' || !isValidUuid(selectedCategory.id)) {
      setSeatsLoading(false);
      if (selectedCategory?.occupation !== 'NUMEROTE') setEquivalentSeats([]);
      return;
    }
    void loadAvailableSeats();
  }, [selectedCategory, loadAvailableSeats]);

  const handleSelectCategory = (cat: PricingCategory) => {
    setSelectedCategory(cat);
    setSelectedSiegeId(undefined);
    setSelectedSeat('');
    setEquivalentSeats([]);
    setSeatNotice(null);
    setCartError(null);
    if (cat.occupation === 'NUMEROTE') {
      setQuantity(1);
      return;
    }
    const maxCap = maxAllowedForCategory(cat);
    if (maxCap > 0 && quantity > maxCap) {
      setQuantity(maxCap);
    } else if (maxCap <= 0) {
      setQuantity(1);
    }
  };

  useEffect(() => {
    if (!selectedCategory || !event) return;
    const maxCap = maxSelectableQuantity(
      selectedCategory,
      event.maxParCompte,
      cart,
      event.id
    );
    if (maxCap > 0 && quantity > maxCap) {
      setQuantity(maxCap);
    }
  }, [cart, event, quantity, selectedCategory]);

  const formatSiege = (siege: SiegeResponse) =>
    [
      siege.blocLabel || siege.zoneLabel,
      siege.rang ? `Rang ${siege.rang}` : null,
      siege.numero ? `Siège ${siege.numero}` : siege.code ? `Siège ${siege.code}` : null,
    ]
      .filter(Boolean)
      .join(' • ');

  const closeSubstitution = () => {
    setSubstitutionOpen(false);
    setSubstitutionLoading(false);
    setSubstitutionModal(null);
    setSubstitutionCategories(null);
  };

  const handleAddToCart = async (overrideSiege?: SiegeResponse) => {
    if (!event || !selectedCategory) return;

    const proposeSubstitutes = async (conflictSiegeId?: string, error?: unknown) => {
      const held = heldSiegeIdsInCart(cart, event.id, selectedCategory.id);
      const excluded = new Set(held);
      if (conflictSiegeId) excluded.add(conflictSiegeId);
      const origin =
        equivalentSeats.find((seat) => seat.id === conflictSiegeId) ||
        (overrideSiege && overrideSiege.id === conflictSiegeId ? overrideSiege : null);
      const inline = extractEquivalentSeats(error);
      const preliminary = rankEquivalentSeats(
        mergeEquivalentSeats([inline, equivalentSeats], excluded),
        origin
      );

      setSubstitutionLoading(true);
      setSubstitutionOpen(true);
      setSubstitutionModal(preliminary.slice(0, 6));
      setSubstitutionCategories(preliminary.length > 0 ? null : []);
      setSelectedSiegeId(undefined);
      setSelectedSeat('');
      setSeatNotice('Cette place vient d’être réservée. Voici les meilleures places équivalentes :');
      setCartError(null);

      const canQuery = isValidUuid(selectedCategory.id);
      const [near, allFree, refreshed] = await Promise.all([
        canQuery && conflictSiegeId
          ? fetchEquivalentSeats(selectedCategory.id, conflictSiegeId).catch(() => [] as SiegeResponse[])
          : Promise.resolve([] as SiegeResponse[]),
        canQuery
          ? fetchEquivalentSeats(selectedCategory.id).catch(() => [] as SiegeResponse[])
          : Promise.resolve([] as SiegeResponse[]),
        refreshEvent(eventId).catch(() => null),
      ]);

      const seats = rankEquivalentSeats(
        mergeEquivalentSeats([inline, near, allFree, equivalentSeats], excluded),
        origin
      );
      setEquivalentSeats(seats);

      const sourceCats = refreshed?.pricingCategories || event.pricingCategories;
      const sameZone = (selectedCategory.zoneLabel || '').trim().toLowerCase();
      const equivCats = sourceCats
        .filter((cat) => cat.availableSeats > 0)
        .filter((cat) => cat.id !== selectedCategory.id || seats.length === 0)
        .sort((a, b) => {
          const zoneRank = (cat: PricingCategory) =>
            sameZone && (cat.zoneLabel || '').trim().toLowerCase() === sameZone ? 0 : 1;
          const zoneDiff = zoneRank(a) - zoneRank(b);
          if (zoneDiff !== 0) return zoneDiff;
          return (
            Math.abs(a.price - selectedCategory.price) - Math.abs(b.price - selectedCategory.price)
          );
        })
        .slice(0, 4);

      const alternatives =
        equivCats.length > 0
          ? equivCats
          : sourceCats.filter((cat) => cat.id !== selectedCategory.id && cat.availableSeats > 0).slice(0, 4);
      if (seats.length > 0) {
        setSubstitutionModal(seats.slice(0, 6));
        setSubstitutionCategories(null);
      } else {
        setSubstitutionModal([]);
        setSubstitutionCategories(alternatives);
      }
      setSubstitutionOpen(true);
      setSubstitutionLoading(false);
    };

    const targetSiegeId = overrideSiege?.id || selectedSiegeId;
    const numberedSeat = selectedCategory.occupation === 'NUMEROTE';
    if (numberedSeat && !targetSiegeId) {
      setCartError('Veuillez sélectionner un siège libre sur le plan ou dans la liste.');
      return;
    }
    const remaining = remainingForCategory(selectedCategory);
    const seatsToAdd = numberedSeat || overrideSiege ? 1 : quantity;
    const capValue = selectedCategory.maxParCompte ?? event.maxParCompte;
    const inCartForCategory = countSeatsInCartForCategory(cart, event.id, selectedCategory.id);
    const capReached = capValue != null && capValue > 0 && inCartForCategory >= capValue;
    const capWouldExceed =
      capValue != null && capValue > 0 && inCartForCategory + seatsToAdd > capValue;
    if (capReached || capWouldExceed) {
      setCartError(
        capValue
          ? `Le plafond anti-revente est de ${capValue} billet${capValue > 1 ? 's' : ''} par compte pour ce match.`
          : 'Plafond de billets par compte atteint pour cette catégorie.'
      );
      return;
    }
    if (remaining <= 0 || seatsToAdd > remaining) {
      setAddingToCart(true);
      try {
        await proposeSubstitutes(targetSiegeId);
      } finally {
        setAddingToCart(false);
      }
      return;
    }
    setCartError(null);
    setQueueMessage(null);
    if (!overrideSiege) closeSubstitution();
    setAddingToCart(true);
    const chosenLabel = overrideSiege ? formatSiege(overrideSiege) : selectedSeat;
    try {
      const access = await ensureSaleAccess(event, (status) => {
        const pos = Number(status.position ?? 1);
        if (!status.admis && pos > 1) {
          setQueueModal({
            position: pos,
            total: status.taille ? Number(status.taille) : undefined,
            estimatedMinutes: Math.max(1, Math.ceil(pos / 25)),
          });
        }
      });
      setQueueModal(null);
      if (!access.allowed) {
        setCartError(access.message || 'Vente indisponible pour le moment.');
        return;
      }
      if (access.queue?.position && Number(access.queue.position) > 1) {
        setQueueMessage(`File d’attente : position ${access.queue.position}`);
      }
      await addToCart({
        eventId: event.id,
        eventTitle: event.title,
        eventDate: event.date,
        venueName: event.city ? `${event.venueName}, ${event.city}` : event.venueName,
        categoryId: selectedCategory.id,
        categoryName: selectedCategory.name,
        zoneLabel: selectedCategory.zoneLabel || undefined,
        competition: event.competition || undefined,
        price: selectedCategory.price,
        quantity: numberedSeat || overrideSiege ? 1 : quantity,
        siegeId: numberedSeat ? targetSiegeId : undefined,
        selectedSeats: chosenLabel ? [chosenLabel] : undefined,
        occupation: selectedCategory.occupation,
      });
      closeSubstitution();
      setSelectedSeat('');
      setSelectedSiegeId(undefined);
      await refreshEvent(eventId);
      await loadAvailableSeats();
    } catch (error) {
      if (isStockConflict(error)) {
        await proposeSubstitutes(targetSiegeId, error);
        return;
      }
      setCartError(
        error instanceof Error ? error.message : 'Impossible d’ajouter cette place au panier.'
      );
      return;
    } finally {
      setAddingToCart(false);
    }

    setAddedToast(true);
    setTimeout(() => setAddedToast(false), 4000);
  };

  if (!canBook) {
    return (
      <div className="min-h-screen app-canvas flex flex-col items-center justify-center gap-3">
        <span className="w-5 h-5 border-2 border-slate-300 border-t-[#1E3A8A] rounded-full animate-spin" />
        <p className="text-sm font-semibold text-slate-500">
          {authReady ? 'Redirection vers la connexion…' : 'Vérification du compte…'}
        </p>
      </div>
    );
  }

  if (!catalog.ready || !detailChecked) {
    return (
      <div className="min-h-screen flex flex-col app-canvas">
        {!isPreview && <ClientNavbar />}
        <main className="flex-1 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 w-full">
          <SeatMapSkeleton />
        </main>
        {!isPreview && <ClientFooter />}
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen flex flex-col app-canvas">
        {!isPreview && <ClientNavbar />}
        <main className="flex-1 flex flex-col items-center justify-center px-4 text-center space-y-3">
          <h1 className="text-xl font-black text-[#243A79] uppercase">Événement introuvable</h1>
          <p className="text-sm text-slate-500">
            Ce match ou concert n’est plus disponible ou le lien est incorrect.
          </p>
          <Link
            href="/catalogue"
            className="h-10 px-4 rounded-md bg-[#243A79] text-white text-sm font-bold inline-flex items-center"
          >
            Retour au catalogue
          </Link>
        </main>
        {!isPreview && <ClientFooter />}
      </div>
    );
  }

  if (!selectedCategory) {
    return (
      <div className="min-h-screen flex flex-col app-canvas">
        {!isPreview && <ClientNavbar />}
        <main className="flex-1 flex flex-col items-center justify-center px-4 text-center space-y-3">
          <h1 className="text-xl font-black text-[#243A79] uppercase">{event.title}</h1>
          <p className="text-sm text-slate-500">Aucun tarif n’est publié pour cette offre.</p>
          <Link
            href="/catalogue"
            className="h-10 px-4 rounded-md bg-[#243A79] text-white text-sm font-bold inline-flex items-center"
          >
            Retour au catalogue
          </Link>
        </main>
        {!isPreview && <ClientFooter />}
      </div>
    );
  }

  const matchEvent = isMatchEvent(event);
  const showEvent = isShowEvent(event.category);
  const hallPlan = usesHallPlan(event) || !matchEvent;
  const hasNumberedCategory = event.pricingCategories.some((cat) => cat.occupation === 'NUMEROTE');
  const freeSeatingForm = hallPlan && !hasNumberedCategory;
  const matchTeams = getEventTeams(event);
  const maxQty = maxAllowedForCategory(selectedCategory);
  const remainingQty = remainingForCategory(selectedCategory);
  const atCategoryLimit = remainingQty <= 0;

  const maxLimit = selectedCategory.maxParCompte ?? event.maxParCompte ?? 4;
  const isSoldOut = event.status === 'sold_out';
  const isUpcoming = event.status === 'upcoming';

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9] text-[#0B1221] font-sans overflow-x-clip">
      {!isPreview && <ClientNavbar />}
      <main className="flex-1 max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 w-full space-y-6 pb-24 xl:pb-10">
        {/* Fil d'Ariane + Bouton Retour */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav className="flex items-center gap-2 text-xs text-[#64748B]" aria-label="Fil d'Ariane">
            <Link href="/" className="hover:text-[#009FE3] font-medium">
              Accueil
            </Link>
            <span>/</span>
            <Link href="/catalogue" className="hover:text-[#009FE3] font-medium">
              Catalogue
            </Link>
            <span>/</span>
            <span className="text-[#1E3A8A] font-bold truncate max-w-[260px]">
              {event.title}
            </span>
          </nav>

          <Link
            href={showEvent ? '/catalogue?type=evenement' : '/catalogue?type=match'}
            className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-md border border-[#CBD5E1] bg-white hover:border-[#009FE3] hover:text-[#009FE3] text-xs font-bold text-[#1E3A8A] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Retour</span>
          </Link>
        </div>

        <BookingStepper current={1} />

        {cart.length > 0 && cartCountdown > 0 && (
          <div className="sticky top-16 z-30 bg-[#0B1221] text-white border border-white/10 border-b-2 border-b-[#E11D2E] rounded-lg px-4 py-2.5 flex items-center justify-between gap-3 shadow-md">
            <div className="flex items-center gap-2 min-w-0">
              <Clock className="w-4 h-4 text-[#38BDF8] shrink-0" />
              <p className="text-[11px] sm:text-xs font-semibold text-slate-200 truncate">
                Réservation en cours — les places sont libérées à expiration
              </p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <span className="font-mono text-base sm:text-lg font-black text-[#FDE047] tabular-nums">
                {`${Math.floor(cartCountdown / 60).toString().padStart(2, '0')}:${(cartCountdown % 60)
                  .toString()
                  .padStart(2, '0')}`}
              </span>
              <Link href="/panier" className="text-[11px] font-extrabold text-[#38BDF8] hover:underline">
                Panier
              </Link>
            </div>
          </div>
        )}

        {/* En-tête complet style NGTICKET : visuel 5 cols + fiche éditoriale 7 cols */}
        <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-sm">
          <div className="lg:col-span-5 relative min-h-[240px] bg-[#0B1221]">
            <img
              src={event.image || getDefaultEventImage(event)}
              alt={event.title}
              onError={(e) => {
                const fallback = getDefaultEventImage(event);
                if (!e.currentTarget.src.endsWith(fallback)) {
                  e.currentTarget.src = fallback;
                }
              }}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B1221]/85 via-[#0B1221]/20 to-transparent" />
            {matchTeams.isMatch && (
              <div className="absolute inset-x-0 bottom-0 px-5 py-4 border-t border-white/15 bg-[#0B1221]/75 backdrop-blur-sm">
                <EventMatchTeams event={event} variant="dark" size="md" />
              </div>
            )}
          </div>

          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider">
                <span className="px-2.5 py-0.5 rounded bg-[#1E3A8A] text-white">
                  {event.competition || event.categoryLabel || event.category}
                </span>
                {event.journee ? (
                  <span className="px-2 py-0.5 rounded bg-[#F1F5F9] text-[#1E3A8A] border border-[#E2E8F0]">
                    Journée {event.journee}
                  </span>
                ) : null}
                {event.tour ? (
                  <span className="px-2 py-0.5 rounded bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
                    {event.tour}
                  </span>
                ) : null}
                <span
                  className={`px-2.5 py-0.5 rounded border ${
                    isSoldOut
                      ? 'bg-[#FEF2F2] text-[#E11D2E] border-[#FECACA]'
                      : isUpcoming
                        ? 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
                        : 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                  }`}
                >
                  {getEventStatusLabel(event.status)}
                </span>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#009FE3] leading-tight">
                {event.title}
              </h1>

              {event.subtitle && (
                <p className="text-sm font-semibold text-[#1E3A8A]">{event.subtitle}</p>
              )}

              {event.description && (
                <p className="text-sm text-[#475569] leading-relaxed">{event.description}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-[#E2E8F0]">
              <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md">
                <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  <Calendar className="w-3.5 h-3.5 text-[#009FE3]" />
                  Date &amp; horaire
                </span>
                <p className="text-xs font-extrabold text-[#0B1221] tabular-nums mt-1">
                  {formatEventDateTime(event.date, event.time)}
                  {event.doorsOpenTime ? ` · Portes ${formatEventTime(event.doorsOpenTime)}` : ''}
                </p>
              </div>
              <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md">
                <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  <MapPin className="w-3.5 h-3.5 text-[#E11D2E]" />
                  Stade / Salle
                </span>
                <p className="text-xs font-extrabold text-[#0B1221] mt-1 truncate">
                  {event.city ? `${event.venueName} · ${event.city}` : event.venueName}
                </p>
              </div>
              <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md">
                <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  <Clock className="w-3.5 h-3.5 text-[#1E3A8A]" />
                  Plafond anti-revente
                </span>
                <p className="text-xs font-extrabold text-[#1E3A8A] tabular-nums mt-1">
                  Max {maxLimit} billets / compte
                </p>
              </div>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 xl:grid-cols-[minmax(240px,17.5rem)_minmax(0,1fr)_minmax(270px,21rem)] gap-5 items-start">
          {/* Colonne gauche : Catégories de billets */}
          <aside className="bg-white rounded-lg border border-[#E2E8F0] shadow-sm overflow-hidden xl:sticky xl:top-24">
            <div className="px-4 py-3.5 bg-[#0B1221] text-white border-b-2 border-[#E11D2E] flex items-center justify-between">
              <h2 className="font-display text-xs font-extrabold uppercase tracking-wider">
                Catégories de billets
              </h2>
              <span className="text-[11px] font-bold text-[#38BDF8] tabular-nums">
                {event.pricingCategories.length} tarifs
              </span>
            </div>

            <div className="p-3.5 space-y-2">
              {event.pricingCategories.map((cat) => {
                const isSelected = selectedCategory.id === cat.id;
                const soldOut = cat.availableSeats <= 0;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    disabled={soldOut}
                    onClick={() => handleSelectCategory(cat)}
                    className={`w-full p-3 rounded-md border text-left transition-all flex items-start justify-between gap-2 ${
                      soldOut
                        ? 'border-[#E2E8F0] bg-[#F8FAFC] opacity-60 cursor-not-allowed'
                        : isSelected
                          ? 'border-[#009FE3] bg-[#EFF6FF] ring-1 ring-[#009FE3] shadow-sm'
                          : 'border-[#E2E8F0] hover:border-[#009FE3] bg-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: soldOut ? '#94A3B8' : cat.color || '#1E3A8A' }}
                        />
                        <span className="text-xs font-extrabold text-[#1E3A8A] truncate">
                          {cat.name}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#64748B] block mt-0.5 truncate">
                        {cat.zoneLabel ? `${cat.zoneLabel} · ` : ''}
                        {cat.occupation === 'NUMEROTE' ? 'Placement numéroté' : 'Placement libre'}
                      </span>
                      <span
                        className={`text-[10px] font-bold block mt-0.5 tabular-nums ${
                          soldOut
                            ? 'text-[#E11D2E]'
                            : cat.availableSeats < 20
                              ? 'text-[#D97706]'
                              : 'text-[#047857]'
                        }`}
                      >
                        {formatRemainingBracket(cat.availableSeats)}
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-display text-sm font-extrabold text-[#1E3A8A] block tabular-nums">
                        {cat.price.toLocaleString('fr-FR')}
                      </span>
                      <span className="text-[10px] font-bold text-[#64748B]">FCFA</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Colonne centrale : Plan interactif ou Affiche placement libre */}
          <div className="min-w-0 space-y-4">
            {freeSeatingForm ? (
              <ConcertPosterBooking
                event={event}
                selectedCategory={selectedCategory}
                onSelectCategory={handleSelectCategory}
                quantity={quantity}
                maxQty={maxQty}
                onQuantityChange={(qty) => setQuantity(Math.min(maxQty, qty))}
              />
            ) : (
              <InteractiveStadium3D
                categories={event.pricingCategories}
                selectedCategory={selectedCategory}
                onSelectCategory={handleSelectCategory}
                selectedSeat={selectedSeat}
                onSelectSeat={(seat) => setSelectedSeat(seat)}
                seats={equivalentSeats}
                seatsLoading={seatsLoading}
                selectedSiegeId={selectedSiegeId}
                onSelectSiege={(siege) => {
                  setSelectedSiegeId(siege.id);
                  setCartError(null);
                }}
                quantity={quantity}
                onQuantityChange={(qty) => setQuantity(Math.min(maxQty, qty))}
                maxQuantity={maxQty}
                venueName={event.city ? `${event.venueName} (${event.city})` : event.venueName}
                venueId={event.venueId}
                eventTitle={event.title}
                isMatch={matchEvent}
                eventCategory={event.category}
                isVenueHall={hallPlan}
              />
            )}

            {(cartError || queueMessage || addedToast) && (
              <div className="space-y-2">
                {queueMessage && (
                  <p className="text-xs font-semibold text-[#009FE3]">{queueMessage}</p>
                )}
                {cartError && (
                  <p className="text-xs font-semibold text-[#E11D2E] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-md">
                    {cartError}
                  </p>
                )}
                {addedToast && (
                  <div className="p-3 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] text-xs flex items-center gap-2 font-bold">
                    <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0" />
                    <span className="flex-1">Place ajoutée au panier.</span>
                    <Link href="/panier" className="underline font-extrabold">
                      Voir le panier
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Colonne droite : Panneau « Votre sélection » style NGTICKET */}
          <div className="min-w-0 xl:sticky xl:top-24">
            <div className="bg-white rounded-lg border border-[#E2E8F0] shadow-sm overflow-hidden">
              <div className="px-5 py-4 bg-[#0B1221] text-white border-b-2 border-[#E11D2E] flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-extrabold uppercase tracking-wider">
                  Votre sélection
                </h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#009FE3]/20 text-[#38BDF8] border border-[#38BDF8]/40">
                  Réservé 10 min
                </span>
              </div>

              <div className="p-5 space-y-4">
                <div className="p-3.5 bg-[#F8FAFC] rounded-md border border-[#E2E8F0] space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                      {hallPlan ? 'Zone de la salle' : 'Zone / Catégorie'}
                    </span>
                    {selectedCategory.occupation && (
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-[#EFF6FF] text-[#1E3A8A] border border-[#BFDBFE]">
                        {selectedCategory.occupation === 'NUMEROTE' ? 'Numéroté' : 'Placement libre'}
                      </span>
                    )}
                  </div>
                  <h4 className="font-display text-base font-extrabold text-[#1E3A8A] leading-tight">
                    {selectedCategory.name}
                  </h4>
                  {selectedCategory.zoneLabel && (
                    <p className="text-xs font-semibold text-[#009FE3]">
                      {selectedCategory.zoneLabel}
                    </p>
                  )}
                  {numbered ? (
                    <div className="flex items-center justify-between pt-2 mt-1 border-t border-[#E2E8F0] text-xs">
                      <span className="text-[#64748B]">Siège :</span>
                      <span className="font-bold text-[#0B1221] bg-white border border-[#CBD5E1] px-2 py-0.5 rounded">
                        {selectedSeat || 'À choisir'}
                      </span>
                    </div>
                  ) : null}
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#64748B] font-medium">Prix unitaire</span>
                  <span className="font-display text-base font-extrabold text-[#1E3A8A] tabular-nums">
                    {selectedCategory.price.toLocaleString('fr-FR')} FCFA
                  </span>
                </div>

                {/* Quantity selector */}
                <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md flex items-center justify-between gap-3">
                  <div>
                    <label className="text-xs font-extrabold text-[#1E3A8A] block">
                      Nombre de places
                    </label>
                    <span className="text-[11px] text-[#64748B] block">
                      {numbered
                        ? `1 siège par ajout${remainingQty > 0 ? ` · max ${remainingQty}` : ''}`
                        : maxQty > 0
                          ? `Max ${maxQty} place${maxQty > 1 ? 's' : ''}`
                          : 'Plafond atteint'}
                    </span>
                  </div>

                  {numbered ? (
                    <span className="text-xs font-extrabold text-[#1E3A8A] bg-white border border-[#CBD5E1] px-2.5 py-1.5 rounded-md">
                      1 siège
                    </span>
                  ) : (
                    <div className="inline-flex items-center border border-[#CBD5E1] rounded-md bg-white overflow-hidden">
                      <button
                        type="button"
                        aria-label="Diminuer la quantité de places"
                        onClick={() => setQuantity(Math.max(1, quantity - 1))}
                        className="w-9 h-9 flex items-center justify-center text-[#1E3A8A] hover:bg-[#EFF6FF] hover:text-[#009FE3] font-black text-sm transition-colors"
                      >
                        -
                      </button>
                      <span className="w-10 text-center text-sm font-extrabold text-[#1E3A8A] tabular-nums border-x border-[#E2E8F0]">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Augmenter la quantité de places"
                        onClick={() => setQuantity(Math.min(maxQty, quantity + 1))}
                        disabled={maxQty <= 0 || quantity >= maxQty}
                        className="w-9 h-9 flex items-center justify-center text-[#1E3A8A] hover:bg-[#EFF6FF] hover:text-[#009FE3] disabled:opacity-40 font-black text-sm transition-colors"
                      >
                        +
                      </button>
                    </div>
                  )}
                </div>

                {/* Sièges disponibles pour placement numéroté */}
                {numbered && (
                  <div className="p-3 rounded-md bg-[#FFFBEB] border border-[#FDE68A] space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#B45309]">
                      <Sparkles className="w-4 h-4 text-[#D97706] shrink-0" />
                      <span>
                        {seatNotice ||
                          (hallPlan
                            ? 'Choisissez un siège libre dans cette zone.'
                            : 'Choisissez un siège libre dans cette tribune.')}
                      </span>
                    </div>
                    {seatsLoading ? (
                      <p className="text-xs text-[#92400E] inline-flex items-center gap-2">
                        <Spinner className="w-3.5 h-3.5" />
                        Chargement des sièges libres…
                      </p>
                    ) : equivalentSeats.length === 0 ? (
                      <p className="text-xs text-[#92400E]">Aucun siège libre pour ce tarif.</p>
                    ) : (
                      <div className="grid grid-cols-1 gap-1.5 max-h-48 overflow-y-auto">
                        {equivalentSeats.slice(0, 12).map((siege) => {
                          const label =
                            formatSiege(siege) || `Siège ${siege.code || siege.id.slice(0, 6)}`;
                          const active = selectedSiegeId === siege.id;
                          return (
                            <button
                              key={siege.id}
                              type="button"
                              onClick={() => {
                                setSelectedSeat(label);
                                setSelectedSiegeId(siege.id);
                                setCartError(null);
                              }}
                              className={`w-full text-left px-3 py-2 rounded-md border text-xs font-bold flex items-center justify-between transition-colors ${
                                active
                                  ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                                  : 'bg-white hover:bg-[#EFF6FF] border-[#CBD5E1] text-[#0B1221]'
                              }`}
                            >
                              <span>{label}</span>
                              <span
                                className={`text-[11px] font-extrabold ${
                                  active ? 'text-[#38BDF8]' : 'text-[#009FE3]'
                                }`}
                              >
                                {active ? 'Choisi' : 'Choisir'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Total & CTA */}
                <div className="pt-3 border-t border-[#E2E8F0] space-y-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                      Sous-total
                    </span>
                    <span className="font-display text-2xl font-extrabold text-[#1E3A8A] tabular-nums">
                      {(selectedCategory.price * quantity).toLocaleString('fr-FR')}{' '}
                      <span className="text-xs font-bold text-[#64748B]">FCFA</span>
                    </span>
                  </div>

                  {queueMessage && (
                    <p className="text-xs font-semibold text-[#009FE3]">{queueMessage}</p>
                  )}
                  {cartError && <p className="text-xs font-semibold text-[#E11D2E]">{cartError}</p>}

                  <button
                    type="button"
                    disabled={
                      addingToCart ||
                      atCategoryLimit ||
                      (numbered && !selectedSiegeId) ||
                      (!numbered && maxQty <= 0)
                    }
                    onClick={() => void handleAddToCart()}
                    className="hidden xl:flex w-full h-11 px-5 rounded-md bg-[#009FE3] hover:bg-[#1E3A8A] disabled:opacity-50 text-white text-xs font-extrabold transition-colors shadow-sm items-center justify-center gap-2"
                  >
                    {addingToCart ? (
                      <Spinner className="w-4 h-4" />
                    ) : (
                      <ShoppingBag className="w-4 h-4" />
                    )}
                    <span>
                      {addingToCart
                        ? 'Vérification…'
                        : atCategoryLimit
                          ? 'Plafond atteint'
                          : 'Ajouter au panier'}
                    </span>
                  </button>
                </div>

                {addedToast && (
                  <div className="p-3 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] text-xs flex flex-col sm:flex-row sm:items-center gap-2 font-bold">
                    <CheckCircle2 className="w-4 h-4 text-[#047857] flex-shrink-0" />
                    <span className="flex-1">
                      Place ajoutée au panier. Vous pouvez en choisir une autre ou finaliser.
                    </span>
                    <Link
                      href="/panier"
                      className="shrink-0 text-[11px] uppercase underline text-[#065F46] hover:text-[#047857]"
                    >
                      Voir le panier
                    </Link>
                  </div>
                )}

                <div className="p-3 bg-[#F8FAFC] rounded-md border border-[#E2E8F0] flex items-center gap-2 text-xs text-[#475569]">
                  <ShieldCheck className="w-4 h-4 text-[#047857] flex-shrink-0" />
                  <span className="text-[11px] leading-tight">
                    {numbered
                      ? 'Le siège choisi est réservé le temps du panier. En cas de conflit, des places équivalentes sont proposées.'
                      : 'Placement libre : la quantité réserve le stock sans siège précis. Le billet reste nominatif.'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Barre fixe mobile */}
      <div className="xl:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-[#E2E8F0] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex flex-col gap-2 shadow-lg">
        {cartError ? <p className="text-xs font-semibold text-[#E11D2E]">{cartError}</p> : null}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#64748B]">
              Total sélection
            </p>
            <p className="font-display font-extrabold leading-none text-2xl text-[#1E3A8A] tabular-nums">
              {(selectedCategory.price * quantity).toLocaleString('fr-FR')}{' '}
              <span className="text-xs font-bold text-[#64748B]">FCFA</span>
            </p>
          </div>
          <button
            type="button"
            disabled={
              addingToCart ||
              atCategoryLimit ||
              (numbered && !selectedSiegeId) ||
              (!numbered && maxQty <= 0)
            }
            onClick={() => void handleAddToCart()}
            className="h-11 px-5 text-xs font-extrabold flex items-center gap-2 shrink-0 disabled:opacity-50 text-white rounded-md bg-[#009FE3] hover:bg-[#1E3A8A] shadow-sm transition-colors"
          >
            {addingToCart ? <Spinner className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
            {addingToCart
              ? 'Vérification…'
              : atCategoryLimit
                ? 'Plafond atteint'
                : 'Ajouter au panier'}
          </button>
        </div>
      </div>

      {/* File d'attente virtuelle (API réelle ensureSaleAccess) */}
      {queueModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#0B1221]/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-lg border border-[#E2E8F0] overflow-hidden max-w-md w-full shadow-2xl">
            <div className="px-6 py-4 bg-gradient-to-r from-[#0B1221] to-[#1E3A8A] text-white border-b-[3px] border-[#E11D2E] flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#38BDF8]">
                  File d&apos;attente virtuelle
                </p>
                <h2 className="font-display text-base font-extrabold mt-0.5">
                  Forte affluence en cours
                </h2>
              </div>
              <Users className="w-5 h-5 text-[#38BDF8] shrink-0" />
            </div>
            <div className="p-6 text-center space-y-4">
              <p className="text-xs text-[#475569] leading-relaxed">
                En raison d&apos;une forte affluence sur cet événement, l&apos;accès à la billetterie est régulé automatiquement.
              </p>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md">
                  <span className="text-[#64748B] block">Votre position</span>
                  <strong className="font-display text-xl font-extrabold text-[#1E3A8A] tabular-nums">
                    #{queueModal.position}
                  </strong>
                </div>
                <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md">
                  <span className="text-[#64748B] block">Attente estimée</span>
                  <strong className="font-display text-xl font-extrabold text-[#009FE3] tabular-nums">
                    ~{queueModal.estimatedMinutes} min
                  </strong>
                </div>
              </div>
              <p className="text-[11px] text-[#64748B] flex items-center justify-center gap-2">
                <Spinner className="w-3.5 h-3.5 text-[#1E3A8A]" />
                Ne quittez pas cette page, vous serez redirigé automatiquement vers le choix des billets.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Pop-up de substitution automatique en cas de conflit de stock (API réelle) */}
      {substitutionOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="substitution-title"
          className="fixed inset-0 z-50 bg-[#0B1221]/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-lg border border-[#E2E8F0] overflow-hidden max-w-md w-full shadow-2xl">
            <div className="px-5 py-4 bg-[#0B1221] text-white border-b-2 border-[#E11D2E]">
              <h2 id="substitution-title" className="font-display text-base font-extrabold">
                Places équivalentes proposées
              </h2>
            </div>
            <div className="p-5 sm:p-6 space-y-4">
              <p className="text-xs text-[#475569] leading-relaxed">
                La place ou zone sélectionnée vient d&apos;être réservée par un autre acheteur. Voici les meilleures places équivalentes disponibles pour {event.venueName} :
              </p>
              {substitutionLoading && (!substitutionModal || substitutionModal.length === 0) && (
                <p className="text-xs font-semibold text-[#1E3A8A] inline-flex items-center gap-2">
                  <Spinner className="w-3.5 h-3.5" />
                  Recherche des meilleures places équivalentes…
                </p>
              )}
              {substitutionModal && substitutionModal.length > 0 ? (
                <div className="space-y-2">
                  {substitutionModal.map((alt) => {
                    const label = formatSiege(alt) || `Siège ${alt.code || alt.id.slice(0, 6)}`;
                    return (
                      <button
                        key={alt.id}
                        type="button"
                        disabled={addingToCart}
                        onClick={() => {
                          void handleAddToCart(alt);
                        }}
                        className="w-full p-3 rounded-md border border-[#E2E8F0] hover:border-[#009FE3] hover:bg-[#EFF6FF] flex items-center justify-between gap-3 text-xs font-bold text-[#0B1221] transition-colors disabled:opacity-60"
                      >
                        <span className="text-left">{label}</span>
                        <span className="text-[#009FE3] shrink-0 tabular-nums">
                          {selectedCategory.price.toLocaleString('fr-FR')} FCFA
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : substitutionCategories && substitutionCategories.length > 0 ? (
                <div className="space-y-2">
                  {substitutionCategories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        closeSubstitution();
                        handleSelectCategory(cat);
                        const room = maxAllowedForCategory(cat);
                        if (cat.occupation !== 'NUMEROTE' && room > 0) {
                          setQuantity(Math.min(room, Math.max(1, cat.availableSeats || room)));
                        }
                      }}
                      className="w-full p-3 rounded-md border border-[#E2E8F0] hover:border-[#009FE3] hover:bg-[#EFF6FF] flex items-center justify-between text-xs font-bold text-[#0B1221] transition-colors"
                    >
                      <span className="text-left">
                        <span className="block text-[#1E3A8A]">
                          {cat.zoneLabel ? `${cat.zoneLabel} — ${cat.name}` : cat.name}
                        </span>
                        <span className="text-[11px] font-semibold text-[#64748B]">
                          {cat.price.toLocaleString('fr-FR')} FCFA ·{' '}
                          {formatRemainingBracket(cat.availableSeats)}
                        </span>
                      </span>
                      <span className="text-[#009FE3]">Choisir →</span>
                    </button>
                  ))}
                </div>
              ) : !substitutionLoading ? (
                <div className="space-y-2">
                  <p className="text-xs text-[#475569]">
                    Aucune place équivalente n&apos;est libre dans cette zone. Choisissez une autre catégorie dans la liste, ou revenez au catalogue.
                  </p>
                  <Link
                    href="/catalogue"
                    className="inline-flex h-9 items-center rounded-md bg-[#009FE3] hover:bg-[#1E3A8A] px-3.5 text-xs font-bold text-white transition-colors"
                  >
                    Retour au catalogue
                  </Link>
                </div>
              ) : null}
              <button
                type="button"
                onClick={closeSubstitution}
                className="w-full py-2.5 rounded-md border border-[#CBD5E1] text-xs font-bold text-[#475569] hover:border-[#1E3A8A] hover:text-[#1E3A8A] transition-colors"
              >
                Choisir manuellement sur le plan
              </button>
            </div>
          </div>
        </div>
      )}

      {!isPreview && <ClientFooter />}
    </div>
  );
}
