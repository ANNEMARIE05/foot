'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { RefreshCw, AlertTriangle, Home } from 'lucide-react';
import {
  isChunkLoadFailure,
  tryRecoverFromChunkError,
} from '@/components/system/ChunkErrorListener';

export default function AppError({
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

  const chunkFailure = isChunkLoadFailure(error);

  return (
    <div className="min-h-screen app-canvas flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-6 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-lg font-extrabold text-[#243A79]">
            {chunkFailure ? 'Mise à jour de la page requise' : 'Une erreur inattendue est survenue'}
          </h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            {chunkFailure
              ? "Une nouvelle version de l'application est disponible ou le serveur a redémarré. Rechargez la page pour continuer."
              : "Impossible d'afficher cet écran momentanément. Vous pouvez réessayer ou recharger la page."}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => {
              if (chunkFailure) {
                window.location.reload();
              } else {
                reset();
              }
            }}
            className="flex-1 py-2.5 px-4 rounded-xl bg-[#243A79] hover:bg-[#1A2B59] text-white font-bold text-xs inline-flex items-center justify-center gap-2 transition"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{chunkFailure ? 'Recharger la page' : 'Réessayer'}</span>
          </button>
          <Link
            href="/"
            className="py-2.5 px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs inline-flex items-center justify-center gap-1.5 transition"
          >
            <Home className="w-4 h-4" />
            <span>Accueil</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

