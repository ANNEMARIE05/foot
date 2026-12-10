'use client';

import Link from 'next/link';
import { useCatalog } from '@/context/CatalogContext';
import { useApp } from '@/context/AppContext';
import { reserveHref } from '@/lib/eventRef';
import { getEventDemandBadge } from '@/lib/eventKind';
import { TeamFlag } from '@/components/ui/TeamFlag';
import { getEventTeams } from '@/lib/teamFlags';
import { Event } from '@/types';

function shortWhen(event: Event) {
  if (event.startsAt) {
    const date = new Date(event.startsAt);
    if (!Number.isNaN(date.getTime())) {
      const day = date
        .toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
        .replace('.', '');
      const time = event.time?.slice(0, 5);
      return [day, time].filter(Boolean).join(' ');
    }
  }
  return [event.date, event.time?.slice(0, 5)].filter(Boolean).join(' ');
}

function demandMetaClass(tone: ReturnType<typeof getEventDemandBadge>['tone']) {
  switch (tone) {
    case 'rose':
      return 'phare-ticker-meta--demand-rose';
    case 'orange':
    case 'amber':
      return 'phare-ticker-meta--demand-warn';
    case 'emerald':
      return 'phare-ticker-meta--demand-ok';
    default:
      return 'phare-ticker-meta--muted';
  }
}

function TickerTitle({ event }: { event: Event }) {
  const teams = getEventTeams(event);
  if (!teams.isMatch) {
    return <span className="phare-ticker-title">{event.title}</span>;
  }
  return (
    <span className="phare-ticker-title phare-ticker-match">
      <span className="phare-ticker-team">
        {teams.home}
        <TeamFlag name={teams.home} countryCode={teams.homeCode} size="xs" />
      </span>
      <span className="phare-ticker-vs">vs</span>
      <span className="phare-ticker-team">
        {teams.away}
        <TeamFlag name={teams.away} countryCode={teams.awayCode} size="xs" />
      </span>
    </span>
  );
}

export default function PhareTicker() {
  const { phareEvents, events, ready } = useCatalog();
  const { user, authReady } = useApp();
  const bookingAuth = { authReady, isLoggedIn: user.isLoggedIn };

  const sourceEvents =
    phareEvents.length > 0
      ? phareEvents
      : events.filter((e) => e.status === 'on_sale').slice(0, 4);

  if (!ready || sourceEvents.length === 0) return null;

  // Garantit un défilement continu sans vide même s'il y a peu d'événements phares
  const repeatFactor = sourceEvents.length < 4 ? Math.ceil(4 / sourceEvents.length) : 1;
  const filledEvents = Array.from({ length: repeatFactor }).flatMap(() => sourceEvents);
  const duration = `${Math.max(26, filledEvents.length * 7)}s`;

  const renderTrack = (copy: 'a' | 'b') =>
    filledEvents.map((event, idx) => {
      const when = shortWhen(event);
      const place = event.city || event.venueName;
      const demand = getEventDemandBadge(event);
      const price =
        event.priceStartingFrom > 0
          ? `Dès ${event.priceStartingFrom.toLocaleString('fr-FR')} FCFA`
          : null;

      return (
        <Link
          key={`${copy}-${event.id}-${idx}`}
          href={reserveHref(event.id, bookingAuth)}
          tabIndex={copy === 'b' ? -1 : undefined}
          className="phare-ticker-item"
        >
          <TickerTitle event={event} />
          {when ? <span className="phare-ticker-meta phare-ticker-meta--when">{when}</span> : null}
          {place ? <span className="phare-ticker-meta phare-ticker-meta--place">{place}</span> : null}
          {price ? <span className="phare-ticker-meta phare-ticker-meta--price">{price}</span> : null}
          <span className={`phare-ticker-meta ${demandMetaClass(demand.tone)}`}>{demand.label}</span>
          <span className="phare-ticker-slash" aria-hidden>
            /
          </span>
        </Link>
      );
    });

  return (
    <div className="phare-ticker" role="region" aria-label="Événements phares">
      <div className="phare-ticker-flash" aria-hidden>
        <span className="phare-ticker-flash-dot" />
        <span className="hidden sm:inline">Événements phares</span>
        <span className="sm:hidden">Phares</span>
      </div>
      <div className="phare-ticker-marquee">
        <div className="animate-ticker" style={{ animationDuration: duration }}>
          <div className="phare-ticker-track">{renderTrack('a')}</div>
          <div className="phare-ticker-track" aria-hidden>
            {renderTrack('b')}
          </div>
        </div>
      </div>
    </div>
  );
}
