import React from 'react';

type PageHeroBandProps = {
  kicker: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  aside?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
};

export function PageHeroBand({
  kicker,
  title,
  description,
  actions,
  aside,
  children,
  className = '',
}: PageHeroBandProps) {
  return (
    <div
      className={`w-full bg-gradient-to-r from-[#0B1221] via-[#102145] to-[#1E3A8A] text-white border-b-[3px] border-[#E11D2E] ${className}`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#38BDF8]">
              {kicker}
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-[1.12]">
              {title}
            </h1>
            {description ? (
              <p className="text-sm sm:text-base text-white/80 max-w-2xl leading-relaxed pt-0.5">
                {description}
              </p>
            ) : null}
            {actions ? <div className="flex flex-wrap gap-2.5 pt-3">{actions}</div> : null}
          </div>
          {aside ? <div className="shrink-0">{aside}</div> : null}
        </div>
      </div>
      {children ? (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8 w-full">{children}</div>
      ) : null}
    </div>
  );
}
