import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CalendarDays, Clock, MapPin, Pencil, User } from 'lucide-react';
import { EVENT_STATUS_LABELS, formatLongDate, formatTime, getEvent, getEventAttendance, listMembers } from '@alphas/shared';
import { requireUser } from '@/lib/auth';
import { PageHeader } from '@/components/ui/page-header';
import { Panel, PanelBody, PanelHeader } from '@/components/ui/panel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ErrorNote } from '@/components/ui/states';
import { EventLeaderActions } from './event-leader-actions';
import { AttendanceForm } from './attendance-form';

export const metadata: Metadata = { title: 'Evento' };

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, isLeader } = await requireUser();
  const event = await getEvent(supabase, id);
  if (!event) notFound();
  const [attendance, members] = isLeader
    ? await Promise.all([getEventAttendance(supabase, id), listMembers(supabase, { status: 'active' })])
    : [[], []];
  const color = event.event_categories?.color ?? '#D4A21C';

  const details: Array<[string, string]> = [
    ['Descrição', event.description],
    ['Objetivo', event.objective],
    ['Materiais necessários', event.materials],
    ['Observações', event.notes],
  ];

  return (
    <>
      <PageHeader
        title={event.title}
        back={{ href: '/agenda', label: 'Agenda' }}
        actions={isLeader && (
          <>
            {event.status !== 'cancelled' && <Button asChild variant="secondary"><Link href={`/agenda/${id}/editar`}><Pencil />Editar</Link></Button>}
            <EventLeaderActions id={id} status={event.status} />
          </>
        )}
      />
      {event.status === 'cancelled' && (
        <div className="mb-4"><ErrorNote>Evento cancelado. Motivo: {event.cancel_reason}</ErrorNote></div>
      )}
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <Panel style={{ borderTop: `3px solid ${color}` }}>
          <PanelBody className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>{event.event_categories?.name}</Badge>
              <Badge tone={event.status === 'completed' ? 'success' : event.status === 'cancelled' ? 'danger' : 'info'}>{EVENT_STATUS_LABELS[event.status]}</Badge>
            </div>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <Info icon={<CalendarDays />} label="Data" value={formatLongDate(event.event_date)} />
              <Info icon={<Clock />} label="Horário" value={`${formatTime(event.start_time)} às ${formatTime(event.end_time)}`} />
              <Info icon={<MapPin />} label="Local" value={event.location} />
              <Info icon={<User />} label="Responsável" value={event.responsible} />
            </dl>
            {details.filter(([, v]) => v?.trim()).map(([label, v]) => (
              <div key={label}>
                <h2 className="mb-1 text-[13px] font-medium text-mist">{label}</h2>
                <p className="whitespace-pre-line text-sm leading-relaxed">{v}</p>
              </div>
            ))}
          </PanelBody>
        </Panel>
        {isLeader && (
          <Panel>
            <PanelHeader title="Presença" description="Registre quem participou. Alimenta o relatório de participação." />
            <PanelBody>
              <AttendanceForm
                eventId={id}
                disabled={event.status === 'cancelled'}
                members={members.map((m) => ({ id: m.id, name: m.full_name }))}
                initial={Object.fromEntries(attendance.map((a) => [a.member_id, a.present]))}
              />
            </PanelBody>
          </Panel>
        )}
      </div>
    </>
  );
}

function Info({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 text-brand-light [&_svg]:size-4" aria-hidden>{icon}</span>
      <div>
        <dt className="text-[12px] text-mist">{label}</dt>
        <dd className="first-letter:uppercase">{value}</dd>
      </div>
    </div>
  );
}
