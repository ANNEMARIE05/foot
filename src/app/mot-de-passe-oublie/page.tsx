'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Phone, CheckCircle2, ArrowRight, Eye, EyeOff, RotateCcw, Check } from 'lucide-react';
import { ButtonLoader } from '@/components/ui/Spinner';
import {
  DEFAULT_INDICATIF,
  evaluatePasswordRules,
  INDICATIF_OPTIONS,
  phonePlaceholder,
  requestOtp,
  resetPassword,
  splitPhone,
  verifyOtp,
} from '@/lib/authApi';
import { useApp } from '@/context/AppContext';

export default function MotDePasseOubliePage() {
  const router = useRouter();
  const { login } = useApp();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [indicatif, setIndicatif] = useState(DEFAULT_INDICATIF);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [resendTimer, setResendTimer] = useState(60);
  const [resending, setResending] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  const parsedPhone = splitPhone(phone, indicatif);
  const fullPhone = `${parsedPhone.indicatif}${parsedPhone.phone}`;
  const pwdRules = evaluatePasswordRules(password);

  useEffect(() => {
    if (step !== 2 || resendTimer <= 0) return;
    const t = setInterval(() => {
      setResendTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [step, resendTimer]);

  const handleOtpChange = (idx: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    const digit = cleaned.length > 1 ? cleaned.slice(-1) : cleaned;
    const next = [...otp];
    next[idx] = digit;
    setOtp(next);
    if (digit && idx < 5) {
      otpRefs.current[idx + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[idx] && idx > 0) {
      otpRefs.current[idx - 1]?.focus();
    }
  };

  const handleResend = () => {
    if (resendTimer > 0 || resending) return;
    setError('');
    setResending(true);
    requestOtp(fullPhone, 'REINITIALISATION_MOT_PASSE')
      .then(() => setResendTimer(60))
      .catch((err: Error) => setError(err.message || 'Renvoi du code impossible.'))
      .finally(() => setResending(false));
  };

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const code = otp.join('');

    const run = async () => {
      if (step === 1) {
        if (!parsedPhone.phone || parsedPhone.phone.length < 6) {
          throw new Error('Veuillez saisir un numéro de téléphone mobile valide.');
        }
        await requestOtp(fullPhone, 'REINITIALISATION_MOT_PASSE');
        setResendTimer(60);
        setStep(2);
      } else if (step === 2) {
        if (code.length !== 6) {
          throw new Error('Veuillez saisir les 6 chiffres du code SMS.');
        }
        await verifyOtp(fullPhone, code, 'REINITIALISATION_MOT_PASSE');
        setStep(3);
      } else if (step === 3) {
        if (!pwdRules.valid) {
          throw new Error('Le nouveau mot de passe ne respecte pas les critères de sécurité.');
        }
        if (password !== confirmPassword) {
          throw new Error('Les mots de passe ne correspondent pas.');
        }
        await resetPassword({
          identifier: fullPhone,
          code,
          password,
          passwordConfirm: confirmPassword,
        });
        await login(fullPhone, { password }).catch(() => undefined);
        setStep(4);
        setTimeout(() => {
          router.push('/compte');
        }, 1600);
      }
    };

    run()
      .catch((err: Error) => setError(err.message || 'Code OTP invalide ou expiré.'))
      .finally(() => setLoading(false));
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#F5F7FA] font-sans">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-5 sm:p-7 shadow-sm text-slate-900">
        {/* Stepper */}
        <div className="flex items-center justify-between mb-6 px-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                  step >= i ? 'bg-[#243A79] text-white' : 'bg-slate-100 text-slate-400'
                }`}
              >
                {step > i ? '✓' : i}
              </div>
              {i < 4 && (
                <div
                  className={`w-8 sm:w-12 h-1 mx-1 rounded ${
                    step > i ? 'bg-[#0B94D3]' : 'bg-slate-200'
                  }`}
                />
              )}
            </div>
          ))}
        </div>

        {error && (
          <p className="mb-4 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        {/* Étape 1 : Numéro de téléphone */}
        {step === 1 && (
          <form onSubmit={handleNextStep} className="space-y-4">
            <div className="text-center">
              <h1 className="text-2xl font-extrabold text-[#243A79] mb-1">Mot de passe oublié</h1>
              <p className="text-xs sm:text-sm text-slate-600">
                Saisissez votre numéro de téléphone pour recevoir un code de vérification par SMS.
              </p>
            </div>

            <div className="space-y-1">
              <label htmlFor="reset-phone" className="text-xs font-semibold text-slate-700">
                Numéro de téléphone
              </label>
              <div className="flex gap-2">
                <select
                  value={indicatif}
                  onChange={(e) => setIndicatif(e.target.value)}
                  aria-label="Indicatif pays"
                  className="w-32 shrink-0 bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2.5 text-sm font-medium"
                >
                  {INDICATIF_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <div className="relative flex-1">
                  <input
                    id="reset-phone"
                    type="tel"
                    required
                    placeholder={phonePlaceholder(indicatif)}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 pr-9 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B94D3]"
                  />
                  <Phone className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-md bg-[#009FE3] hover:bg-[#1E3A8A] text-white font-extrabold text-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading ? <ButtonLoader label="Envoi du code…" /> : 'Envoyer le code'}
            </button>
          </form>
        )}

        {/* Étape 2 : Saisie du code OTP à 6 chiffres */}
        {step === 2 && (
          <form onSubmit={handleNextStep} className="space-y-5">
            <div className="text-center">
              <h1 className="text-2xl font-extrabold text-[#243A79] mb-1">Vérification OTP</h1>
              <p className="text-xs sm:text-sm text-slate-600">
                Saisissez le code à 6 chiffres envoyé au <strong className="text-[#243A79]">{fullPhone}</strong>.
              </p>
            </div>

            <div className="flex justify-center gap-2">
              {otp.map((d, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    otpRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  aria-label={`Chiffre ${idx + 1}`}
                  value={d}
                  onChange={(e) => handleOtpChange(idx, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                  className="w-11 h-12 text-center text-lg font-extrabold bg-slate-50 border border-slate-300 rounded-lg text-[#243A79] focus:ring-2 focus:ring-[#0B94D3] outline-none"
                />
              ))}
            </div>

            <div className="text-center">
              <button
                type="button"
                onClick={handleResend}
                disabled={resendTimer > 0 || resending}
                className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                  resendTimer > 0 || resending
                    ? 'text-slate-400 cursor-not-allowed'
                    : 'text-[#0B94D3] hover:underline'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {resending
                  ? 'Envoi…'
                  : resendTimer > 0
                    ? `Renvoyer le code (${resendTimer}s)`
                    : 'Renvoyer le code'}
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-md bg-[#009FE3] hover:bg-[#1E3A8A] text-white font-extrabold text-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading ? <ButtonLoader label="Vérification…" /> : 'Valider'}
            </button>
          </form>
        )}

        {/* Étape 3 : Nouveau mot de passe + confirmation */}
        {step === 3 && (
          <form onSubmit={handleNextStep} className="space-y-4">
            <div className="text-center">
              <h1 className="text-2xl font-extrabold text-[#243A79] mb-1">Nouveau mot de passe</h1>
              <p className="text-xs sm:text-sm text-slate-600">
                Définissez votre nouveau mot de passe sécurisé (8 à 20 caractères).
              </p>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label htmlFor="new-pwd" className="text-xs font-semibold text-slate-700">
                  Nouveau mot de passe
                </label>
                <div className="relative">
                  <input
                    id="new-pwd"
                    type={showPassword ? 'text' : 'password'}
                    required
                    maxLength={20}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:ring-2 focus:ring-[#0B94D3] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700"
                    aria-label="Afficher ou masquer le mot de passe"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="confirm-pwd" className="text-xs font-semibold text-slate-700">
                  Confirmer le mot de passe
                </label>
                <div className="relative">
                  <input
                    id="confirm-pwd"
                    type={showConfirm ? 'text' : 'password'}
                    required
                    maxLength={20}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:ring-2 focus:ring-[#0B94D3] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700"
                    aria-label="Afficher ou masquer la confirmation"
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {[
                  { ok: pwdRules.length, label: '8 à 20 caractères' },
                  { ok: pwdRules.upper, label: '1 majuscule' },
                  { ok: pwdRules.lower, label: '1 minuscule' },
                  { ok: pwdRules.digitOrSymbol, label: '1 chiffre ou symbole' },
                ].map((rule) => (
                  <span
                    key={rule.label}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold border ${
                      rule.ok
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-500 border-slate-200'
                    }`}
                  >
                    {rule.ok && <Check className="w-3 h-3" />}
                    {rule.label}
                  </span>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-lg bg-[#243A79] hover:bg-[#1b2c5c] text-white font-bold text-sm transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? <ButtonLoader label="Réinitialisation…" /> : 'Réinitialiser'}
            </button>
          </form>
        )}

        {/* Étape 4 : Confirmation et connexion automatique */}
        {step === 4 && (
          <div className="text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-extrabold text-[#243A79]">
              Votre mot de passe a été réinitialisé avec succès
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Vous êtes connecté automatiquement. Redirection vers votre espace client…
            </p>
            <Link
              href="/compte"
              className="inline-flex w-full py-3 rounded-lg bg-[#0B94D3] hover:bg-[#0980b8] text-white font-bold text-sm justify-center items-center gap-2"
            >
              <span>Accéder à mon espace</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}

        {step < 4 && (
          <div className="mt-5 pt-4 border-t border-slate-100 text-center text-xs">
            <Link href="/connexion" className="text-slate-500 hover:text-[#243A79] font-semibold">
              Annuler et retourner à la connexion
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
