'use client';

import React, { useMemo, useState } from 'react';
import { Eye, Info, Layers, MapPin, Minus, Plus, Sparkles, ZoomIn, ZoomOut } from 'lucide-react';
import StadiumBowlPlan from '@/components/stadium/StadiumBowlPlan';
import HallSeatPlan from '@/components/stadium/HallSeatPlan';
import ArenaCourtPlan from '@/components/stadium/ArenaCourtPlan';
import SeatMapVisualizer from '@/components/stadium/SeatMapVisualizer';
import { SiegeResponse } from '@/lib/commerceApi';

function formatRemainingBracket(remaining: number): string {
  if (remaining <= 0) return 'Complet';
  if (remaining > 100) return '> 100 places';
  if (remaining >= 20) return '< 100 places';
  return '< 20 places';
}

export type StadiumTribuneChoice = {
  id: string;
  name: string;
  zoneName: string;
  subtitle: string;
  remaining: number;
  soldOut: boolean;
  price: number;
  color: string;
  occupation?: 'NUMEROTE' | 'LIBRE';
  badge?: string;
  occupancy?: number;
  orientation?: string;
};

type StadiumTicketChooserProps = {
  tribunes: StadiumTribuneChoice[];
  activeId: string;
  onSelect: (id: string) => void;
  seats?: SiegeResponse[];
  seatsLoading?: boolean;
  selectedSiegeId?: string;
  selectedSeat?: string;
  onSelectSiege?: (siege: SiegeResponse) => void;
  onSelectSeat?: (seatLabel: string) => void;
  quantity: number;
  onQuantityChange?: (qty: number) => void;
  maxQuantity?: number;
  venueName?: string;
  venue?: 'stadium' | 'hall' | 'arena';
  hallMode?: 'concert' | 'theatre';
};

type RowChoice = {
  rang: string;
  hint: string;
  seats: SiegeResponse[];
};

const VIP_PATTERN = /vip|pelouse|honneur|loge|prestige|carr[eé]\s*d.?or/i;

function seatLabel(siege: SiegeResponse) {
  return [
    siege.blocLabel || siege.zoneLabel,
    siege.rang ? `Rang ${siege.rang}` : null,
    siege.numero ? `Siège ${siege.numero}` : siege.code ? `Siège ${siege.code}` : null,
  ]
    .filter(Boolean)
    .join(' • ');
}

function preferredRows(seats: SiegeResponse[]): RowChoice[] {
  const groups = new Map<string, SiegeResponse[]>();
  seats.forEach((seat) => {
    const rang = (seat.rang || '').trim();
    if (!rang) return;
    const list = groups.get(rang) || [];
    list.push(seat);
    groups.set(rang, list);
  });
  const rangs = [...groups.keys()].sort((a, b) => {
    const left = Number(a);
    const right = Number(b);
    if (Number.isFinite(left) && Number.isFinite(right)) return left - right;
    return a.localeCompare(b, 'fr');
  });
  if (rangs.length === 0) return [];
  const hints = ['Bord terrain', 'Mi-hauteur', 'Vue panoramique'];
  const indexes =
    rangs.length <= 3
      ? rangs.map((_, index) => index)
      : [0, Math.floor((rangs.length - 1) / 2), rangs.length - 1];
  const unique = [...new Set(indexes)];
  return unique.map((index, position) => {
    const hint =
      unique.length === 1
        ? 'Place disponible'
        : hints[Math.round((position / (unique.length - 1)) * (hints.length - 1))] || hints[1];
    const rang = rangs[index];
    return { rang, hint, seats: groups.get(rang) || [] };
  });
}

const FALLBACK_ROWS: RowChoice[] = [
  { rang: '1', hint: 'Bord terrain', seats: [] },
  { rang: '8', hint: 'Mi-hauteur', seats: [] },
  { rang: '15', hint: 'Vue panoramique', seats: [] },
];

function PreferredRows({
  rows,
  selectedSiegeId,
  activeRang,
  onPick,
}: {
  rows: RowChoice[];
  selectedSiegeId?: string;
  activeRang: string;
  onPick: (row: RowChoice) => void;
}) {
  const buttonClass = (active: boolean) =>
    `h-11 rounded-xl border text-sm font-semibold transition ${
      active
        ? 'border-[#2F86D4] bg-sky-50 text-[#1D4E89]'
        : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 shadow-sm'
    }`;
  const isActive = (row: RowChoice) =>
    row.seats.some((seat) => seat.id === selectedSiegeId) ||
    (row.seats.length === 0 && activeRang === row.rang);

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        {rows.slice(0, 2).map((row) => (
          <button key={row.rang} type="button" onClick={() => onPick(row)} className={buttonClass(isActive(row))}>
            Rang {row.rang} ({row.hint})
          </button>
        ))}
      </div>
      {rows.slice(2, 3).map((row) => (
        <button key={row.rang} type="button" onClick={() => onPick(row)} className={`w-full ${buttonClass(isActive(row))}`}>
          Rang {row.rang} ({row.hint})
        </button>
      ))}
    </div>
  );
}

function tooltipTone(remaining: number, soldOut: boolean) {
  if (soldOut || remaining <= 0) return { text: 'text-rose-500', bar: 'bg-rose-500' };
  if (remaining < 20) return { text: 'text-amber-500', bar: 'bg-amber-500' };
  if (remaining <= 100) return { text: 'text-emerald-600', bar: 'bg-emerald-500' };
  return { text: 'text-sky-600', bar: 'bg-sky-400' };
}

function availabilityCopy(remaining: number, soldOut: boolean) {
  if (soldOut || remaining <= 0) return 'Complet';
  return `Disponibilité : ${formatRemainingBracket(remaining)} disponibles`;
}

function availabilityTone(remaining: number, soldOut: boolean) {
  if (soldOut || remaining < 20) {
    return 'bg-rose-500/15 text-rose-200 border-rose-400/40';
  }
  if (remaining <= 100) {
    return 'bg-amber-500/15 text-amber-200 border-amber-400/40';
  }
  return 'bg-emerald-500/15 text-emerald-200 border-emerald-400/40';
}

export default function StadiumTicketChooser({
  tribunes,
  activeId,
  onSelect,
  seats = [],
  seatsLoading = false,
  selectedSiegeId,
  selectedSeat = '',
  onSelectSiege,
  onSelectSeat,
  quantity,
  onQuantityChange,
  maxQuantity = 1,
  venueName = '',
  venue = 'stadium',
  hallMode = 'concert',
}: StadiumTicketChooserProps) {
  const [zoom, setZoom] = useState(1);
  const [focus, setFocus] = useState<'global' | 'pelouse'>('pelouse');
  const [viewMode, setViewMode] = useState<'plan' | 'seats' | 'view'>('plan');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [showSeats, setShowSeats] = useState(false);
  const [preferredRang, setPreferredRang] = useState('');

  const current = tribunes.find((tribune) => tribune.id === activeId) || tribunes[0];
  const hovered = tribunes.find((tribune) => tribune.id === hoveredId) || null;
  const numbered = current?.occupation === 'NUMEROTE';
  const rows = useMemo(() => preferredRows(seats), [seats]);

  if (!current) return null;

  const selectRow = (row: RowChoice) => {
    setPreferredRang(row.rang);
    const seat = row.seats.find((item) => item.id === selectedSiegeId) || row.seats[0];
    if (!seat) {
      onSelectSeat?.(`Rang ${row.rang} (${row.hint})`);
      return;
    }
    onSelectSiege?.(seat);
    onSelectSeat?.(seatLabel(seat) || `Rang ${row.rang}`);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-4 pt-4 pb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[#243A79]">
            <Sparkles className="w-4 h-4 text-[#3B82F6]" />
            <h2 className="text-sm font-black tracking-[0.16em]">PLAN</h2>
          </div>
          <p className="text-[12px] text-slate-500 mt-1 leading-snug">
            {venue === 'hall'
              ? 'Touchez une zone sur le plan ou un bouton d’accès rapide ci-dessous'
              : 'Touchez une tribune sur le plan ou un bouton d’accès rapide ci-dessous'}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {viewMode === 'plan' ? (
            <div className="hidden sm:flex items-center rounded-xl border border-slate-200 bg-white shadow-sm">
              <button
                type="button"
                aria-label="Zoom arrière"
                onClick={() => setZoom((value) => Math.max(0.85, Number((value - 0.1).toFixed(2))))}
                className="p-2 text-slate-500 hover:text-slate-800"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-bold text-slate-700 min-w-[2.6rem] text-center tabular-nums">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                aria-label="Zoom avant"
                onClick={() => setZoom((value) => Math.min(1.45, Number((value + 0.1).toFixed(2))))}
                className="p-2 text-slate-500 hover:text-slate-800"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
          ) : null}
          <div className="flex items-center rounded-lg bg-[#1B4F9C] p-1">
            {(
              [
                { id: 'plan' as const, label: 'Plan', icon: MapPin },
                { id: 'seats' as const, label: 'Sièges', icon: Layers },
                { id: 'view' as const, label: 'Vue', icon: Eye },
              ]
            ).map((item) => {
              const Icon = item.icon;
              const active = viewMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setViewMode(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-bold transition ${
                    active ? 'bg-[#3B8BFF] text-white shadow-sm' : 'text-white/90 hover:bg-white/10'
                  }`}
                  aria-pressed={active}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {viewMode === 'plan' ? (
      <div className="px-4 pb-3 flex gap-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => {
            setFocus('global');
            setZoom(1);
          }}
          className={`shrink-0 h-9 px-3 rounded-full text-xs font-bold border transition inline-flex items-center gap-1.5 ${
            focus === 'global'
              ? 'bg-[#10233F] text-white border-[#10233F]'
              : 'bg-white text-[#1D4E89] border-[#1D4E89]'
          }`}
        >
          Vue globale
        </button>
        <button
          type="button"
          onClick={() => {
            setFocus('pelouse');
            setZoom(1);
          }}
          className={`shrink-0 h-9 px-3 rounded-full text-xs font-bold border transition inline-flex items-center gap-1.5 ${
            focus === 'pelouse'
              ? 'bg-[#10233F] text-white border-[#10233F]'
              : 'bg-white text-[#1D4E89] border-[#1D4E89]'
          }`}
        >
          <span
            className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${
              focus === 'pelouse' ? 'border-white' : 'border-[#1D4E89]'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${focus === 'pelouse' ? 'bg-white' : 'bg-[#1D4E89]'}`} />
          </span>
          {venue === 'hall' ? 'Focus scène & or' : 'Focus Pelouse & VIP'}
        </button>
        <button
          type="button"
          onClick={() => onSelect(current.id)}
          className="shrink-0 h-9 px-3.5 rounded-full text-xs font-bold border bg-[#2F86D4] text-white border-[#2F86D4]"
        >
          {current.zoneName}
        </button>
      </div>
      ) : null}

      <div className="mx-4 rounded-2xl bg-[#0E1730] text-white px-4 py-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex items-start gap-2">
            <span className="mt-1 w-4 h-4 rounded-full border-2 border-[#5EB6F0] flex items-center justify-center shrink-0">
              <span className="w-2 h-2 rounded-full bg-[#5EB6F0]" />
            </span>
            <div className="min-w-0">
              <h3 className="text-lg font-black leading-tight truncate">{current.zoneName}</h3>
              <p className="text-[12px] text-slate-300 truncate">
                {current.subtitle ||
                  (current.name !== current.zoneName
                    ? current.name
                    : venue === 'hall'
                      ? 'Zone de la salle'
                      : 'Tribune du stade')}
              </p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className="text-lg font-black leading-none">
              {current.price.toLocaleString('fr-FR')} <span className="text-sm">FCFA</span>
            </p>
            <p className="text-[11px] text-slate-400 mt-1">par billet</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[12px] text-slate-300 min-w-0">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{current.zoneName}</span>
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${availabilityTone(
              current.remaining,
              current.soldOut
            )}`}
          >
            <Info className="w-3.5 h-3.5" />
            {availabilityCopy(current.remaining, current.soldOut)}
          </span>
        </div>
      </div>

      {viewMode === 'plan' ? (
      <div className="relative mx-4 mt-3 rounded-2xl bg-[#0B1220] overflow-hidden">
        {hovered ? (
          <div
            role="status"
            className="stadium-tooltip-enter absolute top-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 pointer-events-none max-w-[min(100%,22rem)] rounded-xl border border-slate-200 bg-white/95 px-4 py-2.5 text-xs text-slate-900 shadow-xl backdrop-blur-sm"
          >
            <span
              className="h-3.5 w-3.5 shrink-0 rounded-full shadow ring-2 ring-white"
              style={{ backgroundColor: hovered.color }}
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-extrabold leading-tight text-[#243A79]">{hovered.zoneName}</p>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-600">
                  {hovered.badge || (hovered.occupation === 'NUMEROTE' ? 'Numéroté' : 'Placement libre')}
                </span>
              </div>
              {hovered.name !== hovered.zoneName ? (
                <p className="truncate text-[10px] font-semibold text-slate-500">Catégorie : {hovered.name}</p>
              ) : null}
              <p className="mt-0.5 text-[11px] font-semibold text-slate-600">
                Prix : {hovered.price.toLocaleString('fr-FR')} FCFA •{' '}
                <span className={`font-bold ${tooltipTone(hovered.remaining, hovered.soldOut).text}`}>
                  {formatRemainingBracket(hovered.remaining)}
                </span>
              </p>
              {!hovered.soldOut && (hovered.occupancy ?? 0) > 0 ? (
                <div className="mt-1.5 h-1 w-full max-w-[10rem] overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full rounded-full ${tooltipTone(hovered.remaining, false).bar}`}
                    style={{ width: `${hovered.occupancy}%` }}
                  />
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
        <div className="overflow-hidden px-1 pt-2">
          <div
            className="origin-center transition-transform duration-300"
            style={{ transform: `scale(${zoom})` }}
          >
            {venue === 'hall' ? (
              <HallSeatPlan
                mode={hallMode}
                zones={tribunes.map((tribune) => ({
                  id: tribune.id,
                  name: tribune.zoneName,
                  price: tribune.price,
                  soldOut: tribune.soldOut,
                  selected: tribune.id === current.id,
                  hovered: tribune.id === hoveredId,
                  remaining: tribune.remaining,
                  color: tribune.color,
                }))}
                onSelect={onSelect}
                onHover={setHoveredId}
              />
            ) : venue === 'arena' ? (
              <ArenaCourtPlan
                stands={tribunes.map((tribune) => ({
                  id: tribune.id,
                  name: tribune.zoneName,
                  price: tribune.price,
                  soldOut: tribune.soldOut,
                  selected: tribune.id === current.id,
                  hovered: tribune.id === hoveredId,
                  remaining: tribune.remaining,
                  color: tribune.color,
                  orientation: tribune.orientation,
                  accent: focus === 'pelouse' && VIP_PATTERN.test(`${tribune.name} ${tribune.zoneName}`),
                }))}
                onSelect={onSelect}
                onHover={setHoveredId}
              />
            ) : (
              <StadiumBowlPlan
                stands={tribunes.map((tribune) => ({
                  id: tribune.id,
                  name: tribune.zoneName,
                  price: tribune.price,
                  soldOut: tribune.soldOut,
                  selected: tribune.id === current.id,
                  hovered: tribune.id === hoveredId,
                  remaining: tribune.remaining,
                  orientation: tribune.orientation,
                  accent: focus === 'pelouse' && VIP_PATTERN.test(`${tribune.name} ${tribune.zoneName}`),
                }))}
                onSelect={onSelect}
                onHover={setHoveredId}
              />
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-3 pb-3 text-[11px] text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" /> &gt; 100 places
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500" /> &lt; 100 places
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-500" /> &lt; 20 places
          </span>
        </div>
      </div>
      ) : viewMode === 'seats' ? (
        <div className="mx-4 mt-3 rounded-2xl border border-slate-200 bg-white p-3">
          <p className="mb-2 text-center text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
            Sièges · {current.zoneName}
          </p>
          <SeatMapVisualizer
            mode={numbered ? 'numerote' : 'libre'}
            tribuneName={current.name}
            color={current.color}
            remaining={current.remaining}
            quantity={numbered ? 1 : quantity}
            seats={seats}
            selectedSiegeId={selectedSiegeId}
            seatsLoading={seatsLoading}
            onSelectSiege={onSelectSiege}
            onSelectSeatLabel={onSelectSeat}
            onPickQuantity={onQuantityChange}
            formatSiege={seatLabel}
            stageLabel={venue === 'hall' ? 'Scène' : 'Terrain'}
          />
        </div>
      ) : (
        <div className="relative mx-4 mt-3 h-[280px] overflow-hidden rounded-2xl bg-[#07111f]">
          <svg viewBox="0 0 640 320" className="h-full w-full" aria-hidden>
            <rect width="640" height="320" fill="#07111f" />
            {venue === 'hall' ? (
              <rect x="170" y="28" width="300" height="26" rx="6" fill="#f6c453" />
            ) : (
              <>
                <rect x="210" y="48" width="220" height="120" rx="6" fill="#2EAE4E" />
                <rect x="210" y="48" width="220" height="120" rx="6" fill="none" stroke="#fff" />
                <circle cx="320" cy="108" r="16" fill="none" stroke="#fff" />
              </>
            )}
            <text x="320" y={venue === 'hall' ? 46 : 118} textAnchor="middle" fill={venue === 'hall' ? '#7a3e12' : '#fff'} fontSize="12" fontWeight="700">
              {venue === 'hall' ? 'SCÈNE' : ''}
            </text>
            {[0, 1, 2, 3].map((row) => (
              <rect
                key={row}
                x={150 - row * 18}
                y={150 + row * 36}
                width={340 + row * 36}
                height="18"
                rx="8"
                fill={current.color || '#2C5288'}
                opacity={0.45 + row * 0.15}
              />
            ))}
          </svg>
          <div className="absolute bottom-3 left-3 right-3 rounded-xl bg-black/55 px-3 py-2 text-white">
            <p className="text-sm font-black">{current.zoneName}</p>
            <p className="text-[11px] text-slate-200">
              {current.price.toLocaleString('fr-FR')} FCFA · {formatRemainingBracket(current.remaining)}
            </p>
          </div>
        </div>
      )}

      <div className="px-4 pt-4 pb-4 space-y-3">
        <p className="text-center text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
          Emplacement préféré dans « {current.zoneName} »
        </p>
        <PreferredRows
          rows={rows.length > 0 ? rows : FALLBACK_ROWS}
          selectedSiegeId={selectedSiegeId}
          activeRang={preferredRang}
          onPick={selectRow}
        />
        {numbered ? (
          <>
            {seatsLoading ? (
              <p className="text-center text-xs text-slate-500">Chargement des rangs libres…</p>
            ) : null}
            {selectedSeat ? (
              <p className="text-center text-xs font-semibold text-[#1D4E89]">Siège choisi : {selectedSeat}</p>
            ) : null}
            <button
              type="button"
              onClick={() => setShowSeats((open) => !open)}
              className="w-full text-xs font-bold text-[#1D4E89] hover:text-[#243A79]"
            >
              {showSeats ? 'Masquer le plan des sièges' : 'Choisir un siège précis'}
            </button>
            {showSeats && (
              <SeatMapVisualizer
                mode="numerote"
                tribuneName={current.name}
                color={current.color}
                remaining={current.remaining}
                quantity={1}
                seats={seats}
                selectedSiegeId={selectedSiegeId}
                seatsLoading={seatsLoading}
                onSelectSiege={onSelectSiege}
                onSelectSeatLabel={onSelectSeat}
                formatSiege={seatLabel}
                stageLabel={venue === 'hall' ? 'Scène' : 'Terrain'}
              />
            )}
          </>
        ) : (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2.5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Nombre de places</p>
              <p className="text-[11px] text-slate-400">Placement libre{venueName ? ` · ${venueName}` : ''}</p>
            </div>
            <div className="flex items-center border border-slate-200 rounded-xl overflow-hidden">
              <button
                type="button"
                aria-label="Diminuer la quantité"
                onClick={() => onQuantityChange?.(Math.max(1, quantity - 1))}
                disabled={quantity <= 1}
                className="p-2 text-slate-700 disabled:opacity-40"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-3 text-base font-black tabular-nums text-slate-900">{quantity}</span>
              <button
                type="button"
                aria-label="Augmenter la quantité"
                onClick={() => onQuantityChange?.(Math.min(maxQuantity, quantity + 1))}
                disabled={maxQuantity <= 0 || quantity >= maxQuantity}
                className="p-2 text-slate-700 disabled:opacity-40"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
