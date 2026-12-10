'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import {
  AccountPageSkeleton,
  AuthPageSkeleton,
  CartPageSkeleton,
  CataloguePageSkeleton,
  EventPageSkeleton,
  HomePageSkeleton,
  InfoPageSkeleton,
  PaymentPageSkeleton,
} from '@/components/ui/PageSkeletons';
import StadiumLoader from '@/components/ui/StadiumLoader';

let targetHref: string | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getTarget() {
  return targetHref;
}

function getServerTarget() {
  return null;
}

function setTarget(href: string | null) {
  if (targetHref === href) return;
  targetHref = href;
  listeners.forEach((listener) => listener());
}

function pathOf(href: string) {
  return href.split('?')[0].split('#')[0] || '/';
}

function useRouteFeedback() {
  const pathname = usePathname();
  const target = useSyncExternalStore(subscribe, getTarget, getServerTarget);
  const pending = target !== null && pathOf(target) !== pathname;
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!pending) {
      setArmed(false);
      return;
    }
    const timer = window.setTimeout(() => setArmed(true), 160);
    return () => window.clearTimeout(timer);
  }, [pending, target]);

  return { pending, showSkeleton: pending && armed, target };
}

function PageSkeleton({ href }: { href: string }) {
  const path = pathOf(href);
  if (path.startsWith('/catalogue')) return <CataloguePageSkeleton />;
  if (path.startsWith('/compte')) return <AccountPageSkeleton />;
  if (path.startsWith('/panier')) return <CartPageSkeleton />;
  if (path.startsWith('/evenement')) return <EventPageSkeleton />;
  if (path.startsWith('/paiement') || path.startsWith('/confirmation') || path.startsWith('/payment')) {
    return <PaymentPageSkeleton />;
  }
  if (path.startsWith('/infos')) return <InfoPageSkeleton />;
  if (
    path.startsWith('/connexion') ||
    path.startsWith('/inscription') ||
    path.startsWith('/mot-de-passe-oublie') ||
    path.startsWith('/verification-otp') ||
    path.startsWith('/transfert') ||
    path.startsWith('/transferts')
  ) {
    return <AuthPageSkeleton />;
  }
  if (path === '/') return <HomePageSkeleton />;
  return (
    <div className="min-h-screen app-canvas flex items-center justify-center">
      <StadiumLoader label="Chargement de la page" sublabel="Préparation de l’écran demandé" />
    </div>
  );
}

function isNavigableLink(anchor: HTMLAnchorElement, event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0) return false;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  if (anchor.target && anchor.target !== '_self') return false;
  if (anchor.hasAttribute('download')) return false;
  const raw = anchor.getAttribute('href');
  if (!raw || raw.startsWith('#') || raw.startsWith('mailto:') || raw.startsWith('tel:')) return false;
  let url: URL;
  try {
    url = new URL(anchor.href, window.location.href);
  } catch {
    return false;
  }
  if (url.origin !== window.location.origin) return false;
  if (url.pathname === window.location.pathname && url.search === window.location.search) return false;
  return true;
}

export function RouteTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { pending, showSkeleton, target } = useRouteFeedback();

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.('a');
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (!isNavigableLink(anchor, event)) return;
      const url = new URL(anchor.href, window.location.href);
      setTarget(`${url.pathname}${url.search}`);
    };
    const onPop = () => setTarget(`${window.location.pathname}${window.location.search}`);
    document.addEventListener('click', onClick, true);
    window.addEventListener('popstate', onPop);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('popstate', onPop);
    };
  }, []);

  useEffect(() => {
    if (!target) return;
    if (pathOf(target) === pathname) setTarget(null);
  }, [pathname, target]);

  useEffect(() => {
    if (!target) return;
    const timer = window.setTimeout(() => setTarget(null), 12000);
    return () => window.clearTimeout(timer);
  }, [target]);

  return (
    <>
      {pending && (
        <div
          className="fixed top-0 inset-x-0 z-[80] h-1 overflow-hidden bg-slate-200/80"
          role="progressbar"
          aria-valuetext="Chargement de la page"
        >
          <div className="route-progress-bar h-full bg-gradient-to-r from-[#243A79] via-[#0B94D3] to-[#FF4B26]" />
        </div>
      )}
      {children}
      {showSkeleton && target && (
        <div className="fixed inset-0 z-[70] overflow-y-auto bg-[#F5F7FA]" aria-busy="true" aria-live="polite">
          <p className="sr-only">Chargement de la page</p>
          <PageSkeleton href={target} />
        </div>
      )}
    </>
  );
}
