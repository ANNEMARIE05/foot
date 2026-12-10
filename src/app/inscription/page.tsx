'use client';

import React, { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Phone, Mail, Eye, EyeOff, ArrowRight, Check, X } from 'lucide-react';
import {
  DEFAULT_INDICATIF,
  evaluatePasswordRules,
  INDICATIF_OPTIONS,
  phonePlaceholder,
  registerClient,
  splitPhone,
} from '@/lib/authApi';
import { useApp } from '@/context/AppContext';
import { sanitizeInternalRedirect } from '@/lib/safeRedirect';
import { ButtonLoader } from '@/components/ui/Spinner';

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <span className="w-5 h-5 border-2 border-[#243A79]/30 border-t-[#243A79] rounded-full animate-spin" />
        </div>
      }
    >
      <RegisterContent />
    </Suspense>
  );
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

function RegisterContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeInternalRedirect(searchParams.get('next'), '');
  const { acceptAuth } = useApp();

  const [formData, setFormData] = useState({
    prenom: '',
    nom: '',
    indicatif: DEFAULT_INDICATIF,
    telephone: '',
    email: '',
    motDePasse: '',
    confirmerMotDePasse: '',
    acceptCgv: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitLocked, setSubmitLocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const pwdRules = evaluatePasswordRules(formData.motDePasse);
  const hasTypedPassword = formData.motDePasse.length > 0;
  const parsedPhone = splitPhone(formData.telephone, formData.indicatif);
  const validPhone = Boolean(parsedPhone.phone && parsedPhone.phone.length >= 6);
  const validEmail = !formData.email.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim());
  const passwordsMatch =
    Boolean(formData.confirmerMotDePasse) && formData.motDePasse === formData.confirmerMotDePasse;
  const formReady = Boolean(
    formData.prenom.trim() &&
      formData.nom.trim() &&
      validPhone &&
      validEmail &&
      pwdRules.valid &&
      passwordsMatch &&
      formData.acceptCgv
  );

  useEffect(() => {
    if (submitLocked && formReady) setSubmitLocked(false);
  }, [submitLocked, formReady]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const target = e.target;
    if (target instanceof HTMLInputElement && target.type === 'checkbox') {
      setFormData((prev) => ({ ...prev, [target.name]: target.checked }));
      return;
    }
    setFormData((prev) => ({ ...prev, [target.name]: target.value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setError('');

    if (
      !formData.prenom.trim() ||
      !formData.nom.trim() ||
      !validPhone ||
      !validEmail ||
      !pwdRules.valid ||
      !passwordsMatch ||
      !formData.acceptCgv
    ) {
      setSubmitLocked(true);
      return;
    }
    setSubmitLocked(false);

    setLoading(true);
    const fullName = `${formData.prenom.trim()} ${formData.nom.trim()}`.trim();
    const fullPhone = `${parsedPhone.indicatif}${parsedPhone.phone}`;

    registerClient({
      email: formData.email.trim() || undefined,
      phone: parsedPhone.phone,
      indicatif: parsedPhone.indicatif,
      password: formData.motDePasse,
      confirmPassword: formData.confirmerMotDePasse,
      firstName: formData.prenom.trim(),
      lastName: formData.nom.trim(),
      acceptCgv: formData.acceptCgv,
    })
      .then(async (auth) => {
        if (auth?.token) {
          await acceptAuth(auth, {
            name: fullName,
            email: formData.email.trim(),
            phone: fullPhone,
          });
          router.push(nextPath || '/compte');
          return;
        }
        const params = new URLSearchParams({
          phone: fullPhone,
          email: formData.email.trim(),
          name: fullName,
          purpose: auth?.mfaRequired && !auth?.otpRequired ? 'auth' : 'activation',
        });
        if (nextPath) params.set('next', nextPath);
        router.push(`/verification-otp?${params.toString()}`);
      })
      .catch((err: Error) => setError(err.message || 'Inscription impossible.'))
      .finally(() => setLoading(false));
  };

  const cancelHref = nextPath || '/';

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#F4F6F9] font-sans">
      <div className="w-full max-w-lg bg-white border border-[#E2E8F0] rounded-lg p-6 sm:p-8 shadow-sm text-[#0B1221]">
        <div className="text-center mb-6">
          <Link href="/" className="inline-flex items-center gap-2.5 mb-3">
            <div className="relative w-10 h-10 rounded-md bg-[#1E3A8A] flex items-center justify-center text-white font-display font-black text-base shadow-sm overflow-hidden">
              NG
              <span className="absolute inset-x-0 bottom-0 h-[3px] bg-[#009FE3]" />
            </div>
            <span className="font-display text-xl font-black tracking-tight text-[#1E3A8A]">
              NG<span className="text-[#009FE3]">TICKET</span>
            </span>
          </Link>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#1E3A8A] mb-1">
            Créer un compte
          </h1>
          <p className="text-xs sm:text-sm text-[#475569]">
            Inscrivez-vous pour acheter, recevoir et transférer vos billets en toute sécurité.
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="reg-prenom" className="text-xs font-semibold text-slate-700">
                Prénom <span className="text-rose-600">*</span>
              </label>
              <input
                id="reg-prenom"
                type="text"
                name="prenom"
                value={formData.prenom}
                onChange={handleChange}
                placeholder="Jean"
                className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B94D3] focus:border-[#0B94D3]"
              />
              {submitted && !formData.prenom.trim() && (
                <p className="text-[11px] font-semibold text-rose-600">
                  Veuillez renseigner votre prénom.
                </p>
              )}
            </div>
            <div className="space-y-1">
              <label htmlFor="reg-nom" className="text-xs font-semibold text-slate-700">
                Nom <span className="text-rose-600">*</span>
              </label>
              <input
                id="reg-nom"
                type="text"
                name="nom"
                value={formData.nom}
                onChange={handleChange}
                placeholder="Mbarga"
                className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B94D3] focus:border-[#0B94D3]"
              />
              {submitted && !formData.nom.trim() && (
                <p className="text-[11px] font-semibold text-rose-600">
                  Veuillez renseigner votre nom.
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="reg-phone" className="text-xs font-semibold text-slate-700">
              Numéro de téléphone mobile <span className="text-rose-600">*</span>
            </label>
            <div className="flex gap-2">
              <select
                name="indicatif"
                value={formData.indicatif}
                onChange={handleChange}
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
                  id="reg-phone"
                  type="tel"
                  inputMode="tel"
                  name="telephone"
                  autoComplete="tel-national"
                  value={formData.telephone}
                  onChange={handleChange}
                  placeholder={phonePlaceholder(formData.indicatif)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 pr-9 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B94D3] focus:border-[#0B94D3]"
                />
                <Phone className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
              </div>
            </div>
            {submitted && !validPhone && (
              <p className="text-[11px] font-semibold text-rose-600">
                Veuillez saisir un numéro de téléphone mobile valide.
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label htmlFor="reg-email" className="text-xs font-semibold text-slate-700">
              Adresse e-mail <span className="text-slate-400 font-normal">(facultative)</span>
            </label>
            <div className="relative">
              <input
                id="reg-email"
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="jean.mbarga@example.com"
                className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 pr-9 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B94D3] focus:border-[#0B94D3]"
              />
              <Mail className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
            </div>
            {submitted && !validEmail && (
              <p className="text-[11px] font-semibold text-rose-600">
                Format d&apos;adresse e-mail invalide.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="reg-password" className="text-xs font-semibold text-slate-700">
                  Mot de passe <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    name="motDePasse"
                    maxLength={20}
                    value={formData.motDePasse}
                    onChange={handleChange}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B94D3] focus:border-[#0B94D3]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 transition"
                    aria-label="Afficher ou masquer le mot de passe"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {submitted && !formData.motDePasse && (
                  <p className="text-[11px] font-semibold text-rose-600">
                    Veuillez définir un mot de passe conforme.
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label htmlFor="reg-confirm" className="text-xs font-semibold text-slate-700">
                  Confirmer le mot de passe <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <input
                    id="reg-confirm"
                    type={showConfirmPassword ? 'text' : 'password'}
                    name="confirmerMotDePasse"
                    maxLength={20}
                    value={formData.confirmerMotDePasse}
                    onChange={handleChange}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B94D3] focus:border-[#0B94D3]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 transition"
                    aria-label="Afficher ou masquer la confirmation"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {(submitted || formData.confirmerMotDePasse.length > 0) && !passwordsMatch && (
                  <p className="text-[11px] font-semibold text-rose-600">
                    Les mots de passe ne correspondent pas.
                  </p>
                )}
              </div>
            </div>

            {/* Pastilles de robustesse en temps réel */}
            <div className="flex flex-wrap gap-1.5 pt-0.5" aria-live="polite">
              <RulePill ok={pwdRules.length} active={hasTypedPassword} label="8 à 20 caractères" />
              <RulePill ok={pwdRules.upper} active={hasTypedPassword} label="1 majuscule" />
              <RulePill ok={pwdRules.lower} active={hasTypedPassword} label="1 minuscule" />
              <RulePill ok={pwdRules.digitOrSymbol} active={hasTypedPassword} label="1 chiffre ou symbole" />
            </div>
            {hasTypedPassword && !pwdRules.valid && (
              <p className="text-[11px] font-semibold text-rose-600">
                Le mot de passe doit contenir 8 à 20 caractères, au moins une majuscule, une minuscule et un chiffre ou symbole.
              </p>
            )}
          </div>

          <div className="space-y-2 pt-1">
            <div>
              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700 select-none">
                <input
                  type="checkbox"
                  name="acceptCgv"
                  checked={formData.acceptCgv}
                  onChange={handleChange}
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 accent-[#243A79]"
                />
                <span>
                  J&apos;accepte les{' '}
                  <Link href="/infos#cgv" className="font-semibold text-[#0B94D3] hover:underline">
                    CGV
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
              {submitted && !formData.acceptCgv && (
                <p className="text-[11px] font-semibold text-rose-600 mt-1 ml-6">
                  Vous devez accepter les CGV et la Politique de confidentialité pour continuer.
                </p>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={
              loading ||
              submitLocked ||
              (hasTypedPassword && !pwdRules.valid)
            }
            className="w-full mt-2 py-3 px-6 rounded-lg bg-[#243A79] hover:bg-[#1b2c5c] text-white font-bold text-sm shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <ButtonLoader label="Création du compte…" />
            ) : (
              <>
                <span>Créer mon compte</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          <div className="flex items-center justify-between pt-2 text-xs text-slate-600">
            <Link href={cancelHref} className="font-semibold text-slate-500 hover:text-slate-800">
              Annuler
            </Link>
            <span>
              Déjà inscrit ?{' '}
              <Link
                href={nextPath ? `/connexion?next=${encodeURIComponent(nextPath)}` : '/connexion'}
                className="font-bold text-[#0B94D3] hover:underline"
              >
                Se connecter
              </Link>
            </span>
          </div>
        </form>
      </div>
    </div>
  );
}
