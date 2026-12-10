'use client';

import React from 'react';
import { Calendar, MapPin } from 'lucide-react';
import { Event } from '@/types';
import { getShowCategoryLabel } from '@/lib/eventKind';
import { formatEventDateTime } from '@/lib/eventDisplay';

type EventProgrammeMediaProps = {
  event: Event;
  variant?: 'programme' | 'catalogue';
  demandBadge?: React.ReactNode;
  className?: string;
};

export function EventProgrammeMedia({
  event,
  variant = 'programme',
  demandBadge,
  className = '',
}: EventProgrammeMediaProps) {
  const categoryLabel = event.categoryLabel || getShowCategoryLabel(event);
  const heightClass = className.includes('h-full')
    ? 'h-full min-h-0'
    : variant === 'catalogue'
      ? 'h-56'
      : 'h-40';

  return (
    <div
      className={`relative ${heightClass} overflow-hidden bg-[#1D2939] text-white rounded-[2px] ${className}`}
    >
      {event.image ? (
        <img
          src={event.image}
          alt={event.title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
      ) : null}
      <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F17]/85 via-[#0B0F17]/25 to-transparent" />

      <div className="absolute inset-0 flex flex-col justify-between p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-widest text-white/90 bg-[#0B0F17]/65 px-2 py-0.5 rounded-[2px]">
            {categoryLabel}
          </span>
          {demandBadge}
        </div>

        <div className="space-y-1">
          <p className="font-display text-base font-bold leading-snug line-clamp-2">{event.title}</p>
          <div className="flex flex-wrap items-center gap-x-3 text-[11px] text-white/80">
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Calendar className="w-3 h-3" />
              {formatEventDateTime(event.date, event.time)}
            </span>
            {event.venueName ? (
              <span className="inline-flex items-center gap-1 truncate">
                <MapPin className="w-3 h-3" />
                {event.venueName}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
