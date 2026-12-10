'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Competition, Event, Venue } from '@/types';
import {
  CatalogueFilter,
  competitionsFromEvents,
  fetchCatalogue,
  fetchCatalogueDetail,
  fetchHeroWithFallback,
  HeroItem,
  mergeHero,
  venuesFromEvents,
} from '@/lib/catalogApi';
import { selectShowcase } from '@/lib/highlight';

const LEGACY_STORAGE_KEY = 'ngticket-catalog-v3-cm';

interface CatalogContextType {
  events: Event[];
  /** Offres renvoyées par GET /catalogue?phare=true. */
  phareEvents: Event[];
  heroFallback: HeroItem | null;
  venues: Venue[];
  competitions: Competition[];
  addEvent: (event: Event) => void;
  updateEvent: (event: Event) => void;
  removeEvent: (id: string) => void;
  addVenue: (venue: Venue) => void;
  updateVenue: (venue: Venue) => void;
  removeVenue: (id: string) => void;
  addCompetition: (competition: Competition) => void;
  updateCompetition: (competition: Competition) => void;
  removeCompetition: (id: string) => void;
  getEvent: (id: string) => Event | undefined;
  getVenue: (id: string) => Venue | undefined;
  refreshEvent: (id: string) => Promise<Event | null>;
  searchCatalogue: (filter?: CatalogueFilter) => Promise<Event[]>;
  ready: boolean;
  error: string | null;
}

const CatalogContext = createContext<CatalogContextType | undefined>(undefined);

export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const [events, setEvents] = useState<Event[]>([]);
  const [phareEvents, setPhareEvents] = useState<Event[]>([]);
  const [heroFallback, setHeroFallback] = useState<HeroItem | null>(null);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const eventsRef = useRef(events);
  eventsRef.current = events;

  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch (_ignored) {
      // Nettoyage legacy storage ignoré
    }

    let cancelled = false;
    (async () => {
      try {
        const [catalogueRes, heroRes] = await Promise.allSettled([
          fetchCatalogue(),
          fetchHeroWithFallback(5),
        ]);

        if (cancelled) return;

        const catalogueEvents = catalogueRes.status === 'fulfilled' ? catalogueRes.value : [];
        const heroData =
          heroRes.status === 'fulfilled'
            ? heroRes.value
            : { events: [] as Event[], fallback: null as HeroItem | null };
        const merged = mergeHero(catalogueEvents, heroData.events);

        let catalogueError: string | null = null;
        if (merged.length === 0 && catalogueRes.status === 'rejected' && heroRes.status === 'rejected') {
          const reason = catalogueRes.reason || heroRes.reason;
          catalogueError = reason instanceof Error ? reason.message : 'Catalogue indisponible.';
        }

        const listedById = new Map(catalogueEvents.map((event) => [event.id, event]));
        const heroesFromApi = heroData.events
          .filter((event) => Boolean(event.id && event.title))
          .map((hero) => {
            const listed = listedById.get(hero.id);
            if (!listed) return hero;
            return {
              ...hero,
              status: listed.status,
              category: listed.category,
              offerType: listed.offerType || hero.offerType,
              priceStartingFrom: listed.priceStartingFrom || hero.priceStartingFrom,
              priceMax: listed.priceMax ?? hero.priceMax,
              venueName: hero.venueName || listed.venueName,
              city: hero.city || listed.city,
              competition: listed.competition || hero.competition,
              subtitle: listed.subtitle || hero.subtitle,
              teamHome: listed.teamHome || hero.teamHome,
              teamAway: listed.teamAway || hero.teamAway,
              date: hero.date || listed.date,
              time: hero.time || listed.time,
            };
          });

        // Si /catalogue/hero ne renvoie que la bannière repli, alimenter le carousel depuis le catalogue publié.
        const heroes =
          heroesFromApi.length > 0 ? heroesFromApi : selectShowcase(merged).hero.filter((event) => event.status === 'on_sale');

        setEvents(merged);
        setPhareEvents(heroes);
        setHeroFallback(heroes.length === 0 ? heroData.fallback : null);
        setError(catalogueError);

        // La liste du catalogue ne renvoie pas toujours le visuel : on le récupère via la fiche détail.
        const missing = Array.from(
          new Map(
            [...merged, ...heroes].filter((e) => !e.image && e.id).map((e) => [e.id, e] as const)
          ).values()
        ).slice(0, 30);
        void Promise.allSettled(
          missing.map(async (evt) => {
            const detail = await fetchCatalogueDetail(evt.id, evt.offerType);
            if (cancelled || !detail?.image) return;
            const apply = (list: Event[]) =>
              list.map((item) =>
                item.id === evt.id && !item.image
                  ? { ...item, image: detail.image, bannerImage: item.bannerImage || detail.image }
                  : item
              );
            setEvents(apply);
            setPhareEvents(apply);
          })
        );
      } catch {
        if (!cancelled) {
          setEvents([]);
          setPhareEvents([]);
          setError('Catalogue indisponible.');
        }
      } finally {
        if (!cancelled) setReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setVenues(venuesFromEvents(events));
    setCompetitions(competitionsFromEvents(events));
  }, [events]);

  const addEvent = (event: Event) => setEvents((prev) => [event, ...prev]);
  const updateEvent = (event: Event) =>
    setEvents((prev) => prev.map((item) => (item.id === event.id ? event : item)));
  const removeEvent = (id: string) => setEvents((prev) => prev.filter((item) => item.id !== id));

  const addVenue = (venue: Venue) => setVenues((prev) => [venue, ...prev]);
  const updateVenue = (venue: Venue) =>
    setVenues((prev) => prev.map((item) => (item.id === venue.id ? venue : item)));
  const removeVenue = (id: string) => setVenues((prev) => prev.filter((item) => item.id !== id));

  const addCompetition = (competition: Competition) =>
    setCompetitions((prev) => [competition, ...prev]);
  const updateCompetition = (competition: Competition) =>
    setCompetitions((prev) => prev.map((item) => (item.id === competition.id ? competition : item)));
  const removeCompetition = (id: string) =>
    setCompetitions((prev) => prev.filter((item) => item.id !== id));

  const getEvent = (id: string) => events.find((item) => item.id === id);
  const getVenue = (id: string) => venues.find((item) => item.id === id);

  const refreshEvent = useCallback(async (id: string) => {
    const existing = eventsRef.current.find((item) => item.id === id);
    const detail = await fetchCatalogueDetail(id, existing?.offerType);
    if (!detail) return existing || null;
    const mergedDetail: Event = {
      ...(existing || {}),
      ...detail,
      phareId: existing?.phareId || detail.phareId,
      phareBadge: existing?.phareBadge || detail.phareBadge,
      heroCtaUrl: existing?.heroCtaUrl || detail.heroCtaUrl,
      city: detail.city || existing?.city || '',
      saleOpensAt: detail.saleOpensAt || existing?.saleOpensAt,
      image: detail.image || existing?.image || '',
    };
    setEvents((prev) => {
      const exists = prev.some((item) => item.id === mergedDetail.id);
      if (!exists) return [mergedDetail, ...prev];
      return prev.map((item) =>
        item.id === mergedDetail.id
          ? {
              ...item,
              ...mergedDetail,
              city: mergedDetail.city || item.city,
            }
          : item
      );
    });
    return mergedDetail;
  }, []);

  const searchCatalogue = async (filter?: CatalogueFilter): Promise<Event[]> => {
    return fetchCatalogue(filter);
  };

  return (
    <CatalogContext.Provider
      value={{
        events,
        phareEvents,
        heroFallback,
        venues,
        competitions,
        addEvent,
        updateEvent,
        removeEvent,
        addVenue,
        updateVenue,
        removeVenue,
        addCompetition,
        updateCompetition,
        removeCompetition,
        getEvent,
        getVenue,
        refreshEvent,
        searchCatalogue,
        ready,
        error,
      }}
    >
      {children}
    </CatalogContext.Provider>
  );
}

export function useCatalog() {
  const ctx = useContext(CatalogContext);
  if (!ctx) {
    throw new Error('useCatalog must be used within a CatalogProvider');
  }
  return ctx;
}
