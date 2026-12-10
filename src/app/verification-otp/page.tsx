'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ShieldCheck, CheckCircle2, RotateCcw, ArrowRight } from 'lucide-react';
import { ButtonLoader } from '@/components/ui/Spinner';
import { useApp } from '@/context/AppContext';
import { OtpPurpose, requestOtp, verifyOtp } from '@/lib/authApi';
import { resolveNotificationTokenForAuth } from '@/lib/notificationsApi';
import { sanitizeInternalRedirect } from '@/lib/safeRedirect';

function resolveOtpPurpose(raw: string | null): OtpPurpose {
  const normalized = (raw || '').trim().toUpperCase();
  if (normalized === 'ACTIVATION' || normalized === 'ACTIVATION_COMPTE') {
    return 'ACTIVATION_COMPTE';
  }
  if (normalized === 'RESET' || normalized === 'REINITIALISATION_MOT_PASSE') {
    return 'REINITIALISATION_MOT_PASSE';
  }
  if (normalized === 'CHANGEMENT_TELEPHONE') {
    return 'CHANGEMENT_TELEPHONE';
  }
  return 'AUTHENTIFICATION';
}

function VerificationOTPContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const phone = searchParams.get('phone') || '';
  const name = searchParams.get('name') || '';
  const email = searchParams.get('email') || '';
  const nextPath = sanitizeInternalRedirect(searchParams.get('next'), '');
  const otpPurpose = resolveOtpPurpose(searchParams.get('purpose'));
  const identifier = phone || email;
  const { acceptAuth } = useApp();

  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [timer, setTimer] = useState(60);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [successModal, setSuccessModal] = useState(false);
  const [postRedirectTarget, setPostRedirectTarget] = useState('/compte');
  const [error, setError] = useState('');
  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    const countdown = setInterval(() => {
      setTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(countdown);
  }, []);

  const handleChange = (index: number, value: string) => {
    const cleaned = value.replace(/\D/g, '');
    const digit = cleaned.length > 1 ? cleaned.slice(-1) : cleaned;
    const newOtp = [...otp];
    newOtp[index] = digit;
    setOtp(newOtp);

    if (digit && index < 5) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
  };

  const handleVerify = () => {
    const code = otp.join('');
    if (code.length !== 6) {
      setError('Veuillez saisir les 6 chiffres du code SMS.');
      return;
    }
    if (!identifier) {
      setError('Identifiant (téléphone ou e-mail) manquant.');
      return;
    }
    setIsVerifying(true);
    setError('');
    const destination = nextPath || '/compte';

    resolveNotificationTokenForAuth()
      .catch(() => null)
      .then((notificationToken) => verifyOtp(identifier, code, otpPurpose, notificationToken))
      .then(async (auth) => {
        if (auth?.token) {
          await acceptAuth(auth, { name, email, phone });
          setPostRedirectTarget(destination);
          if (otpPurpose === 'ACTIVATION_COMPTE') {
            setSuccessModal(true);
          } else {
            router.push(destination);
          }
          return;
        }
        const fallbackLogin = nextPath
          ? `/connexion?activated=1&next=${encodeURIComponent(nextPath)}`
          : '/connexion?activated=1';
        setPostRedirectTarget(fallbackLogin);
        setSuccessModal(true);
      })
      .catch((err: Error) => setError(err.message || 'Code OTP invalide ou expiré.'))
      .finally(() => setIsVerifying(false));
  };

  const resend = () => {
    if (timer > 0 || !identifier || isResending) {
      if (!identifier) setError('Identifiant (téléphone ou e-mail) manquant.');
      return;
    }
    setError('');
    setIsResending(true);
    requestOtp(identifier, otpPurpose)
      .then(() => setTimer(60))
      .catch((err: Error) => setError(err.message || 'Envoi du nouveau code impossible.'))
      .finally(() => setIsResending(false));
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#F4F6F9] font-sans">
      <div className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-lg p-6 sm:p-8 shadow-sm text-center">
        <div className="w-14 h-14 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center mx-auto mb-4 text-[#009FE3]">
          <ShieldCheck className="w-7 h-7" />
        </div>

        <h1 className="font-display text-2xl font-extrabold text-[#1E3A8A] mb-1.5">
          {otpPurpose === 'ACTIVATION_COMPTE' ? 'Vérification du numéro' : 'Code de sécurité'}
        </h1>
        <p className="text-xs sm:text-sm text-[#475569] mb-1">
          Saisissez le code à 6 chiffres envoyé par SMS au :
        </p>
        <p className="font-bold text-[#1E3A8A] text-sm tracking-wide mb-6">
          {phone || email}
        </p>

        {/* 6 cases OTP */}
        <div className="flex justify-center gap-2 sm:gap-2.5 mb-5">
          {otp.map((digit, idx) => (
            <input
              key={idx}
              ref={(el) => {
                inputsRef.current[idx] = el;
              }}
              type="text"
              inputMode="numeric"
              maxLength={1}
              aria-label={`Chiffre ${idx + 1} du code OTP`}
              value={digit}
              onChange={(e) => handleChange(idx, e.target.value)}
              onKeyDown={(e) => handleKeyDown(idx, e)}
              className="w-11 h-12 sm:w-12 sm:h-14 text-center text-xl font-extrabold text-[#243A79] bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B94D3] focus:border-[#0B94D3] transition"
            />
          ))}
        </div>

        {/* Lien « Renvoyer le code » grisé pendant 60 secondes puis réactivé */}
        <div className="mb-5 flex items-center justify-center">
          <button
            type="button"
            onClick={resend}
            disabled={timer > 0 || isResending}
            className={`inline-flex items-center gap-1.5 text-xs font-bold transition ${
              timer > 0 || isResending
                ? 'text-slate-400 cursor-not-allowed'
                : 'text-[#0B94D3] hover:underline'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {isResending
              ? 'Envoi du code…'
              : timer > 0
                ? `Renvoyer le code (${timer}s)`
                : 'Renvoyer le code'}
          </button>
        </div>

        {error && (
          <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 mb-4">
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={handleVerify}
          disabled={isVerifying || successModal}
          className="w-full h-11 px-6 rounded-md bg-[#009FE3] hover:bg-[#1E3A8A] text-white font-extrabold text-xs shadow-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {isVerifying ? (
            <ButtonLoader label="Vérification…" />
          ) : (
            <>
              <span>Valider</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>

        <div className="mt-5 pt-4 border-t border-slate-100 text-xs">
          <Link href="/connexion" className="text-slate-500 hover:text-[#243A79] font-semibold">
            Retour à la connexion
          </Link>
        </div>
      </div>

      {/* Pop-up de confirmation « Votre compte a été créé avec succès » */}
      {successModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-xl border border-slate-200 p-6 max-w-sm w-full text-center shadow-xl space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h2 className="text-lg font-extrabold text-[#243A79]">
              Votre compte a été créé avec succès
            </h2>
            <p className="text-xs text-slate-600">
              Votre numéro mobile est vérifié. Vous pouvez poursuivre votre navigation en toute sécurité.
            </p>
            <button
              type="button"
              onClick={() => router.push(postRedirectTarget)}
              className="w-full py-2.5 px-4 rounded-lg bg-[#0B94D3] hover:bg-[#0980b8] text-white font-bold text-sm transition"
            >
              Continuer
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function VerificationOTPPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <span className="w-5 h-5 border-2 border-[#243A79]/30 border-t-[#243A79] rounded-full animate-spin" />
        </div>
      }
    >
      <VerificationOTPContent />
    </Suspense>
  );
}
