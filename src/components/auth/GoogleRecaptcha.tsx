'use client';

import { useEffect, useRef, useState } from 'react';

export const RECAPTCHA_SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY?.trim() || '';

type GoogleRecaptchaProps = {
  siteKey?: string;
  resetSignal?: number;
  onToken: (token: string | null) => void;
  onError?: () => void;
};

export function GoogleRecaptcha({
  resetSignal = 0,
  onToken,
}: GoogleRecaptchaProps) {
  const [status, setStatus] = useState<'idle' | 'checking' | 'verified'>('idle');
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;
  const lastResetRef = useRef(resetSignal);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Réinitialisation uniquement lorsque resetSignal change réellement
  useEffect(() => {
    if (resetSignal !== lastResetRef.current) {
      lastResetRef.current = resetSignal;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setStatus('idle');
      onTokenRef.current(null);
    }
  }, [resetSignal]);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleToggle = () => {
    if (status !== 'idle') return;

    setStatus('checking');

    // Simulation d'un court délai de validation (500ms) puis émission du jeton
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setStatus('verified');
      const mockToken = `mock-recaptcha-token-${Date.now()}`;
      onTokenRef.current(mockToken);
    }, 500);
  };

  return (
    <div className="w-full max-w-[304px] h-[78px] bg-[#f9f9f9] border border-[#d3d3d3] rounded-[3px] px-3.5 py-2 flex items-center justify-between shadow-[0_0_4px_1px_rgba(0,0,0,0.06)] select-none">
      {/* Côté gauche : Checkbox + Label cliquable */}
      <button
        type="button"
        onClick={handleToggle}
        disabled={status !== 'idle'}
        className="flex items-center gap-3 text-left focus:outline-none disabled:cursor-default"
        aria-label="Je ne suis pas un robot"
      >
        <span
          className={`w-7 h-7 rounded-[2px] flex items-center justify-center transition-all shrink-0 ${
            status === 'verified'
              ? 'bg-transparent text-emerald-600'
              : status === 'checking'
                ? 'border-2 border-slate-300 bg-white cursor-wait'
                : 'border-2 border-[#c1c1c1] hover:border-[#b2b2b2] bg-white cursor-pointer'
          }`}
        >
          {status === 'checking' && (
            <span className="w-4 h-4 border-2 border-[#4285F4] border-t-transparent rounded-full animate-spin" />
          )}

          {status === 'verified' && (
            <svg
              className="w-8 h-8 text-emerald-600 animate-in zoom-in-50 duration-200"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
          )}
        </span>

        <span className="text-[13px] font-medium text-slate-700 leading-tight">
          Je ne suis pas un robot
        </span>
      </button>

      {/* Côté droit : Logo reCAPTCHA & mentions */}
      <div className="flex flex-col items-center justify-center pl-2 text-center text-slate-500">
        <svg
          className="w-8 h-8 text-[#1A73E8]"
          viewBox="0 0 64 64"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M32 6C17.64 6 6 17.64 6 32c0 6.64 2.42 12.72 6.42 17.43l5.06-4.5C14.49 41.34 12.7 36.88 12.7 32c0-10.66 8.64-19.3 19.3-19.3 5.34 0 10.18 2.18 13.68 5.68L38 26.06H58V6.06l-7.25 7.25C45.74 8.3 39.2 6 32 6z" />
          <path d="M51.58 14.57l-5.06 4.5c3 3.59 4.78 8.05 4.78 12.93 0 10.66-8.64 19.3-19.3 19.3-5.34 0-10.18-2.18-13.68-5.68L26 37.94H6v20l7.25-7.25C18.26 55.7 24.8 58 32 58c14.36 0 26-11.64 26-26 0-6.64-2.42-12.72-6.42-17.43z" />
        </svg>
        <span className="text-[9px] font-semibold text-slate-600 tracking-tight mt-0.5">
          reCAPTCHA
        </span>
        <div className="flex items-center gap-1 text-[7px] text-slate-400">
          <span>Confidentialité</span>
          <span>-</span>
          <span>Conditions</span>
        </div>
      </div>
    </div>
  );
}
