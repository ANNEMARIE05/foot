'use client';

import React, { Suspense } from 'react';
import { PaymentCallbackRedirect } from '@/components/payment/PaymentCallbackRedirect';
import StadiumLoader from '@/components/ui/StadiumLoader';

export default function PaymentCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen app-canvas flex items-center justify-center">
          <StadiumLoader label="Retour de paiement" sublabel="Vérification auprès de la passerelle" />
        </div>
      }
    >
      <PaymentCallbackRedirect />
    </Suspense>
  );
}
