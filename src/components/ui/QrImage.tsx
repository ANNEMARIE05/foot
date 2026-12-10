'use client';

import React, { useEffect, useState } from 'react';
import { toQrDataUrl } from '@/lib/qrCode';

export function QrImage({
  payload,
  src,
  alt = 'QR code du billet',
  className = 'w-56 h-56 object-contain',
}: {
  payload?: string | null;
  src?: string | null;
  alt?: string;
  className?: string;
}) {
  const [generated, setGenerated] = useState('');

  useEffect(() => {
    if (!payload || (src && (src.startsWith('data:') || src.startsWith('blob:')))) {
      setGenerated('');
      return;
    }
    let cancelled = false;
    toQrDataUrl(payload)
      .then((url) => {
        if (!cancelled) setGenerated(url);
      })
      .catch(() => {
        if (!cancelled) setGenerated('');
      });
    return () => {
      cancelled = true;
    };
  }, [payload, src]);

  const image = src && (src.startsWith('data:') || src.startsWith('blob:') || src.startsWith('/'))
    ? src
    : generated;

  if (!image) {
    return (
      <div className={`${className} flex items-center justify-center text-center text-xs text-slate-400`}>
        Génération du QR sécurisé…
      </div>
    );
  }

  return <img src={image} alt={alt} className={className} />;
}
