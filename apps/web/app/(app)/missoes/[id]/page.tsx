import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Award, Pencil } from 'lucide-react';
import { ASSIGNMENT_STATUS_LABELS, MISSION_STATUS_LABELS, MISSION_TYPE_LABELS, formatDateBR, getMission, listMembers } from '@alphas/shared';
import { requireUser } from '@/lib/auth';
import { PageHeader } from '@/components/ui/page-header';
import { Panel, PanelBody, PanelHeader } from '@/components/ui/panel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, Td, Th, Tr } from '@/components/ui/table';
import { AssignmentControls, MissionStatusControls } from './mission-controls';

export const metadata: Metadata = { title: 'Missão' };

export default async function MissionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, isLeader } = await requireUser();
  const mission = await getMission(supabase, id);
  if (!mission) notFound();
  const members = isLeader ? await listMembers(supabase, {}) : [];
  const names = new Map(members.map((m) => [m.id, m.full_name]));
  const mine = !isLeader ? mission.mission_assignments[0] : undefined;

  return (
    <>
      <PageHeader
        title={mission.title}
        back={{ href: '/missoes', label: 'Missões' }}
        actions={isLeader && (
          <>
            {mission.status === 'active' && <Button asChild variant="secondary"><Link href={`/missoes/${id}/editar`}><Pencil />Editar</Link></Button>}
            <MissionStatusControls id={id} status={mission.status} />
          </>
        )}
      />
      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <Panel>
          <PanelBody className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              <Badge tone="info">{MISSION_TYPE_LABELS[mission.mission_type]}</Badge>
              <Badge>{MISSION_STATUS_LABELS[mission.status]}</Badge>
            </div>
            <p className="whitespace-pre-line text-sm leading-relaxed">{mission.description}</p>
            <dl className="grid gap-3 text-sm sm:grid-cols-3">
              <div><dt className="text-[12px] text-mist">Início</dt><dd className="tabular">{formatDateBR(mission.start_date)}</dd></div>
              <div><dt className="text-[12px] text-mist">Prazo final</dt><dd className="tabular">{formatDateBR(mission.due_date)}</dd></div>
              <div><dt className="text-[12px] text-mist">Responsável</dt><dd>{mission.responsible}</dd></div>
            </dl>
            <div>
              <h2 className="mb-1 text-[13px] font-medium text-mist">Critério de conclusão</h2>
              <p className="whitespace-pre-line text-sm">{mission.completion_criteria}</p>
            </div>
            {mission.achievements && (
              <p className="flex items-center gap-2 rounded-[var(--radius-control)] border border-gold/30 bg-gold/5 px-3 py-2 text-sm">
                <Award className="size-4 text-gold" aria-hidden />Cumprir esta missão concede a conquista <strong>{mission.achievements.name}</strong>.
              </p>
            )}
          </PanelBody>
        </Panel>
        {mine && (
          <Panel>
            <PanelHeader title="Sua situação" />
            <PanelBody>
              <Badge tone={mine.status === 'completed' ? 'success' : mine.status === 'not_completed' ? 'danger' : 'neutral'}>{ASSIGNMENT_STATUS_LABELS[mine.status]}</Badge>
              {mine.note && <p className="mt-3 text-sm text-mist">Observação do líder: {mine.note}</p>}
              {mine.status === 'pending' && <p className="mt-3 text-sm text-mist">Quando cumprir, avise um líder: ele confirmará a conclusão.</p>}
            </PanelBody>
          </Panel>
        )}
      </div>
      {isLeader && (
        <Panel className="mt-5">
          <PanelHeader title="Integrantes" description="Confirme quem cumpriu. Ao marcar como cumprida, a conquista vinculada é concedida automaticamente." />
          <div className="overflow-x-auto">
            <Table>
              <thead><tr><Th>Integrante</Th><Th>Situação</Th><Th>Observação</Th><Th className="text-right">Ações</Th></tr></thead>
              <tbody>
                {mission.mission_assignments
                  .sort((a, b) => (names.get(a.member_id) ?? '').localeCompare(names.get(b.member_id) ?? ''))
                  .map((a) => (
                    <Tr key={a.id}>
                      <Td className="font-medium">{names.get(a.member_id) ?? 'Integrante removido'}</Td>
                      <Td><Badge tone={a.status === 'completed' ? 'success' : a.status === 'not_completed' ? 'danger' : 'neutral'}>{ASSIGNMENT_STATUS_LABELS[a.status]}</Badge></Td>
                      <Td className="max-w-[260px] text-mist">{a.note ?? '—'}</Td>
                      <Td className="text-right"><AssignmentControls missionId={id} assignmentId={a.id} status={a.status} disabled={mission.status === 'cancelled'} /></Td>
                    </Tr>
                  ))}
              </tbody>
            </Table>
          </div>
        </Panel>
      )}
    </>
  );
}
