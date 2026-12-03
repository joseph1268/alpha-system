import Image from 'next/image';
import { APP_NAME, UNIT_NAME } from '@alphas/shared';
import { cn } from '@/lib/utils';

/** Marca compacta: rosto do lobo do brasão, com filete dourado. */
export function WolfLogo({ className, title = APP_NAME }: { className?: string; title?: string }) {
  return (
    <span className={cn('relative inline-block shrink-0 overflow-hidden rounded-[22%] ring-1 ring-brand/70', className)}>
      <Image src="/brand/alphas-lobo.webp" alt={title} fill sizes="96px" className="object-cover" priority />
    </span>
  );
}

/** Brasão completo da unidade (tela de acesso). */
export function Crest({ className, priority }: { className?: string; priority?: boolean }) {
  return (
    <Image
      src="/brand/alphas-brasao.webp"
      alt={`Brasão da Unidade ${UNIT_NAME}: lobo sobre montanhas, com o lema Coragem, Fé, União e Serviço`}
      width={1024}
      height={1024}
      sizes="(min-width: 1024px) 460px, (min-width: 640px) 340px, 260px"
      priority={priority}
      className={cn('h-auto select-none', className)}
    />
  );
}

/** Logotipo completo: marca + nome. */
export function Wordmark({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <WolfLogo className={compact ? 'size-8' : 'size-10'} />
      <span className="leading-none">
        <span className="block font-display text-[19px] font-bold tracking-[0.14em] text-ice">ALPHAS</span>
        <span className="mt-0.5 block font-display text-[10.5px] font-semibold tracking-[0.42em] text-brand-light">SYSTEM</span>
      </span>
    </span>
  );
}
