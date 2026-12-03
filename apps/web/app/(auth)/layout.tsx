import Link from 'next/link';
import { ForestScene } from '@/components/brand/forest-scene';
import { Crest } from '@/components/brand/wolf-logo';
import { CLUB_NAME } from '@alphas/shared';
import { unit } from '@/lib/unit';

/** Layout das telas de acesso: cenário noturno + painel do formulário. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-dvh overflow-hidden bg-abyss">
      <ForestScene className="absolute inset-0 size-full" />
      <div className="topo-bg absolute inset-0 opacity-60" aria-hidden />
      <div className="relative mx-auto grid min-h-dvh max-w-6xl grid-cols-1 items-center gap-10 px-4 py-10 lg:grid-cols-[1.1fr_1fr] lg:px-8">
        <div className="flex flex-col items-center text-center">
          <h1 className="sr-only">{unit.appName}</h1>
          <div className="crest-halo relative">
            <Crest priority className="relative crest-fade w-[280px] sm:w-[340px] lg:w-[460px] motion-safe:animate-rise" />
          </div>
          <p className="mt-2 text-sm text-mist">{CLUB_NAME}{` · Unidade ${unit.unitName}`}</p>
        </div>
        <div className="w-full max-w-md justify-self-center lg:justify-self-end">
          <div className="rounded-[14px] border border-metal/80 bg-graphite/85 p-6 shadow-2xl shadow-black/60 backdrop-blur-md sm:p-8">
            {children}
          </div>
          <p className="mt-4 text-center text-[12px] text-mist">
            <Link href="/privacidade" className="hover:text-brand-light">Política de privacidade</Link>
            <span className="mx-2" aria-hidden>|</span>
            <Link href="/termos" className="hover:text-brand-light">Termos de uso</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
