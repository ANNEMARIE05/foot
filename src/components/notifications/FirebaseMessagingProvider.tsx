'use client';

import React, { useEffect, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { initClientMessaging } from '@/lib/firebase/messaging';
import { isFirebaseConfigured } from '@/lib/firebase/config';
import { syncNotificationTokenWithBackend } from '@/lib/notificationsApi';

export function FirebaseMessagingProvider({ children }: { children: React.ReactNode }) {
  const { user } = useApp();
  const [toast, setToast] = useState<{ title: string; body: string } | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured()) return;
    let unsubscribe: (() => void) | undefined;
    initClientMessaging((title, body) => {
      setToast({ title, body });
      window.setTimeout(() => setToast(null), 8000);
    }).then((unsub) => {
      unsubscribe = unsub;
    });
    return () => {
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (!user.isLoggedIn || !isFirebaseConfigured()) return;
    syncNotificationTokenWithBackend().catch(() => undefined);
  }, [user.isLoggedIn, user.id]);

  return (
    <>
      {children}
      {toast && (
        <div
          className="fixed bottom-4 right-4 z-[100] max-w-sm rounded-xl border border-slate-200 bg-white p-4 shadow-xl"
          role="status"
        >
          <p className="text-sm font-bold text-[#243A79]">{toast.title}</p>
          {toast.body ? <p className="text-xs text-slate-600 mt-1">{toast.body}</p> : null}
        </div>
      )}
    </>
  );
}
