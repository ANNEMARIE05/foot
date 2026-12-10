'use client';

import React from 'react';
import { Check, MapPin, Minus, Plus, Sparkles, Users } from 'lucide-react';
import { Event, PricingCategory } from '@/types';
import { formatRemainingBracket } from '@/components/stadium/InteractiveStadium3D';

interface ConcertPosterBookingProps {
  event: Event;
  selectedCategory: PricingCategory;
  onSelectCategory: (cat: PricingCategory) => void;
  quantity?: number;
  maxQty?: number;
  onQuantityChange?: (qty: number) => void;
}

export default function ConcertPosterBooking({
  event,
  selectedCategory,
  onSelectCategory,
  quantity = 1,
  maxQty = 4,
  onQuantityChange,
}: ConcertPosterBookingProps) {
  const lineTotal = selectedCategory.price * quantity;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className={event.image ? 'grid grid-cols-1 md:grid-cols-[minmax(200px,280px)_minmax(0,1fr)] xl:grid-cols-[minmax(220px,300px)_minmax(0,1fr)]' : ''}>
        {event.image ? (
        <div className="relative aspect-[4/5] sm:aspect-[3/4] md:aspect-auto md:min-h-[28rem] bg-slate-950">
          <img
            src={event.image}
            alt={`Affiche — ${event.title}`}
            className="absolute inset-0 w-full h-full object-cover object-top"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-black/10" />
          <div className="absolute bottom-0 inset-x-0 p-4 sm:p-5 text-white">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-amber-300 mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              Placement libre
            </span>
            <p className="font-athletic text-xl sm:text-2xl font-black uppercase leading-[1.05]">
              {event.title}
            </p>
            <p className="text-xs text-slate-200 mt-2 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 shrink-0 text-amber-300" />
              <span className="truncate">
                {event.date} · {event.time} · {event.venueName}
                {event.city ? `, ${event.city}` : ''}
              </span>
            </p>
          </div>
        </div>
        ) : null}

        <div className="p-4 sm:p-5 lg:p-6 flex flex-col min-w-0 space-y-4">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0B94D3] block">
              Formulaire simplifié — Placement libre ({event.venueName})
            </span>
            <h3 className="font-athletic text-xl sm:text-2xl font-black uppercase text-[#243A79] leading-tight mt-0.5">
              Choisissez votre catégorie et quantité
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 leading-relaxed">
              {event.subtitle ? `${event.subtitle} — ` : ''}
              sélectionnez la catégorie liée au lieu choisi, le prix unitaire et la quantité souhaitée.
            </p>
          </div>

          <div className="space-y-2.5 flex-1">
            {event.pricingCategories.map((cat, index) => {
              const selected = selectedCategory.id === cat.id;
              const soldOut = cat.availableSeats <= 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  disabled={soldOut}
                  onClick={() => onSelectCategory(cat)}
                  className={`w-full text-left rounded-xl border p-3 sm:p-3.5 transition flex items-center gap-3 min-w-0 ${
                    soldOut
                      ? 'border-slate-200 bg-slate-100 opacity-60 cursor-not-allowed'
                      : selected
                        ? 'border-[#0B94D3] bg-sky-50/80 ring-1 ring-[#0B94D3] shadow-sm'
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 bg-white'
                  }`}
                >
                  <span
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg shrink-0 flex items-center justify-center text-white font-black text-sm"
                    style={{ backgroundColor: soldOut ? '#94A3B8' : cat.color }}
                  >
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-athletic text-sm sm:text-base font-black uppercase text-slate-900 truncate">
                        {cat.name}
                      </span>
                      {selected && <Check className="w-4 h-4 text-[#0B94D3] shrink-0" />}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {cat.zoneLabel
                        ? `Zone (${event.venueName}) : ${cat.zoneLabel}`
                        : cat.description || 'Placement libre'}
                    </p>
                    <p className="text-[11px] font-semibold text-emerald-700 mt-0.5 flex items-center gap-1">
                      <Users className="w-3 h-3 shrink-0" />
                      {formatRemainingBracket(cat.availableSeats)}
                    </p>
                  </div>
                  <div className="text-right shrink-0 pl-1">
                    <span className="block text-[10px] font-bold uppercase text-slate-400">Prix</span>
                    <span className="font-athletic text-lg sm:text-xl font-black text-[#243A79] leading-none">
                      {cat.price.toLocaleString('fr-FR')}
                    </span>
                    <span className="block text-[10px] font-semibold text-slate-500">FCFA</span>
                  </div>
                </button>
              );
            })}
          </div>

          {onQuantityChange && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-xs font-extrabold uppercase text-[#243A79] block">
                  Quantité ({selectedCategory.name})
                </span>
                <span className="text-[11px] text-slate-500">
                  {maxQty > 0
                    ? `Plafond autorisé : jusqu’à ${maxQty} billet${maxQty > 1 ? 's' : ''}`
                    : 'Plafond atteint pour ce compte'}
                </span>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex items-center border border-slate-300 rounded-lg bg-white overflow-hidden">
                  <button
                    type="button"
                    aria-label="Diminuer la quantité"
                    onClick={() => onQuantityChange(Math.max(1, quantity - 1))}
                    disabled={quantity <= 1}
                    className="px-3 py-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40 font-black"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-3.5 py-1.5 font-athletic text-base font-black text-slate-900 tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Augmenter la quantité"
                    onClick={() => onQuantityChange(Math.min(maxQty, quantity + 1))}
                    disabled={maxQty <= 0 || quantity >= maxQty}
                    className="px-3 py-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40 font-black"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Total</span>
                  <span className="font-athletic text-xl font-black text-[#243A79] leading-none">
                    {lineTotal.toLocaleString('fr-FR')} FCFA
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
