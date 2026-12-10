'use client';

import React from 'react';
import { Calendar, MapPin } from 'lucide-react';
import { Event } from '@/types';
import { formatEventDateTime } from '@/lib/eventDisplay';
import { getEventTeams } from '@/lib/teamFlags';
import { TeamFlag } from '@/components/ui/TeamFlag';

type EventMatchMediaProps = {
  event: Event;
  variant?: 'programme' | 'catalogue';
  demandBadge?: React.ReactNode;
  className?: string;
};

export function EventMatchMedia({
  event,
  variant = 'catalogue',
  demandBadge,
  className = '',
}: EventMatchMediaProps) {
  const teams = getEventTeams(event);
  const heightClass = className.includes('h-full')
    ? 'h-full min-h-0'
    : variant === 'catalogue'
      ? 'h-48'
      : 'h-40';

  return (
    <div
      className={`relative ${heightClass} overflow-hidden bg-[#111827] text-white rounded-[2px] ${className}`}
    >
      {event.image ? (
        <img
          src={event.image}
          alt={event.title}
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
      ) : null}
      <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F17] via-[#111827]/70 to-[#111827]/40" />

      <div className="relative z-10 h-full flex flex-col justify-between p-4">
        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#D0D5DD]">
          <span className="uppercase tracking-wider truncate">
            {event.competition || event.categoryLabel || 'Match'}
          </span>
          {demandBadge}
        </div>

        {teams.isMatch ? (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <TeamFlag name={teams.home} countryCode={teams.homeCode} size="md" />
              <span className="font-display text-sm font-bold truncate">{teams.home}</span>
            </div>
            <span className="text-[10px] font-bold tracking-widest px-2 py-0.5 border border-white/25 text-white/80 rounded-[2px]">
              VS
            </span>
            <div className="flex items-center gap-2 min-w-0 flex-1 justify-end">
              <span className="font-display text-sm font-bold truncate text-right">{teams.away}</span>
              <TeamFlag name={teams.away} countryCode={teams.awayCode} size="md" />
            </div>
          </div>
        ) : (
          <p className="font-display text-base font-bold leading-snug line-clamp-2">{event.title}</p>
        )}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#D0D5DD]">
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Calendar className="w-3.5 h-3.5 text-[#98A2B3]" />
            {formatEventDateTime(event.date, event.time)}
          </span>
          {event.venueName ? (
            <span className="inline-flex items-center gap-1 truncate">
              <MapPin className="w-3.5 h-3.5 text-[#98A2B3]" />
              {event.venueName}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
