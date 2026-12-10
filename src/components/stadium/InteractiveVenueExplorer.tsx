'use client';

import React, { useRef, useState } from 'react';
import StadiumBowlPlan from '@/components/stadium/StadiumBowlPlan';
import HallSeatPlan from '@/components/stadium/HallSeatPlan';
import ArenaCourtPlan from '@/components/stadium/ArenaCourtPlan';
import StadiumIsometricScene from '@/components/stadium/StadiumIsometricScene';
import type { Event, PricingCategory } from '@/types';
import { Box, Map as MapIcon, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';

export function availabilityBracket(seats: number): { label: string; tone: string } {
  if (seats <= 0) return { label: 'Complet', tone: 'text-[#E11D2E]' };
  if (seats < 20) return { label: '< 20 places restantes', tone: 'text-[#E11D2E]' };
  if (seats < 100) return { label: '< 100 places restantes', tone: 'text-[#D97706]' };
  return { label: '> 100 places restantes', tone: 'text-[#047857]' };
}

interface InteractiveVenueExplorerProps {
  isMatch: boolean;
  eventCategory?: Event['category'];
  venueName: string;
  eventTitle?: string;
  categories: PricingCategory[];
  selectedId: string;
  onSelect: (id: string) => void;
  defaultView?: '2d' | '3d';
}

const ZONE_COLORS = ['#1E3A8A', '#009FE3', '#2563EB', '#0F766E', '#D97706'];

export default function InteractiveVenueExplorer({
  isMatch,
  eventCategory,
  venueName,
  eventTitle,
  categories,
  selectedId,
  onSelect,
  defaultView = '2d',
}: InteractiveVenueExplorerProps) {
  const [viewMode, setViewMode] = useState<'2d' | '3d'>(defaultView);
  const [zoom, setZoom] = useState<number>(1);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [orbitY, setOrbitY] = useState<number>(-16);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; startOrbit: number } | null>(null);

  const isBasketball = eventCategory === 'basketball';
  const isTheatre = eventCategory === 'theatre';
  const isFootballStadium = isMatch && !isBasketball;

  const headerKicker = isFootballStadium
    ? 'Plan interactif du stade'
    : isBasketball
      ? "Plan interactif de l'arène · Basketball"
      : isTheatre
        ? 'Plan de salle · Théâtre & Spectacle'
        : 'Plan de salle · Scène & Concert';

  const hoveredCat = categories.find((c) => c.id === hoveredId) || null;
  const selectedCat = categories.find((c) => c.id === selectedId) || categories[0];

  const zoomIn = () => setZoom((z) => Math.min(1.35, Number((z + 0.12).toFixed(2))));
  const zoomOut = () => setZoom((z) => Math.max(0.85, Number((z - 0.12).toFixed(2))));
  const resetView = () => {
    setZoom(1);
    setOrbitY(-16);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (viewMode !== '3d') return;
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, startOrbit: orbitY };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const next = Math.max(-45, Math.min(45, dragStartRef.current.startOrbit + dx * 0.25));
    setOrbitY(next);
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden shadow-sm">
      {/* Barre supérieure : sélecteur Plan 2D / Vue 3D + Zoom */}
      <div className="px-4 sm:px-5 py-3.5 bg-[#0B1221] text-white border-b-[2px] border-[#E11D2E] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#38BDF8]">
            {headerKicker}
          </p>
          <p className="text-xs font-bold text-white truncate">{venueName}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Switch Plan 2D / Vue 3D */}
          <div className="inline-flex items-center rounded-md bg-white/10 p-0.5 border border-white/15">
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              aria-pressed={viewMode === '2d'}
              className={`h-8 px-3 rounded text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                viewMode === '2d'
                  ? 'bg-[#009FE3] text-white shadow-sm'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              Plan 2D
            </button>
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              aria-pressed={viewMode === '3d'}
              className={`h-8 px-3 rounded text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                viewMode === '3d'
                  ? 'bg-[#009FE3] text-white shadow-sm'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              Vue 3D
            </button>
          </div>

          {/* Contrôles de zoom */}
          <div className="inline-flex items-center rounded-md border border-white/15 bg-white/10">
            <button
              type="button"
              onClick={zoomOut}
              aria-label="Zoom arrière"
              className="w-8 h-8 flex items-center justify-center text-white/85 hover:text-white hover:bg-white/10"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-[11px] font-bold tabular-nums text-white border-x border-white/15">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={zoomIn}
              aria-label="Zoom avant"
              className="w-8 h-8 flex items-center justify-center text-white/85 hover:text-white hover:bg-white/10"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            {(zoom !== 1 || (viewMode === '3d' && orbitY !== -16)) && (
              <button
                type="button"
                onClick={resetView}
                aria-label="Réinitialiser la vue"
                className="w-8 h-8 flex items-center justify-center text-white/80 hover:text-white border-l border-white/15 hover:bg-white/10"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Infobulle dynamique (survol ou zone active) : nom, tarif, tranche >100 / <100 / <20 */}
      <div className="px-4 sm:px-5 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs">
        {hoveredCat || selectedCat ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-[#1E3A8A] text-white text-[10px] font-bold uppercase">
                {hoveredCat ? 'Aperçu zone' : 'Zone sélectionnée'}
              </span>
              <span className="font-bold text-[#0B1221]">
                {(hoveredCat || selectedCat)!.zoneLabel || (hoveredCat || selectedCat)!.name}
              </span>
              <span className="text-[#CBD5E1]">·</span>
              <span className="font-extrabold text-[#009FE3] tabular-nums">
                {(hoveredCat || selectedCat)!.price.toLocaleString('fr-FR')} FCFA
              </span>
            </div>
            <span
              className={`font-bold tabular-nums ${
                availabilityBracket((hoveredCat || selectedCat)!.availableSeats).tone
              }`}
            >
              {availabilityBracket((hoveredCat || selectedCat)!.availableSeats).label}
            </span>
          </>
        ) : (
          <span className="text-[#64748B]">
            Survolez ou cliquez sur une zone pour consulter le tarif et la tranche de disponibilité.
          </span>
        )}
      </div>

      {/* Scène Plan 2D ou Vue 3D */}
      <div className="relative bg-[#09101E] p-3 sm:p-4 overflow-hidden">
        {/* Infobulle flottante au survol (Scénario 5.6 : nom de zone, prix, tranche >100 / <100 / <20) */}
        {hoveredCat && (
          <div className="pointer-events-none absolute top-4 left-4 z-20 bg-[#0B1221]/95 border border-[#38BDF8]/60 rounded-md px-3 py-2 shadow-xl backdrop-blur-sm max-w-[240px]">
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: hoveredCat.color || '#009FE3' }}
              />
              <span className="text-xs font-extrabold text-white truncate">
                {hoveredCat.zoneLabel || hoveredCat.name}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between gap-3 text-[11px]">
              <span className="font-extrabold text-[#38BDF8] tabular-nums">
                {hoveredCat.price.toLocaleString('fr-FR')} FCFA
              </span>
              <span className={`font-bold tabular-nums ${availabilityBracket(hoveredCat.availableSeats).tone}`}>
                {availabilityBracket(hoveredCat.availableSeats).label}
              </span>
            </div>
          </div>
        )}

        {viewMode === '3d' ? (
          <div className="space-y-3">
            <StadiumIsometricScene
              stands={categories.slice(0, 4).map((cat, idx) => ({
                id: cat.id,
                name: cat.zoneLabel || cat.name,
                color: cat.availableSeats <= 0 ? '#64748B' : cat.color || ZONE_COLORS[idx % ZONE_COLORS.length],
                price: cat.price,
                soldOut: cat.availableSeats <= 0,
                selected: cat.id === selectedId,
              }))}
              isVenueHall={!isFootballStadium}
              eventTitle={eventTitle}
              venueName={venueName}
              is3D={true}
              zoomLevel={zoom}
              orbitY={orbitY}
              onSelect={onSelect}
              onHover={setHoveredId}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              isDragging={isDragging}
              dragHint={true}
            />
            <div className="flex items-center justify-center gap-3 text-[11px] text-slate-300">
              <span>Glissez horizontalement pour pivoter en 3D</span>
              <span className="text-white/30">·</span>
              <button
                type="button"
                onClick={() => setOrbitY((v) => Math.max(-40, v - 14))}
                className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white font-semibold"
              >
                Pivoter gauche
              </button>
              <button
                type="button"
                onClick={() => setOrbitY((v) => Math.min(40, v + 14))}
                className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white font-semibold"
              >
                Pivoter droite
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-auto">
            <div
              className="mx-auto transition-transform duration-200 origin-center"
              style={{ transform: `scale(${zoom})`, maxWidth: '640px' }}
            >
              {isFootballStadium ? (
                <StadiumBowlPlan
                  stands={categories.map((cat, idx) => ({
                    id: cat.id,
                    name: cat.zoneLabel || cat.name,
                    price: cat.price,
                    soldOut: cat.availableSeats <= 0,
                    selected: cat.id === selectedId,
                    hovered: cat.id === hoveredId,
                    remaining: cat.availableSeats,
                    color: cat.color || ZONE_COLORS[idx % ZONE_COLORS.length],
                  }))}
                  onSelect={onSelect}
                  onHover={setHoveredId}
                />
              ) : isBasketball ? (
                <ArenaCourtPlan
                  stands={categories.map((cat, idx) => ({
                    id: cat.id,
                    name: cat.zoneLabel || cat.name,
                    price: cat.price,
                    soldOut: cat.availableSeats <= 0,
                    selected: cat.id === selectedId,
                    hovered: cat.id === hoveredId,
                    remaining: cat.availableSeats,
                    color: cat.color || ZONE_COLORS[idx % ZONE_COLORS.length],
                  }))}
                  onSelect={onSelect}
                  onHover={setHoveredId}
                />
              ) : (
                <HallSeatPlan
                  mode={isTheatre ? 'theatre' : 'concert'}
                  zones={categories.map((cat, idx) => ({
                    id: cat.id,
                    name: cat.zoneLabel || cat.name,
                    price: cat.price,
                    soldOut: cat.availableSeats <= 0,
                    selected: cat.id === selectedId,
                    hovered: cat.id === hoveredId,
                    remaining: cat.availableSeats,
                    color: cat.color || ZONE_COLORS[idx % ZONE_COLORS.length],
                  }))}
                  onSelect={onSelect}
                  onHover={setHoveredId}
                />
              )}
            </div>
          </div>
        )}
      </div>

      {/* Légende tranches de disponibilité */}
      <div className="px-4 py-2.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#475569]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" />
            &gt; 100 places
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
            &lt; 100 places
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#E11D2E]" />
            &lt; 20 places
          </span>
        </div>
        <span className="text-[#1E3A8A]">Cliquez sur une zone pour synchroniser la catégorie</span>
      </div>
    </div>
  );
}
