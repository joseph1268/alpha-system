import { cn, initials } from '@/lib/utils';

const sizes = { xs: 'size-7 text-[10px]', sm: 'size-9 text-xs', md: 'size-12 text-sm', lg: 'size-20 text-xl', xl: 'size-32 text-3xl' };

/** Foto do integrante (URL assinada) ou iniciais. */
export function Avatar({
  name,
  src,
  size = 'sm',
  className,
  ring,
}: {
  name: string;
  src?: string | null;
  size?: keyof typeof sizes;
  className?: string;
  ring?: string;
}) {
  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-metal font-display font-semibold text-ice/90',
        sizes[size],
        ring,
        className,
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={`Foto de ${name}`} className="size-full object-cover" loading="lazy" />
      ) : (
        <span aria-hidden>{initials(name)}</span>
      )}
      {!src && <span className="sr-only">{name}</span>}
    </span>
  );
}
