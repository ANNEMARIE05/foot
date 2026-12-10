'use client';

import React, { useId } from 'react';

export type HallZone = {
  id: string;
  name: string;
  price: number;
  soldOut: boolean;
  selected: boolean;
  hovered?: boolean;
  remaining: number;
  color?: string;
};

type HallSeatPlanProps = {
  zones: HallZone[];
  mode?: 'concert' | 'theatre';
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
};

type Slot = 'front' | 'mid' | 'back' | 'left' | 'right';

const SLOT_ORDER: Slot[] = ['front', 'mid', 'back', 'left', 'right'];

const DEFAULT_COLORS: Record<Slot, string> = {
  front: '#D97706',
  mid: '#009FE3',
  back: '#1E3A8A',
  left: '#2563EB',
  right: '#0F766E',
};

function preferredSlot(name: string): Slot | null {
  const v = name.toLowerCase();
  if (/carr[eé]|vip|avant[-\s]?sc[eè]ne|prestige|loge\s*or|\bor\b/.test(v)) return 'front';
  if (/orchestre|fosse|parterre|parquet|central/.test(v)) return 'mid';
  if (/balcon|corbeille|mezzanine|gradin|poulailler/.test(v)) return 'back';
  if (/gauche|ouest/.test(v)) return 'left';
  if (/droite|est|lat[eé]r/.test(v)) return 'right';
  return null;
}

function assignSlots(zones: HallZone[]) {
  const placed = new Map<Slot, HallZone>();
  const pending: HallZone[] = [];
  zones.forEach((zone) => {
    const slot = preferredSlot(zone.name);
    if (slot && !placed.has(slot)) placed.set(slot, zone);
    else pending.push(zone);
  });
  pending.forEach((zone) => {
    const free = SLOT_ORDER.find((s) => !placed.has(s));
    if (free) placed.set(free, zone);
  });
  return placed;
}

function shortLabel(name: string) {
  return name
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^zone\s+/i, '')
    .toUpperCase();
}

function priceText(zone: HallZone) {
  if (zone.soldOut) return 'COMPLET';
  return `${zone.price.toLocaleString('fr-FR')} F`;
}

function availDot(remaining: number, soldOut: boolean) {
  if (soldOut || remaining <= 0) return '#94A3B8';
  if (remaining < 20) return '#EF4444';
  if (remaining < 100) return '#F59E0B';
  return '#10B981';
}

type ArcBand = {
  cx: number;
  cy: number;
  rIn: number;
  rOut: number;
  a0: number;
  a1: number;
};

function pt(cx: number, cy: number, r: number, a: number) {
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}

function arcSector(b: ArcBand) {
  const p0 = pt(b.cx, b.cy, b.rOut, b.a0);
  const p1 = pt(b.cx, b.cy, b.rOut, b.a1);
  const p2 = pt(b.cx, b.cy, b.rIn, b.a1);
  const p3 = pt(b.cx, b.cy, b.rIn, b.a0);
  return [
    `M ${p0.x.toFixed(2)} ${p0.y.toFixed(2)}`,
    `A ${b.rOut} ${b.rOut} 0 0 1 ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `L ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `A ${b.rIn} ${b.rIn} 0 0 0 ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function arcStroke(cx: number, cy: number, r: number, a0: number, a1: number) {
  const p0 = pt(cx, cy, r, a0);
  const p1 = pt(cx, cy, r, a1);
  return `M ${p0.x.toFixed(2)} ${p0.y.toFixed(2)} A ${r} ${r} 0 0 1 ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
}

function ZoneTier({
  slot,
  band,
  zone,
  rows,
  aisles,
  onSelect,
  onHover,
}: {
  slot: Slot;
  band: ArcBand;
  zone: HallZone;
  rows: number;
  aisles: number;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}) {
  const active = !zone.soldOut;
  const fill = zone.soldOut ? '#94A3B8' : zone.color || DEFAULT_COLORS[slot];
  const highlighted = Boolean(zone.selected || zone.hovered);

  const midA = (band.a0 + band.a1) / 2;
  const midR = (band.rIn + band.rOut) / 2;
  const labelPos = pt(band.cx, band.cy, midR, midA);
  const compact = slot === 'left' || slot === 'right';
  const pillW = compact ? 102 : 162;
  const pillH = 36;
  const title = shortLabel(zone.name);
  const cleanTitle = title.length > (compact ? 11 : 18) ? `${title.slice(0, compact ? 10 : 17)}…` : title;

  return (
    <g
      className={active ? 'cursor-pointer transition-opacity duration-200' : 'opacity-55 cursor-not-allowed'}
      role="button"
      tabIndex={active ? 0 : undefined}
      aria-pressed={zone.selected}
      aria-label={`${zone.name}, ${priceText(zone)}`}
      onMouseEnter={() => onHover(zone.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(zone.id)}
      onBlur={() => onHover(null)}
      onClick={() => {
        if (active) onSelect(zone.id);
      }}
      onKeyDown={(e) => {
        if (!active) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(zone.id);
        }
      }}
    >
      <path
        d={arcSector(band)}
        fill={fill}
        fillOpacity={zone.soldOut ? 0.42 : highlighted ? 1 : 0.85}
        stroke={zone.selected ? '#FFFFFF' : highlighted ? '#E0F2FE' : '#0F172A'}
        strokeWidth={zone.selected ? 3 : highlighted ? 2 : 1.3}
      />

      {zone.selected && (
        <path
          d={arcSector(band)}
          fill="none"
          stroke="#38BDF8"
          strokeWidth="5"
          strokeOpacity="0.45"
          pointerEvents="none"
        />
      )}

      {/* Concentric seating arcs */}
      {Array.from({ length: rows }, (_, i) => {
        const r = band.rIn + ((band.rOut - band.rIn) * (i + 1)) / (rows + 1);
        return (
          <path
            key={i}
            d={arcStroke(band.cx, band.cy, r, band.a0 + 0.025, band.a1 - 0.025)}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="0.9"
            strokeOpacity="0.24"
            pointerEvents="none"
          />
        );
      })}

      {/* Radial staircases / aisles */}
      {Array.from({ length: aisles }, (_, i) => {
        const a = band.a0 + ((band.a1 - band.a0) * (i + 1)) / (aisles + 1);
        const pIn = pt(band.cx, band.cy, band.rIn + 2, a);
        const pOut = pt(band.cx, band.cy, band.rOut - 2, a);
        return (
          <line
            key={i}
            x1={pIn.x}
            y1={pIn.y}
            x2={pOut.x}
            y2={pOut.y}
            stroke="#0B1221"
            strokeWidth="1.4"
            strokeOpacity="0.34"
            pointerEvents="none"
          />
        );
      })}

      {/* High-contrast floating pill badge */}
      <g transform={`translate(${labelPos.x}, ${labelPos.y})`} pointerEvents="none">
        <rect
          x={-pillW / 2}
          y={-pillH / 2}
          width={pillW}
          height={pillH}
          rx="7"
          fill={zone.selected ? '#0B1221' : 'rgba(11, 18, 33, 0.88)'}
          stroke={zone.selected ? '#38BDF8' : 'rgba(255,255,255,0.28)'}
          strokeWidth={zone.selected ? 1.8 : 1}
        />
        <circle cx={-pillW / 2 + 12} cy={-6} r="3.2" fill={availDot(zone.remaining, zone.soldOut)} />
        <text
          x={4}
          y={-5}
          textAnchor="middle"
          dominantBaseline="middle"
          fill="#FFFFFF"
          fontSize={compact ? '9.5' : '10.5'}
          fontWeight={800}
          letterSpacing="0.06em"
          fontFamily="ui-sans-serif, system-ui, sans-serif"
        >
          {cleanTitle}
        </text>
        <text
          x={0}
          y={9}
          textAnchor="middle"
          dominantBaseline="middle"
          fill={zone.soldOut ? '#CBD5E1' : '#38BDF8'}
          fontSize="10.5"
          fontWeight={800}
          fontFamily="ui-sans-serif, system-ui, sans-serif"
        >
          {priceText(zone)}
        </text>
      </g>
    </g>
  );
}

export default function HallSeatPlan({
  zones,
  mode = 'concert',
  onSelect,
  onHover,
}: HallSeatPlanProps) {
  const uid = useId().replace(/:/g, '');
  const placed = assignSlots(zones);
  const front = placed.get('front');
  const mid = placed.get('mid');
  const back = placed.get('back');
  const left = placed.get('left');
  const right = placed.get('right');

  const isTheatre = mode === 'theatre';
  const CX = 340;
  const CY = 74;

  // Dynamic geometry so 2, 3, 4 or 5 zones always fill the auditorium harmoniously
  const hasMid = Boolean(mid);
  const hasBack = Boolean(back);

  const frontBand: ArcBand = {
    cx: CX,
    cy: CY,
    rIn: 118,
    rOut: hasMid ? 202 : 244,
    a0: 0.92,
    a1: 2.22,
  };

  const midBand: ArcBand = {
    cx: CX,
    cy: CY,
    rIn: 212,
    rOut: hasBack ? 296 : 352,
    a0: 0.78,
    a1: 2.36,
  };

  const backBand: ArcBand = {
    cx: CX,
    cy: CY,
    rIn: hasMid ? 306 : 256,
    rOut: 382,
    a0: 0.68,
    a1: 2.46,
  };

  const leftBand: ArcBand = {
    cx: CX,
    cy: CY,
    rIn: 184,
    rOut: 304,
    a0: 2.42,
    a1: 2.86,
  };

  const rightBand: ArcBand = {
    cx: CX,
    cy: CY,
    rIn: 184,
    rOut: 304,
    a0: 0.28,
    a1: 0.72,
  };

  return (
    <svg
      viewBox="0 0 680 486"
      className="w-full h-auto select-none block"
      role="img"
      aria-label={isTheatre ? 'Plan interactif de la salle de théâtre' : 'Plan interactif de la salle de concert'}
    >
      <defs>
        <radialGradient id={`hall-bg-${uid}`} cx="50%" cy="22%" r="72%">
          <stop offset="0%" stopColor={isTheatre ? '#251533' : '#152546'} />
          <stop offset="60%" stopColor="#0E172A" />
          <stop offset="100%" stopColor="#080E1B" />
        </radialGradient>
        <linearGradient id={`stage-deck-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id={`beam-l-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={isTheatre ? '#F59E0B' : '#38BDF8'} stopOpacity="0.28" />
          <stop offset="100%" stopColor={isTheatre ? '#F59E0B' : '#38BDF8'} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`beam-r-${uid}`} x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={isTheatre ? '#E11D2E' : '#009FE3'} stopOpacity="0.25" />
          <stop offset="100%" stopColor={isTheatre ? '#E11D2E' : '#009FE3'} stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Architectural auditorium background */}
      <rect width="680" height="486" fill={`url(#hall-bg-${uid})`} rx="8" />

      {/* Subtle architectural acoustic fan lines */}
      <g stroke="rgba(148,163,184,0.07)" strokeWidth="1" fill="none" pointerEvents="none">
        {[140, 210, 280, 350, 415].map((r) => (
          <path key={r} d={arcStroke(CX, CY, r, 0.35, 2.79)} />
        ))}
      </g>

      {/* Outer sculpted hall walls */}
      <path
        d={`M 90 54 L 590 54 Q 638 240 582 406 Q 340 482 98 406 Q 42 240 90 54 Z`}
        fill="rgba(15, 23, 42, 0.55)"
        stroke="#334155"
        strokeWidth="1.6"
        pointerEvents="none"
      />

      {/* Stage lighting beams radiating into the hall */}
      <g pointerEvents="none">
        <polygon points="210,118 110,335 280,355" fill={`url(#beam-l-${uid})`} />
        <polygon points="470,118 570,335 400,355" fill={`url(#beam-r-${uid})`} />
      </g>

      {/* Stage wings: Line-array speakers (Concert) or Velvet Proscenium Curtains (Théâtre) */}
      {isTheatre ? (
        <g pointerEvents="none">
          <path d="M 118 32 Q 162 56 178 124 L 118 124 Z" fill="#881337" stroke="#E11D2E" strokeWidth="1.2" />
          <path d="M 562 32 Q 518 56 502 124 L 562 124 Z" fill="#881337" stroke="#E11D2E" strokeWidth="1.2" />
        </g>
      ) : (
        <g pointerEvents="none">
          {/* Left & Right Line-Array Audio Towers */}
          <rect x="132" y="48" width="26" height="58" rx="4" fill="#1E293B" stroke="#38BDF8" strokeWidth="1.2" />
          <rect x="522" y="48" width="26" height="58" rx="4" fill="#1E293B" stroke="#38BDF8" strokeWidth="1.2" />
          {[58, 68, 78, 88, 98].map((y) => (
            <React.Fragment key={y}>
              <line x1="137" y1={y} x2="153" y2={y} stroke="#38BDF8" strokeWidth="1.4" strokeOpacity="0.65" />
              <line x1="527" y1={y} x2="543" y2={y} stroke="#38BDF8" strokeWidth="1.4" strokeOpacity="0.65" />
            </React.Fragment>
          ))}
        </g>
      )}

      {/* Main Curved Stage Deck */}
      <g pointerEvents="none">
        <path
          d="M 176 36 L 504 36 L 504 108 Q 340 144 176 108 Z"
          fill={`url(#stage-deck-${uid})`}
          stroke={isTheatre ? '#F59E0B' : '#38BDF8'}
          strokeWidth="2"
        />

        {/* Backstage LED screen / Acoustic shell arc */}
        <path
          d="M 206 46 Q 340 60 474 46"
          fill="none"
          stroke={isTheatre ? '#FDE68A' : '#38BDF8'}
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Stage front footlights */}
        {Array.from({ length: 13 }, (_, idx) => {
          const t = idx / 12;
          const x = 196 + t * 288;
          const y = 112 + Math.sin(t * Math.PI) * 16;
          return (
            <circle
              key={idx}
              cx={x}
              cy={y}
              r="2.4"
              fill={isTheatre ? '#FDE047' : '#7DD3FC'}
            />
          );
        })}

        {/* Concert Front Runway (Avant-Scène) */}
        {!isTheatre && (
          <path
            d="M 318 126 L 362 126 L 356 176 Q 340 184 324 176 Z"
            fill="#1E293B"
            stroke="#38BDF8"
            strokeWidth="1.5"
          />
        )}

        <text
          x={CX}
          y={76}
          textAnchor="middle"
          dominantBaseline="middle"
          fill="#FFFFFF"
          fontSize="14"
          fontWeight={900}
          letterSpacing="0.24em"
          fontFamily="ui-sans-serif, system-ui, sans-serif"
        >
          {isTheatre ? 'SCÈNE · THÉÂTRE' : 'SCÈNE CONCERT'}
        </text>
        <text
          x={CX}
          y={97}
          textAnchor="middle"
          dominantBaseline="middle"
          fill={isTheatre ? '#FDE68A' : '#38BDF8'}
          fontSize="9.5"
          fontWeight={700}
          letterSpacing="0.14em"
          fontFamily="ui-sans-serif, system-ui, sans-serif"
        >
          {isTheatre ? 'PROSCENIUM & FOSSE D’ORCHESTRE' : 'SONORISATION LIVE & ÉCRANS LED'}
        </text>
      </g>

      {/* Interactive Curved Seating Tiers */}
      {front && (
        <ZoneTier
          slot="front"
          band={frontBand}
          zone={front}
          rows={3}
          aisles={3}
          onSelect={onSelect}
          onHover={onHover}
        />
      )}
      {mid && (
        <ZoneTier
          slot="mid"
          band={midBand}
          zone={mid}
          rows={4}
          aisles={4}
          onSelect={onSelect}
          onHover={onHover}
        />
      )}
      {back && (
        <ZoneTier
          slot="back"
          band={backBand}
          zone={back}
          rows={3}
          aisles={4}
          onSelect={onSelect}
          onHover={onHover}
        />
      )}
      {left && (
        <ZoneTier
          slot="left"
          band={leftBand}
          zone={left}
          rows={2}
          aisles={1}
          onSelect={onSelect}
          onHover={onHover}
        />
      )}
      {right && (
        <ZoneTier
          slot="right"
          band={rightBand}
          zone={right}
          rows={2}
          aisles={1}
          onSelect={onSelect}
          onHover={onHover}
        />
      )}

      {/* Rear FOH Sound & Lighting Console (Régie) */}
      <g pointerEvents="none">
        <rect
          x={CX - 68}
          y={456}
          width={136}
          height={20}
          rx="5"
          fill="#1E293B"
          stroke="#475569"
          strokeWidth="1"
        />
        <text
          x={CX}
          y={466}
          textAnchor="middle"
          dominantBaseline="middle"
          fill="#94A3B8"
          fontSize="8.5"
          fontWeight={800}
          letterSpacing="0.16em"
          fontFamily="ui-sans-serif, system-ui, sans-serif"
        >
          RÉGIE SON &amp; LUMIÈRE
        </text>
      </g>
    </svg>
  );
}
