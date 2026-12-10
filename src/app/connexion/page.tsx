'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Phone, Mail, Eye, EyeOff, ArrowRight, ShieldAlert } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { GoogleRecaptcha, RECAPTCHA_SITE_KEY } from '@/components/auth/GoogleRecaptcha';
import { DEFAULT_INDICATIF, INDICATIF_OPTIONS, phonePlaceholder, requestOtp, splitPhone } from '@/lib/authApi';
import { sanitizeInternalRedirect } from '@/lib/safeRedirect';
import { captchaRequiredForFailures } from '@/lib/loginThrottle';
import { ButtonLoader } from '@/components/ui/Spinner';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useApp();
  const nextPath = sanitizeInternalRedirect(searchParams.get('next'), '/compte');
  const activated = searchParams.get('activated') === '1';

  const [loginMode, setLoginMode] = useState<'phone' | 'email'>('phone');
  const [indicatif, setIndicatif] = useState(DEFAULT_INDICATIF);
  const [telephone, setTelephone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);

  const resolveIdentifier = () => {
    if (loginMode === 'email' || telephone.includes('@')) {
      return (loginMode === 'email' ? email : telephone).trim();
    }
    const parsed = splitPhone(telephone, indicatif);
    if (!parsed.phone || parsed.phone.length < 6) return '';
    return `${parsed.indicatif}${parsed.phone}`;
  };

  const captchaRequired = captchaRequiredForFailures(failedAttempts);

  const handleCaptchaToken = useCallback((token: string | null) => {
    setCaptchaToken(token);
    if (token) {
      setError('');
    }
  }, []);

  // Par défaut au chargement : aucun captcha affiché, session propre
  useEffect(() => {
    setFailedAttempts(0);
    setCaptchaToken(null);
    try {
      Object.keys(sessionStorage).forEach((key) => {
        if (key.startsWith('ngticket-login-throttle:')) {
          sessionStorage.removeItem(key);
        }
      });
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    setError('');
  }, [loginMode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (cooldownSeconds > 0) return;

    let identifier = '';
    if (loginMode === 'email' || telephone.includes('@')) {
      identifier = (loginMode === 'email' ? email : telephone).trim();
      if (!identifier.includes('@')) {
        setError('Veuillez saisir une adresse e-mail valide.');
        return;
      }
    } else {
      const parsed = splitPhone(telephone, indicatif);
      if (!parsed.phone || parsed.phone.length < 6) {
        setError('Veuillez saisir un numéro de téléphone valide.');
        return;
      }
      identifier = `${parsed.indicatif}${parsed.phone}`;
    }

    if (captchaRequiredForFailures(failedAttempts) && !captchaToken) {
      setError('Veuillez valider le captcha ci-dessous pour confirmer que vous n’êtes pas un robot.');
      return;
    }

    if (!password) {
      setError('Veuillez saisir votre mot de passe.');
      return;
    }

    setLoading(true);
    setError('');

    login(identifier, { password })
      .then(() => {
        setFailedAttempts(0);
        setCooldownSeconds(0);
        setCaptchaToken(null);
        router.push(nextPath);
      })
      .catch((err: Error & { code?: string; status?: number }) => {
        const nextQuery =
          nextPath && nextPath !== '/compte' ? `&next=${encodeURIComponent(nextPath)}` : '';
        if (err.code === 'ACTIVATION') {
          router.push(
            `/verification-otp?phone=${encodeURIComponent(identifier)}&purpose=activation${nextQuery}`
          );
          return;
        }
        if (err.code === 'MFA') {
          router.push(
            `/verification-otp?phone=${encodeURIComponent(identifier)}&purpose=auth${nextQuery}`
          );
          return;
        }
        if (
          (err.status === 422 || err.status === 403) &&
          /non activ|inactif/i.test(err.message || '')
        ) {
          void requestOtp(identifier, 'ACTIVATION_COMPTE').catch(() => undefined);
          router.push(
            `/verification-otp?phone=${encodeURIComponent(identifier)}&purpose=activation${nextQuery}`
          );
          return;
        }
        setPassword('');
        setShowPassword(false);
        const nextFailures = failedAttempts + 1;
        setFailedAttempts(nextFailures);
        if (captchaRequiredForFailures(nextFailures)) {
          setCaptchaToken(null);
          setCaptchaReset((value) => value + 1);
          setError(
            'Mot de passe incorrect. 5 tentatives infructueuses atteintes : veuillez valider le captcha pour continuer.'
          );
        } else {
          setError(
            `Mot de passe incorrect (tentative ${nextFailures} sur 5).`
          );
        }
      })
      .finally(() => setLoading(false));
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#F4F6F9] font-sans">
      <div className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-lg p-6 sm:p-8 shadow-sm text-[#0B1221]">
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
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#1E3A8A]">
            Se connecter
          </h1>
          <p className="text-xs sm:text-sm text-[#475569] mt-1">
            Accédez à votre espace client, vos commandes et vos billets électroniques.
          </p>
        </div>

        {activated && !error && (
          <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
            Votre compte a été créé avec succès. Vous pouvez maintenant vous connecter.
          </div>
        )}

        {cooldownSeconds > 0 && (
          <div className="mb-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600" />
            <span>
              Trop de tentatives échouées. Veuillez patienter <strong>{cooldownSeconds}s</strong> avant un nouvel essai.
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-1.5 mb-4 p-1 rounded-lg bg-slate-100 border border-slate-200">
          <button
            type="button"
            onClick={() => {
              setLoginMode('phone');
              setError('');
            }}
            className={`py-2 rounded-md text-xs font-bold transition ${
              loginMode === 'phone'
                ? 'bg-[#243A79] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Téléphone
          </button>
          <button
            type="button"
            onClick={() => {
              setLoginMode('email');
              setError('');
            }}
            className={`py-2 rounded-md text-xs font-bold transition ${
              loginMode === 'email'
                ? 'bg-[#243A79] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            E-mail
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {loginMode === 'phone' ? (
            <div className="space-y-1">
              <label htmlFor="login-phone" className="text-xs font-semibold text-slate-700">
                Téléphone ou e-mail
              </label>
              <div className="flex gap-2">
                <select
                  value={indicatif}
                  onChange={(e) => setIndicatif(e.target.value)}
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
                    id="login-phone"
                    type="text"
                    required
                    value={telephone}
                    onChange={(e) => setTelephone(e.target.value)}
                    placeholder={phonePlaceholder(indicatif)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 pr-9 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B94D3]"
                  />
                  <Phone className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              <label htmlFor="login-email" className="text-xs font-semibold text-slate-700">
                Adresse e-mail
              </label>
              <div className="relative">
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jean.mbarga@example.com"
                  className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 pr-9 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B94D3]"
                />
                <Mail className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
              </div>
            </div>
          )}

          {captchaRequired && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-3">
              <p className="text-[11px] font-semibold text-amber-900 mb-2">
                Après 5 tentatives infructueuses, veuillez valider le captcha pour vous connecter.
              </p>
              <GoogleRecaptcha
                siteKey={RECAPTCHA_SITE_KEY}
                resetSignal={captchaReset}
                onToken={handleCaptchaToken}
              />
            </div>
          )}

          <div className="space-y-1">
            <div className="flex justify-between items-center">
              <label htmlFor="login-password" className="text-xs font-semibold text-slate-700">
                Mot de passe
              </label>
              <Link
                href="/mot-de-passe-oublie"
                className="text-xs font-semibold text-[#0B94D3] hover:underline"
              >
                Mot de passe oublié ?
              </Link>
            </div>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Votre mot de passe"
                className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 pr-10 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B94D3]"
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
          </div>

          {error && (
            <p className="text-[11px] font-semibold text-rose-600" role="alert">
              {error}
            </p>
          )}

          <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 accent-[#243A79]"
            />
            <span>Se souvenir de moi</span>
          </label>

          <button
            type="submit"
            disabled={loading || cooldownSeconds > 0 || (captchaRequired && !captchaToken)}
            className="w-full mt-1 h-11 px-6 rounded-md bg-[#009FE3] hover:bg-[#1E3A8A] text-white font-extrabold text-xs shadow-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <ButtonLoader label="Connexion…" />
            ) : cooldownSeconds > 0 ? (
              <span>Réessayer dans {cooldownSeconds}s</span>
            ) : captchaRequired && !captchaToken ? (
              <span>Validez le captcha ci-dessus</span>
            ) : (
              <>
                <span>Se connecter</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-100 text-center text-xs text-slate-600 space-y-2">
          <p>
            Pas encore de compte ?{' '}
            <Link
              href={
                nextPath && nextPath !== '/compte'
                  ? `/inscription?next=${encodeURIComponent(nextPath)}`
                  : '/inscription'
              }
              className="font-bold text-[#0B94D3] hover:underline"
            >
              Créer un compte
            </Link>
          </p>
          <Link href="/" className="inline-block text-slate-500 hover:text-[#243A79] font-medium">
            Retour à l&apos;accueil
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <span className="w-5 h-5 border-2 border-[#243A79]/30 border-t-[#243A79] rounded-full animate-spin" />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
