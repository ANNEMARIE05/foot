'use client';

import React from 'react';

export type StadiumStandSlot = 'north' | 'south' | 'west' | 'east';

export type StadiumStandModel = {
  id: string;
  name: string;
  color: string;
  price: number;
  soldOut: boolean;
  selected: boolean;
};

type StadiumIsometricSceneProps = {
  stands: StadiumStandModel[];
  isVenueHall: boolean;
  eventTitle?: string;
  venueName?: string;
  is3D: boolean;
  zoomLevel: number;
  orbitY: number;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerMove: (e: React.PointerEvent) => void;
  onPointerUp: (e: React.PointerEvent) => void;
  isDragging: boolean;
  dragHint?: boolean;
};

const SLOTS: StadiumStandSlot[] = ['north', 'south', 'west', 'east'];

function formatPrice(price: number) {
  return `${price.toLocaleString('fr-FR')} F`;
}

export default function StadiumIsometricScene({
  stands,
  isVenueHall,
  is3D,
  zoomLevel,
  orbitY,
  onSelect,
  onHover,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  isDragging,
  dragHint = true,
}: StadiumIsometricSceneProps) {
  const tilt = is3D ? 32 : 0;

  return (
    <div
      className={`venue-frame ${is3D ? 'is-3d' : 'is-flat'} ${isDragging ? 'is-dragging' : ''}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div className="venue-rig" style={{ transform: `scale(${zoomLevel})` }}>
        <div
          className="venue-orbit"
          style={{ transform: `rotateX(${tilt}deg) rotateY(${is3D ? orbitY : 0}deg)` }}
        >
          <div className={`venue-board ${isVenueHall ? 'is-hall' : 'is-pitch'}`}>
            {isVenueHall ? (
              <>
                <span className="venue-hall-glow" aria-hidden />
                <span className="venue-curtain venue-curtain--left" aria-hidden />
                <span className="venue-curtain venue-curtain--right" aria-hidden />
              </>
            ) : null}
            <div className="venue-surface" aria-hidden>
              {isVenueHall ? (
                <>
                  <span className="venue-stage">Scène</span>
                  <span className="venue-footlights" />
                </>
              ) : (
                <span className="venue-mark" />
              )}
            </div>
            {SLOTS.map((slot, index) => {
              const stand = stands[index];
              if (!stand) return null;
              return (
                <button
                  key={stand.id}
                  type="button"
                  title={stand.name}
                  disabled={stand.soldOut}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => onSelect(stand.id)}
                  onMouseEnter={() => onHover(stand.id)}
                  onMouseLeave={() => onHover(null)}
                  onFocus={() => onHover(stand.id)}
                  onBlur={() => onHover(null)}
                  className={`venue-zone venue-zone--${slot} ${stand.selected ? 'is-selected' : ''} ${
                    stand.soldOut ? 'is-soldout' : ''
                  }`}
                  style={stand.soldOut ? undefined : { backgroundColor: stand.color }}
                >
                  <span className="venue-zone__name">{stand.name}</span>
                  <span className="venue-zone__price">
                    {stand.soldOut ? 'Complet' : formatPrice(stand.price)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {dragHint && !isDragging && is3D && (
        <p className="venue-hint">Glissez pour pivoter</p>
      )}
    </div>
  );
}
