'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Box, Calendar, Clock, MapPin } from 'lucide-react';
import { Event } from '@/types';
import {
  getEventDemandBadge,
  getShowCategoryLabel,
  isMatchEvent,
} from '@/lib/eventKind';
import { formatEventDateTime, getDefaultEventImage } from '@/lib/eventDisplay';
import { getEventTeams } from '@/lib/teamFlags';
import { EventMatchTeams } from '@/components/ui/TeamFlag';

export type EventListingCardProps = {
  event: Event;
  href: string;
  tone?: 'accueil' | 'catalogue';
  onPreviewPlan?: (event: Event) => void;
  children?: React.ReactNode;
};

function formatSaleOpenDate(iso?: string): string {
  if (!iso) return 'Ouverture prochaine';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Ouverture prochaine';
  const datePart = d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
  const timePart = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return `Ouverture le ${datePart} à ${timePart}`;
}

export function EventListingCard({
  event: evt,
  href,
  onPreviewPlan,
  children,
}: EventListingCardProps) {
  const matchCard = isMatchEvent(evt);
  const teams = getEventTeams(evt);
  const demand = getEventDemandBadge(evt);
  const fillPercent =
    evt.totalSeats > 0 ? Math.min(100, Math.round((evt.soldSeats / evt.totalSeats) * 100)) : null;

  const isSoldOut =
    evt.status === 'sold_out' || (evt.totalSeats > 0 && evt.soldSeats >= evt.totalSeats);
  const isUpcoming = evt.status === 'upcoming';
  const isCancelled = evt.status === 'cancelled';

  const hasLowStockCategory = evt.pricingCategories.some(
    (c) => c.availableSeats > 0 && c.availableSeats < 20
  );
  const hasInteractivePlan =
    matchCard || evt.pricingCategories.some((c) => c.occupation === 'NUMEROTE');

  const categoryTag = matchCard
    ? evt.category === 'basketball'
      ? 'BASKETBALL'
      : 'FOOTBALL'
    : (evt.categoryLabel || getShowCategoryLabel(evt)).toUpperCase();

  const statusText = isSoldOut
    ? 'Complet'
    : isUpcoming
      ? 'Bientôt en vente'
      : isCancelled
        ? 'Annulé'
        : hasLowStockCategory || (fillPercent !== null && fillPercent >= 90)
          ? 'Dernières places'
          : evt.isHot || (fillPercent !== null && fillPercent >= 78)
            ? 'Forte demande'
            : demand.label || 'En vente';

  const statusTagClass = isSoldOut || isCancelled
    ? 'bg-[#FEF2F2] text-[#E11D2E] border-[#FECACA]'
    : isUpcoming
      ? 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
      : hasLowStockCategory || evt.isHot || (fillPercent !== null && fillPercent >= 78)
        ? 'bg-[#FFF1F2] text-[#E11D2E] border-[#FECDD3]'
        : 'bg-[#F1F5F9] text-[#1E3A8A] border-[#E2E8F0]';

  const ctaLabel = isSoldOut
    ? 'Complet'
    : isUpcoming
      ? 'Bientôt en vente'
      : isCancelled
        ? 'Annulé'
        : 'Acheter';

  return (
    <article className="group bg-white border border-[#E2E8F0] hover:border-[#009FE3] border-b-[3px] border-b-[#E2E8F0] hover:border-b-[#009FE3] rounded-lg overflow-hidden flex flex-col h-full text-left transition-all shadow-card hover:shadow-card-hover">
      {/* Visuel 16:10 */}
      <Link href={href} className="relative aspect-[16/10] bg-[#0B1221] overflow-hidden shrink-0 block">
        <img
          src={evt.image || getDefaultEventImage(evt)}
          alt={evt.title}
          onError={(e) => {
            const fallback = getDefaultEventImage(evt);
            if (!e.currentTarget.src.endsWith(fallback)) {
              e.currentTarget.src = fallback;
            }
          }}
          className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03] ${
            isSoldOut ? 'grayscale opacity-75' : ''
          }`}
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#0B1221]/85 via-[#0B1221]/20 to-transparent"
          aria-hidden="true"
        />

        {evt.highlight?.enabled && (
          <span className="absolute top-3 left-3 px-2 py-0.5 rounded bg-[#E11D2E] text-white text-[10px] font-extrabold uppercase tracking-wider shadow-sm">
            Événement phare
          </span>
        )}

        {matchCard && teams.isMatch ? (
          <div className="absolute inset-x-0 bottom-0 px-4 py-3 border-t border-white/15 bg-[#0B1221]/65 backdrop-blur-[2px]">
            <EventMatchTeams event={evt} variant="dark" size="sm" />
          </div>
        ) : (
          <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2 text-[11px] font-semibold text-white/95">
            <span className="truncate">{evt.city}</span>
            {evt.doorsOpenTime ? (
              <span className="tabular-nums text-[#38BDF8] shrink-0">
                Portes {evt.doorsOpenTime}
              </span>
            ) : null}
          </div>
        )}
      </Link>

      {/* Corps lumineux style NGTICKET */}
      <div className="flex-1 flex flex-col p-5 gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2.5 py-0.5 rounded bg-[#1E3A8A] text-white text-[10px] font-extrabold uppercase tracking-wider shrink-0">
              {categoryTag}
            </span>
            <span className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase tracking-wide shrink-0 ${statusTagClass}`}>
              {statusText}
            </span>
          </div>
          {evt.code && (
            <span className="text-[10px] font-bold text-[#009FE3] font-mono shrink-0">
              {evt.code}
            </span>
          )}
        </div>

        <Link href={href} className="space-y-1 block">
          <h3 className="font-display text-[17px] font-extrabold text-[#009FE3] group-hover:text-[#1E3A8A] leading-snug line-clamp-2 transition-colors">
            {evt.title}
          </h3>
          {evt.subtitle ? (
            <p className="text-xs text-[#475569] line-clamp-1">{evt.subtitle}</p>
          ) : null}
        </Link>

        {/* Encadré date & lieu avec icônes colorées (cyan & rouge) */}
        <div className="mt-auto p-3 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5 text-xs text-[#334155]">
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-[#009FE3] shrink-0" />
            <span className="tabular-nums font-semibold text-[#0B1221]">
              {formatEventDateTime(evt.date, evt.time)}
            </span>
          </div>
          {(evt.venueName || evt.city) && (
            <div className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-[#E11D2E] shrink-0" />
              <span className="truncate font-medium">
                {evt.venueName}
                {evt.city ? ` · ${evt.city}` : ''}
              </span>
            </div>
          )}
        </div>

        {/* Bandeau de disponibilité lumineux (vert menthe / ambre / rouge) */}
        {isSoldOut ? (
          <div className="px-3 py-2 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-[11px] font-extrabold uppercase tracking-wide text-[#E11D2E] text-center">
            Événement complet — Toutes les places vendues
          </div>
        ) : isUpcoming ? (
          <div className="px-3 py-2 rounded-md bg-[#FFFBEB] border border-[#FDE68A] text-[11px] font-bold text-[#B45309] flex items-center justify-center gap-1.5">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span className="tabular-nums">{formatSaleOpenDate(evt.saleOpensAt)}</span>
          </div>
        ) : (
          <div className="px-3 py-2 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-[11px] font-extrabold uppercase tracking-wide text-[#047857] text-center">
            Billetterie ouverte — Réservez votre place
          </div>
        )}

        {children}
      </div>

      {/* Pied de carte : prix + Aperçu Plan 2D/3D + CTA Acheter lumineux */}
      <div className="px-5 py-3.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-between gap-2.5 shrink-0">
        <div className="min-w-0">
          {evt.priceStartingFrom > 0 ? (
            <>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                À partir de
              </span>
              <span className="font-display text-lg font-extrabold text-[#1E3A8A] tabular-nums">
                {evt.priceStartingFrom.toLocaleString('fr-FR')}{' '}
                <span className="text-[11px] font-bold text-[#64748B]">FCFA</span>
              </span>
            </>
          ) : (
            <span className="text-xs font-medium text-[#64748B]">Tarifs sur la fiche</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onPreviewPlan && hasInteractivePlan && !isSoldOut && (
            <button
              type="button"
              onClick={() => onPreviewPlan(evt)}
              className="h-9 px-2.5 rounded-md border border-[#CBD5E1] bg-white hover:border-[#1E3A8A] hover:text-[#1E3A8A] text-[11px] font-bold text-[#334155] inline-flex items-center gap-1 transition-colors"
              title="Aperçu interactif Plan 2D & Vue 3D"
            >
              <Box className="w-3.5 h-3.5 text-[#009FE3]" />
              2D / 3D
            </button>
          )}

          <Link
            href={href}
            className={`inline-flex items-center gap-1.5 h-9 px-4 rounded-md text-xs font-bold shrink-0 whitespace-nowrap transition-colors ${
              isSoldOut || isCancelled
                ? 'bg-[#E2E8F0] text-[#64748B]'
                : isUpcoming
                  ? 'border border-[#1E3A8A] bg-white text-[#1E3A8A] hover:bg-[#EFF6FF]'
                  : 'bg-[#009FE3] hover:bg-[#1E3A8A] text-white shadow-sm'
            }`}
          >
            {ctaLabel}
            {!isSoldOut && !isCancelled && !isUpcoming && (
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            )}
          </Link>
        </div>
      </div>
    </article>
  );
}
