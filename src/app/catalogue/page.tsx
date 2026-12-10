'use client';

import React, { useEffect, useMemo, useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import ClientNavbar from '@/components/layout/ClientNavbar';
import ClientFooter from '@/components/layout/ClientFooter';
import { PageHeroBand } from '@/components/layout/PageHeroBand';
import InteractiveVenueExplorer from '@/components/stadium/InteractiveVenueExplorer';
import { useCatalog } from '@/context/CatalogContext';
import { useApp } from '@/context/AppContext';
import { reserveHref } from '@/lib/eventRef';
import { isMatchEvent } from '@/lib/eventKind';
import { EventListingCard } from '@/components/ui/EventListingCard';
import { PaginationControls } from '@/components/ui/PaginationControls';
import { ProgrammeSkeleton } from '@/components/ui/Skeleton';
import type { Event } from '@/types';
import {
  ArrowRight,
  Box,
  Map as MapIcon,
  Music2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trophy,
  X,
} from 'lucide-react';

const PRICE_FLOOR = 0;
const PRICE_CEIL = 60000;
const CATALOGUE_PAGE_SIZE = 6;

const CATEGORY_TABS = [
  { id: 'all', label: 'Tous' },
  { id: 'football', label: 'Football' },
  { id: 'match', label: 'Matchs' },
  { id: 'basketball', label: 'Basketball' },
  { id: 'concert', label: 'Concerts' },
  { id: 'festival', label: 'Festivals' },
  { id: 'theatre', label: 'Spectacles' },
  { id: 'culture', label: 'Conférences' },
] as const;

interface AppliedFilters {
  dateFrom: string;
  dateTo: string;
  city: string;
  venue: string;
  priceMin: number;
  priceMax: number;
}

const DEFAULT_FILTERS: AppliedFilters = {
  dateFrom: '',
  dateTo: '',
  city: 'all',
  venue: 'all',
  priceMin: PRICE_FLOOR,
  priceMax: PRICE_CEIL,
};

export default function CataloguePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center text-sm text-[#64748B]">
          Chargement du catalogue…
        </div>
      }
    >
      <CatalogueContent />
    </Suspense>
  );
}

function CatalogueContent() {
  const searchParams = useSearchParams();
  const { events, ready } = useCatalog();
  const { user, authReady } = useApp();
  const bookingAuth = { authReady, isLoggedIn: user.isLoggedIn };

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'date' | 'price_asc' | 'popularity'>('date');
  const [showAdvanced, setShowAdvanced] = useState(true);
  const [listPage, setListPage] = useState(0);

  // Aperçu interactif Plan 2D / Vue 3D directement depuis le catalogue
  const [previewEvent, setPreviewEvent] = useState<Event | null>(null);
  const [previewCatId, setPreviewCatId] = useState<string>('');
  const [previewDefaultView, setPreviewDefaultView] = useState<'2d' | '3d'>('2d');

  // Filtres brouillons avant clic sur « Appliquer les filtres »
  const [draft, setDraft] = useState<AppliedFilters>(DEFAULT_FILTERS);
  const [applied, setApplied] = useState<AppliedFilters>(DEFAULT_FILTERS);

  useEffect(() => {
    const q = searchParams.get('q') || '';
    const cat = searchParams.get('cat') || '';
    const type = searchParams.get('type') || '';
    const ville = searchParams.get('ville') || 'all';
    if (q) setSearch(q);
    if (type === 'MATCH') {
      setSelectedCategory('match');
    } else if (cat && CATEGORY_TABS.some((t) => t.id === cat)) {
      setSelectedCategory(cat);
    }
    if (ville && ville !== 'all') {
      setDraft((prev) => ({ ...prev, city: ville }));
      setApplied((prev) => ({ ...prev, city: ville }));
    }
  }, [searchParams]);

  const cities = useMemo(
    () => Array.from(new Set(events.map((e) => e.city).filter(Boolean))).sort(),
    [events]
  );

  const venues = useMemo(
    () => Array.from(new Set(events.map((e) => e.venueName).filter(Boolean))).sort(),
    [events]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = events.filter((evt) => {
      if (q) {
        const hay = [
          evt.title,
          evt.subtitle,
          evt.venueName,
          evt.city,
          evt.competition,
          evt.categoryLabel,
          evt.teamHome?.name,
          evt.teamAway?.name,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (selectedCategory !== 'all') {
        if (selectedCategory === 'match') {
          if (!isMatchEvent(evt)) return false;
        } else if (selectedCategory === 'festival') {
          if (evt.apiCategorie !== 'FESTIVAL') return false;
        } else if (selectedCategory === 'concert') {
          if (evt.category !== 'concert' || evt.apiCategorie === 'FESTIVAL') return false;
        } else if (evt.category !== selectedCategory) {
          return false;
        }
      }

      if (applied.dateFrom && evt.date < applied.dateFrom) return false;
      if (applied.dateTo && evt.date > applied.dateTo) return false;
      if (applied.city !== 'all' && evt.city !== applied.city) return false;
      if (applied.venue !== 'all' && evt.venueName !== applied.venue) return false;
      if (evt.priceStartingFrom < applied.priceMin) return false;
      if (evt.priceStartingFrom > applied.priceMax) return false;

      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price_asc') return a.priceStartingFrom - b.priceStartingFrom;
      if (sortBy === 'popularity') {
        const ra = a.totalSeats > 0 ? a.soldSeats / a.totalSeats : 0;
        const rb = b.totalSeats > 0 ? b.soldSeats / b.totalSeats : 0;
        return rb - ra;
      }
      return a.date.localeCompare(b.date);
    });
  }, [events, search, selectedCategory, applied, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / CATALOGUE_PAGE_SIZE));
  const safePage = Math.min(listPage, totalPages - 1);
  const pageItems = filtered.slice(
    safePage * CATALOGUE_PAGE_SIZE,
    (safePage + 1) * CATALOGUE_PAGE_SIZE
  );

  const hasActiveFilters =
    search.trim() !== '' ||
    selectedCategory !== 'all' ||
    applied.dateFrom !== '' ||
    applied.dateTo !== '' ||
    applied.city !== 'all' ||
    applied.venue !== 'all' ||
    applied.priceMin > PRICE_FLOOR ||
    applied.priceMax < PRICE_CEIL;

  const applyDraftFilters = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setApplied({
      ...draft,
      priceMin: Math.max(0, Number.isFinite(draft.priceMin) ? draft.priceMin : 0),
      priceMax: Math.max(0, Number.isFinite(draft.priceMax) ? draft.priceMax : PRICE_CEIL),
    });
    setListPage(0);
  };

  const resetFilters = () => {
    setSearch('');
    setSelectedCategory('all');
    setDraft(DEFAULT_FILTERS);
    setApplied(DEFAULT_FILTERS);
    setSortBy('date');
    setListPage(0);
  };

  const openPlanPreview = (evt: Event, initialView: '2d' | '3d' = '2d') => {
    setPreviewEvent(evt);
    setPreviewCatId(evt.pricingCategories[0]?.id || '');
    setPreviewDefaultView(initialView);
  };

  const featuredInteractiveEvent = useMemo(
    () =>
      filtered.find((e) => e.status === 'on_sale' && (isMatchEvent(e) || e.pricingCategories.some((c) => c.occupation === 'NUMEROTE'))) ||
      events[0],
    [filtered, events]
  );

  const matchCount = filtered.filter((e) => isMatchEvent(e)).length;
  const showCount = filtered.length - matchCount;

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9] text-[#0B1221]">
      <ClientNavbar />

      <PageHeroBand
        kicker="Programmation officielle"
        title="Catalogue des matchs & événements"
        description="Recherche temps réel sport & culture. Explorez les plans interactifs 2D et la vue 3D des stades et salles directement depuis le catalogue."
        aside={
          <div className="grid grid-cols-2 gap-2.5">
            <div className="min-w-[132px] rounded-md border border-white/15 bg-white/[0.07] px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]">
              <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#7DD3FC]">
                <Trophy className="w-3.5 h-3.5" />
                Matchs
              </span>
              <span className="mt-1.5 block font-display text-3xl font-extrabold leading-none text-white tabular-nums">
                {matchCount}
              </span>
              <span className="mt-2.5 block h-0.5 w-8 rounded-full bg-[#009FE3]" />
            </div>
            <div className="min-w-[132px] rounded-md border border-white/15 bg-white/[0.07] px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]">
              <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#FDA4AF]">
                <Music2 className="w-3.5 h-3.5" />
                Culture &amp; Live
              </span>
              <span className="mt-1.5 block font-display text-3xl font-extrabold leading-none text-white tabular-nums">
                {showCount}
              </span>
              <span className="mt-2.5 block h-0.5 w-8 rounded-full bg-[#E11D2E]" />
            </div>
          </div>
        }
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
        {/* Bandeau d'accès rapide au Plan interactif 2D & Vue 3D directement depuis le catalogue */}
        {featuredInteractiveEvent && (
          <section className="bg-white border border-[#E2E8F0] rounded-lg p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
            <div className="flex items-start gap-3.5">
              <span className="w-10 h-10 rounded-md bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] flex items-center justify-center shrink-0">
                <Box className="w-5 h-5 text-[#009FE3]" />
              </span>
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#009FE3]">
                  Plan interactif 2D &amp; Vue 3D disponibles
                </p>
                <p className="text-sm font-bold text-[#1E3A8A]">
                  Visualisez les tribunes et salles en 2D ou en 3D interactif avant de choisir vos rangées et sièges.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openPlanPreview(featuredInteractiveEvent, '2d')}
                className="h-9 px-3.5 rounded-md border border-[#1E3A8A] bg-white hover:bg-[#EFF6FF] text-[#1E3A8A] text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <MapIcon className="w-3.5 h-3.5 text-[#009FE3]" />
                Ouvrir le plan 2D
              </button>
              <button
                type="button"
                onClick={() => openPlanPreview(featuredInteractiveEvent, '3d')}
                className="h-9 px-4 rounded-md bg-[#009FE3] hover:bg-[#1E3A8A] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors shadow-sm"
              >
                <Box className="w-3.5 h-3.5" />
                Explorer la vue 3D
              </button>
            </div>
          </section>
        )}

        {/* Console de recherche & filtres */}
        <section className="bg-white border border-[#E2E8F0] rounded-lg shadow-sm overflow-hidden" aria-label="Filtres du catalogue">
          <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center gap-3.5">
            {/* Recherche temps réel unifiée */}
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[#009FE3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setListPage(0);
                }}
                placeholder="Rechercher un match, une équipe, un artiste, une salle ou une ville…"
                className="w-full h-10 pl-10 pr-4 bg-[#F8FAFC] border border-[#CBD5E1] focus:border-[#009FE3] focus:bg-white rounded-md text-sm text-[#0B1221] placeholder:text-[#94A3B8] outline-none transition-colors"
              />
            </div>

            {/* Tri + Panneau de filtres */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'date' | 'price_asc' | 'popularity')}
                aria-label="Trier les résultats"
                className="h-10 px-3 bg-white border border-[#CBD5E1] focus:border-[#009FE3] rounded-md text-xs font-bold text-[#1E3A8A] outline-none"
              >
                <option value="date">Tri : Date</option>
                <option value="price_asc">Tri : Prix croissant</option>
                <option value="popularity">Tri : Popularité</option>
              </select>

              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className={`h-10 px-3.5 rounded-md border text-xs font-bold inline-flex items-center gap-2 transition-colors ${
                  showAdvanced
                    ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white'
                    : 'border-[#CBD5E1] bg-white text-[#1E3A8A] hover:border-[#009FE3]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Filtres
              </button>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="h-10 px-3 rounded-md border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-xs font-bold text-[#E11D2E] inline-flex items-center gap-1.5 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Réinitialiser
                </button>
              )}
            </div>
          </div>

          {/* Barre de catégories (TOUS / FOOTBALL / MATCHS / ...) */}
          <div className="px-4 sm:px-5 pb-4 overflow-x-auto">
            <div className="seg inline-flex" role="group" aria-label="Catégories">
              {CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={selectedCategory === tab.id}
                  onClick={() => {
                    setSelectedCategory(tab.id);
                    setListPage(0);
                  }}
                >
                  {tab.label.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {/* Panneau de filtres avancés : Dates (Du / Au), Ville, Lieu, Prix (Min / Max FCFA) */}
          {showAdvanced && (
            <form
              onSubmit={applyDraftFilters}
              className="px-4 sm:px-5 py-4 bg-[#F8FAFC] border-t border-[#E2E8F0] space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3.5">
                <div>
                  <label htmlFor="flt-date-from" className="block text-[11px] font-bold uppercase tracking-wider text-[#475569] mb-1.5">
                    Du
                  </label>
                  <input
                    id="flt-date-from"
                    type="date"
                    value={draft.dateFrom}
                    onChange={(e) => setDraft((prev) => ({ ...prev, dateFrom: e.target.value }))}
                    className="w-full h-9 px-2.5 bg-white border border-[#CBD5E1] rounded-md text-xs font-medium text-[#0B1221] outline-none focus:border-[#009FE3] tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="flt-date-to" className="block text-[11px] font-bold uppercase tracking-wider text-[#475569] mb-1.5">
                    Au
                  </label>
                  <input
                    id="flt-date-to"
                    type="date"
                    value={draft.dateTo}
                    onChange={(e) => setDraft((prev) => ({ ...prev, dateTo: e.target.value }))}
                    className="w-full h-9 px-2.5 bg-white border border-[#CBD5E1] rounded-md text-xs font-medium text-[#0B1221] outline-none focus:border-[#009FE3] tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="flt-city" className="block text-[11px] font-bold uppercase tracking-wider text-[#475569] mb-1.5">
                    Ville
                  </label>
                  <select
                    id="flt-city"
                    value={draft.city}
                    onChange={(e) => setDraft((prev) => ({ ...prev, city: e.target.value }))}
                    className="w-full h-9 px-2.5 bg-white border border-[#CBD5E1] rounded-md text-xs font-medium text-[#0B1221] outline-none focus:border-[#009FE3]"
                  >
                    <option value="all">Toutes les villes</option>
                    {cities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="flt-venue" className="block text-[11px] font-bold uppercase tracking-wider text-[#475569] mb-1.5">
                    Lieu / Enceinte
                  </label>
                  <select
                    id="flt-venue"
                    value={draft.venue}
                    onChange={(e) => setDraft((prev) => ({ ...prev, venue: e.target.value }))}
                    className="w-full h-9 px-2.5 bg-white border border-[#CBD5E1] rounded-md text-xs font-medium text-[#0B1221] outline-none focus:border-[#009FE3]"
                  >
                    <option value="all">Tous les lieux</option>
                    {venues.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="flt-min" className="block text-[11px] font-bold uppercase tracking-wider text-[#475569] mb-1.5">
                    Prix min (FCFA)
                  </label>
                  <input
                    id="flt-min"
                    type="number"
                    min={0}
                    step={500}
                    value={draft.priceMin}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, priceMin: Number(e.target.value) || 0 }))
                    }
                    className="w-full h-9 px-2.5 bg-white border border-[#CBD5E1] rounded-md text-xs font-medium text-[#0B1221] outline-none focus:border-[#009FE3] tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="flt-max" className="block text-[11px] font-bold uppercase tracking-wider text-[#475569] mb-1.5">
                    Prix max (FCFA)
                  </label>
                  <input
                    id="flt-max"
                    type="number"
                    min={0}
                    step={500}
                    value={draft.priceMax}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        priceMax: Number(e.target.value) || PRICE_CEIL,
                      }))
                    }
                    className="w-full h-9 px-2.5 bg-white border border-[#CBD5E1] rounded-md text-xs font-medium text-[#0B1221] outline-none focus:border-[#009FE3] tabular-nums"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs font-bold text-[#475569] hover:text-[#E11D2E] underline underline-offset-2 px-2 py-1"
                >
                  Réinitialiser
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-md bg-[#009FE3] hover:bg-[#1E3A8A] text-white text-xs font-bold transition-colors shadow-sm"
                >
                  Appliquer les filtres
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Compteur total de résultats en temps réel */}
        <div className="flex items-center justify-between text-xs text-[#64748B]">
          <p className="tabular-nums">
            <span className="font-extrabold text-[#1E3A8A]">{filtered.length}</span> résultat
            {filtered.length > 1 ? 's' : ''} trouvé{filtered.length > 1 ? 's' : ''} (sport &amp; culture)
          </p>
        </div>

        {!ready ? (
          <ProgrammeSkeleton />
        ) : pageItems.length > 0 ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {pageItems.map((evt) => (
                <EventListingCard
                  key={evt.id}
                  event={evt}
                  href={reserveHref(evt.id, bookingAuth)}
                  tone="catalogue"
                  onPreviewPlan={(item) => openPlanPreview(item, '2d')}
                />
              ))}
            </div>

            <PaginationControls
              pageIndex={safePage}
              totalPages={totalPages}
              onPageChange={setListPage}
              ariaLabel="Pagination du catalogue"
            />
          </>
        ) : (
          <div className="bg-white border border-[#E2E8F0] rounded-lg p-12 text-center space-y-3">
            <p className="font-display text-lg font-extrabold text-[#1E3A8A]">
              Aucun événement ne correspond à vos critères
            </p>
            <p className="text-sm text-[#64748B] max-w-md mx-auto">
              Modifiez votre plage de dates, votre fourchette de prix ou cliquez sur « Réinitialiser » pour afficher tout le catalogue.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-2 h-10 px-5 rounded-md bg-[#009FE3] hover:bg-[#1E3A8A] text-white text-xs font-bold transition-colors"
            >
              Réinitialiser les filtres
            </button>
          </div>
        )}
      </main>

      {/* Modale Aperçu interactif Plan 2D & Vue 3D directement dans le Catalogue */}
      {previewEvent && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1221]/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={`Plan interactif 2D et 3D — ${previewEvent.title}`}
        >
          <div className="bg-white border border-[#E2E8F0] rounded-lg max-w-4xl w-full overflow-hidden shadow-2xl my-auto">
            <div className="px-5 py-4 bg-white border-b border-[#E2E8F0] flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#009FE3]">
                  Aperçu interactif 2D &amp; 3D · {previewEvent.venueName}
                </p>
                <h2 className="font-display text-lg font-extrabold text-[#1E3A8A] truncate">
                  {previewEvent.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPreviewEvent(null)}
                className="w-9 h-9 rounded-md border border-[#E2E8F0] hover:border-[#E11D2E] hover:text-[#E11D2E] text-[#475569] flex items-center justify-center shrink-0 transition-colors"
                aria-label="Fermer l'aperçu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              <InteractiveVenueExplorer
                key={`${previewEvent.id}-${previewDefaultView}`}
                isMatch={isMatchEvent(previewEvent)}
                eventCategory={previewEvent.category}
                venueName={previewEvent.venueName}
                eventTitle={previewEvent.title}
                categories={previewEvent.pricingCategories}
                selectedId={previewCatId || previewEvent.pricingCategories[0]?.id || ''}
                onSelect={setPreviewCatId}
                defaultView={previewDefaultView}
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex flex-wrap gap-2">
                  {previewEvent.pricingCategories.map((cat) => {
                    const active = (previewCatId || previewEvent.pricingCategories[0]?.id) === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setPreviewCatId(cat.id)}
                        className={`px-3 py-1.5 rounded-md border text-xs font-bold transition-colors ${
                          active
                            ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                            : 'bg-[#F8FAFC] text-[#334155] border-[#CBD5E1] hover:border-[#009FE3]'
                        }`}
                      >
                        {cat.name} · {cat.price.toLocaleString('fr-FR')} F
                      </button>
                    );
                  })}
                </div>

                <Link
                  href={`${reserveHref(previewEvent.id, bookingAuth)}${
                    previewCatId ? `?cat=${encodeURIComponent(previewCatId)}` : ''
                  }`}
                  onClick={() => setPreviewEvent(null)}
                  className="h-10 px-5 rounded-md bg-[#009FE3] hover:bg-[#1E3A8A] text-white text-xs font-extrabold inline-flex items-center gap-2 transition-colors shadow-sm"
                >
                  Choisir mes rangées &amp; sièges
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      <ClientFooter />
    </div>
  );
}
