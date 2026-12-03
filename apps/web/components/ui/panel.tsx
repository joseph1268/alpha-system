import * as React from 'react';
import { cn } from '@/lib/utils';

/** Painel de conteúdo (superfície grafite). */
export function Panel({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <section
      className={cn('min-w-0 rounded-[var(--radius-panel)] border border-metal/70 bg-graphite', className)}
      {...props}
    />
  );
}

export function PanelHeader({
  title,
  description,
  action,
  className,
  icon,
}: {
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  icon?: React.ReactNode;
}) {
  return (
    <header className={cn('flex flex-wrap items-start justify-between gap-3 border-b border-metal/60 px-5 py-4', className)}>
      <div className="flex min-w-0 items-start gap-3">
        {icon && <span className="mt-0.5 text-brand-light [&_svg]:size-[18px]">{icon}</span>}
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold leading-tight">{title}</h2>
          {description && <p className="mt-0.5 text-[13px] text-mist">{description}</p>}
        </div>
      </div>
      {action}
    </header>
  );
}

export function PanelBody({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-5', className)} {...props} />;
}
