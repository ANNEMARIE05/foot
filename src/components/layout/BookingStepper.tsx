'use client';

import React from 'react';
import { Check } from 'lucide-react';

const STEPS = [
  { n: 1, label: 'Choix des billets' },
  { n: 2, label: 'Panier & porteurs' },
  { n: 3, label: 'Paiement' },
  { n: 4, label: 'Confirmation' },
] as const;

export default function BookingStepper({ current }: { current: 1 | 2 | 3 | 4 }) {
  return (
    <nav
      className="bg-white border border-[#E2E8F0] rounded-lg px-4 py-3 sm:px-6 sm:py-3.5 shadow-sm"
      aria-label="Étapes de réservation"
    >
      <ol className="grid grid-cols-4 gap-2 sm:gap-4 max-w-4xl mx-auto">
        {STEPS.map((step) => {
          const done = step.n < current;
          const active = step.n === current;
          return (
            <li key={step.n} className="min-w-0">
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-6 h-6 rounded-md text-[11px] font-extrabold tabular-nums flex items-center justify-center shrink-0 border transition-colors ${
                    done
                      ? 'bg-[#047857] border-[#047857] text-white'
                      : active
                        ? 'bg-[#009FE3] border-[#009FE3] text-white shadow-sm'
                        : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#64748B]'
                  }`}
                >
                  {done ? <Check className="w-3.5 h-3.5" strokeWidth={2.5} /> : `0${step.n}`}
                </span>
                <span
                  className={`text-xs font-bold truncate ${
                    active
                      ? 'text-[#1E3A8A]'
                      : done
                        ? 'text-[#047857]'
                        : 'text-[#94A3B8]'
                  }`}
                >
                  {step.label}
                </span>
              </div>
              <div className="mt-2 h-[3px] w-full rounded-full bg-[#E2E8F0] overflow-hidden">
                <div
                  className={`h-full transition-all rounded-full ${
                    done
                      ? 'w-full bg-[#047857]'
                      : active
                        ? 'w-full bg-[#009FE3]'
                        : 'w-0'
                  }`}
                />
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
