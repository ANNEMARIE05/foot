'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import ClientNavbar from '@/components/layout/ClientNavbar';
import ClientFooter from '@/components/layout/ClientFooter';
import { useApp } from '@/context/AppContext';
import AuthGuard from '@/components/auth/AuthGuard';
import { DEFAULT_INDICATIF, INDICATIF_OPTIONS, phonePlaceholder } from '@/lib/authApi';
import {
  cancelTransfer,
  confirmTransfer,
  fetchMyTransfers,
  formatTicketCode,
  TransfertRow,
} from '@/lib/commerceApi';
import {
  Share2,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  Phone,
  User,
  Mail,
  Users,
} from 'lucide-react';
import { ButtonLoader, Spinner } from '@/components/ui/Spinner';
import { TransferListSkeleton } from '@/components/ui/PageSkeletons';
import { syncNotificationTokenWithBackend } from '@/lib/notificationsApi';

type RecipientMode = 'saved' | 'manual';

function isEventAlreadyStarted(eventDate: string, eventTime: string): boolean {
  if (!eventDate) return false;
  const isoCandidate = eventTime
    ? `${eventDate}T${eventTime.slice(0, 5)}:00`
    : `${eventDate}T23:59:59`;
  const parsed = new Date(isoCandidate);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.getTime() <= Date.now();
}

function TransfertsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedTicketId = searchParams.get('ticketId');
  const { tickets, transferTicket, beneficiaries, user, refreshAccount, updateNotificationConsents } = useApp();

  const transferableTickets = tickets.filter(
    (t) =>
      t.status === 'active' &&
      (t.transferCount ?? 0) < 1 &&
      !isEventAlreadyStarted(t.eventDate, t.eventTime)
  );

  const [selectedTicketId, setSelectedTicketId] = useState<string>(
    preselectedTicketId || (transferableTickets[0]?.id ?? '')
  );
  const [recipientMode, setRecipientMode] = useState<RecipientMode>(
    beneficiaries.length > 0 ? 'saved' : 'manual'
  );
  const [selectedBeneficiaryId, setSelectedBeneficiaryId] = useState<string>(
    beneficiaries.find((b) => b.favori)?.id || beneficiaries[0]?.id || ''
  );
  const [indicatif, setIndicatif] = useState(DEFAULT_INDICATIF);
  const [manualPhone, setManualPhone] = useState('');
  const [manualFirstName, setManualFirstName] = useState('');
  const [manualLastName, setManualLastName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');

  const [step, setStep] = useState<1 | 2>(1);
  const [confirmedWarning, setConfirmedWarning] = useState(false);
  const [notifyPush, setNotifyPush] = useState(true);
  const [notifySms, setNotifySms] = useState(true);
  const [isTransferring, setIsTransferring] = useState(false);
  const [successTransfer, setSuccessTransfer] = useState(false);
  const [transferError, setTransferError] = useState<string | null>(null);
  const [myTransfers, setMyTransfers] = useState<TransfertRow[]>([]);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);

  useEffect(() => {
    if (!user.isLoggedIn) {
      setHistoryLoading(false);
      return;
    }
    setHistoryLoading(true);
    void fetchMyTransfers()
      .then(setMyTransfers)
      .catch(() => setMyTransfers([]))
      .finally(() => setHistoryLoading(false));
  }, [successTransfer, user.isLoggedIn]);

  useEffect(() => {
    if (!selectedTicketId && transferableTickets[0]?.id) {
      setSelectedTicketId(transferableTickets[0].id);
    }
  }, [transferableTickets, selectedTicketId]);

  useEffect(() => {
    if (beneficiaries.length > 0 && !selectedBeneficiaryId) {
      const fav = beneficiaries.find((b) => b.favori) || beneficiaries[0];
      setSelectedBeneficiaryId(fav.id);
    }
  }, [beneficiaries, selectedBeneficiaryId]);

  const selectedTicket = tickets.find((t) => t.id === selectedTicketId);
  const chosenBeneficiary = beneficiaries.find((b) => b.id === selectedBeneficiaryId);

  const resolvedRecipient = (() => {
    if (recipientMode === 'saved' && chosenBeneficiary) {
      return {
        name: chosenBeneficiary.name,
        phone: chosenBeneficiary.phone,
        email: chosenBeneficiary.email || '',
      };
    }
    const cleanDigits = manualPhone.trim().replace(/\s+/g, '');
    const fullPhone = cleanDigits.startsWith('+')
      ? cleanDigits
      : `${indicatif}${cleanDigits.replace(/^0+/, '')}`;
    const fullName = `${manualFirstName.trim()} ${manualLastName.trim()}`.trim();
    return {
      name: fullName,
      phone: cleanDigits ? fullPhone : '',
      email: recipientEmail.trim(),
    };
  })();

  const handleGoToConfirmStep = (e: React.FormEvent) => {
    e.preventDefault();
    setTransferError(null);
    if (!selectedTicket) {
      setTransferError('Veuillez sélectionner un billet actif transférable.');
      return;
    }
    if ((selectedTicket.transferCount ?? 0) >= 1 || selectedTicket.status !== 'active') {
      setTransferError('Ce billet a déjà été transféré et ne peut pas être cédé une seconde fois.');
      return;
    }
    if (isEventAlreadyStarted(selectedTicket.eventDate, selectedTicket.eventTime)) {
      setTransferError("Le transfert n'est plus autorisé après le début de l'événement.");
      return;
    }
    const phoneDigits = resolvedRecipient.phone.replace(/\D/g, '');
    if (phoneDigits.length < 8) {
      setTransferError('Veuillez renseigner un numéro de téléphone destinataire valide.');
      return;
    }
    const myPhoneDigits = (user.phone || '').replace(/\D/g, '');
    if (myPhoneDigits && phoneDigits.endsWith(myPhoneDigits.slice(-8))) {
      setTransferError('Vous ne pouvez pas transférer un billet vers votre propre numéro.');
      return;
    }
    setConfirmedWarning(false);
    setStep(2);
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicketId || !resolvedRecipient.phone || !confirmedWarning) return;

    setIsTransferring(true);
    setTransferError(null);
    try {
      if (notifyPush !== user.consentementPush || notifySms !== user.consentementSms) {
        await updateNotificationConsents({
          ...(notifyPush !== user.consentementPush ? { consentementPush: notifyPush } : {}),
          ...(notifySms !== user.consentementSms ? { consentementSms: notifySms } : {}),
        });
      }
      if (notifyPush) {
        await syncNotificationTokenWithBackend().catch(() => undefined);
      }
      const ok = await transferTicket(
        selectedTicketId,
        resolvedRecipient.name,
        resolvedRecipient.phone,
        resolvedRecipient.email || undefined
      );
      if (!ok) throw new Error('Ce billet ne peut pas être transféré.');
      setIsTransferring(false);
      setSuccessTransfer(true);
      await fetchMyTransfers().then(setMyTransfers).catch(() => undefined);
      await refreshAccount(user.name);
      setTimeout(() => {
        router.push('/compte');
      }, 1500);
    } catch (error) {
      setIsTransferring(false);
      setTransferError(error instanceof Error ? error.message : 'Transfert impossible.');
    }
  };

  const handleConfirmPending = async (id: string) => {
    setActionBusyId(id);
    try {
      const updated = await confirmTransfer(id);
      setMyTransfers((prev) => prev.map((t) => (t.id === id ? updated : t)));
      await refreshAccount(user.name);
    } catch (error) {
      setTransferError(error instanceof Error ? error.message : 'Confirmation impossible.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleCancelPending = async (id: string) => {
    setActionBusyId(id);
    try {
      await cancelTransfer(id);
      setMyTransfers((prev) => prev.map((t) => (t.id === id ? { ...t, statut: 'ANNULE' } : t)));
      await refreshAccount(user.name);
    } catch (error) {
      setTransferError(error instanceof Error ? error.message : 'Annulation impossible.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleCopyLink = (token: string) => {
    const url = `${window.location.origin}/transfert/invitation/${encodeURIComponent(token)}`;
    void navigator.clipboard.writeText(url).then(() => {
      setCopiedToken(token);
      setTimeout(() => setCopiedToken(null), 2500);
    });
  };

  return (
    <div className="min-h-screen flex flex-col app-canvas">
      <ClientNavbar />
      <main className="flex-1 max-w-3xl mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-5 w-full space-y-4">
        <div className="bg-white rounded-md p-3.5 sm:p-5 border border-slate-200 shadow-sm space-y-3 sm:space-y-4">
          
          <div className="flex items-center gap-3 border-b-2 border-[#1E3A8A] pb-2">
            <div className="w-9 h-9 bg-[#1E3A8A] text-white flex items-center justify-center shrink-0">
              <Share2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="section-kicker">Billets</p>
              <h1 className="section-title">Transférer un billet</h1>
            </div>
            <Link
              href="/compte"
              className="ml-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs sm:text-sm font-bold text-[#243A79] hover:text-[#0B94D3] hover:bg-slate-50 transition shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Retour</span>
            </Link>
          </div>

          {/* Règles conformes de transfert et limites anti-marché noir */}
          <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-3.5 text-xs text-slate-700 space-y-1.5">
            <p className="font-extrabold text-[#243A79]">
              Règles officielles de transfert de billet :
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Aucun transfert payant n&apos;est autorisé sur la plateforme</strong> (cession exclusivement gratuite).
              </li>
              <li>
                Un billet ne peut être transféré que s&apos;il <strong>n&apos;a pas encore été scanné</strong> et au plus tard jusqu&apos;au coup d&apos;envoi ou au début de l&apos;événement (délai paramétrable).
              </li>
              <li>
                Si le destinataire n&apos;a pas de compte, il reçoit un <strong>SMS avec un lien d&apos;inscription rapide</strong> et le billet lui est automatiquement attribué à la création et activation de son compte.
              </li>
              <li>
                À la validation, <strong>l&apos;ancien QR code est immédiatement révoqué</strong> et un <strong>nouveau QR code nominatif</strong> est généré pour le nouveau porteur.
              </li>
              <li>
                <strong>Limites anti-marché noir :</strong> nombre maximal de transferts plafonné par billet (1 transfert max) et par compte, avec alerte automatique en cas de volume anormal.
              </li>
            </ul>
          </div>

          {myTransfers.filter((t) => !t.fromUserId || t.fromUserId === user.id).length >= 5 && (
            <div className="rounded-xl bg-amber-50 border border-amber-300 p-3 text-xs text-amber-900 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p>
                <strong>Alerte anti-marché noir :</strong> un volume inhabituel de transferts a été détecté sur votre compte. Au-delà du plafond autorisé par compte, les demandes supplémentaires sont bloquées et signalées.
              </p>
            </div>
          )}

          {transferableTickets.length === 0 ? (
            <div className="p-8 text-center text-slate-500 bg-slate-50 rounded-2xl">
              <p className="font-semibold text-sm">
                Vous n&apos;avez aucun billet actif éligible au transfert (non transféré et avant le début de l&apos;événement).
              </p>
              <Link href="/catalogue" className="mt-3 inline-block text-xs font-bold text-[#0B94D3] hover:underline">
                Acheter des billets
              </Link>
            </div>
          ) : step === 1 ? (
            <form onSubmit={handleGoToConfirmStep} className="space-y-5">
              {/* Étape 1 : Choix du billet */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700">1. Sélectionner le billet à céder</label>
                <select
                  value={selectedTicketId}
                  onChange={(e) => setSelectedTicketId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-[#0B94D3]"
                >
                  {transferableTickets.map((t) => (
                    <option key={t.id} value={t.id}>
                      {formatTicketCode(t.ticketNumber || t.id)} • {t.eventTitle} (
                      {t.categoryName}
                      {t.zone ? ` • Zone ${t.zone}` : ''} — {t.seat || 'Placement libre'})
                    </option>
                  ))}
                </select>
              </div>

              {selectedTicket && (
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs space-y-1">
                  <div className="flex justify-between font-bold text-slate-800">
                    <span>{selectedTicket.eventTitle}</span>
                    <span className="text-emerald-700 font-extrabold">Transfert gratuit (0 FCFA)</span>
                  </div>
                  <p className="text-slate-500">
                    {selectedTicket.eventDate}
                    {selectedTicket.eventTime ? ` • ${selectedTicket.eventTime}` : ''} •{' '}
                    {[selectedTicket.venueName, selectedTicket.city].filter(Boolean).join(', ')}
                  </p>
                  <p className="text-slate-600 font-semibold">
                    {selectedTicket.categoryName}
                    {selectedTicket.zone ? ` • Zone ${selectedTicket.zone}` : ''} •{' '}
                    {selectedTicket.seat || 'Placement libre'}
                  </p>
                </div>
              )}

              {/* Étape 1 : Mode de sélection du destinataire */}
              <div className="space-y-3">
                <label className="text-xs font-bold text-slate-700 block">2. Destinataire du transfert gratuit</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={beneficiaries.length === 0}
                    onClick={() => setRecipientMode('saved')}
                    className={`p-3 rounded-xl border text-left text-xs font-bold flex items-center gap-2 transition disabled:opacity-45 ${
                      recipientMode === 'saved'
                        ? 'border-[#0B94D3] bg-blue-50/70 text-[#243A79]'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Users className="w-4 h-4 text-[#0B94D3] shrink-0" />
                    <span>Choisir un bénéficiaire enregistré ({beneficiaries.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecipientMode('manual')}
                    className={`p-3 rounded-xl border text-left text-xs font-bold flex items-center gap-2 transition ${
                      recipientMode === 'manual'
                        ? 'border-[#0B94D3] bg-blue-50/70 text-[#243A79]'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Phone className="w-4 h-4 text-[#0B94D3] shrink-0" />
                    <span>Saisir un nouveau numéro</span>
                  </button>
                </div>

                {recipientMode === 'saved' && beneficiaries.length > 0 ? (
                  <div className="space-y-1.5 pt-1">
                    <label className="text-xs font-semibold text-slate-600">Bénéficiaire enregistré</label>
                    <select
                      value={selectedBeneficiaryId}
                      onChange={(e) => setSelectedBeneficiaryId(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-[#0B94D3]"
                    >
                      {beneficiaries.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} — {b.phone}{b.favori ? ' ★ Favori' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="sm:col-span-2">
                      <label className="text-xs font-bold text-slate-700 block mb-1">
                        Numéro de téléphone du destinataire *
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        <select
                          value={indicatif}
                          onChange={(e) => setIndicatif(e.target.value)}
                          className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0B94D3]"
                        >
                          {INDICATIF_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <div className="col-span-2 relative">
                          <input
                            type="tel"
                            required
                            value={manualPhone}
                            onChange={(e) => setManualPhone(e.target.value)}
                            placeholder={phonePlaceholder(indicatif)}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0B94D3]"
                          />
                          <Phone className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">Prénom (facultatif)</label>
                      <div className="relative">
                        <input
                          type="text"
                          value={manualFirstName}
                          onChange={(e) => setManualFirstName(e.target.value)}
                          placeholder="Ex: Samuel"
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0B94D3]"
                        />
                        <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">Nom (facultatif)</label>
                      <div className="relative">
                        <input
                          type="text"
                          value={manualLastName}
                          onChange={(e) => setManualLastName(e.target.value)}
                          placeholder="Ex: Eto'o"
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0B94D3]"
                        />
                        <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                      </div>
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                      <label className="text-xs font-bold text-slate-700">E-mail du destinataire (facultatif)</label>
                      <div className="relative">
                        <input
                          type="email"
                          value={recipientEmail}
                          onChange={(e) => setRecipientEmail(e.target.value)}
                          placeholder="destinataire@exemple.cm"
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0B94D3]"
                        />
                        <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {transferError && <p className="text-xs font-semibold text-rose-600">{transferError}</p>}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <Link
                  href="/compte"
                  className="px-4 py-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Annuler
                </Link>
                <button
                  type="submit"
                  className="flex-1 sm:flex-none py-3 px-6 rounded-xl bg-[#243A79] hover:bg-[#1A2B59] text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 transition"
                >
                  <span>Continuer</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleTransfer} className="space-y-5">
              {/* Étape 2 : Écran de confirmation du transfert */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2 text-xs">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#243A79]">
                  Récapitulatif du transfert gratuit
                </p>
                {selectedTicket && (
                  <>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Billet</span>
                      <span className="font-mono font-bold text-slate-900">
                        {formatTicketCode(selectedTicket.ticketNumber || selectedTicket.id)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Événement</span>
                      <span className="font-bold text-[#243A79]">{selectedTicket.eventTitle}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Catégorie / Zone / Place</span>
                      <span className="font-semibold text-slate-800">
                        {selectedTicket.categoryName}
                        {selectedTicket.zone ? ` • Zone ${selectedTicket.zone}` : ''} •{' '}
                        {selectedTicket.seat || 'Placement libre'}
                      </span>
                    </div>
                  </>
                )}
                <div className="flex justify-between pt-2 border-t border-slate-200">
                  <span className="text-slate-500">Destinataire</span>
                  <span className="font-bold text-slate-900">
                    {resolvedRecipient.name ? `${resolvedRecipient.name} (${resolvedRecipient.phone})` : resolvedRecipient.phone}
                  </span>
                </div>
                {resolvedRecipient.email && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">E-mail</span>
                    <span className="font-semibold text-slate-700">{resolvedRecipient.email}</span>
                  </div>
                )}
              </div>

              <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 flex items-start gap-3 text-xs text-amber-900">
                <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold">Avertissement important :</p>
                  <p>
                    <strong>À la validation, votre ancien QR code est immédiatement révoqué</strong> et un nouveau QR code nominatif est généré pour le nouveau porteur. Aucun transfert payant n&apos;est autorisé sur la plateforme. Limite anti-marché noir : 1 transfert maximal par billet, avant le coup d&apos;envoi / début de l&apos;événement.
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2 text-xs text-slate-700">
                <p className="font-bold text-[#243A79]">
                  Notifications au titulaire : e-mail dans tous les cas, push et SMS si vous les activez.
                </p>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyPush}
                    onChange={(e) => setNotifyPush(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-slate-300"
                  />
                  <span>Notifications push (billet, annulation, report, horaire, porte)</span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifySms}
                    onChange={(e) => setNotifySms(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-slate-300"
                  />
                  <span>SMS de billet, et le jour de l&apos;offre : annulation, report, horaire ou porte</span>
                </label>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-slate-800 font-bold cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={confirmedWarning}
                  onChange={(e) => setConfirmedWarning(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-[#0B94D3] focus:ring-0"
                />
                <span>Je confirme le transfert</span>
              </label>

              {transferError && <p className="text-xs font-semibold text-rose-600">{transferError}</p>}

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  disabled={isTransferring}
                  onClick={() => setStep(1)}
                  className="py-3.5 px-5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs inline-flex items-center justify-center gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Modifier le destinataire</span>
                </button>
                <button
                  type="submit"
                  disabled={isTransferring || !confirmedWarning || successTransfer}
                  className="flex-1 py-3.5 px-6 rounded-xl bg-[#FFB020] hover:bg-[#e69e1c] disabled:opacity-50 text-slate-950 font-black text-sm uppercase tracking-wider shadow-lg shadow-amber-500/25 transition flex items-center justify-center gap-2"
                >
                  {isTransferring ? (
                    <ButtonLoader label="Transfert…" />
                  ) : successTransfer ? (
                    <>
                      <CheckCircle2 className="w-5 h-5 text-emerald-800" />
                      <span>Transfert confirmé. Notification e-mail, et push/SMS si activés.</span>
                    </>
                  ) : (
                    <>
                      <span>Confirmer le transfert</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

        </div>

        {/* Historique des transferts (envoyés et reçus) */}
        {historyLoading && (
          <div className="space-y-2">
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500">
              <Spinner className="w-4 h-4 text-[#243A79]" />
              Chargement des transferts…
            </p>
            <TransferListSkeleton />
          </div>
        )}
        {!historyLoading && myTransfers.length > 0 && (
          <div className="bg-white rounded-md p-3.5 sm:p-5 border border-slate-200 shadow-sm space-y-3">
            <h2 className="text-sm font-black uppercase text-[#243A79]">Mes transferts (envoyés et reçus)</h2>
            <ul className="divide-y divide-slate-100 text-xs">
              {myTransfers.map((tr) => {
                const isSender = tr.fromUserId ? tr.fromUserId === user.id : true;
                const token = tr.inviteToken || tr.token;
                return (
                  <li key={tr.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-800">{tr.billetCode || tr.billetId || tr.id}</span>
                        <span className="text-slate-500">→ {tr.toPhone || tr.toEmail || 'Destinataire'}</span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold text-slate-700">
                          {tr.statut || 'EN_ATTENTE'}
                        </span>
                        <span className="text-[10px] text-slate-400 font-semibold">
                          ({isSender ? 'Envoyé par moi' : 'Reçu'})
                        </span>
                      </div>
                      {token && tr.statut === 'EN_ATTENTE' && (
                        <p className="text-[11px] text-slate-400 mt-1">
                          Lien d&apos;invitation : <span className="font-mono text-slate-600">.../transfert/invitation/{token.slice(0, 8)}...</span>
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1 sm:pt-0">
                      {token && tr.statut === 'EN_ATTENTE' && (
                        <button
                          type="button"
                          onClick={() => handleCopyLink(token)}
                          className="px-2.5 py-1 rounded-lg bg-blue-50 text-[#0B94D3] border border-blue-200 font-bold hover:bg-blue-100 text-xs"
                        >
                          {copiedToken === token ? 'Lien copié !' : 'Copier lien d’invitation'}
                        </button>
                      )}
                      {tr.statut === 'EN_ATTENTE' && !isSender && (
                        <button
                          type="button"
                          disabled={actionBusyId === tr.id}
                          onClick={() => void handleConfirmPending(tr.id)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700 disabled:opacity-50 text-xs inline-flex items-center gap-1.5"
                        >
                          {actionBusyId === tr.id ? <Spinner className="w-3 h-3" /> : null}
                          {actionBusyId === tr.id ? 'Acceptation…' : 'Accepter'}
                        </button>
                      )}
                      {tr.statut === 'EN_ATTENTE' && (
                        <button
                          type="button"
                          disabled={actionBusyId === tr.id}
                          onClick={() => void handleCancelPending(tr.id)}
                          className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-bold hover:bg-rose-100 disabled:opacity-50 text-xs inline-flex items-center gap-1.5"
                        >
                          {actionBusyId === tr.id ? <Spinner className="w-3 h-3" /> : null}
                          {actionBusyId === tr.id
                            ? 'Traitement…'
                            : isSender
                              ? 'Annuler le transfert'
                              : 'Refuser'}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </main>

      <ClientFooter />
    </div>
  );
}

export default function TransfertsPage() {
  return (
    <AuthGuard>
      <Suspense fallback={<div className="min-h-screen app-canvas flex items-center justify-center"><span className="w-5 h-5 border-2 border-slate-300 border-t-[#1E3A8A] rounded-full animate-spin" /></div>}>
        <TransfertsContent />
      </Suspense>
    </AuthGuard>
  );
}
