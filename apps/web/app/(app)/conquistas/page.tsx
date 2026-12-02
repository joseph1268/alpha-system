import type { Metadata } from 'next';
import { Award } from 'lucide-react';
import { ACHIEVEMENT_RULE_LABELS, formatDateBR, listAchievements, listCategories, listMemberAchievements, listMembers } from '@alphas/shared';
import { requireUser } from '@/lib/auth';
import { achievementImageUrls } from '@/lib/photos';
import { PageHeader } from '@/components/ui/page-header';
import { Panel, PanelHeader } from '@/components/ui/panel';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/states';
import { Table, Td, Th, Tr } from '@/components/ui/table';
import { AchievementBadge } from '@/components/achievement-badge';
import { AchievementEditor, GrantDialog, RevokeButton } from './achievement-controls';

export const metadata: Metadata = { title: 'Conquistas' };

export default async function AchievementsPage() {
  const { supabase, isLeader, profile } = await requireUser();
  const [catalog, earned] = await Promise.all([
    listAchievements(supabase, !isLeader),
    listMemberAchievements(supabase, isLeader ? undefined : (profile.member_id ?? undefined)),
  ]);
  const images = await achievementImageUrls(supabase, catalog.map((a) => a.image_path));
  const counts = new Map<string, number>();
  for (const e of earned) counts.set(e.achievement_id, (counts.get(e.achievement_id) ?? 0) + 1);

  if (!isLeader) {
    return (
      <>
        <PageHeader title="Minhas conquistas" description={`${earned.length} conquista(s) recebida(s). As apagadas ainda estão esperando por você.`} />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {catalog.map((a) => {
            const n = counts.get(a.id) ?? 0;
            const last = earned.find((e) => e.achievement_id === a.id);
            return (
              <Panel key={a.id} className="flex flex-col items-center p-5 text-center">
                <AchievementBadge icon={a.icon} color={a.color} imageUrl={a.image_path ? images[a.image_path] : null} size={64} muted={n === 0} label={a.name} />
                <h2 className="mt-3 font-display text-lg font-semibold leading-tight">{a.name}</h2>
                <p className="mt-1 text-[12.5px] text-mist">{a.criteria}</p>
                {n > 0 ? (
                  <p className="mt-2 text-[12px] text-success">{n > 1 ? `${n}× · ` : ''}Última em {formatDateBR(last!.awarded_at.slice(0, 10))}</p>
                ) : (
                  <p className="mt-2 text-[12px] text-metal-light">Ainda não conquistada</p>
                )}
              </Panel>
            );
          })}
        </div>
      </>
    );
  }

  const [members, categories] = await Promise.all([listMembers(supabase, { status: 'active' }), listCategories(supabase)]);
  return (
    <>
      <PageHeader
        title="Conquistas"
        description="Automáticas são concedidas pelo sistema ao finalizar avaliações ou confirmar missões. Manuais são concedidas por líderes."
        actions={
          <>
            <GrantDialog members={members.map((m) => ({ id: m.id, name: m.full_name }))} achievements={catalog.filter((a) => a.active).map((a) => ({ id: a.id, name: a.name }))} />
            <AchievementEditor categories={categories.map((c) => ({ key: c.key, name: c.name }))} />
          </>
        }
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {catalog.map((a) => (
          <Panel key={a.id} className={a.active ? 'p-4' : 'p-4 opacity-60'}>
            <div className="flex items-start gap-4">
              <AchievementBadge icon={a.icon} color={a.color} imageUrl={a.image_path ? images[a.image_path] : null} size={52} label={a.name} />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-display text-lg font-semibold leading-tight">{a.name}</h2>
                  <AchievementEditor achievement={a} categories={categories.map((c) => ({ key: c.key, name: c.name }))} />
                </div>
                <p className="text-[12.5px] text-mist">{a.description}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge tone={a.rule === 'manual' ? 'neutral' : 'info'}>{a.rule === 'manual' ? 'Manual' : 'Automática'}</Badge>
                  {!a.active && <Badge tone="warning">Inativa</Badge>}
                  <Badge>{counts.get(a.id) ?? 0} concedida(s)</Badge>
                </div>
                <p className="mt-2 text-[12px] text-mist" title={ACHIEVEMENT_RULE_LABELS[a.rule]}>Critério: {a.criteria}</p>
              </div>
            </div>
          </Panel>
        ))}
      </div>

      <Panel className="mt-6">
        <PanelHeader title="Concessões recentes" icon={<Award />} />
        {earned.length === 0 ? (
          <EmptyState title="Nenhuma conquista concedida ainda" />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <thead><tr><Th>Integrante</Th><Th>Conquista</Th><Th>Origem</Th><Th>Data</Th><Th>Observação</Th><Th /></tr></thead>
              <tbody>
                {earned.slice(0, 60).map((e) => (
                  <Tr key={e.id}>
                    <Td className="font-medium">{e.members?.full_name}</Td>
                    <Td>{e.achievements?.name}</Td>
                    <Td><Badge tone={e.is_automatic ? 'info' : 'neutral'}>{e.is_automatic ? 'Automática' : 'Manual'}</Badge></Td>
                    <Td className="tabular">{formatDateBR(e.reference_date ?? e.awarded_at.slice(0, 10))}</Td>
                    <Td className="max-w-[240px] text-mist">{e.note ?? '—'}</Td>
                    <Td className="text-right">{!e.is_automatic && <RevokeButton id={e.id} />}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </Panel>
    </>
  );
}
