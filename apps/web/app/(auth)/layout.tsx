import Link from 'next/link';
import { ForestScene } from '@/components/brand/forest-scene';
import { WolfLogo } from '@/components/brand/wolf-logo';
import { CLUB_NAME, MOTTO } from '@alphas/shared';

/** Layout das telas de acesso: cenário da alcateia + painel do formulário. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-dvh overflow-hidden bg-abyss">
      <ForestScene className="absolute inset-0 size-full" />
      <div className="topo-bg absolute inset-0 opacity-60" aria-hidden />
      <div className="relative mx-auto grid min-h-dvh max-w-6xl grid-cols-1 items-center gap-10 px-4 py-10 lg:grid-cols-[1.1fr_1fr] lg:px-8">
        <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
          <WolfLogo className="size-28 drop-shadow-[0_0_40px_rgba(96,165,250,0.25)] sm:size-36 lg:size-52 motion-safe:animate-rise" />
          <p className="mt-5 font-display text-[44px] font-bold leading-[0.9] tracking-[0.12em] sm:text-6xl lg:text-7xl">
            ALPHAS
            <span className="block text-[0.42em] tracking-[0.55em] text-sky">SYSTEM</span>
          </p>
          <p className="mt-6 max-w-md font-display text-lg font-medium tracking-[0.08em] text-ice/85 sm:text-xl">{MOTTO}</p>
          <p className="mt-3 text-sm text-mist">{CLUB_NAME} · Unidade Alphas</p>
        </div>
        <div className="w-full max-w-md justify-self-center lg:justify-self-end">
          <div className="rounded-[14px] border border-metal/80 bg-graphite/85 p-6 shadow-2xl shadow-black/60 backdrop-blur-md sm:p-8">
            {children}
          </div>
          <p className="mt-4 text-center text-[12px] text-mist">
            <Link href="/privacidade" className="hover:text-sky">Política de privacidade</Link>
            <span className="mx-2" aria-hidden>|</span>
            <Link href="/termos" className="hover:text-sky">Termos de uso</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
