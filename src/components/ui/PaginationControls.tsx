'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

type PaginationControlsProps = {
  pageIndex: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  ariaLabel: string;
  className?: string;
};

export function PaginationControls({
  pageIndex,
  totalPages,
  onPageChange,
  ariaLabel,
  className = '',
}: PaginationControlsProps) {
  if (totalPages <= 1) return null;

  return (
    <nav
      className={`flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-[#E4E7EC] ${className}`}
      aria-label={ariaLabel}
    >
      <p className="text-xs font-medium text-[#667085] tabular-nums order-2 sm:order-1">
        Page {pageIndex + 1} sur {totalPages}
      </p>
      <div className="flex items-center gap-1.5 order-1 sm:order-2">
        <button
          type="button"
          onClick={() => onPageChange(pageIndex - 1)}
          disabled={pageIndex === 0}
          className="inline-flex items-center gap-1 h-9 px-3 rounded-[2px] border border-[#D0D5DD] bg-white text-xs font-semibold text-[#344054] hover:border-[#111827] hover:text-[#111827] disabled:opacity-40 disabled:pointer-events-none transition-colors"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Précédent
        </button>

        <div className="hidden xs:flex items-center gap-1">
          {Array.from({ length: totalPages }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onPageChange(i)}
              aria-label={`Page ${i + 1}`}
              aria-current={pageIndex === i ? 'page' : undefined}
              className={`min-w-[36px] h-9 px-2 rounded-[2px] text-xs font-semibold tabular-nums transition-colors ${
                pageIndex === i
                  ? 'bg-[#111827] text-white border border-[#111827]'
                  : 'bg-white border border-[#D0D5DD] text-[#475467] hover:border-[#111827] hover:text-[#111827]'
              }`}
            >
              {i + 1}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => onPageChange(pageIndex + 1)}
          disabled={pageIndex >= totalPages - 1}
          className="inline-flex items-center gap-1 h-9 px-3 rounded-[2px] border border-[#D0D5DD] bg-white text-xs font-semibold text-[#344054] hover:border-[#111827] hover:text-[#111827] disabled:opacity-40 disabled:pointer-events-none transition-colors"
        >
          Suivant
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </nav>
  );
}
