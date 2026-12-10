'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import ClientNavbar from '@/components/layout/ClientNavbar';
import ClientFooter from '@/components/layout/ClientFooter';
import { PageHeroBand } from '@/components/layout/PageHeroBand';
import {
  ArrowRight,
  ChevronDown,
  CreditCard,
  Mail,
  Phone,
  QrCode,
  ShieldCheck,
  Users,
} from 'lucide-react';

const FAQ_ITEMS = [
  {
    q: 'Comment présenter mon billet le jour de l’événement ?',
    a: 'Ouvrez votre espace « Mes billets » depuis votre smartphone et affichez le QR code en plein écran. Réglez la luminosité au maximum à l’approche du portique : le contrôle est instantané.',
  },
  {
    q: 'Puis-je transférer un billet à un proche si j’ai un empêchement ?',
    a: 'Oui. Chaque billet valide peut être transféré gratuitement une fois avant le coup d’envoi ou le début du spectacle depuis la rubrique Transferts. Votre QR initial est révoqué dès la réémission pour le destinataire.',
  },
  {
    q: 'Quels moyens de paiement sont acceptés ?',
    a: 'La billetterie est 100 % cashless : Orange Money, MTN Mobile Money et cartes bancaires Visa / Mastercard. Les billets sont émis immédiatement après confirmation du règlement.',
  },
  {
    q: 'Combien de places puis-je réserver avec un même compte ?',
    a: 'Selon la rencontre ou la salle, la limite varie généralement entre 4 et 6 billets par compte afin de garantir un accès équitable à l’ensemble du public.',
  },
  {
    q: 'Que faire si je n’ai pas reçu mon e-mail de confirmation ?',
    a: 'Vos billets sont toujours accessibles directement dans « Mes billets » dès la validation du paiement. Vous pouvez également demander un renvoi en un clic depuis la fiche du billet.',
  },
];

export default function InfosPage() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-[#111827]">
      <ClientNavbar />

      <PageHeroBand
        kicker="Guide spectateur"
        title="Informations pratiques & assistance"
        description="Tout ce qu'il faut savoir sur l'achat cashless, le contrôle par QR code aux portiques et le transfert nominatif de vos billets."
        actions={
          <Link
            href="/catalogue"
            className="h-10 px-4 rounded-[2px] bg-[#111827] hover:bg-[#1B2E59] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
          >
            Voir la programmation
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        }
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
        {/* 4 piliers rectilignes */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E4E7EC] rounded-[2px] p-5 space-y-2.5">
            <QrCode className="w-5 h-5 text-[#111827]" />
            <h2 className="font-display text-sm font-bold text-[#111827]">Accès QR sécurisé</h2>
            <p className="text-xs text-[#667085] leading-relaxed">
              Chaque billet comporte un QR code unique vérifié hors-ligne et en temps réel aux portiques d&apos;entrée.
            </p>
          </div>

          <div className="bg-white border border-[#E4E7EC] rounded-[2px] p-5 space-y-2.5">
            <CreditCard className="w-5 h-5 text-[#111827]" />
            <h2 className="font-display text-sm font-bold text-[#111827]">100 % cashless</h2>
            <p className="text-xs text-[#667085] leading-relaxed">
              Règlement fluide par Orange Money, MTN MoMo ou carte bancaire avec reçu détaillé immédiat.
            </p>
          </div>

          <div className="bg-white border border-[#E4E7EC] rounded-[2px] p-5 space-y-2.5">
            <Users className="w-5 h-5 text-[#111827]" />
            <h2 className="font-display text-sm font-bold text-[#111827]">Transfert gratuit</h2>
            <p className="text-xs text-[#667085] leading-relaxed">
              Cédez un billet nominatif à un proche en toute sécurité : l&apos;ancien QR est révoqué automatiquement.
            </p>
          </div>

          <div className="bg-white border border-[#E4E7EC] rounded-[2px] p-5 space-y-2.5">
            <ShieldCheck className="w-5 h-5 text-[#111827]" />
            <h2 className="font-display text-sm font-bold text-[#111827]">Canal officiel</h2>
            <p className="text-xs text-[#667085] leading-relaxed">
              Achetez exclusivement via la plateforme officielle NGTICKET pour garantir la validité de votre titre.
            </p>
          </div>
        </section>

        {/* FAQ + Contact support */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-8 bg-white border border-[#E4E7EC] rounded-[2px] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E4E7EC]">
              <h2 className="font-display text-lg font-bold text-[#111827]">
                Questions fréquentes
              </h2>
            </div>

            <div className="divide-y divide-[#E4E7EC]">
              {FAQ_ITEMS.map((item, idx) => {
                const open = openIndex === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      onClick={() => setOpenIndex(open ? null : idx)}
                      aria-expanded={open}
                      className="w-full text-left px-6 py-4 flex items-center justify-between gap-4 hover:bg-[#F8F9FA] transition-colors"
                    >
                      <span className="text-sm font-semibold text-[#111827]">{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#667085] shrink-0 transition-transform ${
                          open ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {open && (
                      <div className="px-6 pb-5 text-xs sm:text-sm text-[#475467] leading-relaxed bg-[#F8F9FA] border-t border-[#F1F3F5] pt-3">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <aside className="lg:col-span-4 space-y-4">
            <div className="bg-white border border-[#E4E7EC] rounded-[2px] p-6 space-y-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                  Service spectateurs
                </p>
                <h2 className="font-display text-lg font-bold text-[#111827] mt-1">
                  Besoin d&apos;aide ?
                </h2>
                <p className="text-xs text-[#667085] mt-1 leading-relaxed">
                  Nos équipes d&apos;assistance répondent tous les jours de 07 h 30 à 22 h 00, y compris les jours de match.
                </p>
              </div>

              <div className="pt-3 border-t border-[#E4E7EC] space-y-2.5 text-xs">
                <p className="flex items-center gap-2.5 text-[#111827] font-semibold tabular-nums">
                  <Phone className="w-4 h-4 text-[#667085]" />
                  +237 6 90 00 42 00
                </p>
                <p className="flex items-center gap-2.5 text-[#111827] font-semibold">
                  <Mail className="w-4 h-4 text-[#667085]" />
                  support@ngticket.cm
                </p>
              </div>
            </div>

            <div
              id="securite"
              className="bg-white border border-[#E4E7EC] rounded-[2px] p-6 space-y-3 text-xs text-[#475467]"
            >
              <h3 id="cgv" className="font-display text-sm font-bold text-[#111827]">
                Conditions, sécurité & confidentialité
              </h3>
              <p className="leading-relaxed">
                Les billets émis sur NGTICKET sont nominatifs et protégés contre la duplication. En cas de report officiel, vos billets demeurent automatiquement valables pour la nouvelle date.
              </p>
              <p id="confidentialite" className="leading-relaxed">
                Vos données personnelles sont traitées exclusivement pour la gestion des accès, la sécurité des enceintes et l&apos;envoi de vos titres de transport/accès.
              </p>
            </div>
          </aside>
        </div>
      </main>

      <ClientFooter />
    </div>
  );
}
