'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import ClientNavbar from '@/components/layout/ClientNavbar';
import ClientFooter from '@/components/layout/ClientFooter';
import BookingStepper from '@/components/layout/BookingStepper';
import { useApp } from '@/context/AppContext';
import {
  fetchOrderById,
  fetchPayment,
  fetchTicketQr,
  formatTicketCode,
  Order,
  Paiement,
  persistPaymentReturn,
  readQrImage,
  readQrPayload,
  readLastCheckout,
  readStoredPaymentReturn,
  refreshPayment,
} from '@/lib/commerceApi';
import {
  formatPaymentDate,
  paymentMethodLabel,
  paymentStatutLabel,
} from '@/lib/paymentReturnParams';
import {
  CheckCircle2,
  Calendar,
  MapPin,
  ShieldCheck,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  CreditCard,
} from 'lucide-react';
import StadiumLoader from '@/components/ui/StadiumLoader';

interface LastCheckout {
  commandeId?: string;
  reference?: string;
  paiementId?: string;
  statut?: string | null;
  total?: number;
}

export default function PaymentResultPage() {
  const searchParams = useSearchParams();
  const { tickets, user, refreshAccount } = useApp();

  const urlPaiementId =
    searchParams.get('paiementId') || searchParams.get('paymentId') || undefined;
  const urlCommandeId =
    searchParams.get('commandeId') || searchParams.get('orderId') || undefined;
  const urlOrderRef =
    searchParams.get('order_id') || searchParams.get('ref_momo') || undefined;
  const urlTransactionId =
    searchParams.get('transactionId') || searchParams.get('transaction_id') || undefined;
  const urlWallet = searchParams.get('wallet') || undefined;
  const urlAmountRaw =
    searchParams.get('paid_transaction_amount') ||
    searchParams.get('transaction_amount') ||
    undefined;
  const urlAmount =
    urlAmountRaw != null && !Number.isNaN(Number(urlAmountRaw))
      ? Number(urlAmountRaw)
      : undefined;
  const [checkout, setCheckout] = useState<LastCheckout | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [payment, setPayment] = useState<Paiement | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  const [orderDone, setOrderDone] = useState(false);
  const [paymentDone, setPaymentDone] = useState(false);
  const [liveQrUrl, setLiveQrUrl] = useState('');
  const [qrLoading, setQrLoading] = useState(false);

  useEffect(() => {
    setCheckout(readLastCheckout());
    setPayment(readStoredPaymentReturn());
    setStorageReady(true);
  }, []);

  const activeCommandeId = urlCommandeId || checkout?.commandeId || payment?.commandeId || order?.id;
  const activePaiementId = urlPaiementId || checkout?.paiementId || payment?.id || order?.paiementId;

  useEffect(() => {
    if (!storageReady) return;
    if (!activeCommandeId) {
      setOrderDone(true);
      return;
    }
    let cancelled = false;
    setOrderDone(false);
    fetchOrderById(activeCommandeId, user.name)
      .then((ord) => {
        if (!cancelled) setOrder(ord);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setOrderDone(true);
      });
    return () => {
      cancelled = true;
    };
  }, [storageReady, activeCommandeId, user.name]);

  useEffect(() => {
    if (!storageReady) return;
    if (!activePaiementId) {
      setPaymentDone(true);
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const started = Date.now();
    setPaymentDone(false);

    const terminal = (statut?: string | null) => {
      const value = (statut || '').toUpperCase();
      return (
        value === 'REUSSI' ||
        value === 'ECHOUE' ||
        value === 'ECHOUEE' ||
        value === 'REFUSE' ||
        value === 'REMBOURSE' ||
        value === 'ANNULE' ||
        value === 'ANNULEE'
      );
    };

    const checkPaiement = async () => {
      try {
        const current = await fetchPayment(activePaiementId);
        const next = terminal(current.statut)
          ? current
          : await refreshPayment(activePaiementId).catch(() => current);
        if (cancelled) return;
        setPayment(next);
        persistPaymentReturn(next);
        if (next.statut === 'REUSSI') void refreshAccount(user.name);
        if (terminal(next.statut) || Date.now() - started > 90000) {
          setPaymentDone(true);
          return;
        }
        timer = setTimeout(() => {
          void checkPaiement();
        }, 4000);
      } catch (_ignored) {
        if (!cancelled) setPaymentDone(true);
      }
    };

    void checkPaiement();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [storageReady, activePaiementId, refreshAccount, user.name]);

  useEffect(() => {
    const paid =
      payment?.statut === 'REUSSI' ||
      checkout?.statut === 'REUSSI' ||
      order?.status === 'paid' ||
      order?.paymentStatus === 'REUSSI';
    const matchedTicket =
      tickets.find((item) => item.status === 'active' && item.orderId === activeCommandeId) ||
      tickets.find((item) => item.status === 'active') ||
      tickets[0];

    if (!paid || !matchedTicket?.id) {
      setLiveQrUrl('');
      return;
    }
    if (matchedTicket.qrCodeUrl && !matchedTicket.qrCodeUrl.includes('api.qrserver.com')) {
      setLiveQrUrl(matchedTicket.qrCodeUrl);
      return;
    }
    let cancelled = false;
    setQrLoading(true);
    fetchTicketQr(matchedTicket.id)
      .then(async (qr) => {
        if (cancelled) return;
        const embedded = readQrImage(qr);
        const payload = readQrPayload(qr);
        if (embedded) {
          setLiveQrUrl(embedded);
          return;
        }
        if (!payload) {
          setLiveQrUrl('');
          return;
        }
        const { toQrDataUrl } = await import('@/lib/qrCode');
        setLiveQrUrl(await toQrDataUrl(payload));
      })
      .catch(() => {
        if (!cancelled) setLiveQrUrl('');
      })
      .finally(() => {
        if (!cancelled) setQrLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [
    payment?.statut,
    checkout?.statut,
    order?.status,
    order?.paymentStatus,
    tickets,
    activeCommandeId,
  ]);

  const handleManualRefresh = async () => {
    if (!activePaiementId) return;
    setIsRefreshing(true);
    try {
      const refreshed = await refreshPayment(activePaiementId).catch(() =>
        fetchPayment(activePaiementId)
      );
      setPayment(refreshed);
      persistPaymentReturn(refreshed);
      if (refreshed.statut === 'REUSSI') {
        await refreshAccount(user.name);
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  const ticket =
    tickets.find((item) => item.status === 'active' && item.orderId === activeCommandeId) ||
    tickets.find((item) => item.status === 'active') ||
    tickets[0];

  const rawCode =
    ticket?.ticketNumber || order?.orderNumber || checkout?.reference || urlOrderRef || '';
  const ticketCode = rawCode ? formatTicketCode(rawCode, ticket?.eventDate || order?.eventDate) : '—';

  const currentStatus =
    payment?.statut ||
    order?.paymentStatus ||
    (order?.status === 'paid' ? 'REUSSI' : undefined) ||
    checkout?.statut ||
    'INITIE';

  const isSuccess = currentStatus === 'REUSSI' || order?.status === 'paid';
  const isFailed = currentStatus === 'ECHOUE' || order?.status === 'failed';
  const displayQrUrl = liveQrUrl || ticket?.qrCodeUrl || '';

  const bootLoading =
    !storageReady ||
    (Boolean(activeCommandeId) && !orderDone) ||
    (Boolean(activePaiementId) && !paymentDone);

  const amount =
    payment?.montant ?? order?.totalAmount ?? checkout?.total ?? urlAmount ?? null;

  const detailRow = (label: string, value: React.ReactNode) => (
    <div className="flex flex-col gap-0.5 py-2.5 px-3 rounded-xl bg-slate-50/80">
      <dt className="text-[11px] font-medium text-slate-500">{label}</dt>
      <dd className="text-sm font-semibold text-slate-800 break-all">{value}</dd>
    </div>
  );

  const statusBadgeClass = isSuccess
    ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
    : isFailed
      ? 'text-rose-800 bg-rose-50 border-rose-200'
      : 'text-amber-900 bg-amber-50 border-amber-200';

  const statusPanelBorder = isSuccess
    ? 'border-emerald-200'
    : isFailed
      ? 'border-rose-200'
      : 'border-amber-200';

  return (
    <div className="min-h-screen flex flex-col app-canvas font-sans">
      <ClientNavbar />
      <main className="flex-1 max-w-3xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 w-full space-y-5 sm:space-y-6">
        <BookingStepper current={4} />

        {bootLoading ? (
          <div className="bg-white/90 rounded-2xl border border-slate-200/80 shadow-sm">
            <StadiumLoader
              label="Statut du paiement"
              sublabel="Vérification du statut auprès de la passerelle NGSER"
            />
          </div>
        ) : (
          <>
            <header
              className={`rounded-lg border bg-white shadow-sm overflow-hidden ${statusPanelBorder}`}
            >
              <div className="h-1 bg-gradient-to-r from-[#0B1221] via-[#1E3A8A] to-[#E11D2E]" />
              <div className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div className="flex gap-4">
                  <div
                    className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 border ${statusBadgeClass}`}
                  >
                    {isSuccess ? (
                      <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                    ) : isFailed ? (
                      <AlertCircle className="w-6 h-6 text-rose-600" />
                    ) : (
                      <RefreshCw
                        className={`w-6 h-6 text-amber-700 ${isRefreshing ? 'animate-spin' : ''}`}
                      />
                    )}
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-slate-500">
                        Commande n° {order?.orderNumber || checkout?.reference || ticketCode}
                      </span>
                      {isSuccess && (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-emerald-600 text-white">
                          Payé
                        </span>
                      )}
                    </div>
                    <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1E3A8A] tracking-tight">
                      {isSuccess
                        ? 'Confirmation de commande'
                        : isFailed
                          ? 'Échec du paiement'
                          : 'Confirmation en cours'}
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-lg">
                      {isSuccess
                        ? `Vos billets sont envoyés automatiquement par e-mail (PDF A4, un fichier par billet) et par SMS (lien sécurisé)${user.phone ? ` au ${user.phone}` : ''}, et sont disponibles immédiatement dans l’espace « Mes billets ».`
                        : isFailed
                          ? 'Le paiement n’a pas abouti. La commande demeure en attente : un nouveau paiement peut être lancé.'
                          : 'La confirmation vient de la passerelle NGSER. Vous pouvez actualiser le statut si la notification n’est pas encore arrivée.'}
                    </p>
                  </div>
                </div>

                {!isSuccess && !isFailed && activePaiementId && (
                  <button
                    type="button"
                    onClick={() => void handleManualRefresh()}
                    disabled={isRefreshing}
                    className="py-2 px-3.5 rounded-lg text-xs font-bold text-[#243A79] bg-slate-50 hover:bg-slate-100 border border-slate-200 transition inline-flex items-center gap-2 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                    {isRefreshing ? 'Vérification…' : 'Actualiser'}
                  </button>
                )}
              </div>

              {/* Boutons de reprise en cas d'échec (Scénario 5.10) */}
              {isFailed && (
                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
                  <Link
                    href={
                      activeCommandeId
                        ? `/paiement?commandeId=${encodeURIComponent(activeCommandeId)}`
                        : '/paiement'
                    }
                    className="py-2.5 px-4 rounded-md text-xs font-extrabold text-white bg-[#009FE3] hover:bg-[#1E3A8A] transition-colors inline-flex items-center gap-1.5"
                  >
                    <span>Relancer le paiement</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              )}
              </div>
            </header>

            <section className="rounded-lg border border-[#E2E8F0] bg-white shadow-sm p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center">
                  <CreditCard className="w-4 h-4 text-[#243A79]" />
                </div>
                <h2 className="text-base font-extrabold text-[#243A79]">
                  Récapitulatif de la transaction
                </h2>
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-2">
                {detailRow(
                  'Statut',
                  <span
                    className={
                      isSuccess
                        ? 'text-emerald-700 font-extrabold'
                        : isFailed
                          ? 'text-rose-700 font-extrabold'
                          : 'text-amber-800 font-extrabold'
                    }
                  >
                    {isSuccess ? 'Payé' : paymentStatutLabel(currentStatus)}
                  </span>
                )}
                {detailRow(
                  'Montant réglé',
                  amount != null ? `${Number(amount).toLocaleString('fr-FR')} FCFA` : '—'
                )}
                {detailRow(
                  'Numéro de commande',
                  order?.orderNumber ||
                    payment?.commandeReference ||
                    checkout?.reference ||
                    urlOrderRef ||
                    '—'
                )}
                {detailRow('Identifiant billet unique', ticketCode)}
                {detailRow('N° transaction', payment?.transactionId || urlTransactionId || payment?.orderId || '—')}
                {detailRow(
                  'Moyen de paiement',
                  paymentMethodLabel(payment?.provider, payment?.wallet || urlWallet)
                )}
                {detailRow('Date de la transaction', formatPaymentDate(payment?.createdAt))}
                {order?.ticketsCount != null
                  ? detailRow('Nombre de billets', String(order.ticketsCount))
                  : null}
              </dl>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#0B94D3] uppercase">
                    Billet électronique officiel
                  </p>
                  <h2 className="text-lg font-extrabold text-[#243A79] leading-snug">
                    {ticket?.eventTitle || order?.eventTitle || 'Événement'}
                  </h2>
                </div>
                <span className="text-xs font-bold text-[#243A79] bg-blue-50 border border-blue-100 px-2.5 py-1 rounded-lg shrink-0">
                  {ticket?.categoryName || 'Catégorie'}
                </span>
              </div>

              <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-5 gap-6">
                <div className="md:col-span-3 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50">
                      <Calendar className="w-4 h-4 text-[#0B94D3] shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs text-slate-500">Date & heure</p>
                        <p className="font-bold text-slate-800">
                          {ticket?.eventDate || order?.eventDate || '—'}
                          {ticket?.eventTime ? ` · ${ticket.eventTime}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50">
                      <MapPin className="w-4 h-4 text-[#0B94D3] shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs text-slate-500">Lieu</p>
                        <p className="font-bold text-slate-800">
                          {ticket?.venueName
                            ? `${ticket.venueName}${ticket.city ? `, ${ticket.city}` : ''}`
                            : '—'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <ul className="text-sm text-slate-600 space-y-1.5">
                    {(ticket?.zone || ticket?.seat) && (
                      <li>
                        <span className="text-slate-500">Zone / Placement · </span>
                        <span className="font-bold text-slate-800">
                          {[ticket.zone, ticket.seat].filter(Boolean).join(' • ')}
                        </span>
                      </li>
                    )}
                    <li>
                      <span className="text-slate-500">Porteur · </span>
                      <span className="font-bold text-slate-800">
                        {ticket?.holderName || user.name || '—'}
                      </span>
                    </li>
                    <li>
                      <span className="text-slate-500">Identifiant unique · </span>
                      <span className="font-mono text-xs font-bold text-[#243A79]">
                        {ticketCode}
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="md:col-span-2 flex flex-col items-center text-center p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-xs font-bold text-[#243A79] mb-3">QR code signé cryptographiquement</p>
                  <div className="w-full max-w-[152px] aspect-square p-2 bg-white rounded-xl border border-slate-200 flex items-center justify-center">
                    {isSuccess && displayQrUrl ? (
                      <img
                        src={displayQrUrl}
                        alt="QR code du billet"
                        className="w-full h-full object-contain"
                      />
                    ) : qrLoading && isSuccess ? (
                      <div className="w-6 h-6 border-2 border-slate-200 border-t-[#243A79] rounded-full animate-spin" />
                    ) : (
                      <div className="px-2 text-[11px] leading-snug text-slate-400">
                        {!isSuccess
                          ? 'Le QR apparaît dès confirmation du paiement.'
                          : 'Émission du QR sécurisé en cours…'}
                      </div>
                    )}
                  </div>
                  <Link
                    href="/compte?tab=billets"
                    className="mt-3 text-xs font-bold text-[#0B94D3] hover:underline"
                  >
                    Afficher QR code plein écran
                  </Link>
                </div>
              </div>

              <div className="px-5 sm:px-6 py-3 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-500">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                QR code signé cryptographiquement (Ed25519), régénéré dynamiquement à l&apos;affichage et contrôlable hors ligne.
              </div>
            </section>


            <div className="flex justify-center pt-1">
              <Link
                href="/catalogue"
                className="py-2.5 px-5 rounded-lg text-xs font-bold text-slate-600 hover:text-[#243A79] hover:bg-white border border-slate-200 transition"
              >
                Retour au catalogue
              </Link>
            </div>
          </>
        )}
      </main>

      <ClientFooter />
    </div>
  );
}
