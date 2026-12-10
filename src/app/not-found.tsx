import React from 'react';
import Link from 'next/link';
import { Home, Calendar, ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center items-center px-4 py-16 font-sans">
      <div className="max-w-md w-full text-center space-y-6">
        {/* Badge NGTICKET */}
        <div className="inline-flex items-center gap-2">
          <div className="w-10 h-10 rounded-xl bg-[#243A79] flex items-center justify-center text-white font-extrabold text-base shadow-sm">
            NG
          </div>
          <span className="text-xl font-black tracking-tight text-[#243A79]">
            NG<span className="text-[#0B94D3]">TICKET</span>
          </span>
        </div>

        {/* Grand code visuel propre */}
        <div className="relative">
          <div className="text-8xl sm:text-9xl font-black text-slate-200 select-none tracking-tighter">
            404
          </div>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="px-3.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-sky-700 text-xs font-bold uppercase tracking-wider">
              Page introuvable
            </span>
          </div>
        </div>

        {/* Message d'explication clair et propre */}
        <div className="space-y-2">
          <h1 className="text-xl sm:text-2xl font-black text-[#243A79]">
            Oups ! Cette page n’est pas disponible
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Le lien que vous avez suivi est peut-être incorrect, le contenu a été déplacé ou la ressource n’est plus en vente.
          </p>
        </div>

        {/* Boutons d'action */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#243A79] hover:bg-[#1A2B59] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition shadow-sm"
          >
            <Home className="w-4 h-4" />
            <span>Retour à l’accueil</span>
          </Link>
          <Link
            href="/"
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-2 transition"
          >
            <Calendar className="w-4 h-4 text-sky-600" />
            <span>Consulter les événements</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
