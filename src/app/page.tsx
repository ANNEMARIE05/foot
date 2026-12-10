'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import ClientNavbar from '@/components/layout/ClientNavbar';
import ClientFooter from '@/components/layout/ClientFooter';
import { useCatalog } from '@/context/CatalogContext';
import { useApp } from '@/context/AppContext';
import { reserveHref } from '@/lib/eventRef';
import { formatEventDateTime, getDefaultEventImage } from '@/lib/eventDisplay';
import { isMatchEvent } from '@/lib/eventKind';
import { getEventTeams } from '@/lib/teamFlags';
import { trackHeroClick, trackHeroCtaClick, trackHeroImpression } from '@/lib/catalogApi';
import { EventListingCard } from '@/components/ui/EventListingCard';
import { PaginationControls } from '@/components/ui/PaginationControls';
import { EventMatchTeams } from '@/components/ui/TeamFlag';
import { HeroBannerSkeleton, ProgrammeSkeleton } from '@/components/ui/Skeleton';
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Flame,
  MapPin,
  Search,
  Users,
} from 'lucide-react';

type ProgrammeFilter = 'all' | 'match' | 'concert' | 'culture';

const PAGE_SIZE = 6;

const FILTER_TABS: { id: ProgrammeFilter; label: string }[] = [
  { id: 'all', label: 'Tous' },
  { id: 'match', label: 'Matchs & Sport' },
  { id: 'concert', label: 'Concerts & Festivals' },
  { id: 'culture', label: 'Spectacles & Forums' },
];

export default function HomePage() {
  const { events, phareEvents, heroFallback, venues, ready, error } = useCatalog();
  const { user, authReady } = useApp();
  const bookingAuth = { authReady, isLoggedIn: user.isLoggedIn };

  // Rotation entre match phare et événement culturel phare (uniquement depuis l'API)
  const slides = useMemo(() => {
    const base = phareEvents.length > 0 ? phareEvents : events.slice(0, 3);
    return base.slice(0, 3);
  }, [phareEvents, events]);

  const [slideIdx, setSlideIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [filter, setFilter] = useState<ProgrammeFilter>('all');
  const [page, setPage] = useState(0);

  useEffect(() => {
    setSlideIdx(0);
  }, [slides.length]);

  useEffect(() => {
    if (slides.length <= 1 || heroPaused) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [slides.length, heroPaused]);

  const activeSlide = slides[slideIdx % Math.max(1, slides.length)] || events[0];
  const activePhareId = activeSlide?.phareId;

  useEffect(() => {
    if (activePhareId) {
      void trackHeroImpression(activePhareId);
    }
  }, [activePhareId]);

  const filteredEvents = useMemo(() => {
    return events.filter((evt) => {
      if (filter === 'all') return true;
      if (filter === 'match') return isMatchEvent(evt);
      if (filter === 'concert') {
        return (
          evt.category === 'concert' ||
          evt.apiCategorie === 'CONCERT' ||
          evt.apiCategorie === 'FESTIVAL'
        );
      }
      return (
        evt.category === 'theatre' ||
        evt.category === 'culture' ||
        evt.apiCategorie === 'SPECTACLE' ||
        evt.apiCategorie === 'CONFERENCE'
      );
    });
  }, [events, filter]);

  const totalPages = Math.max(1, Math.ceil(filteredEvents.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const visibleEvents = filteredEvents.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const handleFilterChange = (next: ProgrammeFilter) => {
    setFilter(next);
    setPage(0);
  };

  // Enceintes réelles issues de l'API / catalogue (zéro donnée fictive)
  const displayVenues = useMemo(() => {
    if (venues.length > 0) {
      return venues.slice(0, 4).map((v) => ({
        id: v.id,
        name: v.name,
        city: v.city || '',
        capacity: v.capacity ? `${v.capacity.toLocaleString('fr-FR')} places` : '',
        note: v.address || v.city || 'Enceinte officielle NGTICKET',
      }));
    }
    const seen = new Map<string, { id: string; name: string; city: string; capacity: string; note: string }>();
    for (const evt of events) {
      const name = evt.venueName?.trim();
      if (!name || seen.has(name)) continue;
      seen.set(name, {
        id: evt.venueId || name,
        name,
        city: evt.city || '',
        capacity: evt.totalSeats > 0 ? `${evt.totalSeats.toLocaleString('fr-FR')} places` : '',
        note: evt.competition || evt.categoryLabel || 'Enceinte officielle NGTICKET',
      });
      if (seen.size >= 4) break;
    }
    return Array.from(seen.values());
  }, [venues, events]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9] text-[#0B1221]">
      <ClientNavbar />

      <main className="flex-1">
        {/* Bandeau principal (Hero) Événements phares en rotation automatique */}
        {!ready ? (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-6">
            <HeroBannerSkeleton />
          </section>
        ) : activeSlide ? (
          <section
            className="text-white"
            onMouseEnter={() => setHeroPaused(true)}
            onMouseLeave={() => setHeroPaused(false)}
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-5 sm:pt-4 sm:pb-6">
              <div className="hero-border rounded-md shadow-md">
                <div className="grid grid-cols-1 lg:grid-cols-12 lg:h-[460px] bg-[#0F1B35] rounded-[4px] overflow-hidden">
                  {/* Visuel dominant */}
                  <div
                    className="lg:col-span-7 relative h-[260px] sm:h-[300px] lg:h-full bg-[#0B1221] overflow-hidden"
                    onClick={() => {
                      if (activeSlide.phareId) void trackHeroClick(activeSlide.phareId);
                    }}
                  >
                    <img
                      src={activeSlide.bannerImage || activeSlide.image || getDefaultEventImage(activeSlide)}
                      alt={activeSlide.title}
                      onError={(e) => {
                        const fallback = getDefaultEventImage(activeSlide);
                        if (!e.currentTarget.src.endsWith(fallback)) {
                          e.currentTarget.src = fallback;
                        }
                      }}
                      className="absolute inset-0 w-full h-full object-cover object-[center_72%]"
                    />
                    <div
                      className="absolute inset-0 bg-gradient-to-t from-[#0B1221]/85 via-[#0B1221]/20 to-transparent"
                      aria-hidden="true"
                    />

                    {/* Badge Événement phare */}
                    <div className="absolute top-4 left-4 flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#E11D2E] text-white text-[11px] font-extrabold uppercase tracking-wider shadow-md">
                        <Flame className="w-3.5 h-3.5" />
                        Événement phare
                      </span>
                      <span className="px-2.5 py-1 rounded-md bg-[#1E3A8A]/90 border border-white/20 text-[#38BDF8] text-[10px] font-bold uppercase tracking-wider">
                        {isMatchEvent(activeSlide) ? 'Match phare' : 'Événement culturel phare'}
                      </span>
                    </div>

                    {isMatchEvent(activeSlide) && getEventTeams(activeSlide).isMatch && (
                      <div className="absolute inset-x-0 bottom-0 px-5 py-4 border-t border-white/15 bg-[#0B1221]/75 backdrop-blur-sm">
                        <EventMatchTeams event={activeSlide} variant="dark" size="md" />
                      </div>
                    )}
                  </div>

                  {/* Colonne éditoriale */}
                  <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-4 border-t lg:border-t-0 lg:border-l border-white/10">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.12em]">
                        <span className="text-[#38BDF8]">
                          {activeSlide.competition ||
                            activeSlide.categoryLabel ||
                            'Programmation officielle'}
                        </span>
                        <span className="tabular-nums text-white/80">
                          0{(slideIdx % slides.length) + 1} / 0{slides.length}
                        </span>
                      </div>

                      <h1 className="font-display text-[26px] sm:text-[32px] lg:text-[36px] font-extrabold tracking-tight text-white leading-[1.12]">
                        {activeSlide.title}
                      </h1>

                      {activeSlide.subtitle && (
                        <p className="text-sm text-slate-200 leading-relaxed">
                          {activeSlide.subtitle}
                        </p>
                      )}

                      <div className="pt-3 space-y-2 border-t border-white/10 text-xs text-slate-200">
                        <div className="flex items-center gap-2.5">
                          <Calendar className="w-4 h-4 text-[#38BDF8] shrink-0" />
                          <span className="tabular-nums font-semibold">
                            {formatEventDateTime(activeSlide.date, activeSlide.time)}
                            {activeSlide.doorsOpenTime
                              ? ` · Portes ${activeSlide.doorsOpenTime}`
                              : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <MapPin className="w-4 h-4 text-[#F43F5E] shrink-0" />
                          <span className="font-medium">
                            {activeSlide.venueName}
                            {activeSlide.city ? ` · ${activeSlide.city}` : ''}
                          </span>
                        </div>
                        {activeSlide.highlight?.reinforced?.virtualQueue && (
                          <div className="flex items-center gap-2.5 text-[#FDE047] font-semibold pt-0.5">
                            <Users className="w-4 h-4 shrink-0" />
                            <span>Très forte demande · File d&apos;attente virtuelle activée</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-3 pt-3 border-t border-white/10">
                      <div className="flex items-end justify-between gap-4">
                        <div>
                          {activeSlide.priceStartingFrom > 0 ? (
                            <>
                              <span className="block text-[10px] font-bold uppercase tracking-wider text-[#38BDF8]">
                                À partir de
                              </span>
                              <span className="font-display text-2xl font-extrabold text-white tabular-nums">
                                {activeSlide.priceStartingFrom.toLocaleString('fr-FR')}{' '}
                                <span className="text-xs font-semibold text-slate-300">FCFA</span>
                              </span>
                            </>
                          ) : (
                            <span className="text-xs font-semibold text-slate-300">
                              Tarifs disponibles sur la fiche
                            </span>
                          )}
                        </div>
                        {slides.length > 1 && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setSlideIdx((i) => (i - 1 + slides.length) % slides.length)
                              }
                              className="w-9 h-9 rounded-md border border-white/20 bg-white/10 hover:bg-[#009FE3] hover:border-[#009FE3] text-white flex items-center justify-center transition-colors"
                              aria-label="Événement phare précédent"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setSlideIdx((i) => (i + 1) % slides.length)}
                              className="w-9 h-9 rounded-md border border-white/20 bg-white/10 hover:bg-[#009FE3] hover:border-[#009FE3] text-white flex items-center justify-center transition-colors"
                              aria-label="Événement phare suivant"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col xs:flex-row gap-2.5">
                        <Link
                          href={reserveHref(activeSlide.id, bookingAuth)}
                          onClick={() => {
                            if (activeSlide.phareId) void trackHeroCtaClick(activeSlide.phareId);
                          }}
                          className="flex-1 h-10 px-5 rounded-md bg-[#009FE3] hover:bg-[#0284C7] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-colors shadow-md"
                        >
                          Acheter maintenant
                          <ArrowRight className="w-4 h-4" />
                        </Link>
                        <Link
                          href="/catalogue"
                          className="h-10 px-4 rounded-md border border-white/25 bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center justify-center transition-colors"
                        >
                          Tout le catalogue
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        ) : heroFallback ? (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-6">
            <div className="rounded-md overflow-hidden bg-[#0F1B35] border border-white/10 shadow-md text-white p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#38BDF8]">
                  Billetterie officielle NGTICKET
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                  {heroFallback.heroTitre || heroFallback.titre || 'Billetterie officielle sport & culture'}
                </h1>
                {heroFallback.heroAccroche && (
                  <p className="text-sm text-slate-200 max-w-xl">{heroFallback.heroAccroche}</p>
                )}
              </div>
              <Link
                href={heroFallback.heroCtaUrl || '/catalogue'}
                className="h-10 px-5 rounded-md bg-[#009FE3] hover:bg-[#0284C7] text-white text-xs font-extrabold inline-flex items-center gap-2 shrink-0 transition-colors"
              >
                {heroFallback.heroCtaLabel || 'Voir le catalogue'}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </section>
        ) : null}

        {/* Bande parcours d'achat lumineuse */}
        <section className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#E2E8F0]">
              <div className="py-5 md:pr-8 flex items-start gap-3.5">
                <span className="w-8 h-8 rounded-md bg-[#1E3A8A] text-white text-xs font-extrabold tabular-nums flex items-center justify-center shrink-0">
                  01
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-[#1E3A8A]">
                    Plan interactif 2D, Vue 3D &amp; Rangées
                  </h2>
                  <p className="text-xs text-[#475569] mt-0.5 leading-relaxed">
                    Visualisez la tribune en 2D ou 3D et sélectionnez vos sièges sur plusieurs rangées en temps réel.
                  </p>
                </div>
              </div>

              <div className="py-5 md:px-8 flex items-start gap-3.5">
                <span className="w-8 h-8 rounded-md bg-[#009FE3] text-white text-xs font-extrabold tabular-nums flex items-center justify-center shrink-0">
                  02
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-[#1E3A8A]">
                    Paiement 100 % sécurisé
                  </h2>
                  <p className="text-xs text-[#475569] mt-0.5 leading-relaxed">
                    Orange Money, MTN MoMo, Visa ou Mastercard certifié PCI DSS et 3-D Secure.
                  </p>
                </div>
              </div>

              <div className="py-5 md:pl-8 flex items-start gap-3.5">
                <span className="w-8 h-8 rounded-md bg-[#E11D2E] text-white text-xs font-extrabold tabular-nums flex items-center justify-center shrink-0">
                  03
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-[#1E3A8A]">
                    Billet QR signé &amp; transfert gratuit
                  </h2>
                  <p className="text-xs text-[#475569] mt-0.5 leading-relaxed">
                    QR code vérifiable hors ligne, livraison e-mail PDF A4 + SMS et transfert nominatif gratuit.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Matchs / Événements à venir */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#009FE3]">
                Billetterie officielle
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1E3A8A] mt-1">
                Matchs &amp; Événements à venir
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="seg" role="group" aria-label="Filtrer par discipline">
                {FILTER_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={filter === tab.id}
                    onClick={() => handleFilterChange(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <Link
                href="/catalogue"
                className="h-9 px-3.5 rounded-md border border-[#CBD5E1] bg-white hover:border-[#009FE3] hover:text-[#009FE3] text-xs font-bold text-[#1E3A8A] inline-flex items-center gap-1.5 transition-colors"
              >
                <Search className="w-3.5 h-3.5 text-[#009FE3]" />
                Recherche avancée
              </Link>
            </div>
          </div>

          {error && (
            <div className="p-4 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#E11D2E]">
              {error}
            </div>
          )}

          {!ready ? (
            <ProgrammeSkeleton />
          ) : visibleEvents.length > 0 ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {visibleEvents.map((evt) => (
                  <EventListingCard
                    key={evt.id}
                    event={evt}
                    href={reserveHref(evt.id, bookingAuth)}
                    tone="accueil"
                  />
                ))}
              </div>

              <PaginationControls
                pageIndex={safePage}
                totalPages={totalPages}
                onPageChange={setPage}
                ariaLabel="Pagination du programme"
              />
            </>
          ) : (
            <div className="bg-white border border-[#E2E8F0] rounded-lg p-10 text-center space-y-2">
              <p className="font-display text-base font-extrabold text-[#1E3A8A]">
                Aucun événement disponible pour cette catégorie
              </p>
              <p className="text-xs text-[#64748B]">
                Consultez l&apos;ensemble du catalogue ou changez de filtre.
              </p>
            </div>
          )}
        </section>

        {/* Enceintes & salles partenaires (données réelles API) */}
        {displayVenues.length > 0 && (
          <section className="bg-white border-t border-[#E2E8F0]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-6">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#009FE3]">
                    Stades &amp; salles partenaires
                  </p>
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#1E3A8A] mt-1">
                    Explorer par enceinte
                  </h2>
                </div>
                <Link
                  href="/infos"
                  className="text-xs font-bold text-[#009FE3] hover:text-[#1E3A8A] inline-flex items-center gap-1"
                >
                  Plans &amp; accès
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {displayVenues.map((venue) => (
                  <Link
                    key={venue.id}
                    href={
                      venue.city
                        ? `/catalogue?ville=${encodeURIComponent(venue.city)}`
                        : `/catalogue?q=${encodeURIComponent(venue.name)}`
                    }
                    className="group p-5 bg-[#F8FAFC] hover:bg-white border border-[#E2E8F0] hover:border-[#009FE3] rounded-lg flex flex-col justify-between gap-3 transition-all shadow-sm hover:shadow-card-hover"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                        <span className="uppercase tracking-wider text-[#E11D2E]">
                          {venue.city || 'Cameroun'}
                        </span>
                        {venue.capacity && (
                          <span className="tabular-nums text-[#64748B]">{venue.capacity}</span>
                        )}
                      </div>
                      <h3 className="font-display text-base font-extrabold text-[#1E3A8A] mt-1.5 group-hover:text-[#009FE3] transition-colors">
                        {venue.name}
                      </h3>
                      <p className="text-xs text-[#475569] mt-1 leading-relaxed">{venue.note}</p>
                    </div>
                    <span className="text-xs font-bold text-[#009FE3] group-hover:text-[#1E3A8A] inline-flex items-center gap-1">
                      Voir les événements
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>

      <ClientFooter />
    </div>
  );
}
