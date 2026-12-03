import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarDays, ChevronLeft, ChevronRight, MapPin, Plus } from 'lucide-react';
import {
  EVENT_STATUS_LABELS, WEEKDAY_SHORT, addDays, formatDateBR, formatLongDate, formatTime, isISODate, listEvents, monthGrid, monthLabel,
  todayInSaoPaulo, weekDays, type EventWithCategory,
} from '@alphas/shared';
import { requireUser } from '@/lib/auth';
import { PageHeader } from '@/components/ui/page-header';
import { Panel } from '@/components/ui/panel';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/states';
import { cn } from '@/lib/utils';
import { unit } from '@/lib/unit';

export const metadata: Metadata = { title: 'Agenda' };

const VIEWS = [
  { key: 'mes', label: 'Mês' },
  { key: 'semana', label: 'Semana' },
  { key: 'proximos', label: 'Próximos' },
  { key: 'concluidos', label: 'Concluídos' },
  { key: 'cancelados', label: 'Cancelados' },
] as const;

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ ver?: string; data?: string }> }) {
  const sp = await searchParams;
  const { supabase, isLeader } = await requireUser();
  const view = (VIEWS.find((v) => v.key === sp.ver)?.key ?? 'mes') as (typeof VIEWS)[number]['key'];
  const today = todayInSaoPaulo();
  const anchor = isISODate(sp.data) ? sp.data! : today;
  const year = Number(anchor.slice(0, 4));
  const month = Number(anchor.slice(5, 7));

  let events: EventWithCategory[] = [];
  let grid: string[][] = [];
  let prev = '';
  let next = '';
  let title = '';
  if (view === 'mes') {
    grid = monthGrid(year, month);
    events = await listEvents(supabase, { start: grid[0]![0], end: grid[grid.length - 1]![6] });
    prev = `${month === 1 ? year - 1 : year}-${String(month === 1 ? 12 : month - 1).padStart(2, '0')}-01`;
    next = `${month === 12 ? year + 1 : year}-${String(month === 12 ? 1 : month + 1).padStart(2, '0')}-01`;
    title = monthLabel(year, month);
  } else if (view === 'semana') {
    grid = [weekDays(anchor)];
    events = await listEvents(supabase, { start: grid[0]![0], end: grid[0]![6] });
    prev = addDays(anchor, -7);
    next = addDays(anchor, 7);
    title = `${formatDateBR(grid[0]![0])} a ${formatDateBR(grid[0]![6])}`;
  } else if (view === 'proximos') {
    events = await listEvents(supabase, { start: today, status: 'scheduled' });
  } else if (view === 'concluidos') {
    events = await listEvents(supabase, { status: 'completed', ascending: false, limit: 100 });
  } else {
    events = await listEvents(supabase, { status: 'cancelled', ascending: false, limit: 100 });
  }
  const byDay = new Map<string, EventWithCategory[]>();
  for (const e of events) byDay.set(e.event_date, [...(byDay.get(e.event_date) ?? []), e]);

  const link = (patch: Record<string, string>) => `/agenda?${new URLSearchParams({ ver: view, data: anchor, ...patch }).toString()}`;

  return (
    <>
      <PageHeader
        title={unit.copy.agendaTitle}
        description="Reuniões, classes, acampamentos e todas as ações da unidade."
        actions={isLeader && <Button asChild><Link href="/agenda/novo"><Plus />Novo evento</Link></Button>}
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav className="flex max-w-full overflow-x-auto rounded-[var(--radius-control)] border border-metal p-0.5" aria-label="Visualização">
          {VIEWS.map((v) => (
            <Link key={v.key} href={link({ ver: v.key })} aria-current={view === v.key ? 'page' : undefined}
              className={cn('shrink-0 rounded px-3 py-1.5 text-[13px]', view === v.key ? 'bg-brand text-abyss font-semibold' : 'text-mist hover:text-ice')}>
              {v.label}
            </Link>
          ))}
        </nav>
        {(view === 'mes' || view === 'semana') && (
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="icon"><Link href={link({ data: prev })} aria-label="Anterior"><ChevronLeft /></Link></Button>
            <p className="min-w-[170px] text-center font-display text-lg font-semibold">{title}</p>
            <Button asChild variant="ghost" size="icon"><Link href={link({ data: next })} aria-label="Próximo"><ChevronRight /></Link></Button>
            <Button asChild variant="secondary" size="sm"><Link href={link({ data: today })}>Hoje</Link></Button>
          </div>
        )}
      </div>

      {view === 'mes' && (
        <Panel className="overflow-hidden">
          <div className="grid grid-cols-7 border-b border-metal/60 text-center text-[12px] text-mist">
            {WEEKDAY_SHORT.map((d) => <div key={d} className="py-2">{d}</div>)}
          </div>
          <div className="grid grid-cols-7">
            {grid.flat().map((day) => {
              const inMonth = Number(day.slice(5, 7)) === month;
              const list = byDay.get(day) ?? [];
              return (
                <div key={day} className={cn('min-h-[72px] border-b border-r border-metal/40 p-1 sm:min-h-[104px] sm:p-1.5 [&:nth-child(7n)]:border-r-0', !inMonth && 'bg-abyss/40')}>
                  <p className={cn('mb-1 text-right text-[12px] tabular', day === today ? 'font-bold text-brand-light' : inMonth ? 'text-ice/80' : 'text-metal-light')}>
                    {Number(day.slice(8))}
                  </p>
                  <div className="flex flex-col gap-0.5">
                    {list.slice(0, 3).map((e) => (
                      <Link key={e.id} href={`/agenda/${e.id}`} title={`${formatTime(e.start_time)} ${e.title}`}
                        className={cn('truncate rounded px-1 py-0.5 text-[11px] leading-tight hover:brightness-125', e.status === 'cancelled' && 'line-through opacity-60')}
                        style={{ background: `${e.event_categories?.color ?? '#D4A21C'}26`, borderLeft: `2px solid ${e.event_categories?.color ?? '#D4A21C'}` }}>
                        <span className="hidden sm:inline">{formatTime(e.start_time)} </span>{e.title}
                      </Link>
                    ))}
                    {list.length > 3 && <span className="px-1 text-[10.5px] text-mist">+{list.length - 3}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      )}

      {view === 'semana' && (
        <div className="grid gap-3 md:grid-cols-7">
          {grid[0]!.map((day, i) => (
            <Panel key={day} className={cn('min-h-[120px] p-2', day === today && 'border-brand-light/60')}>
              <p className="mb-2 text-[12px] text-mist">{WEEKDAY_SHORT[i]} <span className="font-display text-base font-semibold text-ice tabular">{day.slice(8)}</span></p>
              <div className="flex flex-col gap-1.5">
                {(byDay.get(day) ?? []).map((e) => <EventCard key={e.id} e={e} compact />)}
              </div>
            </Panel>
          ))}
        </div>
      )}

      {(view === 'proximos' || view === 'concluidos' || view === 'cancelados') && (
        events.length === 0 ? (
          <Panel>
            <EmptyState icon={<CalendarDays />} title={view === 'proximos' ? 'Nenhum evento agendado' : view === 'concluidos' ? 'Nenhum evento concluído' : 'Nenhum evento cancelado'}
              action={isLeader && view === 'proximos' && <Button asChild><Link href="/agenda/novo"><Plus />Novo evento</Link></Button>} />
          </Panel>
        ) : (
          <div className="flex flex-col gap-6">
            {[...byDay.entries()].map(([day, list]) => (
              <section key={day}>
                <h2 className="mb-2 font-display text-lg font-semibold capitalize">{formatLongDate(day)}</h2>
                <div className="grid gap-3 md:grid-cols-2">{list.map((e) => <EventCard key={e.id} e={e} />)}</div>
              </section>
            ))}
          </div>
        )
      )}
    </>
  );
}

function EventCard({ e, compact }: { e: EventWithCategory; compact?: boolean }) {
  const color = e.event_categories?.color ?? '#D4A21C';
  return (
    <Link href={`/agenda/${e.id}`} className="block rounded-[var(--radius-control)] border border-metal/60 bg-graphite p-3 hover:border-metal-light"
      style={{ borderLeft: `3px solid ${color}` }}>
      <div className="flex items-start justify-between gap-2">
        <p className={cn('font-medium leading-snug', compact ? 'text-[13px]' : 'text-sm', e.status === 'cancelled' && 'line-through')}>{e.title}</p>
        {!compact && e.status !== 'scheduled' && <Badge tone={e.status === 'completed' ? 'success' : 'danger'}>{EVENT_STATUS_LABELS[e.status]}</Badge>}
      </div>
      <p className="mt-1 text-[12px] text-mist tabular">{formatTime(e.start_time)}–{formatTime(e.end_time)}</p>
      {!compact && (
        <p className="mt-0.5 flex items-center gap-1 text-[12px] text-mist"><MapPin className="size-3" aria-hidden />{e.location} · {e.event_categories?.name}</p>
      )}
    </Link>
  );
}
