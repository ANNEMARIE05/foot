'use client';

import React, { useEffect } from 'react';
import {
  isChunkLoadFailure,
  tryRecoverFromChunkError,
} from '@/components/system/ChunkErrorListener';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (isChunkLoadFailure(error)) {
      tryRecoverFromChunkError();
    }
  }, [error]);

  return (
    <html lang="fr">
      <body className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans text-slate-900">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-6 text-center space-y-4">
          <h1 className="text-lg font-extrabold text-[#243A79]">
            Rechargement de NGTICKET nécessaire
          </h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            Une mise à jour ou un redémarrage du serveur a interrompu le chargement de la page.
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="py-2.5 px-5 rounded-xl bg-[#243A79] text-white font-bold text-xs"
            >
              Recharger la page
            </button>
            <button
              type="button"
              onClick={() => reset()}
              className="py-2.5 px-5 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs"
            >
              Réessayer
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}

