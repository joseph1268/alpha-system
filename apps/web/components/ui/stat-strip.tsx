import * as React from 'react';
import { cn } from '@/lib/utils';

/** Faixa de indicadores separados por divisórias (não cartões repetidos). */
export function StatStrip({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'grid grid-cols-2 divide-metal/60 overflow-hidden rounded-[var(--radius-panel)] border border-metal/70 bg-graphite sm:grid-cols-4 [&>*]:border-metal/60 [&>*:nth-child(odd)]:border-r sm:[&>*]:border-r sm:[&>*:last-child]:border-r-0 [&>*:nth-child(-n+2)]:border-b sm:[&>*:nth-child(-n+4)]:border-b-0',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Stat({
  label,
  value,
  unit,
  hint,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  unit?: string;
  hint?: React.ReactNode;
  tone?: 'up' | 'down' | 'neutral';
}) {
  return (
    <div className="px-4 py-4 sm:px-5">
      <p className="text-[12.5px] text-mist">{label}</p>
      <p className="mt-1 font-display text-[30px] font-bold leading-none tabular">
        {value}
        {unit && <span className="ml-1 text-base font-medium text-mist">{unit}</span>}
      </p>
      {hint && (
        <p className={cn('mt-1.5 text-[12px]', tone === 'up' ? 'text-success' : tone === 'down' ? 'text-warning' : 'text-mist')}>
          {hint}
        </p>
      )}
    </div>
  );
}
