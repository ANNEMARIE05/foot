'use client';

import React, { useMemo } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { SiegeResponse } from '@/lib/commerceApi';

const COLS = 22;

type SeatMapVisualizerProps = {
  mode: 'libre' | 'numerote';
  tribuneName: string;
  color: string;
  remaining: number;
  quantity?: number;
  seats?: SiegeResponse[];
  selectedSiegeId?: string;
  seatsLoading?: boolean;
  onSelectSiege?: (siege: SiegeResponse) => void;
  onSelectSeatLabel?: (label: string) => void;
  onHoverSeat?: (label: string | null) => void;
  formatSiege?: (siege: SiegeResponse) => string;
  onPickQuantity?: (qty: number) => void;
  stageLabel?: string;
  /** Jauge totale de la zone, si elle est connue. */
  capacity?: number;
};

type ChairItem = {
  key: string;
  title: string;
  picked: boolean;
  onClick?: () => void;
};

function chunkRows<T>(items: T[]) {
  const rows: T[][] = [];
  for (let index = 0; index < items.length; index += COLS) {
    rows.push(items.slice(index, index + COLS));
  }
  return rows;
}

function SeatChair({ picked, title, onClick }: { picked: boolean; title: string; onClick?: () => void }) {
  const className = `seat-chair${picked ? ' is-picked' : ''}`;
  const body = picked ? (
    <Check className="seat-chair__check" strokeWidth={3} aria-hidden />
  ) : (
    <span className="seat-chair__pad" aria-hidden />
  );

  if (onClick) {
    return (
      <button type="button" className={className} title={title} aria-label={title} aria-pressed={picked} onClick={onClick}>
        {body}
      </button>
    );
  }

  return (
    <span className={className} title={title}>
      {body}
    </span>
  );
}

export default function SeatMapVisualizer({
  mode,
  color = '#243A79',
  remaining,
  quantity = 1,
  seats = [],
  selectedSiegeId,
  seatsLoading = false,
  onSelectSiege,
  onSelectSeatLabel,
  onHoverSeat,
  formatSiege,
  onPickQuantity,
}: SeatMapVisualizerProps) {
  const libreTotal = Math.max(0, remaining);
  const totalPlaces = mode === 'libre' ? libreTotal : seats.length;

  const chairs = useMemo<ChairItem[]>(() => {
    if (mode === 'libre') {
      return Array.from({ length: libreTotal }, (_, index) => {
        const n = index + 1;
        const picked = n <= quantity;
        return {
          key: String(n),
          picked,
          title: picked ? `Place ${n} — dans votre sélection` : `Place ${n}`,
          onClick: onPickQuantity
            ? () => {
                onPickQuantity(n);
                onHoverSeat?.(null);
              }
            : undefined,
        };
      });
    }

    return seats.map((siege) => {
      const label = formatSiege?.(siege) || siege.code || siege.numero || siege.id;
      const picked = selectedSiegeId === siege.id;
      return {
        key: siege.id,
        picked,
        title: label,
        onClick: () => {
          onSelectSeatLabel?.(label);
          onSelectSiege?.(siege);
          onHoverSeat?.(label);
        },
      };
    });
  }, [
    formatSiege,
    libreTotal,
    mode,
    onHoverSeat,
    onPickQuantity,
    onSelectSeatLabel,
    onSelectSiege,
    quantity,
    seats,
    selectedSiegeId,
  ]);

  const rows = chunkRows(chairs);
  const placesLabel =
    totalPlaces > 1 ? `${totalPlaces.toLocaleString('fr-FR')} places libres` : `${totalPlaces} place libre`;

  return (
    <div
      className="seat-pick"
      style={{
        ['--zone-color' as string]: color,
        ['--cols' as string]: String(COLS),
      }}
    >
      <header className="seat-pick__head">
        <h3>Sélectionnez vos places</h3>
        {!seatsLoading && totalPlaces > 0 ? <p>{placesLabel}</p> : null}
      </header>

      {seatsLoading ? (
        <div className="seat-pick__status">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Chargement des places…</span>
        </div>
      ) : totalPlaces === 0 ? (
        <div className="seat-pick__status">
          <p>Aucune place libre dans cette zone.</p>
        </div>
      ) : (
        <div className="seat-pick__rows">
          {rows.map((row, rowIndex) => (
            <div className="seat-pick__row" key={rowIndex}>
              {row.map((chair) => (
                <SeatChair key={chair.key} picked={chair.picked} title={chair.title} onClick={chair.onClick} />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
