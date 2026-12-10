'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';

export default function ClientFooter() {
  return (
    <footer className="bg-[#0B1221] text-[#94A3B8] border-t-[3px] border-[#E11D2E] mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-white/10">
          {/* Marque */}
          <div className="md:col-span-5 space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5 text-white">
              <span className="relative w-8 h-8 rounded-md bg-[#1E3A8A] text-white flex items-center justify-center font-display text-xs font-black tracking-tight overflow-hidden">
                NG
                <span className="absolute inset-x-0 bottom-0 h-[3px] bg-[#009FE3]" aria-hidden="true" />
              </span>
              <span className="font-display text-lg font-black tracking-tight">
                <span className="text-white">NG</span>
                <span className="text-[#38BDF8]">TICKET</span>
              </span>
            </Link>
            <p className="text-sm leading-relaxed text-[#CBD5E1] max-w-sm">
              Billetterie officielle dématérialisée pour les compétitions sportives, matchs, concerts et spectacles au Cameroun. Billets QR dynamiques 100 % cashless.
            </p>
            <p className="text-xs text-[#94A3B8] pt-1">
              Paiements sécurisés : Orange Money · MTN MoMo · Cartes Visa &amp; Mastercard
            </p>
          </div>

          {/* Programme */}
          <div className="md:col-span-2 space-y-3">
            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[#38BDF8]">
              Programme
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/catalogue" className="hover:text-white transition-colors">
                  Tous les événements
                </Link>
              </li>
              <li>
                <Link href="/catalogue?cat=football" className="hover:text-white transition-colors">
                  Matchs de football
                </Link>
              </li>
              <li>
                <Link href="/catalogue?cat=concert" className="hover:text-white transition-colors">
                  Concerts &amp; Spectacles
                </Link>
              </li>
              <li>
                <Link href="/catalogue?cat=sport" className="hover:text-white transition-colors">
                  Compétitions sportives
                </Link>
              </li>
            </ul>
          </div>

          {/* Espace client */}
          <div className="md:col-span-2 space-y-3">
            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[#38BDF8]">
              Mon espace
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/compte" className="hover:text-white transition-colors">
                  Mon compte
                </Link>
              </li>
              <li>
                <Link href="/compte/billets" className="hover:text-white transition-colors">
                  Mes billets QR
                </Link>
              </li>
              <li>
                <Link href="/compte/transferts" className="hover:text-white transition-colors">
                  Transferts de billets
                </Link>
              </li>
              <li>
                <Link href="/panier" className="hover:text-white transition-colors">
                  Mon panier
                </Link>
              </li>
            </ul>
          </div>

          {/* Assistance */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[#38BDF8]">
              Assistance &amp; Accès
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/infos" className="inline-flex items-center gap-1 hover:text-white transition-colors">
                  Infos pratiques &amp; FAQ
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#38BDF8]" />
                </Link>
              </li>
              <li className="text-[#CBD5E1]">Support : +237 6 90 00 42 00</li>
              <li className="text-[#CBD5E1]">support@ngticket.cm</li>
              <li className="text-xs text-[#94A3B8] pt-1">
                Lun – Dim · 07 h 30 à 22 h 00 (jours de match)
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#94A3B8]">
          <p>© {new Date().getFullYear()} NGTICKET — Tous droits réservés. Plateforme exploitée par NGSER.</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/infos#cgv" className="hover:text-white transition-colors">
              Conditions générales
            </Link>
            <Link href="/infos#confidentialite" className="hover:text-white transition-colors">
              Confidentialité
            </Link>
            <Link href="/infos#securite" className="hover:text-white transition-colors">
              Contrôle d&apos;accès
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
