import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowDownRight, ArrowUpRight, ClipboardCheck, FileClock, ListChecks } from 'lucide-react';
import {
  addDays, buildLeaderDashboard, currentSunday, formatDateBR, formatLongDate, isSunday, listCategories, listEvaluations,
  listMembers, todayInSaoPaulo,
} from '@alphas/shared';
import { requireUser } from '@/lib/auth';
import { memberPhotoUrls } from '@/lib/photos';
import { PageHeader } from '@/components/ui/page-header';
import { Panel, PanelBody, PanelHeader } from '@/components/ui/panel';
import { Stat, StatStrip } from '@/components/ui/stat-strip';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/states';
import { Progress } from '@/components/ui/progress';
import { SundayPicker } from '@/components/sunday-picker';
import { formatPoints, formatSigned } from '@/lib/utils';

export const metadata: Metadata = { title: 'Avaliações' };

export default async function EvaluationsPage({ searchParams }: { searchParams: Promise<{ domingo?: string }> }) {
  const session = await requireUser();
  if (!session.isLeader) return <MyEvaluations />;

  const { domingo } = await searchParams;
  const sunday = domingo && isSunday(domingo) && domingo <= todayInSaoPaulo() ? domingo : currentSunday();
  const { supabase } = session;
  const [members, categories, evaluations, corrections] = await Promise.all([
    listMembers(supabase, { status: 'all' }),
    listCategories(supabase),
    listEvaluations(supabase, { start: addDays(sunday, -7), end: sunday }),
    supabase.from('evaluation_corrections').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
  ]);
  const stats = buildLeaderDashboard({ sunday, members, evaluations, categories });
  const photos = await memberPhotoUrls(supabase, members.map((m) => m.photo_path));
  const bySunday = new Map(evaluations.filter((e) => e.sunday_date === sunday).map((e) => [e.member_id, e]));
  const roster = members
    .filter((m) => m.status === 'active' || bySunday.has(m.id))
    .map((m) => ({ m, ev: bySunday.get(m.id) }))
    .sort((a, b) => {
      const rank = (x: typeof a) => (!x.ev ? 0 : x.ev.status === 'draft' ? 1 : 2);
      return rank(a) - rank(b) || a.m.full_name.localeCompare(b.m.full_name);
    });
  const pendingCorrections = corrections.count ?? 0;

  return (
    <>
      <PageHeader
        title="Avaliação semanal"
        description={`Apontamentos de ${formatLongDate(sunday)}. Oito categorias, 0, 20 ou 40 pontos, com comentário opcional.`}
        actions={
          <>
            <SundayPicker value={sunday} />
            <Button asChild variant="secondary">
              <Link href="/avaliacoes/correcoes"><FileClock />Correções{pendingCorrections > 0 && <Badge tone="warning">{pendingCorrections}</Badge>}</Link>
            </Button>
          </>
        }
      />

      <StatStrip className="mb-6">
        <Stat label="Avaliados" value={stats.evaluatedThisWeek} unit={`/ ${stats.activeMembers}`} hint={stats.draftsThisWeek ? `${stats.draftsThisWeek} rascunho(s) em aberto` : 'Avaliações finalizadas'} />
        <Stat label="Pendentes" value={stats.pendingThisWeek} hint={stats.pendingThisWeek ? 'Sem avaliação finalizada' : 'Todos avaliados'} tone={stats.pendingThisWeek ? 'down' : 'up'} />
        <Stat
          label="Média da unidade"
          value={formatPoints(stats.weekAverage, 1)}
          unit="/ 320"
          hint={stats.weekDelta !== null ? `${formatSigned(stats.weekDelta)} vs. domingo anterior` : stats.previousWeekAverage === null ? 'Sem semana anterior para comparar' : undefined}
          tone={stats.weekDelta === null ? 'neutral' : stats.weekDelta >= 0 ? 'up' : 'down'}
        />
        <Stat label="Pontuação da semana" value={formatPoints(stats.weekTotal)} hint="Soma das avaliações finalizadas" />
      </StatStrip>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Panel>
          <PanelHeader title="Integrantes" icon={<ListChecks />} description="Pendentes aparecem primeiro. Inativos não recebem novas avaliações." />
          {roster.length === 0 ? (
            <EmptyState icon={<ClipboardCheck />} title="Nenhum integrante ativo" description="Cadastre integrantes para iniciar as avaliações."
              action={<Button asChild><Link href="/integrantes/novo">Cadastrar integrante</Link></Button>} />
          ) : (
            <ul className="divide-y divide-metal/50">
              {roster.map(({ m, ev }) => (
                <li key={m.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <Avatar name={m.full_name} src={m.photo_path ? photos[m.photo_path] : null} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/integrantes/${m.id}`} className="block truncate font-medium hover:text-brand-light">{m.full_name}</Link>
                    {ev?.status === 'finalized' ? (
                      <div className="mt-1 flex items-center gap-2">
                        <Progress value={ev.total_score} max={320} className="max-w-[160px]" />
                        <span className="text-[12.5px] text-mist tabular">{ev.total_score}/320</span>
                      </div>
                    ) : (
                      <p className="text-[12.5px] text-mist">{ev ? `Rascunho · ${ev.items.filter((i) => i.score !== null).length}/8 notas` : 'Aguardando avaliação'}</p>
                    )}
                  </div>
                  {ev?.status === 'finalized' ? (
                    <>
                      <Badge tone="success">Finalizada</Badge>
                      <Button asChild size="sm" variant="ghost"><Link href={`/avaliacoes/minhas/${ev.id}`}>Ver</Link></Button>
                    </>
                  ) : m.status !== 'active' ? (
                    <Badge>Inativo</Badge>
                  ) : (
                    <Button asChild size="sm" variant={ev ? 'secondary' : 'primary'}>
                      <Link href={`/avaliacoes/lancar/${m.id}?domingo=${sunday}`}>{ev ? 'Continuar' : 'Avaliar'}</Link>
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="flex flex-col gap-6">
          <Panel>
            <PanelHeader title="Melhores resultados" icon={<ArrowUpRight />} description="Categorias com maior média no domingo." />
            <PanelBody className="flex flex-col gap-3">
              {stats.bestCategories.length === 0 ? <p className="text-sm text-mist">Sem avaliações finalizadas neste domingo.</p> :
                stats.bestCategories.map((c) => <CategoryRow key={c.category_id} name={c.name} value={c.average} tone="success" />)}
            </PanelBody>
          </Panel>
          <Panel>
            <PanelHeader title="Precisam de atenção" icon={<ArrowDownRight />} description="Categorias com menor média no domingo." />
            <PanelBody className="flex flex-col gap-3">
              {stats.attentionCategories.length === 0 ? <p className="text-sm text-mist">{stats.evaluatedThisWeek ? 'Todas as categorias com nota máxima.' : 'Sem avaliações finalizadas neste domingo.'}</p> :
                stats.attentionCategories.map((c) => <CategoryRow key={c.category_id} name={c.name} value={c.average} tone="warning" />)}
            </PanelBody>
          </Panel>
          {stats.bestOfWeek.length > 0 && (
            <Panel>
              <PanelHeader title="Destaque do domingo" />
              <PanelBody className="flex flex-col gap-2">
                {stats.bestOfWeek.map((b) => (
                  <p key={b.member.id} className="flex items-center justify-between text-sm">
                    <span>{b.member.full_name}</span>
                    <span className="font-display text-xl font-bold text-gold tabular">{b.score}</span>
                  </p>
                ))}
              </PanelBody>
            </Panel>
          )}
        </div>
      </div>
      <p className="mt-4 text-[12.5px] text-mist">Domingo anterior: {formatDateBR(addDays(sunday, -7))}. Rascunhos e pendências não contam como zero nas médias.</p>
    </>
  );
}

function CategoryRow({ name, value, tone }: { name: string; value: number | null; tone: 'success' | 'warning' }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm"><span>{name}</span><span className="text-mist tabular">{formatPoints(value, 1)} / 40</span></div>
      <Progress value={value ?? 0} max={40} tone={tone} />
    </div>
  );
}

async function MyEvaluations() {
  const { supabase, profile } = await requireUser();
  const evaluations = profile.member_id ? await listEvaluations(supabase, { memberId: profile.member_id, status: 'finalized' }) : [];
  return (
    <>
      <PageHeader title="Minhas avaliações" description="Avaliações dominicais finalizadas pelos líderes, com os comentários de cada categoria." />
      <Panel>
        {evaluations.length === 0 ? (
          <EmptyState icon={<ClipboardCheck />} title="Nenhuma avaliação finalizada ainda" description="Assim que os líderes finalizarem sua avaliação de domingo, ela aparece aqui." />
        ) : (
          <ul className="divide-y divide-metal/50">
            {evaluations.map((e) => (
              <li key={e.id}>
                <Link href={`/avaliacoes/minhas/${e.id}`} className="flex items-center gap-4 px-5 py-4 hover:bg-metal/15">
                  <div className="w-36">
                    <p className="font-medium tabular">{formatDateBR(e.sunday_date)}</p>
                    <p className="text-[12px] text-mist">{e.version > 1 ? `Corrigida (versão ${e.version})` : 'Finalizada'}</p>
                  </div>
                  <Progress value={e.total_score} max={320} className="flex-1" />
                  <span className="w-24 text-right font-display text-2xl font-bold tabular">{e.total_score}<span className="text-xs font-normal text-mist">/320</span></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
