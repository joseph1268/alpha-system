import { cn } from '@/lib/utils';

export function Progress({ value, max = 100, className, tone = 'sky' }: { value: number; max?: number; className?: string; tone?: 'sky' | 'gold' | 'success' | 'warning' }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  const color = { sky: 'bg-brand-light', gold: 'bg-gold', success: 'bg-success', warning: 'bg-warning' }[tone];
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-metal/60', className)} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn('h-full rounded-full transition-[width] duration-500', color)} style={{ width: `${pct}%` }} />
    </div>
  );
}
