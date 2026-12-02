import { WOLF_SVG } from '@/lib/brand/wolf-svg';
import { cn } from '@/lib/utils';
import { APP_NAME } from '@alphas/shared';

/** Emblema do lobo alfa (SVG estático, sem dados externos). */
export function WolfLogo({ className, title = APP_NAME }: { className?: string; title?: string }) {
  return (
    <span
      className={cn('inline-block [&>svg]:size-full', className)}
      role="img"
      aria-label={title}
      dangerouslySetInnerHTML={{ __html: WOLF_SVG }}
    />
  );
}

/** Logotipo completo: emblema + nome. */
export function Wordmark({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <WolfLogo className={compact ? 'size-8' : 'size-10'} />
      <span className="leading-none">
        <span className="block font-display text-[19px] font-bold tracking-[0.14em] text-ice">ALPHAS</span>
        <span className="mt-0.5 block font-display text-[10.5px] font-semibold tracking-[0.42em] text-sky">SYSTEM</span>
      </span>
    </span>
  );
}
