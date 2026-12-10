import React from 'react';
import { Event } from '@/types';
import { getEventTeams, resolveTeamCountry } from '@/lib/teamFlags';

const SIZE_CLASS = {
  xs: 'w-4 h-3',
  sm: 'w-5 h-3.5',
  md: 'w-6 h-4',
  lg: 'w-9 h-6',
};

type FlagSize = keyof typeof SIZE_CLASS;

function FlagSvg({ code, className }: { code: string; className: string }) {
  const c = code.toLowerCase();
  if (c === 'cm') {
    return (
      <svg viewBox="0 0 30 20" className={className} aria-hidden="true">
        <rect width="10" height="20" fill="#15803D" />
        <rect x="10" width="10" height="20" fill="#DC2626" />
        <rect x="20" width="10" height="20" fill="#EAB308" />
        <polygon points="15,6.2 16.1,9.3 19.3,9.3 16.7,11.2 17.7,14.3 15,12.4 12.3,14.3 13.3,11.2 10.7,9.3 13.9,9.3" fill="#EAB308" />
      </svg>
    );
  }
  if (c === 'sn') {
    return (
      <svg viewBox="0 0 30 20" className={className} aria-hidden="true">
        <rect width="10" height="20" fill="#15803D" />
        <rect x="10" width="10" height="20" fill="#EAB308" />
        <rect x="20" width="10" height="20" fill="#DC2626" />
        <polygon points="15,6.2 16.1,9.3 19.3,9.3 16.7,11.2 17.7,14.3 15,12.4 12.3,14.3 13.3,11.2 10.7,9.3 13.9,9.3" fill="#15803D" />
      </svg>
    );
  }
  if (c === 'ci') {
    return (
      <svg viewBox="0 0 30 20" className={className} aria-hidden="true">
        <rect width="10" height="20" fill="#EA580C" />
        <rect x="10" width="10" height="20" fill="#FFFFFF" />
        <rect x="20" width="10" height="20" fill="#15803D" />
      </svg>
    );
  }
  if (c === 'ng') {
    return (
      <svg viewBox="0 0 30 20" className={className} aria-hidden="true">
        <rect width="10" height="20" fill="#15803D" />
        <rect x="10" width="10" height="20" fill="#FFFFFF" />
        <rect x="20" width="10" height="20" fill="#15803D" />
      </svg>
    );
  }
  if (c === 'ma') {
    return (
      <svg viewBox="0 0 30 20" className={className} aria-hidden="true">
        <rect width="30" height="20" fill="#B91C1C" />
        <polygon points="15,6 16.2,9.6 20,9.6 16.9,11.8 18.1,15.4 15,13.2 11.9,15.4 13.1,11.8 10,9.6 13.8,9.6" fill="none" stroke="#15803D" strokeWidth="1.4" />
      </svg>
    );
  }
  if (c === 'fr') {
    return (
      <svg viewBox="0 0 30 20" className={className} aria-hidden="true">
        <rect width="10" height="20" fill="#1D4ED8" />
        <rect x="10" width="10" height="20" fill="#FFFFFF" />
        <rect x="20" width="10" height="20" fill="#DC2626" />
      </svg>
    );
  }
  return (
    <span
      className={`${className} inline-flex items-center justify-center bg-[#344054] text-white text-[8px] font-bold uppercase tracking-wider`}
    >
      {c.slice(0, 2)}
    </span>
  );
}

export function TeamFlag({
  name,
  countryCode,
  size = 'md',
  className = '',
}: {
  name?: string;
  countryCode?: string;
  size?: FlagSize;
  className?: string;
}) {
  const code = resolveTeamCountry(name, countryCode);
  if (!code) return null;

  return (
    <span
      title={name}
      className={`inline-flex overflow-hidden rounded-[2px] ring-1 ring-black/15 shrink-0 ${SIZE_CLASS[size]} ${className}`}
    >
      <FlagSvg code={code} className="w-full h-full block" />
    </span>
  );
}

export function MatchTeams({
  home,
  away,
  homeCode,
  awayCode,
  variant = 'dark',
  size = 'md',
}: {
  home?: string;
  away?: string;
  homeCode?: string;
  awayCode?: string;
  variant?: 'dark' | 'light';
  size?: FlagSize;
}) {
  if (!home || !away) return null;

  const nameClass = variant === 'dark' ? 'text-white' : 'text-[#111827]';
  const vsClass =
    variant === 'dark'
      ? 'text-[#D0D5DD] border-white/25 bg-black/30'
      : 'text-[#667085] border-[#D0D5DD] bg-[#F8F9FA]';

  return (
    <div className="flex items-center justify-between gap-2.5 w-full">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <TeamFlag name={home} countryCode={homeCode} size={size} />
        <span className={`font-display text-xs sm:text-sm font-bold truncate ${nameClass}`}>
          {home}
        </span>
      </div>
      <span
        className={`text-[10px] font-bold tracking-widest shrink-0 px-2 py-0.5 rounded-[2px] border ${vsClass}`}
      >
        VS
      </span>
      <div className="flex items-center gap-2 min-w-0 flex-1 justify-end">
        <span className={`font-display text-xs sm:text-sm font-bold truncate text-right ${nameClass}`}>
          {away}
        </span>
        <TeamFlag name={away} countryCode={awayCode} size={size} />
      </div>
    </div>
  );
}

export function EventMatchTeams({
  event,
  variant = 'dark',
  size = 'md',
}: {
  event: Pick<Event, 'title' | 'teamHome' | 'teamAway'>;
  variant?: 'dark' | 'light';
  size?: FlagSize;
}) {
  const teams = getEventTeams(event);
  if (!teams.isMatch) return null;
  return (
    <MatchTeams
      home={teams.home}
      away={teams.away}
      homeCode={teams.homeCode}
      awayCode={teams.awayCode}
      variant={variant}
      size={size}
    />
  );
}
