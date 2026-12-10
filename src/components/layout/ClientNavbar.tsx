'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useApp } from '@/context/AppContext';
import { fetchCatalogue } from '@/lib/catalogApi';
import { eventPath } from '@/lib/eventRef';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import PhareTicker from '@/components/layout/PhareTicker';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  ShoppingBag,
  Menu,
  X,
  User,
  LogOut,
  Search,
  Globe,
  ArrowRight,
  Settings,
} from 'lucide-react';

type NavRubric = {
  href: string;
  labelFr: string;
  labelEn: string;
  match: (pathname: string, catParam: string | null) => boolean;
};

const NAV_RUBRICS: NavRubric[] = [
  {
    href: '/',
    labelFr: 'Accueil',
    labelEn: 'Home',
    match: (p) => p === '/',
  },
  {
    href: '/catalogue',
    labelFr: 'Catalogue',
    labelEn: 'Events',
    match: (p) => p === '/catalogue' || p.startsWith('/evenement'),
  },
  {
    href: '/infos',
    labelFr: 'Infos pratiques',
    labelEn: 'Practical info',
    match: (p) => p.startsWith('/infos'),
  },
];

export default function ClientNavbar() {
  return (
    <Suspense fallback={<div className="h-16 bg-white border-b border-[#E2E8F0]" />}>
      <ClientNavbarInner />
    </Suspense>
  );
}

function ClientNavbarInner() {
  const { cart, cartCountdown, user, logout, lang, setLang } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchHits, setSearchHits] = useState<{ id: string; title: string; kind: string }[]>([]);
  const [searchTotal, setSearchTotal] = useState(0);
  const [searching, setSearching] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  const en = lang === 'EN';
  const catParam = searchParams?.get('cat') || null;
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    setMobileMenuOpen(false);
    setSearchOpen(false);
    setAccountMenuOpen(false);
  }, [pathname, catParam]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!accountMenuRef.current?.contains(event.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [accountMenuOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!searchBoxRef.current?.contains(event.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchHits([]);
      setSearchTotal(0);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(() => {
      fetchCatalogue({ q })
        .then((rows) => {
          if (cancelled) return;
          setSearchTotal(rows.length);
          setSearchHits(
            rows.slice(0, 8).map((row) => ({
              id: row.id,
              title: row.title,
              kind: row.offerType === 'MATCH' ? 'Match' : 'Événement',
            }))
          );
        })
        .catch(() => {
          if (!cancelled) {
            setSearchHits([]);
            setSearchTotal(0);
          }
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchOpen, searchQuery]);

  const mins = Math.floor(cartCountdown / 60);
  const secs = cartCountdown % 60;
  const countdownText = `${mins}:${secs.toString().padStart(2, '0')}`;

  const hasRealName = Boolean(user.name?.trim()) && user.name.trim() !== 'Mon compte';
  const initials = (() => {
    if (!hasRealName) return 'NG';
    const parts = user.name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  })();

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    router.push(q ? `/catalogue?q=${encodeURIComponent(q)}` : '/catalogue');
    setSearchOpen(false);
    setMobileMenuOpen(false);
  };

  const confirmLogout = () => {
    setAccountMenuOpen(false);
    setMobileMenuOpen(false);
    logout();
    router.push('/connexion');
  };

  return (
    <>
      <header className="sticky top-0 z-50 bg-white shadow-sm">
        {/* Bandeau défilant Événements phares en haut de la navbar */}
        <PhareTicker />

        {/* Barre de navigation principale NGTICKET */}
        <div className="border-b border-[#E2E8F0] bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center gap-3">
            {/* Logo officiel NG + NGTICKET */}
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 shrink-0 group focus:outline-none"
              aria-label="NGTICKET — Accueil"
            >
              <span className="relative w-9 h-9 rounded-md bg-[#1E3A8A] text-white flex items-center justify-center font-display text-sm font-black tracking-tight overflow-hidden shadow-sm group-hover:bg-[#162C6B] transition-colors">
                NG
                <span
                  className="absolute inset-x-0 bottom-0 h-[3px] bg-[#009FE3]"
                  aria-hidden="true"
                />
              </span>
              <span className="font-display text-xl font-black tracking-tight leading-none">
                <span className="text-[#1E3A8A]">NG</span>
                <span className="text-[#009FE3]">TICKET</span>
              </span>
            </Link>

            {/* Rubriques principales */}
            <nav
              className="hidden lg:flex items-center h-full ml-8 xl:ml-14"
              aria-label="Navigation principale"
            >
              {NAV_RUBRICS.map((item) => {
                const active = item.match(pathname, catParam);
                const label = en ? item.labelEn : item.labelFr;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={`relative h-full inline-flex items-center px-2.5 text-[13px] font-bold whitespace-nowrap transition-colors ${
                      active
                        ? 'text-[#1E3A8A]'
                        : 'text-[#475569] hover:text-[#009FE3]'
                    }`}
                  >
                    <span>{label}</span>
                    {active && (
                      <span
                        className="absolute bottom-0 inset-x-1.5 h-[3px] bg-[#009FE3] rounded-t"
                        aria-hidden="true"
                      />
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Recherche desktop avec suggestions temps réel */}
            <div
              className="hidden lg:block w-full max-w-xs xl:max-w-sm min-w-0 ml-auto mr-3 relative"
              ref={searchBoxRef}
            >
              <form onSubmit={handleQuickSearch} role="search">
                <div className="relative w-full">
                  <Search className="w-4 h-4 text-[#009FE3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSearchOpen(true);
                    }}
                    onFocus={() => setSearchOpen(true)}
                    placeholder={
                      en
                        ? 'Search a match, team, concert, stadium or city…'
                        : 'Rechercher un match, une équipe, un concert, un stade ou une ville…'
                    }
                    className="w-full h-10 pl-10 pr-4 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] text-sm text-[#0B1221] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#009FE3] focus:bg-white"
                    aria-label={en ? 'Search an event' : 'Rechercher un événement'}
                  />
                </div>
              </form>
              {searchOpen && searchQuery.trim().length >= 2 && (
                <div className="absolute left-0 right-0 top-12 z-50 rounded-md border border-[#E2E8F0] bg-white shadow-lg overflow-hidden">
                  <p className="px-3 py-2 text-xs font-bold text-[#64748B] border-b border-[#F1F5F9]">
                    {searching
                      ? 'Recherche…'
                      : `${searchTotal} résultat${searchTotal > 1 ? 's' : ''} trouvé${searchTotal > 1 ? 's' : ''}`}
                  </p>
                  {searching ? (
                    <div className="p-3 space-y-2" aria-busy="true" aria-label="Recherche en cours">
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-4 w-2/3" />
                      <Skeleton className="h-4 w-1/2" />
                    </div>
                  ) : searchHits.length === 0 ? (
                    <p className="px-3 py-3 text-sm text-[#64748B]">Aucun match ni événement.</p>
                  ) : (
                    searchHits.map((hit) => (
                      <Link
                        key={hit.id}
                        href={eventPath(hit.id)}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm hover:bg-[#F8FAFC] transition-colors"
                      >
                        <span className="font-bold text-[#1E3A8A] truncate">{hit.title}</span>
                        <span className="text-[11px] font-bold uppercase text-[#94A3B8] shrink-0">
                          {hit.kind}
                        </span>
                      </Link>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Actions droites : Recherche mobile, Langue FR/EN, Compte, Panier, Se connecter */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 lg:ml-0 ml-auto">
              {/* Icône Recherche (mobile) */}
              <button
                type="button"
                onClick={() => setSearchOpen((v) => !v)}
                className={`lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-md border transition-colors ${
                  searchOpen
                    ? 'border-[#009FE3] bg-[#EFF6FF] text-[#009FE3]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#1E3A8A] hover:border-[#009FE3] hover:text-[#009FE3]'
                }`}
                aria-label="Rechercher un événement"
                title="Rechercher"
              >
                <Search className="w-4 h-4" />
              </button>

              {/* Sélecteur de langue FR / EN */}
              <button
                type="button"
                onClick={() => setLang(en ? 'FR' : 'EN')}
                className="hidden sm:inline-flex items-center gap-1 h-9 px-2.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-extrabold text-[#1E3A8A] hover:border-[#009FE3] transition-colors"
                aria-label={`Langue actuelle : ${lang}. Cliquer pour changer`}
                title="Changer de langue (FR / EN)"
              >
                <Globe className="w-3.5 h-3.5 text-[#009FE3]" />
                {lang}
              </button>

              {/* Compte (connecté = menu déroulant, invité = lien connexion) */}
              {user.isLoggedIn ? (
                <div className="relative" ref={accountMenuRef}>
                  <button
                    type="button"
                    onClick={() => setAccountMenuOpen((open) => !open)}
                    className={`inline-flex items-center justify-center h-9 px-2.5 gap-1.5 rounded-md border text-xs font-bold transition-colors ${
                      pathname.startsWith('/compte')
                        ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#1E3A8A] hover:border-[#009FE3] hover:text-[#009FE3]'
                    }`}
                    aria-label={`Mon compte (${user.name || 'Client'})`}
                    title={`Mon compte — ${user.name || 'Client'}`}
                    aria-expanded={accountMenuOpen}
                    aria-haspopup="menu"
                  >
                    <span className="w-5 h-5 rounded bg-[#009FE3] text-white text-[10px] font-black flex items-center justify-center shrink-0">
                      {initials}
                    </span>
                    <span className="hidden md:inline max-w-[96px] truncate">
                      {(user.name || 'Client').split(' ')[0]}
                    </span>
                  </button>
                  {accountMenuOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-1.5 w-56 rounded-lg border border-[#E2E8F0] bg-white shadow-lg py-1 z-50"
                    >
                      <div className="px-3 py-2 border-b border-[#F1F5F9]">
                        <p className="text-sm font-bold text-[#0B1221] truncate">
                          {user.name || 'Client'}
                        </p>
                        <p className="text-[11px] text-[#64748B] truncate">
                          {user.phone || user.email}
                        </p>
                      </div>
                      <Link
                        href="/compte"
                        role="menuitem"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-[#334155] hover:bg-[#F8FAFC]"
                      >
                        <User className="w-4 h-4 text-[#009FE3]" />
                        Mon espace
                      </Link>
                      <Link
                        href="/compte?tab=profil"
                        role="menuitem"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-[#334155] hover:bg-[#F8FAFC]"
                      >
                        <Settings className="w-4 h-4 text-[#009FE3]" />
                        Modifier mes informations
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          setLogoutOpen(true);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium text-[#E11D2E] hover:bg-rose-50"
                      >
                        <LogOut className="w-4 h-4" />
                        Se déconnecter
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  href="/connexion?next=%2Fcompte"
                  className={`inline-flex items-center justify-center h-9 px-2.5 gap-1.5 rounded-md border text-xs font-bold transition-colors ${
                    pathname.startsWith('/compte')
                      ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#1E3A8A] hover:border-[#009FE3] hover:text-[#009FE3]'
                  }`}
                  aria-label="Accéder à mon compte"
                  title="Mon compte"
                >
                  <User className="w-4 h-4" />
                </Link>
              )}

              {/* Panier avec compteur */}
              <Link
                href="/panier"
                className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-md border text-xs font-bold whitespace-nowrap transition-colors ${
                  pathname.startsWith('/panier') || pathname.startsWith('/paiement')
                    ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#1E3A8A] hover:border-[#009FE3]'
                }`}
                aria-label={`${en ? 'Cart' : 'Panier'} (${cartCount} billet${cartCount > 1 ? 's' : ''})`}
              >
                <ShoppingBag className="w-3.5 h-3.5 shrink-0 text-[#009FE3]" />
                <span className="hidden sm:inline">{en ? 'Cart' : 'Panier'}</span>
                <span
                  className={`tabular-nums font-extrabold px-1.5 py-0.5 text-[11px] leading-none rounded ${
                    cartCount > 0
                      ? 'bg-[#E11D2E] text-white'
                      : 'bg-[#E2E8F0] text-[#475569]'
                  }`}
                >
                  {cartCount}
                </span>
                {cartCount > 0 && cartCountdown > 0 && (
                  <span className="hidden xl:inline tabular-nums text-[11px] font-bold text-[#E11D2E] border-l border-[#CBD5E1] pl-1.5">
                    {countdownText}
                  </span>
                )}
              </Link>

              {/* Bouton Se connecter / Déconnexion */}
              {user.isLoggedIn ? (
                <button
                  type="button"
                  onClick={() => setLogoutOpen(true)}
                  className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-md border border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#E11D2E] hover:text-[#E11D2E] transition-colors"
                  title="Se déconnecter"
                  aria-label="Se déconnecter"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              ) : (
                <Link
                  href="/connexion"
                  className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md bg-[#009FE3] hover:bg-[#1E3A8A] text-white text-xs font-extrabold whitespace-nowrap shadow-sm transition-colors"
                >
                  {en ? 'Sign in' : 'Se connecter'}
                </Link>
              )}

              {/* Menu burger mobile */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-md border border-[#E2E8F0] bg-white text-[#1E3A8A] hover:border-[#009FE3] transition-colors"
                aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Barre de recherche rapide déroulante (mobile) */}
          {searchOpen && (
            <div className="lg:hidden border-t border-[#E2E8F0] bg-[#F8FAFC]">
              <form
                onSubmit={handleQuickSearch}
                className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center gap-2"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#009FE3] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Rechercher un match, une équipe, un concert, un stade ou une ville…"
                    className="w-full h-10 pl-10 pr-4 rounded-md border border-[#CBD5E1] bg-white text-sm text-[#0B1221] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#009FE3]"
                  />
                </div>
                <button
                  type="submit"
                  className="h-10 px-4 rounded-md bg-[#009FE3] hover:bg-[#1E3A8A] text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors shrink-0"
                >
                  Rechercher
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  className="h-10 w-10 rounded-md border border-[#CBD5E1] bg-white text-[#64748B] hover:text-[#1E3A8A] inline-flex items-center justify-center shrink-0"
                  aria-label="Fermer la recherche"
                >
                  <X className="w-4 h-4" />
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Menu mobile */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-b border-[#E2E8F0] bg-white shadow-lg">
            <nav
              className="max-w-7xl mx-auto px-4 py-3 divide-y divide-[#F1F5F9]"
              aria-label="Menu mobile"
            >
              <div className="pb-2 space-y-1">
                {NAV_RUBRICS.map((item) => {
                  const active = item.match(pathname, catParam);
                  const label = en ? item.labelEn : item.labelFr;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center justify-between px-3 py-2.5 text-sm font-bold rounded-md ${
                        active
                          ? 'bg-[#EFF6FF] text-[#1E3A8A]'
                          : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#009FE3]'
                      }`}
                    >
                      <span>{label}</span>
                      {active && <span className="w-2 h-2 rounded-full bg-[#009FE3]" />}
                    </Link>
                  );
                })}
              </div>

              <div className="pt-3 flex flex-col gap-2">
                <div className="flex items-center justify-between px-3 py-1.5 text-xs text-[#64748B]">
                  <span>Langue d&apos;affichage</span>
                  <button
                    type="button"
                    onClick={() => setLang(en ? 'FR' : 'EN')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#CBD5E1] bg-[#F8FAFC] font-extrabold text-[#1E3A8A]"
                  >
                    <Globe className="w-3.5 h-3.5 text-[#009FE3]" />
                    {lang}
                  </button>
                </div>

                {user.isLoggedIn ? (
                  <>
                    <Link
                      href="/compte"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center justify-between px-3 py-2.5 bg-[#EFF6FF] border border-[#BFDBFE] rounded-md text-sm font-bold text-[#1E3A8A]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <User className="w-4 h-4 text-[#009FE3]" />
                        Mon compte ({user.name || 'Client'})
                      </span>
                      <ArrowRight className="w-4 h-4 text-[#009FE3]" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        setLogoutOpen(true);
                      }}
                      className="flex items-center gap-2 px-3 py-2 text-xs font-bold text-[#E11D2E]"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Se déconnecter
                    </button>
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/connexion"
                      onClick={() => setMobileMenuOpen(false)}
                      className="h-10 inline-flex items-center justify-center rounded-md bg-[#009FE3] text-white text-xs font-extrabold"
                    >
                      Se connecter
                    </Link>
                    <Link
                      href="/inscription"
                      onClick={() => setMobileMenuOpen(false)}
                      className="h-10 inline-flex items-center justify-center rounded-md border border-[#1E3A8A] bg-white text-[#1E3A8A] text-xs font-extrabold"
                    >
                      Créer un compte
                    </Link>
                  </div>
                )}
              </div>
            </nav>
          </div>
        )}
      </header>

      <ConfirmDialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        variant="logout"
        title="Fermer la session ?"
        description="Vous allez quitter votre espace supporter NGTICKET."
        confirmLabel="Se déconnecter"
        cancelLabel="Rester connecté"
        onConfirm={confirmLogout}
      />
    </>
  );
}
