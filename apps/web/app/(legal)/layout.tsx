import Link from 'next/link';
import { Wordmark } from '@/components/brand/wolf-logo';

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="topo-bg min-h-dvh bg-abyss">
      <header className="border-b border-metal/60">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <Link href="/login"><Wordmark /></Link>
          <nav className="flex gap-4 text-[13px] text-mist">
            <Link href="/privacidade" className="hover:text-brand-light">Privacidade</Link>
            <Link href="/termos" className="hover:text-brand-light">Termos</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10">
        <article className="legal flex flex-col gap-4 text-[15px] leading-relaxed text-ice/90 [&_h1]:font-display [&_h1]:text-4xl [&_h1]:font-bold [&_h1]:text-ice [&_h2]:mt-6 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-ice [&_li]:ml-5 [&_li]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1">
          {children}
        </article>
      </main>
    </div>
  );
}
