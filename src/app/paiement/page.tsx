'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import ClientNavbar from '@/components/layout/ClientNavbar';
import ClientFooter from '@/components/layout/ClientFooter';
import BookingStepper from '@/components/layout/BookingStepper';
import { useApp } from '@/context/AppContext';
import AuthGuard from '@/components/auth/AuthGuard';
import { fetchOrderById, Order } from '@/lib/commerceApi';
import { ShieldCheck, Lock, ArrowRight, AlertCircle, Clock } from 'lucide-react';
import StadiumLoader from '@/components/ui/StadiumLoader';

export default function PaiementPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen app-canvas flex items-center justify-center">
          <div className="w-5 h-5 border-2 border-slate-300 border-t-[#243A79] rounded-full animate-spin" />
        </div>
      }
    >
      <PaiementContent />
    </Suspense>
  );
}

function PaiementContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const commandeIdParam = searchParams.get('commandeId') || undefined;

  const { cart, cartTotal, cartFees, cartCountdown, checkoutCart, user, authReady } = useApp();
  const [existingOrder, setExistingOrder] = useState<Order | null>(null);
  const [loadingOrder, setLoadingOrder] = useState(Boolean(commandeIdParam));
  const [isProcessing, setIsProcessing] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [pendingCommandeId, setPendingCommandeId] = useState<string | undefined>(commandeIdParam);

  useEffect(() => {
    if (!commandeIdParam) return;
    let cancelled = false;
    setLoadingOrder(true);
    fetchOrderById(commandeIdParam, user.name)
      .then((order) => {
        if (!cancelled) setExistingOrder(order);
      })
      .catch(() => {
        if (!cancelled) setExistingOrder(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingOrder(false);
      });
    return () => {
      cancelled = true;
    };
  }, [commandeIdParam, user.name]);

  const subTotal = existingOrder ? existingOrder.amount : cartTotal;
  const serviceFees = existingOrder ? existingOrder.fees : cartFees;
  const grandTotal = existingOrder
    ? existingOrder.totalAmount
    : (cartTotal > 0 ? cartTotal : 0) + (cartFees > 0 ? cartFees : 0);

  const minutes = Math.floor(cartCountdown / 60);
  const seconds = cartCountdown % 60;
  const cartTimerFormatted = `${minutes.toString().padStart(2, '0')}:${seconds
    .toString()
    .padStart(2, '0')}`;

  const alreadyPaid = existingOrder?.status === 'paid' || existingOrder?.paymentStatus === 'REUSSI';

  const goToStatus = (commandeId?: string, paiementId?: string) => {
    const params = new URLSearchParams();
    if (commandeId) params.set('commandeId', commandeId);
    if (paiementId) params.set('paiementId', paiementId);
    const query = params.toString();
    router.push(query ? `/paiement/statut?${query}` : '/paiement/statut');
  };

  const executePayment = async () => {
    setPayError(null);
    if (alreadyPaid) {
      goToStatus(existingOrder?.id || commandeIdParam, existingOrder?.paiementId);
      return;
    }

    setIsProcessing(true);
    try {
      const paiement = await checkoutCart(pendingCommandeId || commandeIdParam);
      if (paiement.commandeId) {
        setPendingCommandeId(paiement.commandeId);
      }
      if (paiement.statut === 'REUSSI') {
        goToStatus(paiement.commandeId, paiement.paiementId);
        return;
      }
      if (paiement.paymentUrl) {
        window.location.assign(paiement.paymentUrl);
        return;
      }
      goToStatus(paiement.commandeId, paiement.paiementId);
    } catch (error) {
      const errWithMeta = error as Error & { commandeId?: string };
      if (errWithMeta?.commandeId) {
        setPendingCommandeId(errWithMeta.commandeId);
        fetchOrderById(errWithMeta.commandeId, user.name)
          .then((ord) => setExistingOrder(ord))
          .catch(() => undefined);
      }
      setIsProcessing(false);
      setPayError(
        error instanceof Error
          ? error.message
          : 'La transaction a échoué. Vous pouvez relancer le paiement.'
      );
    }
  };

  const handlePay = (e: React.FormEvent) => {
    e.preventDefault();
    void executePayment();
  };

  return (
    <AuthGuard>
      <div className="min-h-screen flex flex-col app-canvas font-sans">
        <ClientNavbar />
        <main className="flex-1 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-6 w-full space-y-4">
          <BookingStepper current={3} />

          {loadingOrder || !authReady ? (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
              <StadiumLoader
                label="Chargement de la commande"
                sublabel="Récupération du récapitulatif et du montant à régler"
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
              <div className="lg:col-span-5 space-y-4">
                <div className="bg-[#0B1221] text-white rounded-lg p-4 border border-white/10 border-b-2 border-b-[#E11D2E] flex items-center justify-between gap-3 shadow-sm">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-md bg-[#009FE3]/20 border border-[#38BDF8]/40 flex items-center justify-center text-[#38BDF8]">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-[11px] font-extrabold uppercase text-[#38BDF8]">
                        Réservation garantie
                      </p>
                      <p className="text-xs text-slate-300">Temps restant avant expiration :</p>
                    </div>
                  </div>
                  <span className="font-display text-xl font-extrabold tabular-nums text-[#FDE047] bg-white/10 border border-white/20 px-3 py-1 rounded-md">
                    {cartTimerFormatted}
                  </span>
                </div>

                <div className="bg-white rounded-lg border border-[#E2E8F0] shadow-sm overflow-hidden">
                  <div className="px-5 py-3.5 bg-[#F8FAFC] border-b border-[#E2E8F0]">
                    <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#1E3A8A]">
                      Récapitulatif de commande
                    </h2>
                  </div>
                  <div className="p-5 space-y-4">

                  {existingOrder ? (
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1 text-xs">
                      <p className="font-extrabold text-[#243A79] text-sm">
                        {existingOrder.eventTitle}
                      </p>
                      <p className="text-slate-600">
                        Réf. {existingOrder.orderNumber} • {existingOrder.ticketsCount} billet(s)
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {cart.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          Aucune ligne à régler. Reprenez un panier ou une commande en attente.
                        </p>
                      ) : (
                        cart.map((item, idx) => (
                          <div
                            key={`${item.categoryId}-${idx}`}
                            className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-extrabold text-[#243A79]">{item.eventTitle}</span>
                              <span className="font-bold text-slate-900 shrink-0">
                                {(item.price * item.quantity).toLocaleString('fr-FR')} FCFA
                              </span>
                            </div>
                            <p className="text-slate-500">
                              {item.eventDate}
                              {item.venueName ? ` • ${item.venueName}` : ''}
                            </p>
                            <p className="text-slate-700 font-semibold">
                              {item.quantity} × {item.categoryName}
                              {item.selectedSeats?.[0] ? ` (${item.selectedSeats[0]})` : ''}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  <div className="space-y-2 text-xs border-t border-slate-100 pt-3">
                    <div className="flex justify-between text-slate-600">
                      <span>Sous-total billets</span>
                      <span className="font-bold text-slate-900">
                        {subTotal.toLocaleString('fr-FR')} FCFA
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Frais de service</span>
                      <span className="font-bold text-slate-900">
                        {serviceFees.toLocaleString('fr-FR')} FCFA
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1 border-t border-slate-200 pt-3">
                    <div className="flex justify-between items-baseline">
                      <span className="text-sm font-extrabold uppercase text-[#243A79]">
                        TOTAL À PAYER
                      </span>
                      <span className="text-2xl font-extrabold text-[#243A79]">
                        {grandTotal.toLocaleString('fr-FR')}{' '}
                        <span className="text-xs font-bold text-slate-500">FCFA</span>
                      </span>
                    </div>
                    <p className="text-[11px] font-semibold text-[#047857]">
                      Aucun frais supplémentaire n&apos;est ajouté à l&apos;étape de paiement.
                    </p>
                  </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 space-y-4">
                <div className="bg-white rounded-lg p-5 sm:p-6 border border-[#E2E8F0] shadow-sm space-y-5">
                  <div className="border-b border-[#E2E8F0] pb-3">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#009FE3]">
                      Étape 3 sur 4
                    </p>
                    <h1 className="font-display text-xl font-extrabold text-[#1E3A8A]">
                      Paiement NGSER
                    </h1>
                  </div>

                  <form onSubmit={handlePay} className="space-y-4">
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-sm text-slate-700 leading-relaxed">
                      <p>
                        Le moyen de paiement se choisit sur la page sécurisée NGSER (mobile money ou carte). Aucune coordonnée n&apos;est saisie sur NGTICKET.
                      </p>
                      <p className="text-xs text-slate-500">
                        La commande est créée, puis une session de paiement est ouverte. Si la passerelle confirme tout de suite, les billets sont émis. Sinon vous êtes envoyé vers l&apos;adresse de paiement. Un refus marque le paiement en échec : la commande demeure en attente et un nouveau paiement peut être lancé.
                      </p>
                    </div>

                    {payError && (
                      <div className="p-4 rounded-xl bg-rose-50 border border-rose-200">
                        <div className="flex items-start gap-2 text-xs font-semibold text-rose-800">
                          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                          <span>{payError}</span>
                        </div>
                      </div>
                    )}

                    {alreadyPaid ? (
                      <button
                        type="button"
                        onClick={() => goToStatus(existingOrder?.id, existingOrder?.paiementId)}
                        className="w-full py-3.5 px-6 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm transition shadow-md flex items-center justify-center gap-2"
                      >
                        <span>Commande déjà payée — voir la confirmation</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={isProcessing || loadingOrder || grandTotal <= 0}
                        className="w-full h-11 px-6 rounded-md bg-[#009FE3] hover:bg-[#1E3A8A] text-white font-extrabold text-xs transition-colors shadow-sm flex items-center justify-center gap-2 disabled:opacity-50"
                      >
                        {isProcessing ? (
                          <>
                            <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            <span>Ouverture de la session NGSER…</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-4 h-4" />
                            <span>Payer {grandTotal.toLocaleString('fr-FR')} FCFA</span>
                            <ArrowRight className="w-4 h-4" />
                          </>
                        )}
                      </button>
                    )}
                  </form>

                  <div className="pt-4 border-t border-slate-100 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-700">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Vos paiements sont 100 % sécurisés</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {['PCI DSS', 'Verified by Visa', 'Mastercard SecureCode'].map((label) => (
                        <span
                          key={label}
                          className="inline-flex items-center rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-extrabold uppercase tracking-wide text-slate-700"
                        >
                          {label}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>

        <ClientFooter />
      </div>
    </AuthGuard>
  );
}
