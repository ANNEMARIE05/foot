'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ClientNavbar from '@/components/layout/ClientNavbar';
import ClientFooter from '@/components/layout/ClientFooter';
import BookingStepper from '@/components/layout/BookingStepper';
import { useApp } from '@/context/AppContext';
import { useCatalog } from '@/context/CatalogContext';
import {
  ShoppingBag,
  Trash2,
  Clock,
  ArrowRight,
  ShieldCheck,
  User,
  Phone,
  RefreshCw,
  Star,
  MapPin,
  AlertCircle,
} from 'lucide-react';
import { ButtonLoader, Spinner } from '@/components/ui/Spinner';
import { CartBodySkeleton } from '@/components/ui/PageSkeletons';
import { cartLineKey, maxSelectableQuantity } from '@/lib/bookingLimits';

interface LineHolderDraft {
  mode: 'MOI' | 'TIERS';
  firstName: string;
  lastName: string;
  phone: string;
}

function splitFullName(fullName?: string): { firstName: string; lastName: string } {
  const trimmed = (fullName || '').trim();
  if (!trimmed) return { firstName: '', lastName: '' };
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return { firstName: parts[0], lastName: '' };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}

export default function PanierPage() {
  const router = useRouter();
  const catalog = useCatalog();
  const {
    cart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    assignLineHolder,
    recalculateActiveCart,
    cartTotal,
    cartFees,
    cartCountdown,
    cartExpired,
    dismissCartExpired,
    beneficiaries,
    user,
    authReady,
  } = useApp();

  const authPromptRef = useRef<HTMLDivElement | null>(null);
  const [authPromptHighlighted, setAuthPromptHighlighted] = useState(false);
  const [holdersByLine, setHoldersByLine] = useState<Record<string, LineHolderDraft>>({});
  const [holderError, setHolderError] = useState<string | null>(null);
  const [cartNotice, setCartNotice] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [recalculating, setRecalculating] = useState(false);
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);

  // Initialiser "Moi-même" par défaut pour chaque ligne / billet du panier
  useEffect(() => {
    setHoldersByLine((prev) => {
      const next: Record<string, LineHolderDraft> = {};
      cart.forEach((item, index) => {
        const key = cartLineKey(item, index);
        const existing = prev[key];
        if (existing) {
          next[key] = existing;
          return;
        }
        if (item.porteurType === 'TIERS' && item.beneficiaryName) {
          const parsed = splitFullName(item.beneficiaryName);
          next[key] = {
            mode: 'TIERS',
            firstName: parsed.firstName,
            lastName: parsed.lastName,
            phone: item.beneficiaryPhone || '+237 ',
          };
        } else {
          const parsed = splitFullName(user.name);
          next[key] = {
            mode: 'MOI',
            firstName: parsed.firstName,
            lastName: parsed.lastName,
            phone: user.phone || '',
          };
        }
      });
      return next;
    });
  }, [cart, user.name, user.phone]);

  const updateHolderDraft = (key: string, patch: Partial<LineHolderDraft>) => {
    setHoldersByLine((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] || { mode: 'MOI', firstName: '', lastName: '', phone: '' }),
        ...patch,
      },
    }));
  };

  const resolveCartLineMeta = (item: (typeof cart)[number]) => {
    const matchedEvent =
      (item.eventId ? catalog.events.find((e) => e.id === item.eventId) : undefined) ||
      catalog.events.find((e) =>
        e.pricingCategories.some((c) => c.id === item.categoryId)
      );
    const matchedCat = matchedEvent?.pricingCategories.find((c) => c.id === item.categoryId);
    const eventTitle =
      item.eventTitle && item.eventTitle !== item.categoryName
        ? item.eventTitle
        : matchedEvent?.title || item.eventTitle || 'Événement';
    const eventDate = item.eventDate || matchedEvent?.date || '';
    const venueName =
      item.venueName ||
      (matchedEvent
        ? matchedEvent.city
          ? `${matchedEvent.venueName}, ${matchedEvent.city}`
          : matchedEvent.venueName
        : '');
    const zoneLabel = item.zoneLabel || matchedCat?.zoneLabel || '';
    const seatDetail = item.selectedSeats?.[0] || '';
    const placementLabel = seatDetail
      ? zoneLabel && !seatDetail.toLowerCase().includes(zoneLabel.toLowerCase())
        ? `Zone ${zoneLabel} • ${seatDetail}`
        : seatDetail
      : zoneLabel
        ? `Zone ${zoneLabel} • ${
            item.occupation === 'NUMEROTE' ? 'Placement numéroté' : 'Placement libre'
          }`
        : item.occupation === 'NUMEROTE'
          ? 'Placement numéroté'
          : 'Placement libre';

    return {
      eventTitle,
      eventDate,
      venueName,
      placementLabel,
    };
  };

  const maxQuantityForLine = (item: (typeof cart)[number]) => {
    const matchedEvent =
      (item.eventId ? catalog.events.find((entry) => entry.id === item.eventId) : undefined) ||
      catalog.events.find((entry) => entry.pricingCategories.some((cat) => cat.id === item.categoryId));
    const matchedCat = matchedEvent?.pricingCategories.find((cat) => cat.id === item.categoryId);
    if (!matchedEvent || !matchedCat) return Number.POSITIVE_INFINITY;
    const extra = maxSelectableQuantity(
      matchedCat,
      matchedEvent.maxParCompte,
      cart,
      matchedEvent.id
    );
    return item.quantity + Math.max(0, extra);
  };

  const handleRecalculate = async () => {
    setRecalculating(true);
    setHolderError(null);
    setCartNotice(null);
    try {
      await recalculateActiveCart();
      setCartNotice('Frais recalculés et délai de réservation prolongé.');
    } catch (err) {
      setHolderError(err instanceof Error ? err.message : 'Impossible de recalculer le panier.');
    } finally {
      setRecalculating(false);
    }
  };

  const handleQuantityChange = async (lineKey: string, nextQty: number) => {
    if (nextQty < 1 || updatingKey) return;
    setHolderError(null);
    setUpdatingKey(lineKey);
    try {
      await updateCartQuantity(lineKey, nextQty);
    } catch (err) {
      setHolderError(
        err instanceof Error ? err.message : 'Impossible de modifier la quantité.'
      );
    } finally {
      setUpdatingKey(null);
    }
  };

  const handleRemoveLine = async (lineKey: string) => {
    if (updatingKey) return;
    setHolderError(null);
    setUpdatingKey(lineKey);
    try {
      await removeFromCart(lineKey);
    } catch (err) {
      setHolderError(err instanceof Error ? err.message : 'Impossible de retirer cet article.');
    } finally {
      setUpdatingKey(null);
    }
  };

  const goCheckout = async () => {
    setHolderError(null);
    if (!user.isLoggedIn) {
      setAuthPromptHighlighted(true);
      setHolderError(
        'Veuillez vous connecter ou créer un compte dans l’encart ci-dessus pour passer au paiement.'
      );
      authPromptRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    for (let i = 0; i < cart.length; i += 1) {
      const item = cart[i];
      const key = cartLineKey(item, i);
      const draft = holdersByLine[key] || {
        mode: 'MOI',
        firstName: '',
        lastName: '',
        phone: user.phone,
      };
      if (draft.mode === 'TIERS') {
        const phoneDigits = draft.phone.replace(/\D/g, '');
        if (!draft.firstName.trim() || !draft.lastName.trim() || phoneDigits.length < 8) {
          setHolderError(
            `Veuillez renseigner le Prénom, le Nom et un Téléphone valide pour le porteur du billet « ${item.categoryName} ».`
          );
          return;
        }
      }
    }

    setLeaving(true);
    try {
      for (let i = 0; i < cart.length; i += 1) {
        const item = cart[i];
        const key = cartLineKey(item, i);
        const lineTarget = item.ligneId || item.categoryId;
        const draft = holdersByLine[key] || {
          mode: 'MOI',
          firstName: '',
          lastName: '',
          phone: user.phone,
        };
        if (draft.mode === 'TIERS') {
          const fullName = `${draft.firstName.trim()} ${draft.lastName.trim()}`.trim();
          await assignLineHolder(lineTarget, 'TIERS', fullName, draft.phone.trim());
        } else {
          await assignLineHolder(lineTarget, 'MOI', user.name, user.phone);
        }
      }
      await recalculateActiveCart().catch(() => undefined);
    } catch (error) {
      setLeaving(false);
      setHolderError(
        error instanceof Error ? error.message : 'Impossible d’enregistrer les porteurs.'
      );
      return;
    }
    setLeaving(false);
    router.push('/paiement');
  };

  const minutes = Math.floor(cartCountdown / 60);
  const seconds = cartCountdown % 60;
  const timeFormatted = `${minutes.toString().padStart(2, '0')}:${seconds
    .toString()
    .padStart(2, '0')}`;

  const grandTotal = cartTotal + cartFees;

  return (
    <div className="min-h-screen flex flex-col app-canvas font-sans">
      <ClientNavbar />
      <main className="flex-1 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-6 w-full space-y-3 sm:space-y-6 pb-24 lg:pb-6">
        {!catalog.ready || !authReady ? (
          <CartBodySkeleton />
        ) : (
        <>
        <BookingStepper current={2} />

        {/* Compte à rebours d'expiration du panier visible en permanence (10 minutes par défaut) */}
        {cart.length > 0 && (
          <div className="sticky top-16 z-30 bg-[#0B1221] text-white border border-white/10 border-b-2 border-b-[#E11D2E] rounded-lg p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2 shadow-md">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-md bg-[#009FE3] flex items-center justify-center text-white shrink-0">
                <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-[11px] font-extrabold uppercase tracking-wider text-[#38BDF8]">
                  Réservation garantie (10 min)
                </p>
                <p className="text-[11px] sm:text-xs text-slate-300 font-medium truncate">
                  Places réservées — libération automatique à expiration :
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleRecalculate()}
                disabled={recalculating}
                className="px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold text-slate-200 inline-flex items-center gap-1.5 transition"
                title="Recalculer les frais et prolonger le délai"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${recalculating ? 'animate-spin' : ''}`} />
                <span className="hidden xs:inline">Actualiser TTL</span>
              </button>
              <div className="font-display text-lg sm:text-2xl font-extrabold bg-white/10 border border-white/20 px-3 sm:px-4 py-1 rounded-md tabular-nums tracking-wider text-[#FDE047] shrink-0">
                {timeFormatted}
              </div>
            </div>
          </div>
        )}

        {cart.length === 0 ? (
          <div className="relative mx-auto my-2 w-full max-w-lg animate-slide-up">
            <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white px-6 py-9 text-center sm:px-10 sm:py-12">
              {cartExpired ? (
                <>
                  <div className="w-14 h-14 rounded-full bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto mb-4">
                    <Clock className="w-7 h-7" />
                  </div>
                  <h2 className="text-lg sm:text-xl font-extrabold text-[#243A79]">
                    Votre réservation a expiré, veuillez recommencer votre sélection
                  </h2>
                  <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-slate-600">
                    Le délai de 10 minutes est écoulé : les places ont été automatiquement libérées et votre panier a été vidé.
                  </p>
                  <Link
                    href="/catalogue"
                    onClick={() => dismissCartExpired()}
                    className="mt-6 inline-flex items-center justify-center rounded-md bg-[#009FE3] hover:bg-[#1E3A8A] px-6 py-3 text-xs font-extrabold text-white transition-colors"
                  >
                    Retour au catalogue
                  </Link>
                </>
              ) : (
                <>
                  <div
                    aria-hidden
                    className="pointer-events-none absolute -top-24 left-1/2 h-48 w-80 -translate-x-1/2 rounded-full bg-[#243A79]/[0.07] blur-2xl"
                  />

                  <div className="relative mx-auto mb-6 h-[112px] w-[112px]">
                    <span
                      aria-hidden
                      className="empty-orbit absolute inset-0 rounded-full border border-dashed border-[#243A79]/25"
                    />
                    <span
                      aria-hidden
                      className="empty-ring absolute inset-2.5 rounded-full border border-[#243A79]/15"
                    />
                    <span className="empty-float absolute inset-0 flex items-center justify-center">
                      <span className="flex h-[68px] w-[68px] items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-[#243A79] shadow-[inset_0_1px_0_#fff,0_12px_18px_-14px_rgba(36,58,121,0.55)]">
                        <ShoppingBag className="h-7 w-7" strokeWidth={1.75} />
                      </span>
                    </span>
                  </div>

                  <h2 className="font-athletic text-lg font-black uppercase text-[#243A79] sm:text-2xl">
                    Votre panier est vide
                  </h2>
                  <p className="mx-auto mt-2 max-w-xs text-xs leading-relaxed text-slate-500">
                    Explorez nos matchs et événements culturels pour choisir vos places.
                  </p>

                  <Link
                    href="/catalogue"
                    className="group relative mt-6 inline-flex items-center justify-center overflow-hidden rounded-md bg-[#009FE3] hover:bg-[#1E3A8A] px-6 py-3 text-xs font-extrabold text-white transition-colors"
                  >
                    <span className="relative z-10">Retour au catalogue</span>
                  </Link>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4">
            {/* Colonne gauche : Articles du panier & Nommer les porteurs */}
            <div className="lg:col-span-8 space-y-4">
              {/* Encart visiteur non connecté (Scénario 5.8 #5) */}
              {!user.isLoggedIn && (
                <div
                  ref={authPromptRef}
                  className={`rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                    authPromptHighlighted
                      ? 'bg-amber-50 border-2 border-[#FF4B26] ring-4 ring-[#FF4B26]/15 shadow-md'
                      : 'bg-blue-50 border border-[#0B94D3]/40'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      {authPromptHighlighted && (
                        <AlertCircle className="w-4 h-4 text-[#FF4B26] shrink-0" />
                      )}
                      <h3 className="text-sm font-extrabold text-[#243A79]">
                        Connectez-vous ou créez un compte pour finaliser votre commande
                      </h3>
                    </div>
                    <p className="text-xs text-slate-600">
                      Votre panier multi-événements est conservé pendant votre authentification, puis vous pourrez confirmer les porteurs de chaque billet.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Link
                      href="/connexion?next=/panier"
                      className="px-4 py-2 rounded-lg bg-[#243A79] hover:bg-[#1b2c5c] text-white text-xs font-bold transition"
                    >
                      Se connecter
                    </Link>
                    <Link
                      href="/inscription?next=/panier"
                      className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 text-[#243A79] border border-[#243A79] text-xs font-bold transition"
                    >
                      Créer un compte
                    </Link>
                  </div>
                </div>
              )}

              {/* Liste des événements / places du panier */}
              <div className="bg-white rounded-lg sm:rounded-xl p-3.5 sm:p-5 border border-slate-200 shadow-sm space-y-3">
                <div className="flex flex-wrap justify-between items-end pb-2 border-b-2 border-[#243A79] gap-2">
                  <div>
                    <p className="section-kicker">Panier multi-événements</p>
                    <h2 className="section-title">Places sélectionnées ({cart.length})</h2>
                  </div>
                  <div className="flex items-center gap-4">
                    <Link
                      href="/catalogue"
                      className="text-xs font-bold text-[#0B94D3] hover:underline"
                    >
                      Ajouter un autre événement
                    </Link>
                    <button
                      type="button"
                      disabled={clearing}
                      onClick={() => {
                        setClearing(true);
                        void clearCart()
                          .catch(() => undefined)
                          .finally(() => setClearing(false));
                      }}
                      className="text-xs font-bold text-rose-600 hover:underline inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      {clearing ? <Spinner className="w-3.5 h-3.5" /> : null}
                      {clearing ? 'Vidage…' : 'Vider le panier'}
                    </button>
                  </div>
                </div>

                {cart.map((item, index) => {
                  const lineKey = cartLineKey(item, index);
                  const isFreeSeating = !item.siegeId && item.occupation !== 'NUMEROTE';
                  const meta = resolveCartLineMeta(item);
                  const lineMax = maxQuantityForLine(item);
                  return (
                    <div
                      key={lineKey}
                      className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-lg bg-slate-50 border border-slate-200 gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        {(meta.eventDate || meta.venueName) && (
                          <span className="font-athletic text-xs font-black uppercase text-[#0B94D3] flex items-center gap-1 flex-wrap">
                            {meta.eventDate ? <span>{meta.eventDate}</span> : null}
                            {meta.venueName ? (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3 h-3 shrink-0" />
                                {meta.venueName}
                              </span>
                            ) : null}
                          </span>
                        )}
                        <h4 className="font-athletic text-sm sm:text-xl font-black uppercase text-[#243A79] leading-tight">
                          {meta.eventTitle}
                        </h4>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                          <span className="px-2 py-0.5 rounded bg-blue-100/70 text-[#243A79] font-bold">
                            Catégorie : {item.categoryName}
                          </span>
                          <span className="text-slate-600 font-semibold">
                            {meta.placementLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 font-semibold">
                          Prix unitaire : {item.price.toLocaleString('fr-FR')} FCFA • Quantité :{' '}
                          {item.quantity}
                        </p>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200 shrink-0">
                        {isFreeSeating ? (
                          <div className="flex items-center border border-slate-300 rounded-lg bg-white overflow-hidden">
                            <button
                              type="button"
                              aria-label="Diminuer la quantité"
                              onClick={() => void handleQuantityChange(lineKey, item.quantity - 1)}
                              disabled={item.quantity <= 1 || updatingKey === lineKey}
                              className="px-2.5 py-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40 font-black text-xs"
                            >
                              -
                            </button>
                            <span className="px-3 py-1 font-athletic text-sm font-black text-slate-900 inline-flex items-center justify-center min-w-8">
                              {updatingKey === lineKey ? <Spinner className="w-3.5 h-3.5" /> : item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label="Augmenter la quantité"
                              onClick={() => void handleQuantityChange(lineKey, item.quantity + 1)}
                              disabled={updatingKey === lineKey || item.quantity >= lineMax}
                              className="px-2.5 py-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40 font-black text-xs"
                            >
                              +
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs font-bold text-slate-700 bg-white border border-slate-200 px-2.5 py-1 rounded">
                            Qté : {item.quantity}
                          </span>
                        )}

                        <div className="text-right">
                          <span className="font-athletic text-lg sm:text-2xl font-black text-[#243A79] leading-none block">
                            {(item.price * item.quantity).toLocaleString('fr-FR')}{' '}
                            <span className="text-xs font-sans font-bold">FCFA</span>
                          </span>
                          <span className="text-[10px] text-slate-400 font-medium">
                            {item.price.toLocaleString('fr-FR')} FCFA / billet
                          </span>
                        </div>

                        <button
                          type="button"
                          aria-label="Supprimer cet article du panier"
                          disabled={updatingKey === lineKey}
                          onClick={() => void handleRemoveLine(lineKey)}
                          className="p-1.5 text-slate-400 hover:text-rose-500 rounded hover:bg-white transition disabled:opacity-50"
                          title="Supprimer"
                        >
                          {updatingKey === lineKey ? (
                            <Spinner className="w-4 h-4" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Formulaire « Nommer les porteurs » pour chaque billet / ligne (CDC Module 3 & Scénario 5.8 #5) */}
              <div className="bg-white rounded-lg sm:rounded-xl p-3.5 sm:p-5 border border-slate-200 shadow-sm space-y-4">
                <div>
                  <h3 className="font-athletic text-sm sm:text-lg font-black uppercase text-[#243A79]">
                    Nommer les porteurs
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Chaque billet est nominatif : <strong>Moi-même</strong> par défaut, ou renseignez le <strong>Prénom</strong>, le <strong>Nom</strong> et le <strong>Téléphone</strong> du porteur.
                  </p>
                </div>

                <div className="space-y-3">
                  {cart.map((item, index) => {
                    const lineKey = cartLineKey(item, index);
                    const meta = resolveCartLineMeta(item);
                    const draft = holdersByLine[lineKey] || {
                      mode: 'MOI',
                      firstName: '',
                      lastName: '',
                      phone: user.phone || '',
                    };
                    return (
                      <div
                        key={`holder-${lineKey}`}
                        className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-[11px] font-extrabold uppercase text-[#0B94D3] block">
                              Billet {index + 1}
                              {item.quantity > 1 ? ` (${item.quantity} places)` : ''} — {meta.eventTitle}
                            </span>
                            <span className="text-xs font-bold text-slate-700">
                              {item.categoryName} • {meta.placementLabel}
                            </span>
                          </div>

                          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                            <button
                              type="button"
                              onClick={() => updateHolderDraft(lineKey, { mode: 'MOI' })}
                              className={`px-3 py-1.5 rounded-md text-xs font-bold transition ${
                                draft.mode === 'MOI'
                                  ? 'bg-[#243A79] text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              Moi-même
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const fav = beneficiaries.find((b) => b.favori) || beneficiaries[0];
                                const parsed = fav ? splitFullName(fav.name) : { firstName: '', lastName: '' };
                                updateHolderDraft(lineKey, {
                                  mode: 'TIERS',
                                  firstName: draft.firstName || fav?.firstname || parsed.firstName,
                                  lastName: draft.lastName || fav?.lastname || parsed.lastName,
                                  phone: draft.phone || fav?.phone || '+237 ',
                                });
                              }}
                              className={`px-3 py-1.5 rounded-md text-xs font-bold transition ${
                                draft.mode === 'TIERS'
                                  ? 'bg-[#243A79] text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              Autre porteur
                            </button>
                          </div>
                        </div>

                        {draft.mode === 'MOI' ? (
                          <p className="text-xs text-slate-600 bg-white border border-slate-200/80 rounded-lg px-3 py-2">
                            Porteur désigné :{' '}
                            <strong className="text-slate-900">
                              {user.isLoggedIn
                                ? `${user.name}${user.phone ? ` (${user.phone})` : ''}`
                                : 'Moi-même (titulaire du compte à la connexion)'}
                            </strong>
                          </p>
                        ) : (
                          <div className="space-y-2.5">
                            {beneficiaries.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] font-bold text-slate-500">
                                  Bénéficiaires enregistrés :
                                </span>
                                {beneficiaries.map((b) => {
                                  const parsed = splitFullName(b.name);
                                  return (
                                    <button
                                      key={b.id}
                                      type="button"
                                      onClick={() =>
                                        updateHolderDraft(lineKey, {
                                          mode: 'TIERS',
                                          firstName: b.firstname || parsed.firstName,
                                          lastName: b.lastname || parsed.lastName,
                                          phone: b.phone,
                                        })
                                      }
                                      className={`px-2.5 py-1 rounded-full text-xs font-bold border inline-flex items-center gap-1 transition ${
                                        draft.phone === b.phone
                                          ? 'bg-blue-50 border-[#0B94D3] text-[#243A79]'
                                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                                      }`}
                                    >
                                      {b.favori && (
                                        <Star className="w-3 h-3 text-amber-500 fill-amber-400" />
                                      )}
                                      <span>{b.name}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                              <div className="space-y-1">
                                <label className="text-[11px] font-bold text-slate-700 block">
                                  Prénom du porteur *
                                </label>
                                <div className="relative">
                                  <input
                                    type="text"
                                    value={draft.firstName}
                                    onChange={(e) =>
                                      updateHolderDraft(lineKey, { firstName: e.target.value })
                                    }
                                    placeholder="Prénom"
                                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#0B94D3]"
                                  />
                                  <User className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5" />
                                </div>
                              </div>

                              <div className="space-y-1">
                                <label className="text-[11px] font-bold text-slate-700 block">
                                  Nom du porteur *
                                </label>
                                <div className="relative">
                                  <input
                                    type="text"
                                    value={draft.lastName}
                                    onChange={(e) =>
                                      updateHolderDraft(lineKey, { lastName: e.target.value })
                                    }
                                    placeholder="Nom"
                                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#0B94D3]"
                                  />
                                  <User className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5" />
                                </div>
                              </div>

                              <div className="space-y-1">
                                <label className="text-[11px] font-bold text-slate-700 block">
                                  Téléphone du porteur *
                                </label>
                                <div className="relative">
                                  <input
                                    type="tel"
                                    value={draft.phone}
                                    onChange={(e) =>
                                      updateHolderDraft(lineKey, { phone: e.target.value })
                                    }
                                    placeholder="+237 6 90 00 00 00"
                                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#0B94D3]"
                                  />
                                  <Phone className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5" />
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Colonne droite : Récapitulatif & Frais de service juste avant le total */}
            <div className="lg:col-span-4 space-y-4">
              <div className="bg-white rounded-lg border border-[#E2E8F0] shadow-sm overflow-hidden lg:sticky lg:top-28">
                <div className="px-5 py-4 bg-[#0B1221] text-white border-b-2 border-[#E11D2E]">
                  <h3 className="font-display text-sm font-extrabold uppercase tracking-wider">
                    Récapitulatif du panier
                  </h3>
                </div>
                <div className="p-5 space-y-4">
                  <div className="space-y-2.5 text-xs border-b border-[#E2E8F0] pb-3">
                    <div className="flex justify-between text-[#475569] font-medium">
                      <span>Sous-total places</span>
                      <span className="font-bold text-[#0B1221] tabular-nums">
                        {cartTotal.toLocaleString('fr-FR')} FCFA
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-[#334155] font-semibold pt-1 border-t border-dashed border-[#E2E8F0]">
                      <span>Frais de service</span>
                      <span className="font-extrabold text-[#0B1221] tabular-nums">
                        {cartFees.toLocaleString('fr-FR')} FCFA
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1 pt-0.5">
                    <div className="flex justify-between items-baseline">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[#475569]">
                        Total à payer
                      </span>
                      <span className="font-display text-2xl font-extrabold text-[#1E3A8A] leading-none tabular-nums">
                        {grandTotal.toLocaleString('fr-FR')}{' '}
                        <span className="text-xs font-bold text-[#64748B]">FCFA</span>
                      </span>
                    </div>
                    <p className="text-[11px] text-[#047857] font-semibold">
                      Aucun frais supplémentaire n&apos;apparaît à l&apos;étape de paiement.
                    </p>
                  </div>

                  {cartNotice && (
                    <p className="text-xs font-semibold text-[#047857]">{cartNotice}</p>
                  )}
                  {holderError && (
                    <p className="text-xs font-semibold text-[#E11D2E]">{holderError}</p>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      void goCheckout();
                    }}
                    disabled={leaving}
                    className="hidden sm:flex w-full h-11 px-4 rounded-md bg-[#009FE3] hover:bg-[#1E3A8A] text-white text-xs font-extrabold transition-colors shadow-sm items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {leaving ? (
                      <ButtonLoader label="Préparation…" />
                    ) : (
                      <>
                        <span>Passer au paiement</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                  <div className="p-3 bg-[#F8FAFC] rounded-md border border-[#E2E8F0] flex items-start gap-2 text-xs text-[#475569]">
                    <ShieldCheck className="w-4 h-4 text-[#047857] flex-shrink-0 mt-0.5" />
                    <p className="text-[11px] leading-tight">
                      Transactions protégées par la passerelle de paiement certifiée NGSER.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
        </>
        )}
      </main>

      {catalog.ready && authReady && cart.length > 0 && (
        <div className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-3 shadow-[0_-6px_20px_rgba(15,23,42,0.08)]">
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-400">Total</p>
            <p className="text-base font-black text-[#243A79] leading-none">
              {grandTotal.toLocaleString('fr-FR')} FCFA
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              void goCheckout();
            }}
            disabled={leaving}
            className="h-11 px-4 rounded-md bg-[#009FE3] hover:bg-[#1E3A8A] text-white text-xs font-extrabold uppercase flex items-center gap-1.5 disabled:opacity-60 transition-colors"
          >
            {leaving ? (
              <ButtonLoader label="Préparation…" />
            ) : (
              <>
                Passer au paiement
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      )}

      <ClientFooter />
    </div>
  );
}
