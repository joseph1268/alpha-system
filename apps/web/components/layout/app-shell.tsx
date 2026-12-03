'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, LogOut, Menu, X } from 'lucide-react';
import { MOTTO } from '@alphas/shared';
import { Wordmark } from '@/components/brand/wolf-logo';
import { cn } from '@/lib/utils';
import { navFor } from './nav';

interface ShellProps {
  isLeader: boolean;
  memberId: string | null;
  userName: string;
  unread: number;
  children: React.ReactNode;
}

export function AppShell({ isLeader, memberId, userName, unread, children }: ShellProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const items = navFor(isLeader, memberId);

  useEffect(() => setOpen(false), [pathname]);

  const isActive = (href: string) => (href === '/dashboard' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));

  const nav = (
    <nav aria-label="Menu principal" className="flex flex-col gap-0.5">
      {items.map(({ href, label, icon: Icon }) => {
        const active = isActive(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'group relative flex items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-[14px] transition-colors',
              active ? 'bg-brand/15 text-ice' : 'text-mist hover:bg-metal/30 hover:text-ice',
            )}
          >
            {active && <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-brand-light" aria-hidden />}
            <Icon className={cn('size-[18px]', active ? 'text-brand-light' : 'text-mist group-hover:text-ice')} aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );

  const footer = (
    <div className="border-t border-metal/60 pt-4">
      <p className="truncate text-sm font-medium">{userName}</p>
      <p className="text-[12px] text-mist">{isLeader ? 'Líder da unidade' : 'Integrante'}</p>
      <form action="/auth/signout" method="post" className="mt-3">
        <button type="submit" className="flex items-center gap-2 text-[13px] text-mist hover:text-brand-light">
          <LogOut className="size-4" aria-hidden />
          Sair
        </button>
      </form>
    </div>
  );

  return (
    <div data-shell className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      {/* Barra lateral (desktop) */}
      <aside className="no-print topo-bg sticky top-0 hidden h-dvh flex-col gap-6 border-r border-metal/60 bg-graphite/60 px-4 py-6 lg:flex">
        <Link href="/dashboard" className="px-2"><Wordmark /></Link>
        <div className="flex-1 overflow-y-auto">{nav}</div>
        <p className="px-2 font-display text-[11px] leading-snug tracking-[0.12em] text-mist/70">{MOTTO}</p>
        {footer}
      </aside>

      {/* Barra superior (celular/tablet) */}
      <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-metal/60 bg-abyss/90 px-4 backdrop-blur lg:hidden">
        <button onClick={() => setOpen(true)} className="-ml-1 rounded p-2 text-ice" aria-label="Abrir menu" aria-expanded={open}>
          <Menu className="size-5" />
        </button>
        <Link href="/dashboard"><Wordmark compact /></Link>
        <BellLink unread={unread} />
      </header>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button className="absolute inset-0 bg-abyss/80" onClick={() => setOpen(false)} aria-label="Fechar menu" />
          <div className="topo-bg relative flex h-full w-[82%] max-w-[300px] flex-col gap-6 border-r border-metal bg-graphite px-4 py-5 motion-safe:animate-[rise_180ms_ease]">
            <div className="flex items-center justify-between px-2">
              <Wordmark compact />
              <button onClick={() => setOpen(false)} className="rounded p-2 text-mist" aria-label="Fechar menu"><X className="size-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto">{nav}</div>
            {footer}
          </div>
        </div>
      )}

      <div className="min-w-0">
        <div className="no-print hidden h-14 items-center justify-end gap-3 border-b border-metal/40 px-8 lg:flex">
          <BellLink unread={unread} />
        </div>
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

function BellLink({ unread }: { unread: number }) {
  return (
    <Link href="/notificacoes" className="relative rounded p-2 text-mist hover:text-ice" aria-label={unread ? `Notificações: ${unread} não lidas` : 'Notificações'}>
      <Bell className="size-5" />
      {unread > 0 && (
        <span className="absolute right-0.5 top-0.5 min-w-[18px] rounded-full bg-brand-light px-1 text-center text-[10.5px] font-semibold leading-[18px] text-abyss tabular">
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </Link>
  );
}
