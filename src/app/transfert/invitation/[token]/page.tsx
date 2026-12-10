'use client';

import React, { use, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Mail,
  Phone,
  RotateCcw,
  ShieldCheck,
  Ticket as TicketIcon,
  X,
} from 'lucide-react';
import { ApiError } from '@/lib/api';
import {
  DEFAULT_INDICATIF,
  evaluatePasswordRules,
  formatE164Phone,
  INDICATIF_OPTIONS,
  meRequest,
  phonePlaceholder,
  resendTransferActivationOtp,
  verifyTransferActivationOtp,
} from '@/lib/authApi';
import {
  acceptTransferInvitation,
  getTransferInvitation,
  InvitationTransfertResponse,
} from '@/lib/commerceApi';
import { useApp } from '@/context/AppContext';
import { ButtonLoader } from '@/components/ui/Spinner';
import { AuthPageSkeleton } from '@/components/ui/PageSkeletons';

type InvitationFlowStep = 'register' | 'otp' | 'completed';
type OtpChannel = 'phone' | 'email';

function detectIndicatifFromMasked(masked?: string | null): string {
  const clean = (masked || '').trim();
  if (!clean.startsWith('+')) return DEFAULT_INDICATIF;
  const matched = INDICATIF_OPTIONS.find((opt) => clean.startsWith(opt.value));
  return matched ? matched.value : DEFAULT_INDICATIF;
}

function RulePill({ ok, active, label }: { ok: boolean; active: boolean; label: string }) {
  let pillClass = 'bg-slate-100 text-slate-500 border-slate-200';
  if (ok) {
    pillClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  } else if (active) {
    pillClass = 'bg-rose-50 text-rose-700 border-rose-200';
  }
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border transition-colors ${pillClass}`}
    >
      {ok ? <Check className="w-3 h-3" /> : active ? <X className="w-3 h-3" /> : null}
      {label}
    </span>
  );
}

export default function TransferInvitationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token: rawToken } = use(params);
  // Conserve le token en mémoire pour tout le flux (utilisé uniquement dans l'URL des endpoints dédiés)
  const invitationToken = useMemo(() => (rawToken || '').trim(), [rawToken]);

  const router = useRouter();
  const { acceptAuth } = useApp();

  // Étape A — Validation de l'invitation
  const [loading, setLoading] = useState(true);
  const [invitation, setInvitation] = useState<InvitationTransfertResponse | null>(null);
  const [invalidInvitation, setInvalidInvitation] = useState(false);
  const [invalidMessage, setInvalidMessage] = useState('');

  // Navigation interne de la page unique : inscription -> activation OTP -> confirmation
  const [flowStep, setFlowStep] = useState<InvitationFlowStep>('register');

  // Étape B — Formulaire allégé (CDC Module 8 + InscrireTransfertDto)
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [indicatif, setIndicatif] = useState(DEFAULT_INDICATIF);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptCgv, setAcceptCgv] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submittedRegister, setSubmittedRegister] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [formError, setFormError] = useState('');
  const [conflictExistingAccount, setConflictExistingAccount] = useState(false);

  // Étape D — Activation OTP (numéro réel ayant reçu le SMS, jamais le numéro masqué)
  const [otpChannel, setOtpChannel] = useState<OtpChannel>('phone');
  const [otpIndicatif, setOtpIndicatif] = useState(DEFAULT_INDICATIF);
  const [otpPhoneInput, setOtpPhoneInput] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [otpTimer, setOtpTimer] = useState(60);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resendingOtp, setResendingOtp] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [otpInfo, setOtpInfo] = useState('');
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Étape A : GET /api/v1/transferts/invitation/{token} (sans auth)
  useEffect(() => {
    let cancelled = false;

    if (!invitationToken) {
      setInvalidInvitation(true);
      setInvalidMessage("Le lien d'invitation est incomplet ou invalide.");
      setLoading(false);
      return;
    }

    (async () => {
      try {
        setLoading(true);
        const data = await getTransferInvitation(invitationToken);
        if (cancelled) return;

        if (!data || data.statut !== 'EN_ATTENTE') {
          setInvitation(data || null);
          setInvalidInvitation(true);
          setInvalidMessage(
            "Ce lien d'invitation n'est plus en attente ou a déjà été utilisé."
          );
          return;
        }

        const detectedIndicatif = detectIndicatifFromMasked(data.toPhoneMasked);
        setInvitation(data);
        setIndicatif(detectedIndicatif);
        setOtpIndicatif(detectedIndicatif);
        if (data.toPhone && !data.toPhone.includes('*')) {
          setOtpPhoneInput(data.toPhone);
        }
        setInvalidInvitation(false);
        setInvalidMessage('');
      } catch (err) {
        if (cancelled) return;
        setInvalidInvitation(true);
        if (err instanceof ApiError && err.message) {
          setInvalidMessage(err.message);
        } else if (err instanceof Error && err.message) {
          setInvalidMessage(err.message);
        } else {
          setInvalidMessage("Cette invitation de transfert est introuvable ou a expiré.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [invitationToken]);

  // Compte à rebours de renvoi OTP à l'étape D
  useEffect(() => {
    if (flowStep !== 'otp' || otpTimer <= 0) return;
    const interval = setInterval(() => {
      setOtpTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [flowStep, otpTimer]);

  // Redirection automatique vers Mes billets à l'étape E
  useEffect(() => {
    if (flowStep !== 'completed') return;
    const timeout = setTimeout(() => {
      router.push('/compte/billets');
    }, 2200);
    return () => clearTimeout(timeout);
  }, [flowStep, router]);

  const pwdRules = evaluatePasswordRules(password);
  const hasTypedPassword = password.length > 0;
  const passwordsMatch = Boolean(confirmPassword) && password === confirmPassword;
  const validEmail = !email.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const finalizeSession = async (
    auth: Awaited<ReturnType<typeof verifyTransferActivationOtp>>,
    resolvedPhone: string
  ) => {
    const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
    await acceptAuth(auth, {
      name: fullName,
      email: email.trim(),
      phone: resolvedPhone,
    });
    await meRequest().catch(() => null);
    setFlowStep('completed');
  };

  // Étape C : POST /api/v1/transferts/invitation/{token}/inscrire (sans auth)
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedRegister(true);
    setFormError('');
    setConflictExistingAccount(false);

    if (
      !firstName.trim() ||
      !lastName.trim() ||
      !indicatif.trim() ||
      !validEmail ||
      !pwdRules.valid ||
      !passwordsMatch ||
      !acceptCgv
    ) {
      return;
    }

    setRegistering(true);
    try {
      const auth = await acceptTransferInvitation(invitationToken, {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        indicatif,
        password,
        confirmPassword,
        acceptCgv: true,
        email: email.trim() || undefined,
      });

      // Si le backend retourne directement un JWT sans étape OTP
      if (auth?.token && !auth?.otpRequired) {
        await finalizeSession(auth, '');
        return;
      }

      // 201 avec otpRequired: true -> bascule vers l'écran OTP d'activation (pas de JWT tant que otpRequired)
      setOtpIndicatif(indicatif);
      setOtpChannel('phone');
      setOtpDigits(['', '', '', '', '', '']);
      setOtpTimer(60);
      setOtpError('');
      setOtpInfo('');
      setFlowStep('otp');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 422 || err.status === 404) {
          setInvalidInvitation(true);
          setInvalidMessage(err.message || "Cette invitation n'est plus valable.");
          return;
        }
        if (err.status === 409) {
          setConflictExistingAccount(true);
          setFormError(
            err.message || 'Un compte NGTICKET existe déjà pour ce numéro de téléphone.'
          );
          return;
        }
        setFormError(err.message || 'Veuillez vérifier les informations du formulaire.');
      } else {
        setFormError(
          err instanceof Error
            ? err.message
            : "Impossible de créer le compte à partir de cette invitation."
        );
      }
    } finally {
      setRegistering(false);
    }
  };

  const resolveVerificationPhone = (): string | null => {
    const raw = otpPhoneInput.trim();
    if (!raw || raw.includes('*')) {
      return null;
    }
    const formatted = formatE164Phone(raw, otpIndicatif);
    const digitsOnly = formatted.replace(/\D/g, '');
    if (digitsOnly.length < 8) {
      return null;
    }
    return formatted;
  };

  const handleOtpDigitChange = (index: number, value: string) => {
    const cleaned = value.replace(/\D/g, '');
    const digit = cleaned.length > 1 ? cleaned.slice(-1) : cleaned;
    const next = [...otpDigits];
    next[index] = digit;
    setOtpDigits(next);

    if (digit && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pastedDigits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pastedDigits) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pastedDigits.length; i += 1) {
      next[i] = pastedDigits[i];
    }
    setOtpDigits(next);
    const focusIndex = Math.min(pastedDigits.length, 5);
    otpRefs.current[focusIndex]?.focus();
  };

  // Étape D : POST /api/v1/auth/otp/verify (purpose: ACTIVATION_COMPTE)
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError('');
    setOtpInfo('');

    const code = otpDigits.join('');
    if (code.length !== 6) {
      setOtpError('Veuillez saisir les 6 chiffres du code de vérification.');
      return;
    }

    let resolvedPhone = '';
    if (otpChannel === 'phone') {
      const candidate = resolveVerificationPhone();
      if (!candidate) {
        setOtpError(
          'Veuillez saisir le numéro complet qui a reçu le SMS (ne pas utiliser le numéro masqué).'
        );
        return;
      }
      resolvedPhone = candidate;
    } else if (!email.trim()) {
      setOtpError('Aucune adresse e-mail renseignée pour la vérification.');
      return;
    }

    setVerifyingOtp(true);
    try {
      const auth = await verifyTransferActivationOtp(
        otpChannel === 'phone'
          ? { phone: resolvedPhone, code }
          : { email: email.trim(), code }
      );

      if (!auth?.token) {
        setOtpError("L'activation n'a pas pu ouvrir de session. Veuillez réessayer.");
        return;
      }

      // Étape E : Stockage token/refreshToken (intercepteur BFF HttpOnly) + profil + liste billets + redirection
      await finalizeSession(auth, resolvedPhone);
    } catch (err) {
      setOtpError(
        err instanceof Error ? err.message : 'Code OTP invalide ou expiré.'
      );
    } finally {
      setVerifyingOtp(false);
    }
  };

  // Renvoi OTP optionnel : POST /api/v1/auth/otp (purpose: ACTIVATION_COMPTE)
  const handleResendOtp = async () => {
    if (otpTimer > 0 || resendingOtp) return;
    setOtpError('');
    setOtpInfo('');

    let resolvedPhone = '';
    if (otpChannel === 'phone') {
      const candidate = resolveVerificationPhone();
      if (!candidate) {
        setOtpError(
          'Veuillez d’abord saisir votre numéro de téléphone complet ci-dessus pour renvoyer le SMS.'
        );
        return;
      }
      resolvedPhone = candidate;
    } else if (!email.trim()) {
      setOtpError('Aucune adresse e-mail renseignée.');
      return;
    }

    setResendingOtp(true);
    try {
      await resendTransferActivationOtp(
        otpChannel === 'phone' ? { phone: resolvedPhone } : { email: email.trim() }
      );
      setOtpTimer(60);
      setOtpInfo('Un nouveau code de vérification vient d’être envoyé.');
    } catch (err) {
      setOtpError(
        err instanceof Error ? err.message : "Impossible de renvoyer le code d'activation."
      );
    } finally {
      setResendingOtp(false);
    }
  };

  if (loading) {
    return <AuthPageSkeleton />;
  }

  // Si statut !== "EN_ATTENTE" ou 404 / 422 -> page « Invitation invalide ou expirée », pas de formulaire
  if (invalidInvitation || !invitation || invitation.statut !== 'EN_ATTENTE') {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#F5F7FA] font-sans">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-sm text-center">
          <Link href="/" className="inline-flex items-center gap-2 mb-5">
            <div className="w-10 h-10 rounded-lg bg-[#243A79] flex items-center justify-center text-white font-extrabold text-base shadow-sm">
              NG
            </div>
            <span className="text-lg font-black tracking-tight text-[#243A79]">
              NG<span className="text-[#0B94D3]">TICKET</span>
            </span>
          </Link>

          <div className="w-14 h-14 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto mb-4 text-rose-600">
            <AlertCircle className="w-7 h-7" />
          </div>

          <h1 className="text-xl sm:text-2xl font-extrabold text-[#243A79] mb-2">
            Invitation invalide ou expirée
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mb-6 leading-relaxed">
            {invalidMessage ||
              "Ce lien d'invitation de transfert n'est plus valide, a été annulé par l'émetteur ou a déjà été utilisé."}
          </p>

          <Link
            href="/catalogue"
            className="inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-lg bg-[#243A79] hover:bg-[#1b2c5c] text-white font-bold text-sm transition"
          >
            <span>Découvrir les événements</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  const offreTitle = invitation.offre?.trim() || 'votre événement';

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#F5F7FA] font-sans">
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl p-5 sm:p-7 shadow-sm text-slate-900">
        {/* En-tête marque */}
        <div className="text-center mb-5">
          <Link href="/" className="inline-flex items-center gap-2 mb-3">
            <div className="w-11 h-11 rounded-lg bg-[#243A79] flex items-center justify-center text-white font-extrabold text-lg shadow-sm">
              NG
            </div>
            <span className="text-xl font-black tracking-tight text-[#243A79]">
              NG<span className="text-[#0B94D3]">TICKET</span>
            </span>
          </Link>

          {/* Bandeau CDC : « On vous transfère un billet pour {offre} » */}
          <div className="mt-1 rounded-xl bg-[#243A79] text-white p-4 text-left shadow-sm">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-white/15 flex items-center justify-center shrink-0 text-[#FFB020]">
                <TicketIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#FFB020]">
                  Invitation de transfert nominatif
                </span>
                <h1 className="text-base sm:text-lg font-extrabold leading-snug mt-0.5">
                  On vous transfère un billet pour {offreTitle}
                </h1>
                <p className="text-xs text-blue-100 mt-1.5 leading-relaxed">
                  Ce billet est lié au numéro{' '}
                  <span className="font-mono font-bold text-white bg-white/15 px-1.5 py-0.5 rounded">
                    {invitation.toPhoneMasked || 'associé au transfert'}
                  </span>
                  .
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Indicateur de progression (Formulaire -> Activation OTP -> Billet disponible) */}
        {flowStep !== 'completed' && (
          <div className="grid grid-cols-2 gap-2 mb-5 text-xs font-bold">
            <div
              className={`px-3 py-2 rounded-lg border text-center ${
                flowStep === 'register'
                  ? 'bg-[#0B94D3]/10 border-[#0B94D3] text-[#243A79]'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
              }`}
            >
              1. Création du compte
            </div>
            <div
              className={`px-3 py-2 rounded-lg border text-center ${
                flowStep === 'otp'
                  ? 'bg-[#0B94D3]/10 border-[#0B94D3] text-[#243A79]'
                  : 'bg-slate-50 border-slate-200 text-slate-400'
              }`}
            >
              2. Activation par SMS (OTP)
            </div>
          </div>
        )}

        {/* ÉTAPE B & C — Formulaire d'inscription allégé */}
        {flowStep === 'register' && (
          <form onSubmit={handleRegisterSubmit} noValidate className="space-y-4">
            <p className="text-xs text-slate-600 leading-relaxed">
              Complétez vos informations pour créer votre compte et recevoir automatiquement votre billet. Votre numéro de téléphone est déjà fixé par le transfert.
            </p>

            {formError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
                {conflictExistingAccount && (
                  <div className="pt-1 pl-6">
                    <Link
                      href="/connexion?next=/compte/transferts"
                      className="inline-flex items-center gap-1 text-xs font-extrabold text-[#243A79] hover:underline"
                    >
                      <span>Se connecter à mon compte existant</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="inv-firstname" className="text-xs font-semibold text-slate-700">
                  Prénom <span className="text-rose-600">*</span>
                </label>
                <input
                  id="inv-firstname"
                  type="text"
                  autoComplete="given-name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Jean"
                  className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B94D3] focus:border-[#0B94D3]"
                />
                {submittedRegister && !firstName.trim() && (
                  <p className="text-[11px] font-semibold text-rose-600">
                    Veuillez renseigner votre prénom.
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label htmlFor="inv-lastname" className="text-xs font-semibold text-slate-700">
                  Nom <span className="text-rose-600">*</span>
                </label>
                <input
                  id="inv-lastname"
                  type="text"
                  autoComplete="family-name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Dupont"
                  className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B94D3] focus:border-[#0B94D3]"
                />
                {submittedRegister && !lastName.trim() && (
                  <p className="text-[11px] font-semibold text-rose-600">
                    Veuillez renseigner votre nom.
                  </p>
                )}
              </div>
            </div>

            {/* Indicatif requis par InscrireTransfertDto + rappel numéro non éditable */}
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
              <div className="sm:col-span-2 space-y-1">
                <label htmlFor="inv-indicatif" className="text-xs font-semibold text-slate-700">
                  Indicatif pays <span className="text-rose-600">*</span>
                </label>
                <select
                  id="inv-indicatif"
                  value={indicatif}
                  onChange={(e) => setIndicatif(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2.5 text-sm text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#0B94D3]"
                >
                  {INDICATIF_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3 rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#243A79] shrink-0" />
                <div className="text-xs leading-tight">
                  <span className="text-slate-500 block">Numéro rattaché au billet</span>
                  <span className="font-mono font-bold text-slate-800">
                    {invitation.toPhoneMasked || 'Fixé par le transfert'}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="inv-email" className="text-xs font-semibold text-slate-700">
                Adresse e-mail <span className="text-slate-400 font-normal">(optionnel)</span>
              </label>
              <div className="relative">
                <input
                  id="inv-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jean@example.com"
                  className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 pr-9 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B94D3] focus:border-[#0B94D3]"
                />
                <Mail className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
              </div>
              {submittedRegister && !validEmail && (
                <p className="text-[11px] font-semibold text-rose-600">
                  Format d&apos;adresse e-mail invalide.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="inv-password" className="text-xs font-semibold text-slate-700">
                    Mot de passe <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="inv-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      maxLength={20}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B94D3] focus:border-[#0B94D3]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 transition"
                      aria-label="Afficher ou masquer le mot de passe"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {submittedRegister && !pwdRules.valid && (
                    <p className="text-[11px] font-semibold text-rose-600">
                      Veuillez définir un mot de passe respectant les critères ci-dessous.
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <label htmlFor="inv-confirm" className="text-xs font-semibold text-slate-700">
                    Confirmer le mot de passe <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="inv-confirm"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      maxLength={20}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B94D3] focus:border-[#0B94D3]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 transition"
                      aria-label="Afficher ou masquer la confirmation"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  {(submittedRegister || confirmPassword.length > 0) && !passwordsMatch && (
                    <p className="text-[11px] font-semibold text-rose-600">
                      Les mots de passe ne correspondent pas.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-0.5" aria-live="polite">
                <RulePill ok={pwdRules.length} active={hasTypedPassword} label="8 à 20 caractères" />
                <RulePill ok={pwdRules.upper} active={hasTypedPassword} label="1 majuscule" />
                <RulePill ok={pwdRules.lower} active={hasTypedPassword} label="1 minuscule" />
                <RulePill ok={pwdRules.digitOrSymbol} active={hasTypedPassword} label="1 chiffre ou symbole" />
              </div>
            </div>

            <div className="pt-1">
              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700 select-none">
                <input
                  type="checkbox"
                  checked={acceptCgv}
                  onChange={(e) => setAcceptCgv(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 accent-[#243A79]"
                />
                <span>
                  J&apos;accepte les{' '}
                  <Link href="/infos#cgv" className="font-semibold text-[#0B94D3] hover:underline">
                    Conditions Générales de Vente
                  </Link>{' '}
                  et la{' '}
                  <Link
                    href="/infos#confidentialite"
                    className="font-semibold text-[#0B94D3] hover:underline"
                  >
                    Politique de confidentialité
                  </Link>{' '}
                  <span className="text-rose-600">*</span>
                </span>
              </label>
              {submittedRegister && !acceptCgv && (
                <p className="text-[11px] font-semibold text-rose-600 mt-1 ml-6">
                  Vous devez accepter les CGV pour continuer.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={registering || (hasTypedPassword && !pwdRules.valid)}
              className="w-full py-3 px-6 rounded-lg bg-[#243A79] hover:bg-[#1b2c5c] text-white font-bold text-sm shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {registering ? (
                <ButtonLoader label="Création du compte…" />
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Continuer et recevoir mon code SMS</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}

        {/* ÉTAPE D — Activation du compte par OTP */}
        {flowStep === 'otp' && (
          <form onSubmit={handleVerifyOtp} noValidate className="space-y-4">
            <div className="text-center space-y-1">
              <div className="w-12 h-12 rounded-xl bg-[#0B94D3]/10 border border-[#0B94D3]/30 flex items-center justify-center mx-auto mb-2 text-[#0B94D3]">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-extrabold text-[#243A79]">
                Activez votre compte pour récupérer le billet
              </h2>
              <p className="text-xs text-slate-600">
                Un code à 6 chiffres a été envoyé par SMS au numéro du transfert (
                <span className="font-mono font-bold text-slate-800">
                  {invitation.toPhoneMasked || 'destinataire'}
                </span>
                ).
              </p>
            </div>

            {email.trim() && (
              <div className="flex justify-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setOtpChannel('phone');
                    setOtpError('');
                  }}
                  className={`px-3 py-1.5 rounded-lg border font-semibold transition ${
                    otpChannel === 'phone'
                      ? 'bg-[#243A79] text-white border-[#243A79]'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Vérifier par téléphone (SMS)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOtpChannel('email');
                    setOtpError('');
                  }}
                  className={`px-3 py-1.5 rounded-lg border font-semibold transition ${
                    otpChannel === 'email'
                      ? 'bg-[#243A79] text-white border-[#243A79]'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Vérifier par e-mail
                </button>
              </div>
            )}

            {otpChannel === 'phone' ? (
              <div className="space-y-1">
                <label htmlFor="otp-phone" className="text-xs font-semibold text-slate-700">
                  Numéro ayant reçu le SMS <span className="text-rose-600">*</span>
                </label>
                <div className="flex gap-2">
                  <select
                    value={otpIndicatif}
                    onChange={(e) => setOtpIndicatif(e.target.value)}
                    aria-label="Indicatif pays"
                    className="w-32 shrink-0 bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2.5 text-sm text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#0B94D3]"
                  >
                    {INDICATIF_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <div className="relative flex-1">
                    <input
                      id="otp-phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel-national"
                      value={otpPhoneInput}
                      onChange={(e) => setOtpPhoneInput(e.target.value)}
                      placeholder={phonePlaceholder(otpIndicatif)}
                      className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 pr-9 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B94D3] focus:border-[#0B94D3]"
                    />
                    <Phone className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                  </div>
                </div>
                <p className="text-[11px] text-slate-500">
                  Saisissez le numéro complet correspondant à{' '}
                  <span className="font-mono font-semibold text-slate-700">
                    {invitation.toPhoneMasked}
                  </span>
                  .
                </p>
              </div>
            ) : (
              <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-700 flex items-center justify-between">
                <span>Adresse e-mail de vérification :</span>
                <span className="font-bold text-[#243A79]">{email.trim()}</span>
              </div>
            )}

            <div className="space-y-2 pt-1">
              <span className="block text-xs font-semibold text-slate-700 text-center">
                Code de vérification à 6 chiffres <span className="text-rose-600">*</span>
              </span>
              <div className="flex justify-center gap-2 sm:gap-2.5">
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      otpRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    aria-label={`Chiffre ${idx + 1} du code OTP`}
                    value={digit}
                    onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                    onPaste={handleOtpPaste}
                    className="w-11 h-12 sm:w-12 sm:h-14 text-center text-xl font-extrabold text-[#243A79] bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B94D3] focus:border-[#0B94D3] transition"
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={() => void handleResendOtp()}
                disabled={otpTimer > 0 || resendingOtp}
                className={`inline-flex items-center gap-1.5 text-xs font-bold transition ${
                  otpTimer > 0 || resendingOtp
                    ? 'text-slate-400 cursor-not-allowed'
                    : 'text-[#0B94D3] hover:underline'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {resendingOtp
                  ? 'Envoi du code…'
                  : otpTimer > 0
                    ? `Renvoyer le code (${otpTimer}s)`
                    : 'Renvoyer le code'}
              </button>
            </div>

            {otpInfo && (
              <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 text-center">
                {otpInfo}
              </p>
            )}

            {otpError && (
              <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 text-center">
                {otpError}
              </p>
            )}

            <button
              type="submit"
              disabled={verifyingOtp}
              className="w-full py-3 px-6 rounded-lg bg-[#243A79] hover:bg-[#1b2c5c] text-white font-bold text-sm shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {verifyingOtp ? (
                <ButtonLoader label="Activation en cours…" />
              ) : (
                <>
                  <span>Activer mon compte et recevoir mon billet</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}

        {/* ÉTAPE E — Fin de parcours : confirmation + redirection vers Mes billets */}
        {flowStep === 'completed' && (
          <div className="text-center py-4 space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <h2 className="text-xl font-extrabold text-[#243A79]">
              Votre billet est disponible
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Votre compte est activé et votre billet nominatif pour{' '}
              <strong className="text-slate-900">{offreTitle}</strong> a été ajouté à votre espace.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => router.push('/compte/billets')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 py-3 px-6 rounded-lg bg-[#0B94D3] hover:bg-[#0980b8] text-white font-bold text-sm shadow-sm transition"
              >
                <span>Accéder à mes billets</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

