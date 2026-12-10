import { toDataURL } from 'qrcode';

/** QR rendu dans le navigateur : le jeton signé est trop long pour une URL externe. */
export async function toQrDataUrl(payload: string) {
  return toDataURL(payload, {
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 280,
    color: { dark: '#0f172a', light: '#ffffff' },
  });
}
