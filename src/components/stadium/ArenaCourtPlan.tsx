'use client';

import React, { useId } from 'react';
import type { BowlStand } from '@/components/stadium/StadiumBowlPlan';

type ArenaCourtPlanProps = {
  stands: BowlStand[];
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
};

type ArenaSlot = 'courtside' | 'north' | 'south' | 'east' | 'west';

const SLOT_ORDER: ArenaSlot[] = ['courtside', 'north', 'south', 'east', 'west'];

const DEFAULT_COLORS: Record<ArenaSlot, string> = {
  courtside: '#E11D2E',
  north: '#1E3A8A',
  south: '#009FE3',
  east: '#2563EB',
  west: '#0F766E',
};

function preferredArenaSlot(name: string): ArenaSlot | null {
  const v = name.toLowerCase();
  if (/courtside|parquet|bord|vip|loge/.test(v)) return 'courtside';
  if (/centrale|honneur|nord|basse/.test(v)) return 'north';
  if (/gradin|sud|haute|populaire/.test(v)) return 'south';
  if (/est|droite/.test(v)) return 'east';
  if (/ouest|gauche|virage/.test(v)) return 'west';
  return null;
}

function assignArenaSlots(stands: BowlStand[]) {
  const placed = new Map<ArenaSlot, BowlStand>();
  const pending: BowlStand[] = [];
  stands.forEach((s) => {
    const slot = preferredArenaSlot(s.name);
    if (slot && !placed.has(slot)) placed.set(slot, s);
    else pending.push(s);
  });
  pending.forEach((s) => {
    const free = SLOT_ORDER.find((slot) => !placed.has(slot));
    if (free) placed.set(free, s);
  });
  return placed;
}

function shortName(name: string) {
  return name
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^tribune\s+/i, '')
    .toUpperCase();
}

function priceText(stand: BowlStand) {
  return stand.soldOut ? 'COMPLET' : `${stand.price.toLocaleString('fr-FR')} F`;
}

function availDot(remaining: number, soldOut: boolean) {
  if (soldOut || remaining <= 0) return '#94A3B8';
  if (remaining < 20) return '#EF4444';
  if (remaining < 100) return '#F59E0B';
  return '#10B981';
}

function ArenaBlock({
  slot,
  x,
  y,
  w,
  h,
  stand,
  compact = false,
  onSelect,
  onHover,
}: {
  slot: ArenaSlot;
  x: number;
  y: number;
  w: number;
  h: number;
  stand: BowlStand | undefined;
  compact?: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}) {
  const active = Boolean(stand && !stand.soldOut);
  const fill = stand?.soldOut ? '#94A3B8' : stand?.color || DEFAULT_COLORS[slot];
  const highlighted = Boolean(stand?.selected || stand?.hovered);

  const cx = x + w / 2;
  const cy = y + h / 2;
  const pillW = compact ? Math.min(w - 10, 96) : Math.min(w - 20, 166);
  const pillH = 34;

  const title = stand ? shortName(stand.name) : '';
  const cleanTitle = title.length > (compact ? 10 : 18) ? `${title.slice(0, compact ? 9 : 17)}…` : title;

  return (
    <g
      className={active ? 'cursor-pointer transition-opacity duration-200' : 'opacity-60'}
      role={stand ? 'button' : undefined}
      tabIndex={active ? 0 : undefined}
      aria-pressed={stand?.selected}
      aria-label={stand ? `${stand.name}, ${priceText(stand)}` : undefined}
      onMouseEnter={() => stand && onHover(stand.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => stand && onHover(stand.id)}
      onBlur={() => onHover(null)}
      onClick={() => {
        if (active && stand) onSelect(stand.id);
      }}
      onKeyDown={(e) => {
        if (!active || !stand) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(stand.id);
        }
      }}
    >
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx="10"
        fill={fill}
        fillOpacity={stand ? (stand.soldOut ? 0.42 : highlighted ? 1 : 0.85) : 0.14}
        stroke={stand?.selected ? '#FFFFFF' : highlighted ? '#E0F2FE' : '#0F172A'}
        strokeWidth={stand?.selected ? 3 : highlighted ? 2 : 1.2}
      />

      {stand?.selected && (
        <rect
          x={x - 1}
          y={y - 1}
          width={w + 2}
          height={h + 2}
          rx="11"
          fill="none"
          stroke="#38BDF8"
          strokeWidth="4.5"
          strokeOpacity="0.45"
          pointerEvents="none"
        />
      )}

      {/* Subtle tiered seat rows */}
      {!compact &&
        [0.25, 0.5, 0.75].map((t) => (
          <line
            key={t}
            x1={x + 12}
            y1={y + h * t}
            x2={x + w - 12}
            y2={y + h * t}
            stroke="#FFFFFF"
            strokeWidth="0.85"
            strokeOpacity="0.22"
            pointerEvents="none"
          />
        ))}

      {stand && (
        <g transform={`translate(${cx}, ${cy})`} pointerEvents="none">
          <rect
            x={-pillW / 2}
            y={-pillH / 2}
            width={pillW}
            height={pillH}
            rx="7"
            fill={stand.selected ? '#0B1221' : 'rgba(11, 18, 33, 0.88)'}
            stroke={stand.selected ? '#38BDF8' : 'rgba(255,255,255,0.28)'}
            strokeWidth={stand.selected ? 1.8 : 1}
          />
          <circle cx={-pillW / 2 + 11} cy={-5} r="3" fill={availDot(stand.remaining, stand.soldOut)} />
          <text
            x={4}
            y={-5}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="#FFFFFF"
            fontSize={compact ? '9' : '10.5'}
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
            fill={stand.soldOut ? '#CBD5E1' : '#38BDF8'}
            fontSize="10"
            fontWeight={800}
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            {priceText(stand)}
          </text>
        </g>
      )}
    </g>
  );
}

export default function ArenaCourtPlan({ stands, onSelect, onHover }: ArenaCourtPlanProps) {
  const uid = useId().replace(/:/g, '');
  const placed = assignArenaSlots(stands);

  const COURT = { x: 184, y: 162, w: 312, h: 166 };
  const CX = COURT.x + COURT.w / 2;
  const CY = COURT.y + COURT.h / 2;

  return (
    <svg
      viewBox="0 0 680 476"
      className="w-full h-auto select-none block"
      role="img"
      aria-label="Plan interactif de l'arène de basketball"
    >
      <defs>
        <radialGradient id={`arena-bg-${uid}`} cx="50%" cy="50%" r="60%">
          <stop offset="0%" stopColor="#172646" />
          <stop offset="100%" stopColor="#09101E" />
        </radialGradient>
        <linearGradient id={`parquet-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#D99B52" />
          <stop offset="50%" stopColor="#E5AE68" />
          <stop offset="100%" stopColor="#D6954B" />
        </linearGradient>
      </defs>

      <rect width="680" height="476" fill={`url(#arena-bg-${uid})`} rx="8" />

      {/* Outer octagonal indoor arena shell */}
      <rect
        x="36"
        y="24"
        width="608"
        height="428"
        rx="42"
        fill="#0F172A"
        stroke="#475569"
        strokeWidth="1.6"
        pointerEvents="none"
      />

      {/* Interactive Arena Stands */}
      <ArenaBlock
        slot="north"
        x={152}
        y={42}
        w={376}
        h={58}
        stand={placed.get('north')}
        onSelect={onSelect}
        onHover={onHover}
      />

      <ArenaBlock
        slot="courtside"
        x={182}
        y={108}
        w={316}
        h={44}
        stand={placed.get('courtside')}
        onSelect={onSelect}
        onHover={onHover}
      />

      <ArenaBlock
        slot="south"
        x={152}
        y={346}
        w={376}
        h={86}
        stand={placed.get('south')}
        onSelect={onSelect}
        onHover={onHover}
      />

      <ArenaBlock
        slot="west"
        x={56}
        y={132}
        w={112}
        h={226}
        stand={placed.get('west')}
        compact
        onSelect={onSelect}
        onHover={onHover}
      />

      <ArenaBlock
        slot="east"
        x={512}
        y={132}
        w={112}
        h={226}
        stand={placed.get('east')}
        compact
        onSelect={onSelect}
        onHover={onHover}
      />

      {/* Hardwood Basketball Court */}
      <g pointerEvents="none">
        <rect
          x={COURT.x - 8}
          y={COURT.y - 8}
          width={COURT.w + 16}
          height={COURT.h + 16}
          rx="10"
          fill="#1E3A8A"
          stroke="#38BDF8"
          strokeWidth="1.4"
        />
        <rect
          x={COURT.x}
          y={COURT.y}
          width={COURT.w}
          height={COURT.h}
          rx="4"
          fill={`url(#parquet-${uid})`}
          stroke="#FFFFFF"
          strokeWidth="2"
        />

        {/* Paint / Free-throw keys */}
        <rect x={COURT.x} y={CY - 30} width={58} height={60} fill="#1E3A8A" fillOpacity="0.88" stroke="#FFFFFF" strokeWidth="1.5" />
        <rect x={COURT.x + COURT.w - 58} y={CY - 30} width={58} height={60} fill="#1E3A8A" fillOpacity="0.88" stroke="#FFFFFF" strokeWidth="1.5" />

        {/* Free-throw circles */}
        <circle cx={COURT.x + 58} cy={CY} r="18" fill="none" stroke="#FFFFFF" strokeWidth="1.4" />
        <circle cx={COURT.x + COURT.w - 58} cy={CY} r="18" fill="none" stroke="#FFFFFF" strokeWidth="1.4" />

        {/* 3-point arcs */}
        <path
          d={`M ${COURT.x} ${CY - 64} L ${COURT.x + 28} ${CY - 64} A 64 64 0 0 1 ${COURT.x + 28} ${CY + 64} L ${COURT.x} ${CY + 64}`}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.6"
        />
        <path
          d={`M ${COURT.x + COURT.w} ${CY - 64} L ${COURT.x + COURT.w - 28} ${CY - 64} A 64 64 0 0 0 ${COURT.x + COURT.w - 28} ${CY + 64} L ${COURT.x + COURT.w} ${CY + 64}`}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.6"
        />

        {/* Half-court line & jump ball circle */}
        <line x1={CX} y1={COURT.y} x2={CX} y2={COURT.y + COURT.h} stroke="#FFFFFF" strokeWidth="1.8" />
        <circle cx={CX} cy={CY} r="22" fill="#1E3A8A" stroke="#FFFFFF" strokeWidth="1.8" />
        <circle cx={CX} cy={CY} r="6" fill="#E11D2E" stroke="#FFFFFF" strokeWidth="1.2" />

        {/* Hoops / Backboards */}
        <line x1={COURT.x + 12} y1={CY - 12} x2={COURT.x + 12} y2={CY + 12} stroke="#FFFFFF" strokeWidth="2.2" />
        <circle cx={COURT.x + 18} cy={CY} r="4" fill="none" stroke="#E11D2E" strokeWidth="2" />
        <line x1={COURT.x + COURT.w - 12} y1={CY - 12} x2={COURT.x + COURT.w - 12} y2={CY + 12} stroke="#FFFFFF" strokeWidth="2.2" />
        <circle cx={COURT.x + COURT.w - 18} cy={CY} r="4" fill="none" stroke="#E11D2E" strokeWidth="2" />
      </g>
    </svg>
  );
}
