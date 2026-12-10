'use client';

import React, { useId } from 'react';

export type BowlStand = {
  id: string;
  name: string;
  price: number;
  soldOut: boolean;
  selected: boolean;
  hovered?: boolean;
  remaining: number;
  color?: string;
  accent?: boolean;
  orientation?: string;
};

type StadiumBowlPlanProps = {
  stands: BowlStand[];
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
};

type SlotId = 'north' | 'east' | 'south' | 'west' | 'inner';

type Ring = {
  a0: number;
  a1: number;
  rxOut: number;
  ryOut: number;
  rxIn: number;
  ryIn: number;
};

const CX = 340;
const CY = 238;
const OUTER = { rx: 282, ry: 186 };

const RINGS: Record<Exclude<SlotId, 'inner'>, Ring> = {
  north: { a0: 3.92, a1: 5.5, rxOut: 274, ryOut: 178, rxIn: 196, ryIn: 122 },
  east: { a0: 5.66, a1: Math.PI * 2 + 0.62, rxOut: 274, ryOut: 178, rxIn: 172, ryIn: 108 },
  south: { a0: 0.78, a1: 2.36, rxOut: 274, ryOut: 178, rxIn: 196, ryIn: 122 },
  west: { a0: 2.52, a1: 3.76, rxOut: 274, ryOut: 178, rxIn: 172, ryIn: 108 },
};

const INNER_RING: Ring = {
  a0: 4.14,
  a1: 5.28,
  rxOut: 188,
  ryOut: 115,
  rxIn: 148,
  ryIn: 84,
};

const SLOT_ORDER: SlotId[] = ['north', 'south', 'east', 'west', 'inner'];

const PITCH = { x: 208, y: 170, w: 264, h: 136 };

const DEFAULT_SLOT_COLORS: Record<SlotId, string> = {
  north: '#1E3A8A',
  south: '#009FE3',
  east: '#2563EB',
  west: '#0F766E',
  inner: '#D97706',
};

function isOrchestreName(name: string) {
  return /orchestre|carr[eé]|\bor\b/.test(name.toLowerCase());
}

function preferredSlot(name: string): SlotId | null {
  const value = name.toLowerCase();
  if (/vvip|pr[eé]sident|loge|carr[eé]\s*or/.test(value)) return 'inner';
  if (/honneur|vip|prestig|centrale|\bnord\b|balcon/.test(value)) return 'north';
  if (/lat[eé]r|\bsud\b|fosse/.test(value)) return 'south';
  if (/virage\s*est|\best\b|droite/.test(value)) return 'east';
  if (/virage\s*ouest|virage\s*nord|\bouest\b|gauche|virage|parquet/.test(value)) return 'west';
  if (/pelouse|parterre|gradin/.test(value)) return 'inner';
  return null;
}

function slotFromOrientation(orientation?: string): SlotId | null {
  const value = (orientation || '').toUpperCase();
  if (value === 'NORTH' || value === 'NORD') return 'north';
  if (value === 'SOUTH' || value === 'SUD') return 'south';
  if (value === 'EAST' || value === 'EST') return 'east';
  if (value === 'WEST' || value === 'OUEST') return 'west';
  if (value === 'CENTER' || value === 'CENTRE' || value === 'INNER' || value === 'PELOUSE') return 'inner';
  return null;
}

function assignSlots(stands: BowlStand[]) {
  const placed = new Map<SlotId, BowlStand>();
  const pending: BowlStand[] = [];
  stands.forEach((stand) => {
    const fromOrientation = slotFromOrientation(stand.orientation);
    let slot = fromOrientation || preferredSlot(stand.name);
    if (!fromOrientation && slot === 'west' && placed.has('west') && isOrchestreName(stand.name)) {
      slot = 'inner';
    }
    if (slot && !placed.has(slot)) placed.set(slot, stand);
    else pending.push(stand);
  });
  pending.forEach((stand) => {
    const free = SLOT_ORDER.find((slot) => !placed.has(slot));
    if (free) placed.set(free, stand);
  });
  return placed;
}

function point(rx: number, ry: number, angle: number) {
  return { x: CX + rx * Math.cos(angle), y: CY + ry * Math.sin(angle) };
}

function sectorPath(ring: Ring) {
  const start = point(ring.rxOut, ring.ryOut, ring.a0);
  const end = point(ring.rxOut, ring.ryOut, ring.a1);
  const innerEnd = point(ring.rxIn, ring.ryIn, ring.a1);
  const innerStart = point(ring.rxIn, ring.ryIn, ring.a0);
  const large = ring.a1 - ring.a0 > Math.PI ? 1 : 0;
  return [
    `M ${start.x.toFixed(2)} ${start.y.toFixed(2)}`,
    `A ${ring.rxOut} ${ring.ryOut} 0 ${large} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${ring.rxIn} ${ring.ryIn} 0 ${large} 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function arcLinePath(rx: number, ry: number, a0: number, a1: number) {
  const start = point(rx, ry, a0);
  const end = point(rx, ry, a1);
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${rx} ${ry} 0 ${large} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function midAngle(ring: Ring) {
  return (ring.a0 + ring.a1) / 2;
}

function shortName(name: string) {
  return name
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^tribune\s+(d['’]\s*)?/i, '')
    .replace(/^zone\s+/i, '')
    .toUpperCase();
}

function priceLabel(stand: BowlStand) {
  if (stand.soldOut) return 'COMPLET';
  return `${stand.price.toLocaleString('fr-FR')} F`;
}

function availabilityDotColor(remaining: number, soldOut: boolean) {
  if (soldOut || remaining <= 0) return '#94A3B8';
  if (remaining < 20) return '#EF4444';
  if (remaining < 100) return '#F59E0B';
  return '#10B981';
}

function StandSection({
  slot,
  ring,
  stand,
  onSelect,
  onHover,
}: {
  slot: SlotId;
  ring: Ring;
  stand: BowlStand | undefined;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}) {
  const active = Boolean(stand && !stand.soldOut);
  const baseColor = stand?.soldOut
    ? '#CBD5E1'
    : stand?.color || DEFAULT_SLOT_COLORS[slot];
  const isHighlighted = Boolean(stand?.selected || stand?.hovered);

  // Architectural tiered seating ribs inside each stand
  const tierSteps = slot === 'inner' ? [0.5] : [0.25, 0.5, 0.75];
  const aisleCount = slot === 'east' || slot === 'west' ? 3 : 5;
  const aisles = Array.from({ length: aisleCount }, (_, i) => {
    const t = (i + 1) / (aisleCount + 1);
    const angle = ring.a0 + (ring.a1 - ring.a0) * t;
    const pOut = point(ring.rxOut - 2, ring.ryOut - 2, angle);
    const pIn = point(ring.rxIn + 2, ring.ryIn + 2, angle);
    return { x1: pOut.x, y1: pOut.y, x2: pIn.x, y2: pIn.y };
  });

  return (
    <g
      className={active ? 'cursor-pointer transition-opacity duration-200' : 'opacity-65'}
      role={stand ? 'button' : undefined}
      tabIndex={active ? 0 : undefined}
      aria-pressed={stand?.selected}
      aria-label={stand ? `${stand.name}, ${priceLabel(stand)}` : undefined}
      onMouseEnter={() => stand && onHover(stand.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => stand && onHover(stand.id)}
      onBlur={() => onHover(null)}
      onClick={() => {
        if (active && stand) onSelect(stand.id);
      }}
      onKeyDown={(event) => {
        if (!active || !stand) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(stand.id);
        }
      }}
    >
      {/* Base architectural stand block */}
      <path
        d={sectorPath(ring)}
        fill={baseColor}
        fillOpacity={stand ? (stand.soldOut ? 0.45 : isHighlighted ? 1 : 0.84) : 0.16}
        stroke={stand?.selected ? '#FFFFFF' : isHighlighted ? '#E0F2FE' : '#0F172A'}
        strokeWidth={stand?.selected ? 3 : isHighlighted ? 2 : 1.2}
      />

      {/* Selected outer luminous rim */}
      {stand?.selected && (
        <path
          d={sectorPath(ring)}
          fill="none"
          stroke="#38BDF8"
          strokeWidth="5"
          strokeOpacity="0.45"
          pointerEvents="none"
        />
      )}

      {/* Subtle architectural concentric seating rows */}
      {tierSteps.map((step, idx) => {
        const rx = ring.rxIn + (ring.rxOut - ring.rxIn) * step;
        const ry = ring.ryIn + (ring.ryOut - ring.ryIn) * step;
        return (
          <path
            key={idx}
            d={arcLinePath(rx, ry, ring.a0 + 0.03, ring.a1 - 0.03)}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="0.85"
            strokeOpacity={stand?.soldOut ? 0.25 : 0.22}
            pointerEvents="none"
          />
        );
      })}

      {/* Radial vomitories / staircase aisles */}
      {aisles.map((line, idx) => (
        <line
          key={idx}
          x1={line.x1}
          y1={line.y1}
          x2={line.x2}
          y2={line.y2}
          stroke="#0B1221"
          strokeWidth="1.2"
          strokeOpacity="0.32"
          pointerEvents="none"
        />
      ))}
    </g>
  );
}

function StandPillLabel({
  x,
  y,
  stand,
  compact = false,
}: {
  x: number;
  y: number;
  stand: BowlStand;
  compact?: boolean;
}) {
  const title = shortName(stand.name);
  const label = title.length > 14 ? `${title.slice(0, 13)}…` : title;
  const price = priceLabel(stand);
  const dot = availabilityDotColor(stand.remaining, stand.soldOut);
  const w = compact ? 104 : 138;
  const h = compact ? 34 : 36;

  return (
    <g transform={`translate(${x}, ${y})`} pointerEvents="none">
      <rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        rx="7"
        fill={stand.selected ? '#0B1221' : 'rgba(11, 18, 33, 0.86)'}
        stroke={stand.selected ? '#38BDF8' : 'rgba(255, 255, 255, 0.28)'}
        strokeWidth={stand.selected ? 1.8 : 1}
      />
      <circle cx={-w / 2 + 11} cy={-5} r="3.2" fill={dot} />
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
        {label}
      </text>
      <text
        x={0}
        y={9}
        textAnchor="middle"
        dominantBaseline="middle"
        fill={stand.soldOut ? '#CBD5E1' : '#38BDF8'}
        fontSize={compact ? '9.5' : '10.5'}
        fontWeight={800}
        fontFamily="ui-sans-serif, system-ui, sans-serif"
      >
        {price}
      </text>
    </g>
  );
}

export default function StadiumBowlPlan({ stands, onSelect, onHover }: StadiumBowlPlanProps) {
  const uid = useId().replace(/:/g, '');
  const placed = assignSlots(stands);
  const inner = placed.get('inner');

  const boxH = 62;
  const boxD = 38;
  const goalH = 30;
  const goalD = 13;
  const centerY = PITCH.y + PITCH.h / 2;

  return (
    <svg
      viewBox="0 0 680 476"
      className="w-full h-auto select-none block"
      role="img"
      aria-label="Plan interactif du stade en 2D"
    >
      <defs>
        <radialGradient id={`bg-${uid}`} cx="50%" cy="48%" r="60%">
          <stop offset="0%" stopColor="#162544" />
          <stop offset="65%" stopColor="#0E182D" />
          <stop offset="100%" stopColor="#09101E" />
        </radialGradient>
        <linearGradient id={`roof-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#334155" stopOpacity="0.9" />
          <stop offset="50%" stopColor="#1E293B" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0.98" />
        </linearGradient>
        <radialGradient id={`glow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`pitch-clip-${uid}`}>
          <rect x={PITCH.x} y={PITCH.y} width={PITCH.w} height={PITCH.h} rx="8" />
        </clipPath>
      </defs>

      {/* Architectural stadium backdrop with subtle blueprint grid */}
      <rect width="680" height="476" fill={`url(#bg-${uid})`} rx="8" />
      <g stroke="rgba(148,163,184,0.06)" strokeWidth="1" pointerEvents="none">
        {Array.from({ length: 16 }, (_, i) => (
          <line key={`v-${i}`} x1={(i + 1) * 40} y1="0" x2={(i + 1) * 40} y2="476" />
        ))}
        {Array.from({ length: 11 }, (_, i) => (
          <line key={`h-${i}`} x1="0" y1={(i + 1) * 40} x2="680" y2={(i + 1) * 40} />
        ))}
      </g>

      {/* Soft ambient arena halo */}
      <ellipse cx={CX} cy={CY} rx={305} ry={208} fill={`url(#glow-${uid})`} pointerEvents="none" />

      {/* Outer sculpted architectural stadium shell & roof canopy */}
      <ellipse
        cx={CX}
        cy={CY}
        rx={OUTER.rx + 14}
        ry={OUTER.ry + 14}
        fill={`url(#roof-${uid})`}
        stroke="#475569"
        strokeWidth="1.5"
        pointerEvents="none"
      />
      <ellipse
        cx={CX}
        cy={CY}
        rx={OUTER.rx + 5}
        ry={OUTER.ry + 5}
        fill="#0B1324"
        stroke="#94A3B8"
        strokeWidth="1.2"
        strokeDasharray="6 4"
        strokeOpacity="0.45"
        pointerEvents="none"
      />

      {/* Cardinal compass indicators (Nord / Sud / Ouest / Est) */}
      <g
        fill="#94A3B8"
        fontSize="9"
        fontWeight={800}
        letterSpacing="0.2em"
        textAnchor="middle"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
        pointerEvents="none"
      >
        <text x={CX} y={24}>TRIBUNE NORD · HONNEUR</text>
        <text x={CX} y={462}>TRIBUNE SUD</text>
      </g>

      {/* Interactive seating stands */}
      {(['west', 'east', 'south', 'north'] as const).map((slot) => (
        <StandSection
          key={slot}
          slot={slot}
          ring={RINGS[slot]}
          stand={placed.get(slot)}
          onSelect={onSelect}
          onHover={onHover}
        />
      ))}

      {/* Inner stadium bowl apron / athletics track around pitch */}
      <rect
        x={PITCH.x - 16}
        y={PITCH.y - 14}
        width={PITCH.w + 32}
        height={PITCH.h + 28}
        rx="22"
        fill="#1E293B"
        stroke="#334155"
        strokeWidth="1.5"
        pointerEvents="none"
      />

      {/* Inner VIP / Pelouse stand if present */}
      {inner ? (
        <StandSection
          slot="inner"
          ring={INNER_RING}
          stand={inner}
          onSelect={onSelect}
          onHover={onHover}
        />
      ) : null}

      {/* Manicured FIFA football pitch */}
      <g pointerEvents="none">
        <g clipPath={`url(#pitch-clip-${uid})`}>
          {Array.from({ length: 14 }, (_, index) => (
            <rect
              key={index}
              x={PITCH.x + (PITCH.w / 14) * index}
              y={PITCH.y}
              width={PITCH.w / 14 + 0.8}
              height={PITCH.h}
              fill={index % 2 === 0 ? '#1F9D55' : '#198749'}
            />
          ))}
        </g>

        {/* Crisp white pitch markings */}
        <g fill="none" stroke="rgba(255,255,255,0.92)" strokeWidth="1.5">
          <rect x={PITCH.x} y={PITCH.y} width={PITCH.w} height={PITCH.h} rx="4" />
          <line x1={CX} y1={PITCH.y} x2={CX} y2={PITCH.y + PITCH.h} />
          <circle cx={CX} cy={centerY} r="22" />
          <circle cx={CX} cy={centerY} r="2.2" fill="#FFFFFF" stroke="none" />

          {/* Left & Right penalty areas */}
          <rect x={PITCH.x} y={centerY - boxH / 2} width={boxD} height={boxH} />
          <rect x={PITCH.x + PITCH.w - boxD} y={centerY - boxH / 2} width={boxD} height={boxH} />

          {/* 6-yard goal boxes */}
          <rect x={PITCH.x} y={centerY - goalH / 2} width={goalD} height={goalH} />
          <rect x={PITCH.x + PITCH.w - goalD} y={centerY - goalH / 2} width={goalD} height={goalH} />

          {/* Penalty spots */}
          <circle cx={PITCH.x + 26} cy={centerY} r="1.5" fill="#FFFFFF" stroke="none" />
          <circle cx={PITCH.x + PITCH.w - 26} cy={centerY} r="1.5" fill="#FFFFFF" stroke="none" />

          {/* Penalty D-arcs */}
          <path d={`M ${PITCH.x + boxD} ${centerY - 14} A 18 18 0 0 1 ${PITCH.x + boxD} ${centerY + 14}`} />
          <path
            d={`M ${PITCH.x + PITCH.w - boxD} ${centerY - 14} A 18 18 0 0 0 ${PITCH.x + PITCH.w - boxD} ${centerY + 14}`}
          />

          {/* Goals */}
          <path d={`M ${PITCH.x - 6} ${centerY - 12} h 6 v 24 h -6`} stroke="#E2E8F0" />
          <path d={`M ${PITCH.x + PITCH.w + 6} ${centerY - 12} h -6 v 24 h 6`} stroke="#E2E8F0" />
        </g>

        {/* Technical benches */}
        <rect x={CX - 54} y={PITCH.y - 8} width="32" height="4" rx="1.5" fill="#94A3B8" />
        <rect x={CX + 22} y={PITCH.y - 8} width="32" height="4" rx="1.5" fill="#94A3B8" />
      </g>

      {/* High-contrast floating stand labels (never collided or rotated awkwardly) */}
      {(['north', 'south'] as const).map((slot) => {
        const stand = placed.get(slot);
        if (!stand) return null;
        const ring = RINGS[slot];
        const at = point((ring.rxOut + ring.rxIn) / 2, (ring.ryOut + ring.ryIn) / 2, midAngle(ring));
        return <StandPillLabel key={`${slot}-pill`} x={at.x} y={at.y} stand={stand} />;
      })}

      {(['west', 'east'] as const).map((slot) => {
        const stand = placed.get(slot);
        if (!stand) return null;
        const ring = RINGS[slot];
        const at = point((ring.rxOut + ring.rxIn) / 2, (ring.ryOut + ring.ryIn) / 2, midAngle(ring));
        return <StandPillLabel key={`${slot}-pill`} x={at.x} y={at.y} stand={stand} compact />;
      })}

      {inner ? (
        <StandPillLabel
          x={CX}
          y={point((INNER_RING.rxOut + INNER_RING.rxIn) / 2, (INNER_RING.ryOut + INNER_RING.ryIn) / 2, midAngle(INNER_RING)).y}
          stand={inner}
          compact
        />
      ) : null}

      {/* 4 Architectural Corner Floodlight Masts */}
      {(
        [
          { angle: 3.84, key: 'nw' },
          { angle: 5.58, key: 'ne' },
          { angle: 0.7, key: 'se' },
          { angle: 2.44, key: 'sw' },
        ] as const
      ).map((corner) => {
        const dot = point(OUTER.rx + 10, OUTER.ry + 10, corner.angle);
        return (
          <g key={corner.key} pointerEvents="none">
            <circle cx={dot.x} cy={dot.y} r="10" fill="#38BDF8" fillOpacity="0.16" />
            <circle cx={dot.x} cy={dot.y} r="5" fill="#F8FAFC" stroke="#38BDF8" strokeWidth="1.5" />
          </g>
        );
      })}
    </svg>
  );
}
