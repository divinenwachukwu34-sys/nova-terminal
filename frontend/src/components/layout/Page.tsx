import React from 'react';
import { cn } from '../../lib/utils';

export function Page({
  children,
  className,
  wide = false,
}: {
  children: React.ReactNode;
  className?: string;
  wide?: boolean;
}) {
  return (
    <div className="h-full overflow-y-auto">
      <div className={cn('mx-auto w-full px-4 py-5 md:px-6 md:py-6', wide ? 'max-w-[1600px]' : 'max-w-[1440px]', className)}>
        {children}
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow && (
          <p className="mb-1 flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.18em] text-accent">
            <span className="h-px w-4 bg-[color:var(--nova-accent)]" />
            {eyebrow}
          </p>
        )}
        <h1 className="text-[20px] font-semibold tracking-tight text-nova-text md:text-[23px]">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-nova-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
