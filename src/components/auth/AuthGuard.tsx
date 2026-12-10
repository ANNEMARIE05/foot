'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AccountPageSkeleton } from '@/components/ui/PageSkeletons';
import { useApp } from '@/context/AppContext';
import { sanitizeInternalRedirect } from '@/lib/safeRedirect';

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, authReady } = useApp();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!authReady) return;
    if (!user.isLoggedIn) {
      const safePath = sanitizeInternalRedirect(pathname, '');
      const next = safePath ? `?next=${encodeURIComponent(safePath)}` : '';
      router.replace(`/connexion${next}`);
    }
  }, [authReady, user.isLoggedIn, pathname, router]);

  if (!authReady || !user.isLoggedIn) {
    return <AccountPageSkeleton />;
  }

  return <>{children}</>;
}
