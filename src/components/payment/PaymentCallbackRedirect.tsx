'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { readLastCheckout, readStoredPaymentReturn } from '@/lib/commerceApi';
import { buildNgticketPaymentDeepLink, detectMobilePlatform } from '@/lib/ngticketDeepLink';
import StadiumLoader from '@/components/ui/StadiumLoader';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function statusPageUrl(search: string) {
  const params = new URLSearchParams(search.replace(/^\?/, ''));
  const stored = readLastCheckout();
  const storedPayment = readStoredPaymentReturn();
  const gatewayId = params.get('id') || params.get('paiementId') || params.get('paymentId') || '';
  const paiementId =
    (UUID_RE.test(gatewayId) ? gatewayId : '') ||
    stored?.paiementId ||
    storedPayment?.id ||
    '';
  const commandeId =
    (UUID_RE.test(params.get('commandeId') || '') ? params.get('commandeId') : '') ||
    stored?.commandeId ||
    storedPayment?.commandeId ||
    '';
  const transactionId =
    params.get('transactionId') ||
    params.get('transaction_id') ||
    storedPayment?.transactionId ||
    '';

  const webParams = new URLSearchParams();
  if (paiementId) webParams.set('paiementId', paiementId);
  if (commandeId) webParams.set('commandeId', commandeId);
  if (transactionId) webParams.set('transactionId', transactionId);
  const wallet = params.get('wallet');
  if (wallet) webParams.set('wallet', wallet);
  const amount = params.get('paid_transaction_amount') || params.get('transaction_amount');
  if (amount) webParams.set('transaction_amount', amount);
  const query = webParams.toString();
  return query ? `/paiement/statut?${query}` : '/paiement/statut';
}

export function PaymentCallbackRedirect() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [redirectingToApp, setRedirectingToApp] = useState(false);
  const [deepLinkUrl, setDeepLinkUrl] = useState<string | null>(null);
  const [fallbackWebUrl, setFallbackWebUrl] = useState('/paiement/statut');

  useEffect(() => {
    let cancelled = false;
    let fallbackTimeout: ReturnType<typeof setTimeout> | undefined;

    const rawQuery =
      typeof window !== 'undefined' && window.location.search
        ? window.location.search.replace(/^\?/, '')
        : searchParams.toString();
    const webTarget = statusPageUrl(rawQuery);
    setFallbackWebUrl(webTarget);

    const { isAndroid, isIOS, isMobile } = detectMobilePlatform();

    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.hidden && fallbackTimeout) {
        clearTimeout(fallbackTimeout);
        fallbackTimeout = undefined;
      }
    };

    const handlePageHide = () => {
      if (fallbackTimeout) {
        clearTimeout(fallbackTimeout);
        fallbackTimeout = undefined;
      }
    };

    if (isAndroid || isIOS || isMobile) {
      document.addEventListener('visibilitychange', handleVisibilityChange);
      window.addEventListener('pagehide', handlePageHide);

      const appSchemeUrl = buildNgticketPaymentDeepLink(rawQuery);
      setDeepLinkUrl(appSchemeUrl);
      setRedirectingToApp(true);
      window.location.href = appSchemeUrl;

      fallbackTimeout = setTimeout(() => {
        if (!cancelled && (typeof document === 'undefined' || !document.hidden)) {
          router.push(webTarget);
        }
      }, 2500);

      return () => {
        cancelled = true;
        if (fallbackTimeout) clearTimeout(fallbackTimeout);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        window.removeEventListener('pagehide', handlePageHide);
      };
    }

    router.push(webTarget);
    return () => {
      cancelled = true;
    };
  }, [router, searchParams]);

  return (
    <div className="min-h-screen app-canvas flex items-center justify-center px-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm w-full max-w-md p-6">
        <StadiumLoader
          label={
            redirectingToApp
              ? 'Redirection vers l’application NGTICKET'
              : 'Retour de paiement'
          }
          sublabel={
            redirectingToApp
              ? 'Ouverture de votre application mobile… Le statut sera relu auprès de la passerelle.'
              : 'Lecture du paiement. La confirmation vient de la notification NGSER.'
          }
        />

        {redirectingToApp && deepLinkUrl && (
          <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col gap-2 text-center">
            <a
              href={deepLinkUrl}
              className="py-2.5 px-4 rounded-xl text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#152a65] transition shadow-sm"
            >
              Ouvrir dans l’application NGTICKET
            </a>
            <button
              type="button"
              onClick={() => router.push(fallbackWebUrl)}
              className="py-1.5 px-3 text-xs text-slate-500 hover:text-slate-800 transition"
            >
              Continuer sur le navigateur web
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
