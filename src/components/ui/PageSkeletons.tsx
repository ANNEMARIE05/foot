import React from 'react';
import {
  CatalogueResultsSkeleton,
  HeroBannerSkeleton,
  ProgrammeSkeleton,
  SeatMapSkeleton,
  Skeleton,
} from '@/components/ui/Skeleton';

function Chrome({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen app-canvas" aria-busy="true" aria-live="polite">
      <div className="h-[4.75rem] border-b border-slate-200 bg-white px-3 sm:px-6 flex items-center gap-3">
        <Skeleton className="h-9 w-9 shrink-0" />
        <Skeleton className="h-5 w-28 shrink-0" />
        <div className="hidden lg:flex items-center gap-3 ml-6">
          <Skeleton className="h-3.5 w-36" />
          <Skeleton className="h-3.5 w-20" />
          <Skeleton className="h-3.5 w-16" />
          <Skeleton className="h-3.5 w-36" />
          <Skeleton className="h-3.5 w-24" />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Skeleton className="h-10 w-10" />
          <Skeleton className="h-10 w-10" />
          <Skeleton className="h-10 w-10" />
          <Skeleton className="h-10 w-28" />
        </div>
      </div>
      <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 w-full">{children}</main>
    </div>
  );
}

export function HomePageSkeleton() {
  return (
    <Chrome>
      <HeroBannerSkeleton />
      <div className="mt-6">
        <ProgrammeSkeleton />
      </div>
    </Chrome>
  );
}

export function CataloguePageSkeleton() {
  return (
    <Chrome>
      <Skeleton className="h-8 w-56 mb-4" />
      <div className="grid grid-cols-1 lg:grid-cols-[16rem_minmax(0,1fr)] gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
        <CatalogueResultsSkeleton />
      </div>
    </Chrome>
  );
}

export function AccountPageSkeleton() {
  return (
    <Chrome>
      <div className="grid grid-cols-1 lg:grid-cols-[16.5rem_minmax(0,1fr)] gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2">
          {Array.from({ length: 7 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Skeleton className="h-36 w-full" />
            <Skeleton className="h-36 w-full" />
            <Skeleton className="h-36 w-full" />
            <Skeleton className="h-36 w-full" />
          </div>
        </div>
      </div>
    </Chrome>
  );
}

export function CartBodySkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <Skeleton className="h-12 w-full" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 space-y-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
        <Skeleton className="lg:col-span-4 h-64 w-full" />
      </div>
    </div>
  );
}

export function CartPageSkeleton() {
  return (
    <Chrome>
      <CartBodySkeleton />
    </Chrome>
  );
}

export function EventPageSkeleton() {
  return (
    <Chrome>
      <SeatMapSkeleton />
    </Chrome>
  );
}

export function PaymentPageSkeleton() {
  return (
    <Chrome>
      <Skeleton className="h-10 w-full mb-4" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Skeleton className="lg:col-span-5 h-80 w-full" />
        <div className="lg:col-span-7 space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      </div>
    </Chrome>
  );
}

export function InfoPageSkeleton() {
  return (
    <Chrome>
      <Skeleton className="h-36 w-full mb-4" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-28 w-full" />
        ))}
      </div>
    </Chrome>
  );
}

export function AuthPageSkeleton() {
  return (
    <div className="min-h-screen app-canvas flex items-center justify-center p-4" aria-busy="true">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col items-center gap-2">
          <Skeleton className="h-11 w-11" />
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-3 w-56" />
        </div>
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    </div>
  );
}

export function TransferListSkeleton() {
  return (
    <div className="bg-white rounded-md border border-slate-200 p-4 space-y-3" aria-busy="true">
      <Skeleton className="h-4 w-48" />
      {Array.from({ length: 3 }).map((_, index) => (
        <Skeleton key={index} className="h-12 w-full" />
      ))}
    </div>
  );
}
