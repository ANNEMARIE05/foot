'use client';

import React, { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { QrImage } from '@/components/ui/QrImage';
import ClientNavbar from '@/components/layout/ClientNavbar';
import ClientFooter from '@/components/layout/ClientFooter';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { changePassword, evaluatePasswordRules } from '@/lib/authApi';
import {
  downloadTicketPdf,
  fetchPayment,
  fetchTicketQr,
  formatTicketCode,
  Order,
  QrDisplayResponse,
  qrSecondsRemaining,
  readQrImage,
  readQrPayload,
  refreshPayment,
  resendTicket,
} from '@/lib/commerceApi';
import {
  ShoppingBag,
  Share2,
  Download,
  QrCode,
  LogOut,
  Pencil,
  Check,
  Send,
  Settings,
  Star,
  RefreshCw,
  X,
  ArrowRight,
  Wallet,
  Eye,
  FileText,
  Trash2,
  AlertTriangle,
  Lock,
  Globe,
  Sun,
  MoreVertical,
  Search,
} from 'lucide-react';
import { ButtonLoader, Spinner } from '@/components/ui/Spinner';
import { PaginationControls } from '@/components/ui/PaginationControls';
import type { Beneficiary } from '@/types';
import AuthGuard from '@/components/auth/AuthGuard';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import {
  defaultNotificationPrefs,
  readInAppNotifications,
  readNotificationPrefs,
  writeNotificationPrefs,
  markInAppNotificationsRead,
  type NotificationPrefs,
  type InAppNotification,
} from '@/lib/firebase/notificationPrefs';
import { clearStoredFcmToken, requestFcmToken } from '@/lib/firebase/messaging';
import {
  BackendNotification,
  fetchMyNotifications,
  markNotificationRead,
  syncNotificationTokenWithBackend,
} from '@/lib/notificationsApi';
import { isFirebaseConfigured } from '@/lib/firebase/config';

type CompteTab =
  | 'dashboard'
  | 'billets'
  | 'commandes'
  | 'paiements'
  | 'beneficiaires'
  | 'notifications'
  | 'profil';
type TicketFilter = 'active' | 'used' | 'expired' | 'transferred';
type BeneficiaryListFilter = 'all' | 'favori' | 'other' | 'withEmail' | 'withoutEmail';

const BENEFICIARY_PAGE_SIZE = 5;

function beneficiaryHaystack(item: Beneficiary) {
  return [item.name, item.firstname, item.lastname, item.phone, item.rawPhone, item.email]
    .filter((part) => Boolean(part && part.trim()))
    .join(' ')
    .toLocaleLowerCase('fr');
}

function matchesBeneficiaryFilter(item: Beneficiary, filter: BeneficiaryListFilter) {
  if (filter === 'favori') return Boolean(item.favori);
  if (filter === 'other') return !item.favori;
  if (filter === 'withEmail') return Boolean(item.email?.trim());
  if (filter === 'withoutEmail') return !item.email?.trim();
  return true;
}

const MONTHS_SHORT = ['JAN', 'FÉV', 'MAR', 'AVR', 'MAI', 'JUN', 'JUL', 'AOÛ', 'SEP', 'OCT', 'NOV', 'DÉC'];

function extractDatePill(rawDate: string): { day: string; month: string } {
  const isoMatch = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const monthIdx = Math.max(0, Math.min(11, Number(isoMatch[2]) - 1));
    return { day: isoMatch[3], month: MONTHS_SHORT[monthIdx] };
  }
  const parsed = new Date(rawDate);
  if (!Number.isNaN(parsed.getTime())) {
    return {
      day: String(parsed.getDate()).padStart(2, '0'),
      month: MONTHS_SHORT[parsed.getMonth()],
    };
  }
  const tokens = rawDate.trim().split(/[\s/-]+/);
  return {
    day: (tokens[0] || '--').slice(0, 2),
    month: (tokens[1] || 'EVT').slice(0, 3).toUpperCase(),
  };
}

function formatPaymentChannel(ord: Order): string {
  const raw = `${ord.provider || ''} ${ord.wallet || ''} ${ord.paymentMethod || ''}`.toLowerCase();
  if (raw.includes('orange')) return 'Orange Money';
  if (raw.includes('mtn') || raw.includes('momo')) return 'MTN MoMo';
  if (raw.includes('master')) return 'Carte Mastercard';
  if (raw.includes('visa')) return 'Carte Visa';
  if (raw.includes('card') || raw.includes('carte')) return 'Carte bancaire (Visa / Mastercard)';
  return (ord.provider || ord.wallet || ord.paymentMethod || 'Passerelle NGSER').replace(/_/g, ' ');
}

function isFailedPayment(statut?: string | null) {
  const value = (statut || '').toUpperCase();
  return value === 'ECHOUE' || value === 'ECHOUEE' || value === 'REFUSE';
}

function formatOrderStatusLabel(status: Order['status'], paymentStatus?: string | null): string {
  if (status === 'paid') return 'Payée';
  if (status === 'refunded') return 'Remboursée';
  if (status === 'failed') return 'Annulée';
  if (isFailedPayment(paymentStatus)) return 'Paiement refusé';
  return 'En attente';
}

function downloadWalletPass(tkt: {
  id: string;
  ticketNumber: string;
  eventTitle: string;
  eventDate: string;
  eventTime: string;
  venueName: string;
  categoryName: string;
  gate: string;
  seat: string;
  holderName: string;
}) {
  const code = formatTicketCode(tkt.ticketNumber || tkt.id);
  const passPayload = {
    formatVersion: 1,
    organizationName: 'NGSER Billetterie Unifiée',
    description: tkt.eventTitle,
    serialNumber: code,
    eventTicket: {
      primaryFields: [{ key: 'event', label: 'ÉVÉNEMENT', value: tkt.eventTitle }],
      secondaryFields: [
        { key: 'date', label: 'DATE & HEURE', value: `${tkt.eventDate} ${tkt.eventTime}` },
        { key: 'venue', label: 'LIEU', value: tkt.venueName },
      ],
      auxiliaryFields: [
        { key: 'cat', label: 'CATÉGORIE', value: tkt.categoryName },
        { key: 'seat', label: 'PORTE / SIÈGE', value: `${tkt.gate} - ${tkt.seat}` },
        { key: 'holder', label: 'PORTEUR', value: tkt.holderName },
      ],
    },
  };
  const blob = new Blob([JSON.stringify(passPayload, null, 2)], {
    type: 'application/vnd.apple.pkpass',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${code}.pkpass`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function downloadOrderReceipt(ord: Order, customerName: string, customerPhone: string) {
  const methodLabel = formatPaymentChannel(ord);
  const statusLabel = formatOrderStatusLabel(ord.status, ord.paymentStatus);
  const receiptHtml = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <title>Justificatif ${ord.orderNumber}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #0f172a; max-width: 680px; margin: 32px auto; padding: 24px; border: 1px solid #cbd5e1; border-radius: 12px; }
    h1 { color: #243A79; font-size: 20px; margin-bottom: 4px; }
    .meta { color: #64748b; font-size: 12px; margin-bottom: 20px; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px; }
    th, td { padding: 10px 8px; border-bottom: 1px solid #e2e8f0; text-align: left; }
    th { background: #f8fafc; color: #475569; text-transform: uppercase; font-size: 11px; }
    .total { font-weight: bold; font-size: 15px; color: #243A79; }
  </style>
</head>
<body>
  <h1>NGTICKET — Justificatif de commande</h1>
  <div class="meta">Référence : <strong>${ord.orderNumber}</strong> · Date : ${ord.createdAt?.slice(0, 16) || '—'} · Statut : <strong>${statusLabel}</strong></div>
  <p style="font-size:13px;">Client : <strong>${ord.customerName || customerName}</strong> (${ord.customerPhone || customerPhone})</p>
  <table>
    <thead>
      <tr><th>Désignation</th><th>Quantité</th><th>Montant</th></tr>
    </thead>
    <tbody>
      <tr><td>${ord.eventTitle}</td><td>${ord.ticketsCount} billet(s)</td><td>${ord.amount.toLocaleString('fr-FR')} FCFA</td></tr>
      <tr><td>Frais de service</td><td>—</td><td>${ord.fees.toLocaleString('fr-FR')} FCFA</td></tr>
      <tr class="total"><td colspan="2">TOTAL TTC</td><td>${ord.totalAmount.toLocaleString('fr-FR')} FCFA</td></tr>
    </tbody>
  </table>
  <p style="font-size:12px;color:#475569;margin-top:20px;">Moyen de paiement : ${methodLabel} · Réf. transaction : ${ord.transactionId || ord.paiementId || '—'}</p>
</body>
</html>`;
  const blob = new Blob([receiptHtml], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `Justificatif-${ord.orderNumber}.html`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function useSlidingThumb(activeKey: string) {
  const rootRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [box, setBox] = useState({ left: 0, width: 0, ready: false });

  useLayoutEffect(() => {
    const root = rootRef.current;
    const el = itemRefs.current[activeKey];
    if (!root || !el) return;

    const measure = () => {
      const left = el.offsetLeft;
      const width = el.offsetWidth;
      setBox((prev) =>
        prev.ready && prev.left === left && prev.width === width ? prev : { left, width, ready: true },
      );
    };
    measure();
    const obs = new ResizeObserver(measure);
    obs.observe(root);
    obs.observe(el);
    return () => obs.disconnect();
  }, [activeKey]);

  return { rootRef, itemRefs, box };
}

function AccountTabs({
  active,
  onChange,
}: {
  active: CompteTab;
  onChange: (id: CompteTab) => void;
}) {
  const tabs: { id: CompteTab; label: string }[] = [
    { id: 'dashboard', label: 'Tableau de bord' },
    { id: 'billets', label: 'Mes billets' },
    { id: 'commandes', label: 'Commandes' },
    { id: 'paiements', label: 'Paiements' },
    { id: 'beneficiaires', label: 'Bénéficiaires' },
    { id: 'notifications', label: 'Notifications' },
    { id: 'profil', label: 'Profil / Paramètres' },
  ];

  return (
    <nav
      aria-label="Menu de l'espace personnel"
      className="bg-white rounded-xl border border-slate-200 shadow-sm p-2 lg:sticky lg:top-24"
    >
      <p className="px-3 pt-2 pb-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">
        Espace personnel
      </p>
      <div className="flex lg:flex-col gap-1 overflow-x-auto" role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active === tab.id}
            onClick={() => onChange(tab.id)}
            className={`shrink-0 text-left px-3 py-2.5 rounded-lg text-sm font-bold transition-colors ${
              active === tab.id
                ? 'bg-[#243A79] text-white'
                : 'text-slate-600 hover:bg-slate-50 hover:text-[#243A79]'
            }`}
          >
            {tab.label}
          </button>
        ))}
        <Link
          href="/compte/transferts"
          className="shrink-0 text-left px-3 py-2.5 rounded-lg text-sm font-bold text-slate-600 hover:bg-slate-50 hover:text-[#243A79]"
        >
          Transférer un billet
        </Link>
      </div>
    </nav>
  );
}

function TicketFilters({
  value,
  onChange,
  counts,
}: {
  value: TicketFilter;
  onChange: (id: TicketFilter) => void;
  counts: Record<TicketFilter, number>;
}) {
  const { rootRef, itemRefs, box } = useSlidingThumb(value);
  const items: { id: TicketFilter; label: string }[] = [
    { id: 'active', label: `Actifs (${counts.active})` },
    { id: 'used', label: `Utilisés (${counts.used})` },
    { id: 'expired', label: `Expirés (${counts.expired})` },
    { id: 'transferred', label: `Transférés (${counts.transferred})` },
  ];

  return (
    <div
      ref={rootRef}
      className="relative inline-flex max-w-full overflow-x-auto rounded-xl bg-slate-100 p-1"
    >
      <span
        aria-hidden
        className="account-thumb pointer-events-none absolute left-0 top-1 bottom-1 rounded-lg bg-[#243A79]"
        style={{
          width: box.width,
          transform: `translate3d(${box.left}px, 0, 0)`,
          opacity: box.ready ? 1 : 0,
        }}
      />
      {items.map((tab) => (
        <button
          type="button"
          key={tab.id}
          ref={(node) => {
            itemRefs.current[tab.id] = node;
          }}
          onClick={() => onChange(tab.id)}
          className={`relative z-10 whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-bold transition-colors duration-300 ${
            value === tab.id ? 'text-white' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

function CompteContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    user,
    tickets,
    orders,
    logout,
    updateProfile,
    confirmPhone,
    beneficiaries,
    addBeneficiary,
    editBeneficiary,
    removeBeneficiary,
    refreshAccount,
    updateNotificationConsents,
    lang,
    setLang,
  } = useApp();
  const [activeTab, setActiveTab] = useState<CompteTab>('billets');
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [selectedOrderModal, setSelectedOrderModal] = useState<Order | null>(null);
  const [ticketFilter, setTicketFilter] = useState<TicketFilter>('active');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', email: '', bio: '', location: '', birthdate: '' });
  const [profilePicture, setProfilePicture] = useState<File | null>(null);
  const [phoneCode, setPhoneCode] = useState('');
  const [phonePending, setPhonePending] = useState(false);
  const [formError, setFormError] = useState('');

  const [pwdForm, setPwdForm] = useState({
    oldPassword: '',
    newPassword: '',
    confirmNewPassword: '',
  });
  const [pwdBusy, setPwdBusy] = useState(false);
  const [pwdError, setPwdError] = useState('');
  const [pwdSuccess, setPwdSuccess] = useState('');

  const [beneficiaryError, setBeneficiaryError] = useState('');
  const [beneficiary, setBeneficiary] = useState({ firstName: '', lastName: '', phone: '', email: '', favori: false });
  const [editingBeneficiary, setEditingBeneficiary] = useState<{
    id: string;
    firstName: string;
    lastName: string;
    phone: string;
    email: string;
    favori: boolean;
  } | null>(null);
  const [beneficiaryQuery, setBeneficiaryQuery] = useState('');
  const [beneficiaryFilter, setBeneficiaryFilter] = useState<BeneficiaryListFilter>('all');
  const [beneficiaryPage, setBeneficiaryPage] = useState(0);
  const [notices, setNotices] = useState<NotificationPrefs>(defaultNotificationPrefs);
  const [inbox, setInbox] = useState<InAppNotification[]>([]);
  const [serverNotifications, setServerNotifications] = useState<BackendNotification[]>([]);
  const [pushHint, setPushHint] = useState('');
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [resentTicketId, setResentTicketId] = useState<string | null>(null);
  const [qrLoadingId, setQrLoadingId] = useState<string | null>(null);
  const [pdfLoadingId, setPdfLoadingId] = useState<string | null>(null);
  const [refreshingPaymentId, setRefreshingPaymentId] = useState<string | null>(null);
  const [activeQrModal, setActiveQrModal] = useState<{
    ticket: (typeof tickets)[0];
    qr: QrDisplayResponse;
    timeRemaining: number;
  } | null>(null);
  const [openActionMenuId, setOpenActionMenuId] = useState<string | null>(null);

  const beneficiaryQueryNormalized = beneficiaryQuery.trim().toLocaleLowerCase('fr');
  const filteredBeneficiaries = useMemo(() => {
    return beneficiaries
      .filter((item) => matchesBeneficiaryFilter(item, beneficiaryFilter))
      .filter((item) => !beneficiaryQueryNormalized || beneficiaryHaystack(item).includes(beneficiaryQueryNormalized))
      .slice()
      .sort((a, b) => {
        if (Boolean(a.favori) !== Boolean(b.favori)) return a.favori ? -1 : 1;
        return a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' });
      });
  }, [beneficiaries, beneficiaryFilter, beneficiaryQueryNormalized]);
  const beneficiaryTotalPages = Math.max(1, Math.ceil(filteredBeneficiaries.length / BENEFICIARY_PAGE_SIZE));
  const beneficiaryPageIndex = Math.min(beneficiaryPage, beneficiaryTotalPages - 1);
  const pagedBeneficiaries = filteredBeneficiaries.slice(
    beneficiaryPageIndex * BENEFICIARY_PAGE_SIZE,
    beneficiaryPageIndex * BENEFICIARY_PAGE_SIZE + BENEFICIARY_PAGE_SIZE
  );
  const beneficiaryFilterCounts: Record<BeneficiaryListFilter, number> = {
    all: beneficiaries.length,
    favori: beneficiaries.filter((item) => item.favori).length,
    other: beneficiaries.filter((item) => !item.favori).length,
    withEmail: beneficiaries.filter((item) => Boolean(item.email?.trim())).length,
    withoutEmail: beneficiaries.filter((item) => !item.email?.trim()).length,
  };

  useEffect(() => {
    if (!activeQrModal) return;
    let wakeLock: { release?: () => Promise<void> } | null = null;
    const nav = typeof navigator !== 'undefined'
      ? (navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<{ release?: () => Promise<void> }> };
        })
      : null;
    if (nav?.wakeLock?.request) {
      nav.wakeLock
        .request('screen')
        .then((sentinel) => {
          wakeLock = sentinel;
        })
        .catch(() => undefined);
    }
    return () => {
      if (wakeLock?.release) {
        void wakeLock.release().catch(() => undefined);
      }
    };
  }, [activeQrModal]);

  useEffect(() => {
    setNotices(readNotificationPrefs());
    setInbox(readInAppNotifications());
    const onInbox = () => setInbox(readInAppNotifications());
    window.addEventListener('ngticket-notif-inbox', onInbox);
    return () => window.removeEventListener('ngticket-notif-inbox', onInbox);
  }, []);

  useEffect(() => {
    if (!user.isLoggedIn) return;
    void fetchMyNotifications().then(setServerNotifications);
  }, [user.isLoggedIn]);

  useEffect(() => {
    if (!user.isLoggedIn) return;
    setNotices((prev) => {
      const merged = { ...prev, push: user.consentementPush, sms: user.consentementSms };
      writeNotificationPrefs(merged);
      return merged;
    });
  }, [user.isLoggedIn, user.consentementPush, user.consentementSms]);

  const activeQrTicketId = activeQrModal?.ticket.id;

  useEffect(() => {
    if (!activeQrTicketId) return;
    const interval = setInterval(() => {
      setActiveQrModal((prev) => {
        if (!prev) return null;
        if (prev.timeRemaining <= 1) {
          void fetchTicketQr(prev.ticket.id)
            .then((qr) =>
              setActiveQrModal({
                ticket: prev.ticket,
                qr,
                timeRemaining: qrSecondsRemaining(qr.exp),
              })
            )
            .catch(() => null);
          return { ...prev, timeRemaining: 15 };
        }
        return { ...prev, timeRemaining: prev.timeRemaining - 1 };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [activeQrTicketId]);

  const updateNotices = async (next: NotificationPrefs) => {
    const pushChanged = next.push !== notices.push;
    const smsChanged = next.sms !== notices.sms;
    setNotices(next);
    writeNotificationPrefs(next);
    if (user.isLoggedIn && (pushChanged || smsChanged)) {
      await updateNotificationConsents({
        ...(pushChanged ? { consentementPush: next.push } : {}),
        ...(smsChanged ? { consentementSms: next.sms } : {}),
      }).catch(() => undefined);
    }
    if (next.push && isFirebaseConfigured()) {
      setPushHint('');
      const token = await requestFcmToken({ force: true }).catch(() => null);
      if (!token) {
        setPushHint('Autorisez les notifications du navigateur pour activer le push.');
      } else {
        await syncNotificationTokenWithBackend().catch(() => undefined);
      }
    } else if (!next.push) {
      clearStoredFcmToken();
      setPushHint('');
    }
  };

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (
      tab === 'dashboard' ||
      tab === 'profil' ||
      tab === 'commandes' ||
      tab === 'billets' ||
      tab === 'paiements' ||
      tab === 'beneficiaires' ||
      tab === 'notifications'
    ) {
      setActiveTab(tab);
    }
  }, [searchParams]);

  useEffect(() => {
    setForm({
      name: user.name,
      phone: user.phone,
      email: user.email,
      bio: user.bio || '',
      location: user.location || '',
      birthdate: user.birthdate || '',
    });
  }, [user.name, user.phone, user.email, user.bio, user.location, user.birthdate]);

  const startEdit = () => {
    setForm({
      name: user.name,
      phone: user.phone,
      email: user.email,
      bio: user.bio || '',
      location: user.location || '',
      birthdate: user.birthdate || '',
    });
    setProfilePicture(null);
    setFormError('');
    setSaved(false);
    setEditing(true);
  };

  const cancelEdit = () => {
    setForm({
      name: user.name,
      phone: user.phone,
      email: user.email,
      bio: user.bio || '',
      location: user.location || '',
      birthdate: user.birthdate || '',
    });
    setProfilePicture(null);
    setFormError('');
    setPhonePending(false);
    setPhoneCode('');
    setEditing(false);
  };

  const saveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    const phone = form.phone.trim();
    const email = form.email.trim();
    if (!name) {
      setFormError('Le nom complet est obligatoire.');
      return;
    }
    if (!phone && !email) {
      setFormError('Indiquez au moins un téléphone ou un e-mail.');
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFormError('L’adresse e-mail n’est pas valide.');
      return;
    }
    if (phonePending && phoneCode.trim().length < 4) {
      setFormError('Saisissez le code reçu par SMS.');
      return;
    }
    setFormError('');
    setSaving(true);
    const run = async () => {
      if (phonePending) {
        await confirmPhone(phone, phoneCode.trim());
        setPhonePending(false);
        setPhoneCode('');
        setEditing(false);
        setSaved(true);
        return;
      }
      const result = await updateProfile({
        name,
        phone,
        email,
        bio: form.bio.trim() || undefined,
        location: form.location.trim() || undefined,
        birthdate: form.birthdate.trim() || undefined,
        profilePicture,
      });
      if (result.phoneChangePending) {
        setPhonePending(true);
        setFormError('Un code a été envoyé par SMS. Saisissez-le pour confirmer le nouveau numéro.');
        return;
      }
      setProfilePicture(null);
      setEditing(false);
      setSaved(true);
    };
    run()
      .catch((error: Error) => setFormError(error.message || 'Enregistrement impossible.'))
      .finally(() => {
        setSaving(false);
        setTimeout(() => setSaved(false), 2500);
      });
  };

  const pwdRules = evaluatePasswordRules(pwdForm.newPassword);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    setPwdSuccess('');
    if (!user.id) {
      setPwdError('Impossible d’identifier votre compte. Reconnectez-vous puis réessayez.');
      return;
    }
    if (!pwdForm.oldPassword) {
      setPwdError('Veuillez renseigner votre ancien mot de passe.');
      return;
    }
    if (!pwdRules.valid) {
      setPwdError(
        'Le nouveau mot de passe doit contenir entre 8 et 20 caractères, une majuscule, une minuscule, un chiffre et un symbole.'
      );
      return;
    }
    if (pwdForm.newPassword !== pwdForm.confirmNewPassword) {
      setPwdError('Les nouveaux mots de passe ne correspondent pas.');
      return;
    }

    setPwdBusy(true);
    try {
      await changePassword(user.id, {
        oldPassword: pwdForm.oldPassword,
        newPassword: pwdForm.newPassword,
        confirmPassword: pwdForm.confirmNewPassword,
      });
      setPwdSuccess('Votre mot de passe a été modifié avec succès.');
      setPwdForm({ oldPassword: '', newPassword: '', confirmNewPassword: '' });
    } catch (error) {
      setPwdError(
        error instanceof Error ? error.message : 'Impossible de modifier le mot de passe.'
      );
    } finally {
      setPwdBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    try {
      await apiFetch('/compte/moi', { method: 'DELETE' }).catch(() => undefined);
      setDeleteAccountOpen(false);
      logout();
      router.push('/connexion');
    } finally {
      setDeletingAccount(false);
    }
  };

  const ticketCounts: Record<TicketFilter, number> = {
    active: tickets.filter((t) => t.status === 'active').length,
    used: tickets.filter((t) => t.status === 'used').length,
    expired: tickets.filter((t) => t.status === 'expired').length,
    transferred: tickets.filter((t) => t.status === 'transferred').length,
  };
  const filteredTickets = tickets.filter((t) => t.status === ticketFilter);

  return (
    <div className="min-h-screen flex flex-col app-canvas">
      <ClientNavbar />
      <main className="flex-1 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-5 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-[16.5rem_minmax(0,1fr)] gap-4 items-start">
        <AccountTabs active={activeTab} onChange={setActiveTab} />
        <div className="min-w-0 space-y-3 sm:space-y-4">
        {/* User Profile Header Card */}
        <div className="account-shell">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pl-5 pr-4 py-3.5">
            <div className="flex items-center gap-3.5 min-w-0">
              <img
                src={user.avatar}
                alt={user.name}
                className="w-12 h-12 rounded-xl object-cover shrink-0 ring-2 ring-white shadow-[0_10px_18px_-10px_rgba(30,58,138,0.75)]"
              />
              <div className="min-w-0">
                <p className="section-kicker">Mon espace</p>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="section-title">{user.name}</h1>
                  <span className="px-2.5 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-bold rounded-full">
                    Compte Vérifié
                  </span>
                </div>
                <p className="text-xs text-slate-500 font-medium mt-0.5 truncate">{user.phone} · {user.email}</p>
              </div>
            </div>

            <div className="flex gap-1.5 w-full lg:w-auto p-1 rounded-xl bg-slate-50 ring-1 ring-inset ring-slate-200/80">
              <button
                type="button"
                onClick={() => setLogoutOpen(true)}
                className="account-action flex-1 lg:flex-none justify-center py-2.5 px-3 sm:px-4 rounded-lg bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center gap-1.5 border border-slate-200"
              >
                <LogOut className="w-4 h-4" />
                <span>Déconnexion</span>
              </button>
              <Link
                href="/compte/transferts"
                className="account-action flex-1 lg:flex-none justify-center py-2.5 px-3 sm:px-4 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#0B94D3] font-bold text-xs flex items-center gap-1.5"
              >
                <Share2 className="w-4 h-4" />
                <span>Transférer</span>
              </Link>
              <Link
                href="/catalogue"
                className="account-action flex-1 lg:flex-none justify-center py-2.5 px-3 sm:px-4 rounded-lg bg-[#243A79] hover:bg-[#1A2B59] text-white font-bold text-xs flex items-center gap-1.5"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Acheter</span>
              </Link>
            </div>
          </div>

        </div>

        {/* Tab 0: Tableau de bord */}
        {activeTab === 'dashboard' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('billets')}
                className="bg-white rounded-xl border border-slate-200 p-4 text-left hover:border-[#0B94D3] transition shadow-sm"
              >
                <p className="text-[11px] font-bold uppercase text-slate-400">Billets actifs</p>
                <p className="text-2xl font-black text-[#243A79] mt-1">{ticketCounts.active}</p>
                <p className="text-xs text-[#0B94D3] font-semibold mt-1">Voir mes billets →</p>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('commandes')}
                className="bg-white rounded-xl border border-slate-200 p-4 text-left hover:border-[#0B94D3] transition shadow-sm"
              >
                <p className="text-[11px] font-bold uppercase text-slate-400">Commandes</p>
                <p className="text-2xl font-black text-[#243A79] mt-1">{orders.length}</p>
                <p className="text-xs text-[#0B94D3] font-semibold mt-1">Consulter l&apos;historique →</p>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('beneficiaires')}
                className="bg-white rounded-xl border border-slate-200 p-4 text-left hover:border-[#0B94D3] transition shadow-sm"
              >
                <p className="text-[11px] font-bold uppercase text-slate-400">Bénéficiaires</p>
                <p className="text-2xl font-black text-[#243A79] mt-1">{beneficiaries.length} / 20</p>
                <p className="text-xs text-[#0B94D3] font-semibold mt-1">Gérer mes proches →</p>
              </button>
              <Link
                href="/infos#faq"
                className="bg-white rounded-xl border border-slate-200 p-4 text-left hover:border-[#0B94D3] transition shadow-sm block"
              >
                <p className="text-[11px] font-bold uppercase text-slate-400">Aide &amp; support</p>
                <p className="text-base font-extrabold text-[#243A79] mt-1.5">FAQ, Accès &amp; SAV</p>
                <p className="text-xs text-[#0B94D3] font-semibold mt-1.5">Consulter les infos pratiques →</p>
              </Link>
            </div>
          </div>
        )}

        {/* Tab 1: Billets */}
        {activeTab === 'billets' && (
          <div className="space-y-4">
            
            <TicketFilters value={ticketFilter} onChange={setTicketFilter} counts={ticketCounts} />

            {/* Ticket Cards Grid */}
            {filteredTickets.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                Aucun billet dans cette catégorie.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                {filteredTickets.map((tkt) => {
                  const pill = extractDatePill(tkt.eventDate || '');
                  const formattedCode = formatTicketCode(tkt.ticketNumber || tkt.id);
                  return (
                    <div
                      key={tkt.id}
                      className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between"
                    >
                      <div className="p-5 sm:p-6">
                        <div className="flex justify-between items-start gap-3 mb-3">
                          <div className="flex items-start gap-3 min-w-0">
                            {/* Pastille de date (jour / mois) */}
                            <div className="w-12 h-14 rounded-xl bg-[#243A79] text-white flex flex-col items-center justify-center shrink-0 shadow-sm">
                              <span className="text-base font-black leading-none">{pill.day}</span>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-200 mt-0.5">
                                {pill.month}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <span className="text-[11px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded inline-block mb-1">
                                {formattedCode}
                              </span>
                              <h3 className="text-lg font-extrabold text-[#243A79] leading-snug">
                                {tkt.eventTitle}
                              </h3>
                            </div>
                          </div>

                          <span
                            className={`text-[11px] font-black uppercase px-2.5 py-1 rounded-full shrink-0 ${
                              tkt.status === 'active'
                                ? 'bg-emerald-100 text-emerald-800'
                                : tkt.status === 'transferred'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {tkt.status === 'active'
                              ? '● Actif'
                              : tkt.status === 'transferred'
                                ? 'Transféré'
                                : tkt.status === 'expired'
                                  ? 'Expiré'
                                  : 'Utilisé'}
                          </span>
                        </div>

                         <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 my-4 bg-slate-50 p-3 rounded-xl border border-slate-100">
                          <div>
                            <span className="text-slate-400 block text-[10px] uppercase font-bold">Horaire &amp; Lieu</span>
                            <span className="font-semibold text-slate-800">
                              {tkt.eventTime || '—'} •{' '}
                              {[tkt.venueName, tkt.city].filter(Boolean).join(', ') || '—'}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[10px] uppercase font-bold">
                              Compétition / Catégorie
                            </span>
                            <span className="font-semibold text-[#0B94D3]">
                              {tkt.competition ? `${tkt.competition} • ` : ''}
                              {tkt.categoryName || 'Standard'}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[10px] uppercase font-bold">
                              Zone / Bloc / Rangée / Siège
                            </span>
                            <span className="font-semibold text-slate-800">
                              {[tkt.zone ? `Zone ${tkt.zone}` : '', tkt.seat]
                                .filter(Boolean)
                                .join(' • ') || 'Placement libre'}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[10px] uppercase font-bold">
                              Nombre de billets
                            </span>
                            <span className="font-semibold text-slate-800">
                              {tkt.ticketsCount || 1} billet{(tkt.ticketsCount || 1) > 1 ? 's' : ''}
                            </span>
                          </div>
                        </div>

                        {tkt.status === 'transferred' && tkt.transferredTo && (
                          <div className="p-2.5 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900 mb-2">
                            Billet transféré à : <strong>{tkt.transferredTo.name}</strong> ({tkt.transferredTo.phone}) le{' '}
                            {tkt.transferredTo.date} — votre QR code d&apos;origine est invalidé.
                          </div>
                        )}
                      </div>

                      {/* Actions principales & secondaires */}
                      <div className="px-5 sm:px-6 py-4 bg-slate-50 border-t border-slate-100 space-y-2.5">
                        {/* Actions principales & Menu d'actions */}
                        <div className="flex items-center gap-2">
                          <div className="flex-1">
                            {tkt.status === 'active' ? (
                              <button
                                type="button"
                                disabled={qrLoadingId === tkt.id}
                                onClick={() => {
                                  setQrLoadingId(tkt.id);
                                  void fetchTicketQr(tkt.id)
                                    .then((qr) =>
                                      setActiveQrModal({
                                        ticket: tkt,
                                        qr,
                                        timeRemaining: qrSecondsRemaining(qr.exp),
                                      })
                                    )
                                    .catch(() => undefined)
                                    .finally(() => setQrLoadingId(null));
                                }}
                                className="w-full py-2.5 px-4 rounded-xl bg-[#243A79] hover:bg-[#1A2B59] text-white text-xs font-extrabold flex items-center justify-center gap-2 transition disabled:opacity-60"
                              >
                                {qrLoadingId === tkt.id ? (
                                  <Spinner className="w-4 h-4" />
                                ) : (
                                  <QrCode className="w-4 h-4" />
                                )}
                                <span>{qrLoadingId === tkt.id ? 'Ouverture du QR…' : 'Afficher QR code'}</span>
                              </button>
                            ) : (
                              <div className="text-center text-[11px] font-semibold text-slate-500 py-2 bg-slate-100 rounded-lg">
                                QR code d&apos;accès indisponible ({tkt.status === 'transferred' ? 'billet transféré' : tkt.status === 'used' ? 'billet déjà contrôlé' : 'billet expiré'})
                              </div>
                            )}
                          </div>

                          <div className="relative shrink-0">
                            <button
                              type="button"
                              aria-label="Menu d'actions"
                              title="Menu d'actions"
                              onClick={() =>
                                setOpenActionMenuId((prev) => (prev === tkt.id ? null : tkt.id))
                              }
                              className="py-2.5 px-3 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1 transition"
                            >
                              <MoreVertical className="w-4 h-4" />
                              <span>Actions</span>
                            </button>

                            {openActionMenuId === tkt.id && (
                              <div className="absolute right-0 bottom-full mb-1.5 w-52 rounded-xl bg-white border border-slate-200 shadow-xl py-1.5 z-20 text-xs">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionMenuId(null);
                                    const file = `${formattedCode}.pdf`;
                                    setPdfLoadingId(tkt.id);
                                    void downloadTicketPdf(tkt.id, file, { pdfUrl: tkt.pdfUrl })
                                      .catch(() => undefined)
                                      .finally(() => setPdfLoadingId(null));
                                  }}
                                  className="w-full px-3.5 py-2 text-left font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                                >
                                  <Download className="w-3.5 h-3.5 text-[#243A79]" />
                                  <span>Télécharger en PDF</span>
                                </button>
                                {tkt.status === 'active' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenActionMenuId(null);
                                      downloadWalletPass(tkt);
                                    }}
                                    className="w-full px-3.5 py-2 text-left font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                                  >
                                    <Wallet className="w-3.5 h-3.5 text-[#0B94D3]" />
                                    <span>Ajouter au Wallet</span>
                                  </button>
                                )}
                                {tkt.status === 'active' && (tkt.transferCount ?? 0) < 1 && (
                                  <Link
                                    href={`/compte/transferts?ticketId=${tkt.id}`}
                                    onClick={() => setOpenActionMenuId(null)}
                                    className="w-full px-3.5 py-2 text-left font-semibold text-[#243A79] hover:bg-blue-50 flex items-center gap-2"
                                  >
                                    <Share2 className="w-3.5 h-3.5 text-[#0B94D3]" />
                                    <span>Transférer un billet</span>
                                  </Link>
                                )}
                                {tkt.status === 'active' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenActionMenuId(null);
                                      setResendingId(tkt.id);
                                      resendTicket(tkt.id)
                                        .then(() => {
                                          setResentTicketId(tkt.id);
                                          setTimeout(() => setResentTicketId(null), 2500);
                                        })
                                        .catch(() => undefined)
                                        .finally(() => setResendingId(null));
                                    }}
                                    className="w-full px-3.5 py-2 text-left font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                                  >
                                    <Send className="w-3.5 h-3.5 text-slate-500" />
                                    <span>Renvoyer par e-mail / SMS</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={pdfLoadingId === tkt.id}
                            onClick={() => {
                              const file = `${formattedCode}.pdf`;
                              setPdfLoadingId(tkt.id);
                              void downloadTicketPdf(tkt.id, file, { pdfUrl: tkt.pdfUrl })
                                .catch(() => undefined)
                                .finally(() => setPdfLoadingId(null));
                            }}
                            className="flex-1 py-1.5 px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 transition inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                          >
                            {pdfLoadingId === tkt.id ? (
                              <Spinner className="w-3.5 h-3.5" />
                            ) : (
                              <Download className="w-3.5 h-3.5" />
                            )}
                            <span>Télécharger PDF</span>
                          </button>

                          {tkt.status === 'active' && (
                            <button
                              type="button"
                              onClick={() => downloadWalletPass(tkt)}
                              className="flex-1 py-1.5 px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 transition inline-flex items-center justify-center gap-1.5"
                            >
                              <Wallet className="w-3.5 h-3.5 text-[#0B94D3]" />
                              <span>Ajouter au Wallet</span>
                            </button>
                          )}

                          {tkt.status === 'active' && (tkt.transferCount ?? 0) < 1 && (
                            <Link
                              href={`/compte/transferts?ticketId=${tkt.id}`}
                              className="flex-1 py-1.5 px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#243A79] hover:bg-blue-50 hover:border-[#0B94D3] transition inline-flex items-center justify-center gap-1.5"
                            >
                              <Share2 className="w-3.5 h-3.5 text-[#0B94D3]" />
                              <span>Transférer</span>
                            </Link>
                          )}

                          {tkt.status === 'active' && (
                            <button
                              type="button"
                              disabled={resendingId === tkt.id}
                              onClick={() => {
                                setResendingId(tkt.id);
                                resendTicket(tkt.id)
                                  .then(() => {
                                    setResentTicketId(tkt.id);
                                    setTimeout(() => setResentTicketId(null), 2500);
                                  })
                                  .catch(() => undefined)
                                  .finally(() => setResendingId(null));
                              }}
                              className="py-1.5 px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100 transition inline-flex items-center gap-1"
                            >
                              {resendingId === tkt.id ? (
                                <Spinner className="w-3.5 h-3.5" />
                              ) : (
                                <Send className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {resendingId === tkt.id
                                  ? 'Envoi…'
                                  : resentTicketId === tkt.id
                                    ? 'Envoyé'
                                    : 'Renvoyer'}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

          </div>
        )}

        {/* Tab 2: Commandes */}
        {activeTab === 'commandes' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-bold">
                  <tr>
                    <th className="p-4">Référence de commande</th>
                    <th className="p-4">Date</th>
                    <th className="p-4">Événement(s)</th>
                    <th className="p-4">Montant</th>
                    <th className="p-4">Statut</th>
                    <th className="p-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-slate-500">
                        Aucune commande enregistrée sur votre compte.
                      </td>
                    </tr>
                  ) : (
                    orders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-slate-50">
                        <td className="p-4 font-mono font-bold text-slate-800">{ord.orderNumber}</td>
                        <td className="p-4 text-slate-600 whitespace-nowrap">
                          {ord.createdAt?.slice(0, 10) || ord.eventDate || '—'}
                        </td>
                        <td className="p-4">
                          <span className="font-bold text-[#243A79] block">{ord.eventTitle}</span>
                          <span className="text-[11px] text-slate-500">{ord.ticketsCount} billet(s)</span>
                        </td>
                        <td className="p-4 font-black text-slate-900 whitespace-nowrap">
                          {ord.totalAmount.toLocaleString('fr-FR')} FCFA
                        </td>
                        <td className="p-4">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold whitespace-nowrap ${
                              ord.status === 'paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : ord.status === 'refunded'
                                  ? 'bg-sky-100 text-sky-800'
                                  : ord.status === 'failed' || isFailedPayment(ord.paymentStatus)
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {formatOrderStatusLabel(ord.status, ord.paymentStatus)}
                          </span>
                        </td>
                        <td className="p-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedOrderModal(ord)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0B94D3] hover:underline font-bold text-[11px] inline-flex items-center gap-1 transition"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Voir le détail</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => downloadOrderReceipt(ord, user.name, user.phone)}
                              className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#243A79] font-bold text-[11px] inline-flex items-center gap-1 transition"
                            >
                              <FileText className="w-3.5 h-3.5 text-[#0B94D3]" />
                              <span>Télécharger le justificatif</span>
                            </button>
                            {(ord.status === 'pending' || isFailedPayment(ord.paymentStatus)) && (
                              <Link
                                href={`/paiement?commandeId=${encodeURIComponent(ord.id)}`}
                                className="px-3 py-1.5 rounded-lg bg-[#FF4B26] hover:bg-[#e03d1a] text-white font-bold text-[11px] inline-flex items-center gap-1 transition"
                              >
                                <span>{isFailedPayment(ord.paymentStatus) ? 'Réessayer' : 'Payer'}</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </Link>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: Paiements */}
        {activeTab === 'paiements' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 uppercase tracking-wider text-slate-500 font-bold">
                <tr>
                  <th className="p-3.5">Date</th>
                  <th className="p-3.5">Commande</th>
                  <th className="p-3.5">Moyen de paiement</th>
                  <th className="p-3.5">Référence de transaction</th>
                  <th className="p-3.5">Montant</th>
                  <th className="p-3.5">Statut</th>
                  <th className="p-3.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-slate-500 text-center">
                      Aucun paiement enregistré.
                    </td>
                  </tr>
                ) : (
                  orders.map((ord) => {
                    const isRefreshing = refreshingPaymentId === ord.paiementId;
                    return (
                      <tr key={ord.id} className="hover:bg-slate-50">
                        <td className="p-3.5 text-slate-600 whitespace-nowrap">
                          {ord.createdAt?.slice(0, 16) || '—'}
                        </td>
                        <td className="p-3.5 font-mono font-bold text-slate-800">{ord.orderNumber}</td>
                        <td className="p-3.5 font-semibold text-slate-700">
                          {formatPaymentChannel(ord)}
                        </td>
                        <td className="p-3.5 font-mono text-[11px] text-slate-500">
                          {ord.transactionId || ord.gatewayOrderId || ord.paiementId || '—'}
                        </td>
                        <td className="p-3.5 font-black text-slate-900 whitespace-nowrap">
                          {ord.totalAmount.toLocaleString('fr-FR')} FCFA
                        </td>
                        <td className="p-3.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              ord.status === 'paid' || ord.paymentStatus === 'REUSSI'
                                ? 'bg-emerald-100 text-emerald-800'
                                : ord.status === 'failed' || ord.paymentStatus === 'ECHOUE'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {isFailedPayment(ord.paymentStatus) || ord.status === 'failed'
                              ? 'Échec'
                              : ord.paymentStatus === 'REUSSI' || ord.status === 'paid'
                                ? 'Réussi'
                                : ord.paymentStatus === 'REMBOURSE' || ord.status === 'refunded'
                                  ? 'Remboursé'
                                  : 'En attente'}
                          </span>
                        </td>
                        <td className="p-3.5">
                          {ord.paiementId && (ord.paymentStatus === 'INITIE' || ord.status === 'pending') ? (
                            <button
                              type="button"
                              disabled={isRefreshing}
                              onClick={async () => {
                                setRefreshingPaymentId(ord.paiementId!);
                                try {
                                  await refreshPayment(ord.paiementId!).catch(() =>
                                    fetchPayment(ord.paiementId!)
                                  );
                                  await refreshAccount(user.name);
                                } finally {
                                  setRefreshingPaymentId(null);
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold inline-flex items-center gap-1 transition"
                            >
                              <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
                              <span>Actualiser</span>
                            </button>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 4: Bénéficiaires */}
        {activeTab === 'beneficiaires' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-5 shadow-sm">
            <div>
              <h3 className="font-athletic text-base sm:text-lg font-black uppercase text-[#243A79]">
                {editingBeneficiary ? 'Modifier le bénéficiaire' : 'Ajouter un bénéficiaire'}
              </h3>
              <p className="text-xs text-slate-500">
                Plafond légal : 20 bénéficiaires enregistrés. Un seul bénéficiaire favori par compte.
              </p>
            </div>

            {editingBeneficiary ? (
              <form
                className="grid sm:grid-cols-2 gap-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setBeneficiaryError('');
                  try {
                    await editBeneficiary(editingBeneficiary.id, {
                      firstname: editingBeneficiary.firstName.trim(),
                      lastname: editingBeneficiary.lastName.trim(),
                      phone: editingBeneficiary.phone.trim(),
                      email: editingBeneficiary.email.trim() || undefined,
                      favori: editingBeneficiary.favori,
                    });
                    setEditingBeneficiary(null);
                  } catch (error) {
                    setBeneficiaryError(
                      error instanceof Error ? error.message : 'Modification impossible.'
                    );
                  }
                }}
              >
                <input
                  required
                  placeholder="Prénom"
                  className="border border-slate-200 rounded-lg px-3 py-2 text-sm"
                  value={editingBeneficiary.firstName}
                  onChange={(e) =>
                    setEditingBeneficiary({ ...editingBeneficiary, firstName: e.target.value })
                  }
                />
                <input
                  required
                  placeholder="Nom"
                  className="border border-slate-200 rounded-lg px-3 py-2 text-sm"
                  value={editingBeneficiary.lastName}
                  onChange={(e) =>
                    setEditingBeneficiary({ ...editingBeneficiary, lastName: e.target.value })
                  }
                />
                <input
                  required
                  placeholder="Téléphone (+237...)"
                  className="border border-slate-200 rounded-lg px-3 py-2 text-sm"
                  value={editingBeneficiary.phone}
                  onChange={(e) =>
                    setEditingBeneficiary({ ...editingBeneficiary, phone: e.target.value })
                  }
                />
                <input
                  type="email"
                  placeholder="E-mail (optionnel)"
                  className="border border-slate-200 rounded-lg px-3 py-2 text-sm"
                  value={editingBeneficiary.email}
                  onChange={(e) =>
                    setEditingBeneficiary({ ...editingBeneficiary, email: e.target.value })
                  }
                />
                <label className="sm:col-span-2 flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingBeneficiary.favori}
                    onChange={(e) =>
                      setEditingBeneficiary({ ...editingBeneficiary, favori: e.target.checked })
                    }
                    className="accent-[#FFB020]"
                  />
                  <span>Définir comme bénéficiaire favori par défaut</span>
                </label>
                <div className="sm:col-span-2 flex gap-2">
                  <button
                    type="submit"
                    className="h-10 px-4 rounded-lg bg-[#243A79] text-white text-sm font-bold flex-1"
                  >
                    Enregistrer les modifications
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingBeneficiary(null)}
                    className="h-10 px-4 rounded-lg bg-slate-100 text-slate-700 text-sm font-bold"
                  >
                    Annuler
                  </button>
                </div>
              </form>
            ) : (
              <form
                className="grid sm:grid-cols-2 gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  const name = `${beneficiary.firstName} ${beneficiary.lastName}`.trim();
                  if (!name || !beneficiary.phone.trim()) return;
                  setBeneficiaryError('');
                  addBeneficiary(
                    name,
                    beneficiary.phone.trim(),
                    beneficiary.email.trim() || undefined,
                    beneficiary.favori
                  )
                    .then(() =>
                      setBeneficiary({
                        firstName: '',
                        lastName: '',
                        phone: '',
                        email: '',
                        favori: false,
                      })
                    )
                    .catch((error: Error) =>
                      setBeneficiaryError(error.message || 'Ajout impossible.')
                    );
                }}
              >
                <input
                  required
                  placeholder="Prénom"
                  className="border border-slate-200 rounded-lg px-3 py-2 text-sm"
                  value={beneficiary.firstName}
                  onChange={(e) =>
                    setBeneficiary({ ...beneficiary, firstName: e.target.value })
                  }
                />
                <input
                  required
                  placeholder="Nom"
                  className="border border-slate-200 rounded-lg px-3 py-2 text-sm"
                  value={beneficiary.lastName}
                  onChange={(e) =>
                    setBeneficiary({ ...beneficiary, lastName: e.target.value })
                  }
                />
                <input
                  required
                  placeholder="Téléphone (+237...)"
                  className="border border-slate-200 rounded-lg px-3 py-2 text-sm"
                  value={beneficiary.phone}
                  onChange={(e) =>
                    setBeneficiary({ ...beneficiary, phone: e.target.value })
                  }
                />
                <input
                  type="email"
                  placeholder="E-mail (optionnel)"
                  className="border border-slate-200 rounded-lg px-3 py-2 text-sm"
                  value={beneficiary.email}
                  onChange={(e) =>
                    setBeneficiary({ ...beneficiary, email: e.target.value })
                  }
                />
                <label className="sm:col-span-2 flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={beneficiary.favori}
                    onChange={(e) =>
                      setBeneficiary({ ...beneficiary, favori: e.target.checked })
                    }
                    className="accent-[#FFB020]"
                  />
                  <span>Définir comme bénéficiaire favori</span>
                </label>
                <button
                  type="submit"
                  disabled={beneficiaries.length >= 20}
                  className="sm:col-span-2 h-10 rounded-lg bg-[#243A79] text-white text-sm font-bold disabled:opacity-50"
                >
                  {beneficiaries.length >= 20
                    ? 'Plafond atteint (20 bénéficiaires)'
                    : 'Enregistrer le bénéficiaire'}
                </button>
              </form>
            )}

            {beneficiaryError && (
              <p className="text-xs font-semibold text-rose-700">{beneficiaryError}</p>
            )}

            <div className="space-y-3 pt-1 border-t border-slate-100">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-[#243A79]">Liste des bénéficiaires</h4>
                  <p className="text-xs text-slate-500">
                    {filteredBeneficiaries.length} résultat{filteredBeneficiaries.length > 1 ? 's' : ''}
                    {beneficiaryQueryNormalized || beneficiaryFilter !== 'all'
                      ? ` sur ${beneficiaries.length}`
                      : ''}
                  </p>
                </div>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="search"
                  value={beneficiaryQuery}
                  onChange={(e) => {
                    setBeneficiaryQuery(e.target.value);
                    setBeneficiaryPage(0);
                  }}
                  placeholder="Rechercher un nom, un téléphone ou un e-mail"
                  aria-label="Rechercher un bénéficiaire"
                  className="w-full border border-slate-200 rounded-xl pl-9 pr-3 py-2.5 text-sm text-slate-800 bg-white focus:outline-none focus:border-[#0B94D3]"
                />
              </div>

              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrer les bénéficiaires">
                {(
                  [
                    ['all', 'Tous'],
                    ['favori', 'Favoris'],
                    ['other', 'Autres'],
                    ['withEmail', 'Avec e-mail'],
                    ['withoutEmail', 'Sans e-mail'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={beneficiaryFilter === id}
                    onClick={() => {
                      setBeneficiaryFilter(id);
                      setBeneficiaryPage(0);
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition ${
                      beneficiaryFilter === id
                        ? 'bg-[#243A79] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {label} ({beneficiaryFilterCounts[id]})
                  </button>
                ))}
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-sm min-w-[640px]">
                  <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-3 py-2.5 font-bold">Nom</th>
                      <th className="px-3 py-2.5 font-bold">Téléphone</th>
                      <th className="px-3 py-2.5 font-bold">E-mail</th>
                      <th className="px-3 py-2.5 font-bold">Statut</th>
                      <th className="px-3 py-2.5 font-bold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {beneficiaries.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-3 py-8 text-center text-sm text-slate-500">
                          Aucun bénéficiaire enregistré.
                        </td>
                      </tr>
                    ) : pagedBeneficiaries.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-3 py-8 text-center text-sm text-slate-500">
                          <p>Aucun bénéficiaire ne correspond à cette recherche.</p>
                          <button
                            type="button"
                            onClick={() => {
                              setBeneficiaryQuery('');
                              setBeneficiaryFilter('all');
                              setBeneficiaryPage(0);
                            }}
                            className="mt-2 text-xs font-bold text-[#0B94D3] hover:underline"
                          >
                            Réinitialiser la recherche
                          </button>
                        </td>
                      </tr>
                    ) : (
                      pagedBeneficiaries.map((item) => {
                        const parts = item.name.split(/\s+/);
                        return (
                          <tr key={item.id} className="hover:bg-slate-50">
                            <td className="px-3 py-3 font-bold text-slate-900 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1.5">
                                {item.favori && (
                                  <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />
                                )}
                                {item.name}
                              </span>
                            </td>
                            <td className="px-3 py-3 text-slate-700 whitespace-nowrap">{item.phone}</td>
                            <td className="px-3 py-3 text-slate-600">{item.email || '—'}</td>
                            <td className="px-3 py-3">
                              {item.favori ? (
                                <span className="text-[10px] uppercase font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                                  Favori
                                </span>
                              ) : (
                                <span className="text-[10px] uppercase font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                                  Standard
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingBeneficiary({
                                    id: item.id,
                                    firstName: item.firstname || parts[0] || '',
                                    lastName: item.lastname || parts.slice(1).join(' ') || '',
                                    phone: item.rawPhone || item.phone,
                                    email: item.email || '',
                                    favori: Boolean(item.favori),
                                  });
                                }}
                                className="text-xs font-bold text-[#0B94D3] hover:underline"
                              >
                                Modifier
                              </button>
                              <span className="text-slate-300 mx-2">|</span>
                              <button
                                type="button"
                                onClick={() => removeBeneficiary(item.id)}
                                className="text-xs font-bold text-rose-600 hover:underline"
                              >
                                Supprimer
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <PaginationControls
                pageIndex={beneficiaryPageIndex}
                totalPages={beneficiaryTotalPages}
                onPageChange={setBeneficiaryPage}
                ariaLabel="Pagination des bénéficiaires"
              />
            </div>
          </div>
        )}

        {activeTab === 'notifications' && (
          <div className="space-y-4 max-w-xl">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 text-sm">
              <p className="text-xs text-slate-500">
                Push in-app (message reçu sur le site) et out-app (notification système via Firebase). Le push
                couvre billet, annulation, report, horaire et porte. Le SMS couvre le billet et, le jour de
                l’offre, annulation, report, horaire ou porte. L’e-mail est toujours envoyé.
              </p>
              {pushHint && <p className="text-xs font-semibold text-amber-700">{pushHint}</p>}
              {([
                ['push', 'Notifications push'],
                ['sms', 'SMS'],
                ['email', 'E-mail'],
                ['purchase', 'Confirmation d’achat'],
                ['reminder', 'Rappels'],
                ['alert', 'Alertes'],
              ] as const).map(([key, label]) => (
                <label key={key} className="flex items-center justify-between gap-3">
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={notices[key]}
                    onChange={(e) => updateNotices({ ...notices, [key]: e.target.checked })}
                  />
                </label>
              ))}
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 text-sm">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="font-bold text-[#243A79]">Boîte de réception in-app</h3>
                {(inbox.length > 0 || serverNotifications.some((n) => !n.lue)) && (
                  <button
                    type="button"
                    className="text-xs font-semibold text-[#0B94D3]"
                    onClick={() => {
                      markInAppNotificationsRead();
                      setInbox(readInAppNotifications());
                      const unread = serverNotifications.filter((n) => !n.lue);
                      unread.forEach((n) => void markNotificationRead(n.id));
                      setServerNotifications((prev) => prev.map((n) => ({ ...n, lue: true })));
                    }}
                  >
                    Tout marquer lu
                  </button>
                )}
              </div>
              {serverNotifications.length === 0 && inbox.length === 0 ? (
                <p className="text-slate-500 text-xs">Aucune notification pour le moment.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {serverNotifications.map((item) => (
                    <li
                      key={item.id}
                      onClick={() => {
                        if (!item.lue) {
                          void markNotificationRead(item.id);
                          setServerNotifications((prev) =>
                            prev.map((n) => (n.id === item.id ? { ...n, lue: true } : n))
                          );
                        }
                      }}
                      className={`py-2.5 cursor-pointer ${item.lue ? 'opacity-60' : ''}`}
                    >
                      <p className="font-semibold text-slate-900">{item.titre}</p>
                      {item.corps || item.message ? (
                        <p className="text-xs text-slate-600 mt-0.5">{item.corps || item.message}</p>
                      ) : null}
                      <p className="text-[10px] text-slate-400 mt-1">
                        {item.createdAt ? new Date(item.createdAt).toLocaleString('fr-FR') : ''}
                      </p>
                    </li>
                  ))}
                  {inbox.slice(0, 20).map((item) => (
                    <li key={item.id} className={`py-2.5 ${item.read ? 'opacity-60' : ''}`}>
                      <p className="font-semibold text-slate-900">{item.title}</p>
                      {item.body ? <p className="text-xs text-slate-600 mt-0.5">{item.body}</p> : null}
                      <p className="text-[10px] text-slate-400 mt-1">{new Date(item.at).toLocaleString('fr-FR')}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* Tab 3: Profil */}
        {activeTab === 'profil' && (
          <div className="bg-white rounded-md p-4 sm:p-5 border border-slate-200 shadow-sm max-w-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-lg font-bold text-[#243A79]">Informations personnelles</h3>
              {!editing && (
                <button
                  type="button"
                  onClick={startEdit}
                  className="h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Modifier
                </button>
              )}
            </div>
            {saved && (
              <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2 inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" />
                Informations mises à jour.
              </p>
            )}
            <form onSubmit={saveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="text-slate-500 font-semibold block mb-1">Nom complet</label>
                  <input
                    type="text"
                    disabled={!editing}
                    value={form.name}
                    onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                    className={`w-full border rounded-xl p-2.5 text-slate-800 font-medium ${
                      editing
                        ? 'bg-white border-slate-300 focus:outline-none focus:border-[#0B94D3]'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  />
                </div>
                <div>
                  <label className="text-slate-500 font-semibold block mb-1">Téléphone</label>
                  <input
                    type="tel"
                    disabled={!editing}
                    value={form.phone}
                    onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                    className={`w-full border rounded-xl p-2.5 text-slate-800 font-medium ${
                      editing
                        ? 'bg-white border-slate-300 focus:outline-none focus:border-[#0B94D3]'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-slate-500 font-semibold block mb-1">E-mail (facultatif)</label>
                  <input
                    type="email"
                    disabled={!editing}
                    value={form.email}
                    onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                    className={`w-full border rounded-xl p-2.5 text-slate-800 font-medium ${
                      editing
                        ? 'bg-white border-slate-300 focus:outline-none focus:border-[#0B94D3]'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  />
                </div>
                <div>
                  <label className="text-slate-500 font-semibold block mb-1">Ville / Localisation</label>
                  <input
                    type="text"
                    disabled={!editing}
                    value={form.location}
                    onChange={(e) => setForm((prev) => ({ ...prev, location: e.target.value }))}
                    className={`w-full border rounded-xl p-2.5 text-slate-800 font-medium ${
                      editing
                        ? 'bg-white border-slate-300 focus:outline-none focus:border-[#0B94D3]'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  />
                </div>
                <div>
                  <label className="text-slate-500 font-semibold block mb-1">Date de naissance</label>
                  <input
                    type="date"
                    disabled={!editing}
                    value={form.birthdate}
                    onChange={(e) => setForm((prev) => ({ ...prev, birthdate: e.target.value }))}
                    className={`w-full border rounded-xl p-2.5 text-slate-800 font-medium ${
                      editing
                        ? 'bg-white border-slate-300 focus:outline-none focus:border-[#0B94D3]'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  />
                </div>
                {editing && (
                  <div className="sm:col-span-2">
                    <label className="text-slate-500 font-semibold block mb-1">Photo de profil (facultatif)</label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setProfilePicture(e.target.files?.[0] || null)}
                      className="w-full border rounded-xl p-2 text-slate-800 bg-white border-slate-300"
                    />
                  </div>
                )}
                {phonePending && (
                  <div className="sm:col-span-2">
                    <label className="text-slate-500 font-semibold block mb-1">Code SMS reçu sur votre téléphone actuel</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={phoneCode}
                      onChange={(e) => setPhoneCode(e.target.value)}
                      className="w-full border rounded-xl p-2.5 text-slate-800 font-medium bg-white border-slate-300 focus:outline-none focus:border-[#0B94D3]"
                    />
                  </div>
                )}
              </div>
              {formError && (
                <p className="text-xs font-semibold text-rose-700">{formError}</p>
              )}
              {editing && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="h-10 px-4 rounded-xl bg-[#243A79] hover:bg-[#1A2B59] text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-60"
                  >
                    {saving ? <ButtonLoader label="Enregistrement…" /> : 'Enregistrer'}
                  </button>
                  <button
                    type="button"
                    onClick={cancelEdit}
                    className="h-10 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-bold"
                  >
                    Annuler
                  </button>
                </div>
              )}
            </form>
            {/* Changer le mot de passe */}
            <div className="pt-5 border-t border-slate-100 space-y-3">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#243A79]" />
                <h4 className="text-sm font-bold text-[#243A79]">Changer le mot de passe</h4>
              </div>
              <p className="text-xs text-slate-500">
                Vérifiez votre ancien mot de passe, puis choisissez un nouveau mot de passe conforme.
              </p>
              {pwdSuccess && (
                <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2 inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  {pwdSuccess}
                </p>
              )}
              {pwdError && (
                <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">
                  {pwdError}
                </p>
              )}
              <form onSubmit={handlePasswordChange} className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="text-slate-500 font-semibold block mb-1">Ancien mot de passe</label>
                    <input
                      type="password"
                      value={pwdForm.oldPassword}
                      onChange={(e) => setPwdForm((p) => ({ ...p, oldPassword: e.target.value }))}
                      placeholder="Saisissez votre mot de passe actuel"
                      className="w-full border border-slate-300 rounded-xl p-2.5 text-slate-800 bg-white focus:outline-none focus:border-[#0B94D3]"
                    />
                  </div>
                  <div>
                    <label className="text-slate-500 font-semibold block mb-1">Nouveau mot de passe</label>
                    <input
                      type="password"
                      value={pwdForm.newPassword}
                      onChange={(e) => setPwdForm((p) => ({ ...p, newPassword: e.target.value }))}
                      placeholder="8 à 20 caractères"
                      className="w-full border border-slate-300 rounded-xl p-2.5 text-slate-800 bg-white focus:outline-none focus:border-[#0B94D3]"
                    />
                  </div>
                  <div>
                    <label className="text-slate-500 font-semibold block mb-1">Confirmation</label>
                    <input
                      type="password"
                      value={pwdForm.confirmNewPassword}
                      onChange={(e) => setPwdForm((p) => ({ ...p, confirmNewPassword: e.target.value }))}
                      placeholder="Confirmez le nouveau mot de passe"
                      className="w-full border border-slate-300 rounded-xl p-2.5 text-slate-800 bg-white focus:outline-none focus:border-[#0B94D3]"
                    />
                  </div>
                </div>

                {pwdForm.newPassword.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {[
                      { ok: pwdRules.length, label: '8 à 20 caractères' },
                      { ok: pwdRules.upper, label: '1 majuscule' },
                      { ok: pwdRules.lower, label: '1 minuscule' },
                      { ok: pwdRules.digitOrSymbol, label: '1 chiffre ou symbole' },
                    ].map((rule) => (
                      <span
                        key={rule.label}
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          rule.ok ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {rule.ok ? '✓ ' : '✗ '}
                        {rule.label}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={pwdBusy}
                    className="h-9 px-4 rounded-xl bg-[#243A79] hover:bg-[#1A2B59] text-white text-xs font-bold inline-flex items-center gap-2 disabled:opacity-60"
                  >
                    {pwdBusy ? (
                      <ButtonLoader label="Modification…" />
                    ) : (
                      'Changer le mot de passe'
                    )}
                  </button>
                </div>
              </form>
            </div>

            {/* Préférences (Langue & Notifications) */}
            <div className="pt-5 border-t border-slate-100 space-y-3">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#243A79]" />
                <h4 className="text-sm font-bold text-[#243A79]">Préférences</h4>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs items-center bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div>
                  <p className="font-bold text-slate-800">Langue de l&apos;interface</p>
                  <p className="text-[11px] text-slate-500">Choisissez la langue d&apos;affichage du portail.</p>
                </div>
                <select
                  value={lang}
                  onChange={(e) => setLang(e.target.value === 'EN' ? 'EN' : 'FR')}
                  className="border border-slate-300 rounded-xl px-3 py-2 bg-white text-slate-800 font-bold focus:outline-none focus:border-[#0B94D3]"
                >
                  <option value="FR">Français (FR)</option>
                  <option value="EN">English (EN)</option>
                </select>
              </div>
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">Canaux de notification</span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('notifications')}
                    className="text-[#0B94D3] font-bold hover:underline"
                  >
                    Tous les réglages →
                  </button>
                </div>
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="text-slate-600">Notifications Push</span>
                  <input
                    type="checkbox"
                    checked={notices.push}
                    onChange={(e) => void updateNotices({ ...notices, push: e.target.checked })}
                  />
                </label>
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="text-slate-600">Alertes SMS</span>
                  <input
                    type="checkbox"
                    checked={notices.sms}
                    onChange={(e) => void updateNotices({ ...notices, sms: e.target.checked })}
                  />
                </label>
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="text-slate-600">Confirmations par E-mail</span>
                  <input
                    type="checkbox"
                    checked={notices.email}
                    onChange={(e) => void updateNotices({ ...notices, email: e.target.checked })}
                  />
                </label>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <h4 className="text-sm font-bold text-[#243A79] mb-2">Carnet de bénéficiaires</h4>
              <p className="text-xs text-slate-500 mb-3">Pour accélérer les prochains transferts sécurisés.</p>
              <ul className="space-y-2">
                {beneficiaries.map((b) => (
                  <li key={b.id} className="flex items-center justify-between text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                    <span className="font-semibold text-slate-800">{b.name}</span>
                    <span className="text-slate-500">{b.phone}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setLogoutOpen(true)}
                className="h-10 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-bold inline-flex items-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                Se déconnecter
              </button>

              <button
                type="button"
                onClick={() => setDeleteAccountOpen(true)}
                className="h-10 px-4 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-2 transition"
              >
                <Trash2 className="w-4 h-4" />
                Supprimer mon compte
              </button>
            </div>
          </div>
        )}
        </div>
        </div>
      </main>

      {/* Modale Détail de Commande */}
      {selectedOrderModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-lg w-full space-y-4 shadow-2xl relative">
            <button
              type="button"
              onClick={() => setSelectedOrderModal(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700"
              aria-label="Fermer"
            >
              <X className="w-5 h-5" />
            </button>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#0B94D3]">
                Détail de la commande
              </p>
              <h3 className="text-lg font-extrabold text-[#243A79]">
                Référence {selectedOrderModal.orderNumber}
              </h3>
              <p className="text-xs text-slate-500">
                Date : {selectedOrderModal.createdAt?.slice(0, 16) || selectedOrderModal.eventDate || '—'} · Statut :{' '}
                <strong>{formatOrderStatusLabel(selectedOrderModal.status, selectedOrderModal.paymentStatus)}</strong>
              </p>
            </div>
            <div className="rounded-xl border border-[#243A79]/15 bg-[#243A79]/5 px-4 py-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Événement</p>
              <p className="mt-1 text-base font-extrabold text-[#243A79] break-words leading-snug">
                {selectedOrderModal.eventTitle || '—'}
              </p>
              {selectedOrderModal.eventDate ? (
                <p className="mt-1 text-xs text-slate-500">{selectedOrderModal.eventDate}</p>
              ) : null}
            </div>
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-2 text-xs">
              {selectedOrderModal.categoryLabel &&
                selectedOrderModal.categoryLabel !== selectedOrderModal.eventTitle && (
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-slate-500 shrink-0">Catégorie</span>
                    <span className="font-semibold text-slate-800 text-right break-words">
                      {selectedOrderModal.categoryLabel}
                    </span>
                  </div>
                )}
              <div className="flex justify-between">
                <span className="text-slate-500">Nombre de places</span>
                <span className="font-semibold text-slate-800">{selectedOrderModal.ticketsCount} billet(s)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Sous-total billets</span>
                <span className="font-semibold text-slate-800">
                  {selectedOrderModal.amount.toLocaleString('fr-FR')} FCFA
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Frais de service</span>
                <span className="font-semibold text-slate-800">
                  {selectedOrderModal.fees.toLocaleString('fr-FR')} FCFA
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 text-sm">
                <span className="font-extrabold text-[#243A79]">Total TTC</span>
                <span className="font-black text-[#243A79]">
                  {selectedOrderModal.totalAmount.toLocaleString('fr-FR')} FCFA
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200">
                <span className="text-slate-500">Moyen de paiement</span>
                <span className="font-semibold text-slate-800">
                  {formatPaymentChannel(selectedOrderModal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Réf. transaction</span>
                <span className="font-mono text-slate-700">
                  {selectedOrderModal.transactionId || selectedOrderModal.paiementId || '—'}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              {(selectedOrderModal.status === 'paid' || selectedOrderModal.status === 'refunded') && (
                <button
                  type="button"
                  onClick={() => downloadOrderReceipt(selectedOrderModal, user.name, user.phone)}
                  className="px-4 py-2 rounded-xl bg-[#243A79] hover:bg-[#1A2B59] text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Télécharger le justificatif</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedOrderModal(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modale Suppression de compte */}
      {deleteAccountOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-rose-200 p-6 max-w-md w-full space-y-4 shadow-2xl relative">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Supprimer définitivement mon compte ?
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Conformément à la réglementation locale relative à la protection des données à caractère personnel (Loi n° 2024/017 et principes RGPD), voici les conséquences de la suppression :
                </p>
              </div>
            </div>
            <ul className="text-xs text-slate-600 space-y-1.5 bg-rose-50/70 border border-rose-100 rounded-xl p-3.5 list-disc pl-7">
              <li>Vos données d&apos;identification personnelle (profil, carnet de bénéficiaires, préférences) seront anonymisées.</li>
              <li>Cette action est <strong>irréversible</strong> : vous perdrez immédiatement l&apos;accès à vos billets actifs non utilisés.</li>
              <li>Les écritures comptables et journaux d&apos;audit légaux restent archivés pour la durée réglementaire.</li>
            </ul>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setDeleteAccountOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => void handleDeleteAccount()}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {deletingAccount ? <ButtonLoader label="Suppression…" /> : 'Confirmer la suppression'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Plein écran fond blanc haute lisibilité — QR Dynamique Live */}
      {activeQrModal && (
        <div className="fixed inset-0 z-50 bg-white flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white text-slate-900 rounded-2xl border-2 border-slate-200 p-6 max-w-sm w-full space-y-4 shadow-2xl relative">
            <button
              type="button"
              onClick={() => setActiveQrModal(null)}
              className="absolute top-4 right-4 text-slate-500 hover:text-slate-900"
              aria-label="Fermer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-full px-3 py-1 mx-auto w-fit">
              <Sun className="w-3.5 h-3.5 text-amber-600" />
              <span>Mode plein écran — Luminosité forcée au maximum (100 %)</span>
            </div>

            <div className="text-center space-y-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-[#243A79] bg-blue-50 px-2.5 py-0.5 rounded-full inline-block">
                QR Dynamique Live • Anti-fraude
              </span>
              <h3 className="font-athletic text-lg font-black uppercase text-[#243A79] truncate">
                {activeQrModal.ticket.eventTitle}
              </h3>
              <p className="text-xs text-slate-600 font-semibold">
                {activeQrModal.ticket.categoryName} •{' '}
                {[
                  activeQrModal.ticket.zone ? `Zone ${activeQrModal.ticket.zone}` : '',
                  activeQrModal.ticket.seat,
                ]
                  .filter(Boolean)
                  .join(' • ')}
              </p>
            </div>

            <div className="flex flex-col items-center justify-center p-5 bg-white rounded-2xl border-2 border-slate-900 shadow-sm">
              {readQrPayload(activeQrModal.qr) || readQrImage(activeQrModal.qr) ? (
                <QrImage
                  payload={readQrPayload(activeQrModal.qr)}
                  src={readQrImage(activeQrModal.qr)}
                  alt="QR Code dynamique"
                />
              ) : (
                <div className="w-56 h-56 flex items-center justify-center text-slate-400 text-xs text-center">
                  Génération du QR sécurisé...
                </div>
              )}
              <div className="mt-3 text-center">
                <span className="font-mono text-xs font-extrabold text-slate-900 block">
                  {formatTicketCode(activeQrModal.ticket.ticketNumber || activeQrModal.ticket.id)}
                </span>
                <span className="text-[10px] text-slate-500 font-semibold">
                  Signature cryptographique vérifiée au contrôle d&apos;accès
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs px-3 py-2 bg-slate-100 rounded-xl border border-slate-200">
              <span className="text-slate-600 font-semibold">Rotation automatique :</span>
              <span className="font-mono font-extrabold text-[#243A79]">
                {activeQrModal.timeRemaining}s
              </span>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const file = `${formatTicketCode(activeQrModal.ticket.ticketNumber || activeQrModal.ticket.id)}.pdf`;
                  void downloadTicketPdf(activeQrModal.ticket.id, file, {
                    pdfUrl: activeQrModal.qr.pdfUrl,
                  });
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-[#243A79] hover:bg-[#1A2B59] text-white font-bold text-xs flex items-center justify-center gap-2 transition"
              >
                <Download className="w-4 h-4" />
                <span>Télécharger en PDF (A4)</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveQrModal(null)}
                className="w-full py-2 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
              >
                Fermer l&apos;affichage plein écran
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        variant="logout"
        title="Fermer la session ?"
        description="Vous allez quitter votre espace supporter NGTICKET."
        confirmLabel="Se déconnecter"
        cancelLabel="Rester connecté"
        onConfirm={() => {
          logout();
          router.push('/connexion');
        }}
      />

      <ClientFooter />
    </div>
  );
}

export default function ComptePage() {
  return (
    <AuthGuard>
      <Suspense
        fallback={
          <div className="min-h-screen app-canvas flex items-center justify-center">
            <span className="w-5 h-5 border-2 border-slate-300 border-t-[#1E3A8A] rounded-full animate-spin" />
          </div>
        }
      >
        <CompteContent />
      </Suspense>
    </AuthGuard>
  );
}
