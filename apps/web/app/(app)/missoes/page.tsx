import type { Metadata } from 'next';
import Link from 'next/link';
import { Plus, Target } from 'lucide-react';
import { ASSIGNMENT_STATUS_LABELS, MISSION_STATUS_LABELS, MISSION_TYPE_LABELS, formatDateBR, listMissions, todayInSaoPaulo } from '@alphas/shared';
import { requireUser } from '@/lib/auth';
import { PageHeader } from '@/components/ui/page-header';
import { Panel } from '@/components/ui/panel';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/states';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { unit } from '@/lib/unit';

export const metadata: Metadata = { title: 'Missões' };

const FILTERS = [
  { key: 'active', label: 'Em andamento' },
  { key: 'completed', label: 'Encerradas' },
  { key: 'cancelled', label: 'Canceladas' },
] as const;

export default async function MissionsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await searchParams;
  const status = (FILTERS.find((f) => f.key === sp.status)?.key ?? 'active') as (typeof FILTERS)[number]['key'];
  const { supabase, isLeader } = await requireUser();
  const missions = await listMissions(supabase, status);
  const today = todayInSaoPaulo();

  return (
    <>
      <PageHeader
        title={`Missões ${unit.unitName}`}
        description={isLeader ? 'Desafios individuais e coletivos. Missões cumpridas podem render conquistas.' : 'Seus desafios. Cumpra no prazo e conquiste novas insígnias.'}
        actions={isLeader && <Button asChild><Link href="/missoes/nova"><Plus />Nova missão</Link></Button>}
      />
      <nav className="mb-4 flex w-fit rounded-[var(--radius-control)] border border-metal p-0.5" aria-label="Filtrar missões">
        {FILTERS.map((f) => (
          <Link key={f.key} href={`/missoes?status=${f.key}`} aria-current={status === f.key ? 'page' : undefined}
            className={cn('rounded px-3 py-1.5 text-[13px]', status === f.key ? 'bg-brand text-abyss font-semibold' : 'text-mist hover:text-ice')}>
            {f.label}
          </Link>
        ))}
      </nav>
      {missions.length === 0 ? (
        <Panel>
          <EmptyState icon={<Target />} title="Nenhuma missão aqui" description={status === 'active' ? (isLeader ? `Crie a primeira missão ${unit.copy.groupOf}.` : 'Quando os líderes lançarem missões, elas aparecem aqui.') : undefined}
            action={isLeader && status === 'active' && <Button asChild><Link href="/missoes/nova"><Plus />Nova missão</Link></Button>} />
        </Panel>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {missions.map((m) => {
            const total = m.mission_assignments.length;
            const done = m.mission_assignments.filter((a) => a.status === 'completed').length;
            const mine = !isLeader ? m.mission_assignments[0] : undefined;
            const overdue = m.status === 'active' && m.due_date < today;
            return (
              <Link key={m.id} href={`/missoes/${m.id}`} className="group rounded-[var(--radius-panel)] border border-metal/70 bg-graphite p-5 hover:border-metal-light">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <Badge tone="info">{MISSION_TYPE_LABELS[m.mission_type]}</Badge>
                  {m.status !== 'active' && <Badge>{MISSION_STATUS_LABELS[m.status]}</Badge>}
                  {overdue && <Badge tone="warning">Prazo encerrado</Badge>}
                  {mine && <Badge tone={mine.status === 'completed' ? 'success' : mine.status === 'not_completed' ? 'danger' : 'neutral'}>{ASSIGNMENT_STATUS_LABELS[mine.status]}</Badge>}
                </div>
                <h2 className="font-display text-xl font-semibold leading-tight group-hover:text-brand-light">{m.title}</h2>
                <p className="mt-1 line-clamp-2 text-sm text-mist">{m.description}</p>
                <p className="mt-3 text-[12.5px] text-mist tabular">{formatDateBR(m.start_date)} → {formatDateBR(m.due_date)}{m.achievements && <> · Conquista: <span className="text-ice/90">{m.achievements.name}</span></>}</p>
                {isLeader && total > 0 && (
                  <div className="mt-3">
                    <div className="mb-1 flex justify-between text-[12px] text-mist tabular"><span>Cumprida por</span><span>{done}/{total}</span></div>
                    <Progress value={done} max={total} />
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
