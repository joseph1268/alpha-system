import Image from 'next/image';
import { cn } from '@/lib/utils';
import { unit } from '@/lib/unit';

/** Marca compacta da unidade (rosto do animal do brasão), com filete dourado. */
export function WolfLogo({ className, title = unit.markAlt }: { className?: string; title?: string }) {
  return (
    <span className={cn('relative inline-block shrink-0 overflow-hidden rounded-[22%] ring-1 ring-brand/70', className)}>
      <Image src={unit.assets.mark} alt={title} fill sizes="96px" className="object-cover" priority />
    </span>
  );
}

/** Brasão completo da unidade (tela de acesso). */
export function Crest({ className, priority }: { className?: string; priority?: boolean }) {
  return (
    <Image
      src={unit.assets.crest}
      alt={unit.crestAlt}
      width={1024}
      height={1024}
      sizes="(min-width: 1024px) 460px, (min-width: 640px) 340px, 260px"
      priority={priority}
      className={cn('h-auto select-none', className)}
    />
  );
}

/** Logotipo completo: marca + nome do sistema. */
export function Wordmark({ className, compact }: { className?: string; compact?: boolean }) {
  const [name, suffix] = unit.appName.split(' ');
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <WolfLogo className={compact ? 'size-8' : 'size-10'} />
      <span className="leading-none">
        <span className="block font-display text-[19px] font-bold tracking-[0.14em] text-ice">{name}</span>
        <span className="mt-0.5 block font-display text-[10.5px] font-semibold tracking-[0.42em] text-brand-light">{suffix}</span>
      </span>
    </span>
  );
}
