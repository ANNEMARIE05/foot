'use client';

import React, { Suspense } from 'react';
import PaymentResultPage from '@/components/payment/PaymentResultPage';
import StadiumLoader from '@/components/ui/StadiumLoader';

export default function PaiementStatutPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen app-canvas flex items-center justify-center">
          <StadiumLoader label="Chargement du paiement" sublabel="Lecture du statut de la transaction" />
        </div>
      }
    >
      <PaymentResultPage />
    </Suspense>
  );
}
