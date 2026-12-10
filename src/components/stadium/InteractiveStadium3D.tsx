'use client';

import React, { useEffect, useState } from 'react';
import StadiumTicketChooser from '@/components/stadium/StadiumTicketChooser';
import { Event, PricingCategory } from '@/types';
import { fetchVenueZones, SiegeResponse, VenueZone } from '@/lib/commerceApi';

interface InteractiveStadium3DProps {
  categories: PricingCategory[];
  selectedCategory: PricingCategory;
  onSelectCategory: (cat: PricingCategory) => void;
  selectedSeat: string;
  onSelectSeat: (seatLabel: string) => void;
  seats?: SiegeResponse[];
  seatsLoading?: boolean;
  selectedSiegeId?: string;
  onSelectSiege?: (siege: SiegeResponse) => void;
  quantity: number;
  onQuantityChange: (qty: number) => void;
  maxQuantity?: number;
  venueName?: string;
  venueId?: string;
  eventTitle?: string;
  isVenueHall?: boolean;
  isMatch?: boolean;
  eventCategory?: Event['category'];
}

export function formatRemainingBracket(remaining: number): string {
  if (remaining <= 0) return 'Complet';
  if (remaining > 100) return '> 100 places';
  if (remaining >= 20) return '< 100 places';
  return '< 20 places';
}

export default function InteractiveStadium3D({
  categories,
  selectedCategory,
  onSelectCategory,
  selectedSeat,
  onSelectSeat,
  seats = [],
  seatsLoading = false,
  selectedSiegeId,
  onSelectSiege,
  venueName = '',
  venueId = '',
  isVenueHall = false,
  isMatch,
  eventCategory,
  quantity = 1,
  onQuantityChange,
  maxQuantity,
}: InteractiveStadium3DProps) {
  const [activeTribuneKey, setActiveTribuneKey] = useState<string>(
    selectedCategory?.id || categories[0]?.id || ''
  );
  const [venueZones, setVenueZones] = useState<VenueZone[]>([]);

  useEffect(() => {
    if (!venueId) {
      setVenueZones([]);
      return;
    }
    let cancelled = false;
    fetchVenueZones(venueId)
      .then((zones) => {
        if (!cancelled) setVenueZones(zones.filter((zone) => zone.id && zone.label));
      })
      .catch(() => {
        if (!cancelled) setVenueZones([]);
      });
    return () => {
      cancelled = true;
    };
  }, [venueId]);

  const tribunes = categories.map((category, index) => {
    const quota = Number(category.quota ?? 0);
    const remaining = Number(category.availableSeats ?? 0);
    const soldOut = remaining <= 0;
    const occupancy =
      quota > 0 ? Math.max(0, Math.min(100, Math.round(((quota - remaining) / quota) * 100))) : 0;
    const resolvedZoneName = category.zoneLabel?.trim() || category.name;
    const venueZone = venueZones.find(
      (zone) =>
        zone.id === category.zoneId ||
        (zone.label || '').trim().toLowerCase() === resolvedZoneName.toLowerCase()
    );
    return {
      id: category.id || `cat-${index}`,
      name: category.name,
      zoneName: venueZone?.label?.trim() || resolvedZoneName,
      orientation: venueZone?.orientation || undefined,
      subtitle: category.description || category.zoneLabel || '',
      color: soldOut ? '#64748B' : category.color || '#243A79',
      badge: category.occupation === 'NUMEROTE' ? 'Numéroté' : 'Placement libre',
      occupation: category.occupation,
      categoryMatch: category,
      occupancy,
      remaining,
      soldOut,
      price: category.price,
    };
  });

  useEffect(() => {
    if (selectedCategory?.id) setActiveTribuneKey(selectedCategory.id);
  }, [selectedCategory?.id]);

  const handleSelectTribune = (tribuneId: string) => {
    const target = tribunes.find((t) => t.id === tribuneId);
    if (!target || target.soldOut) return;
    setActiveTribuneKey(tribuneId);
    onSelectCategory(target.categoryMatch);
  };

  const active = tribunes.find((tribune) => tribune.id === activeTribuneKey);
  const maxSelectableQty = Math.max(0, active?.remaining ?? selectedCategory.availableSeats);

  const isBasketball = eventCategory === 'basketball';
  const isTheatre = eventCategory === 'theatre';
  const venueMode: 'stadium' | 'hall' | 'arena' = isBasketball
    ? 'arena'
    : isVenueHall || isMatch === false
      ? 'hall'
      : 'stadium';

  return (
    <StadiumTicketChooser
      tribunes={tribunes.map((tribune) => ({
        id: tribune.id,
        name: tribune.name,
        zoneName: tribune.zoneName,
        subtitle: tribune.subtitle,
        remaining: tribune.remaining,
        soldOut: tribune.soldOut,
        price: tribune.price,
        color: tribune.color,
        occupation: tribune.occupation,
        badge: tribune.badge,
        occupancy: tribune.occupancy,
        orientation: tribune.orientation,
      }))}
      activeId={activeTribuneKey}
      onSelect={handleSelectTribune}
      seats={seats}
      seatsLoading={seatsLoading}
      selectedSiegeId={selectedSiegeId}
      selectedSeat={selectedSeat}
      onSelectSiege={onSelectSiege}
      onSelectSeat={onSelectSeat}
      quantity={quantity}
      onQuantityChange={onQuantityChange}
      maxQuantity={maxQuantity ?? maxSelectableQty}
      venueName={venueName}
      venue={venueMode}
      hallMode={isTheatre ? 'theatre' : 'concert'}
    />
  );
}
