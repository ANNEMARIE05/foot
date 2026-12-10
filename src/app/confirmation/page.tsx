'use client';

import React, { Suspense } from 'react';
import PaymentResultPage from '@/components/payment/PaymentResultPage';
import StadiumLoader from '@/components/ui/StadiumLoader';

export default function ConfirmationPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen app-canvas flex items-center justify-center">
          <StadiumLoader label="Confirmation" sublabel="Préparation de votre commande" />
        </div>
      }
    >
      <PaymentResultPage />
    </Suspense>
  );
}
