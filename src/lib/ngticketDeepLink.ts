const MOBILE_UA =
  /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|mobile|Silk|Kindle/i;

export interface MobilePlatformDetection {
  isAndroid: boolean;
  isIOS: boolean;
  isMobile: boolean;
}

/**
 * Détecte précisément la plateforme mobile (Android / iOS) via User-Agent,
 * iPadOS (maxTouchPoints) et User-Agent Client Hints.
 */
export function detectMobilePlatform(): MobilePlatformDetection {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') {
    return { isAndroid: false, isIOS: false, isMobile: false };
  }

  const winAny = window as unknown as { opera?: string; MSStream?: unknown };
  const userAgent = navigator.userAgent || navigator.vendor || winAny.opera || '';

  const isAndroid = /android/i.test(userAgent);
  const isIOS =
    (/iPad|iPhone|iPod/.test(userAgent) && !winAny.MSStream) ||
    (/Macintosh/i.test(userAgent) &&
      typeof navigator.maxTouchPoints === 'number' &&
      navigator.maxTouchPoints > 1);

  const navAny = navigator as unknown as { userAgentData?: { mobile?: boolean } };
  const isClientHintMobile =
    navAny.userAgentData && typeof navAny.userAgentData.mobile === 'boolean'
      ? navAny.userAgentData.mobile
      : false;

  const isMobile = isAndroid || isIOS || isClientHintMobile || MOBILE_UA.test(userAgent);

  return { isAndroid, isIOS, isMobile };
}

const DEFAULT_DEEP_LINK_BASE =
  process.env.NEXT_PUBLIC_APP_DEEP_LINK_BASE || 'ngticket://payment';

/**
 * Deep link app native NGTICKET :
 * ex. ngticket://payment?transaction_id=79801793187454&ref_momo=ORD-3DS-005&order_id=ORD-3DS-005&status_id=1&wallet=ecobank_togo&transaction_amount=100.00&currency=XOF&paid_transaction_amount=100.00&paid_currency=XOF&change_rate=1.0&id=
 * Concatène directement le schéma personnalisé avec la query string reçue de la passerelle.
 */
export function buildNgticketPaymentDeepLink(gatewayQuery: string): string {
  const q = (gatewayQuery || '').replace(/^\?/, '').trim();
  const base = DEFAULT_DEEP_LINK_BASE.replace(/\?$/, '');
  return q ? `${base}?${q}` : base;
}

