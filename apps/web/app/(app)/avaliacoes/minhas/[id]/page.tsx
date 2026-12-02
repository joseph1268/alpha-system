import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FilePenLine, History } from 'lucide-react';
import { CORRECTION_STATUS_LABELS, formatDateBR, formatDateTimeBR, formatLongDate, getEvaluation, getMember, listCategories, listScoreLevels, toPercent } from '@alphas/shared';
import { requireUser } from '@/lib/auth';
import { PageHeader } from '@/components/ui/page-header';
import { Panel, PanelBody, PanelHeader } from '@/components/ui/panel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { DiscardDraftButton } from './discard-draft';

export const metadata: Metadata = { title: 'Avaliação' };

export default async function EvaluationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, isLeader } = await requireUser();
  // RLS: membro só lê as próprias avaliações finalizadas.
  const ev = await getEvaluation(supabase, id).catch(() => null);
  if (!ev) notFound();
  const [member, categories, levels] = await Promise.all([getMember(supabase, ev.member_id), listCategories(supabase), listScoreLevels(supabase)]);
  const levelLabel = new Map(levels.map((l) => [l.points, l.label]));
  const itemByCat = new Map(ev.items.map((i) => [i.category_id, i]));

  let corrections: Array<{ id: string; reason: string; status: string; created_at: string; review_note: string | null }> = [];
  if (isLeader) {
    const { data } = await supabase.from('evaluation_corrections').select('id, reason, status, created_at, review_note').eq('evaluation_id', id).order('created_at', { ascending: false });
    corrections = data ?? [];
  }

  return (
    <>
      <PageHeader
        title={`Avaliação de ${formatDateBR(ev.sunday_date)}`}
        description={`${member?.full_name ?? ''} · ${formatLongDate(ev.sunday_date)}`}
        back={isLeader ? { href: `/avaliacoes?domingo=${ev.sunday_date}`, label: 'Avaliação semanal' } : { href: '/avaliacoes', label: 'Minhas avaliações' }}
        actions={isLeader && (ev.status === 'finalized' ? (
          <Button asChild variant="secondary"><Link href={`/avaliacoes/${id}/corrigir`}><FilePenLine />Solicitar correção</Link></Button>
        ) : (
          <>
            <Button asChild><Link href={`/avaliacoes/lancar/${ev.member_id}?domingo=${ev.sunday_date}`}>Continuar avaliação</Link></Button>
            <DiscardDraftButton id={id} sunday={ev.sunday_date} />
          </>
        ))}
      />

      <Panel className="mb-6">
        <PanelBody className="flex flex-wrap items-center gap-6">
          <div>
            <p className="text-[12.5px] text-mist">Pontuação total</p>
            <p className="font-display text-5xl font-bold leading-none tabular">{ev.total_score}<span className="ml-1 text-lg font-medium text-mist">/ 320</span></p>
          </div>
          <div className="min-w-[200px] flex-1">
            <Progress value={ev.total_score} max={320} />
            <p className="mt-1.5 text-[12.5px] text-mist">{toPercent(ev.total_score)}% de aproveitamento</p>
          </div>
          <div className="flex flex-col items-start gap-1 text-[12.5px] text-mist">
            <Badge tone={ev.status === 'finalized' ? 'success' : 'warning'}>{ev.status === 'finalized' ? 'Finalizada' : 'Rascunho'}</Badge>
            {ev.finalized_at && <span>Finalizada em {formatDateTimeBR(ev.finalized_at)}</span>}
            {ev.version > 1 && <span>Versão {ev.version} (corrigida)</span>}
          </div>
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader title="Pontuação e comentários por categoria" />
        <ul className="divide-y divide-metal/50">
          {categories.map((c) => {
            const item = itemByCat.get(c.id);
            const s = item?.score ?? null;
            return (
              <li key={c.id} className="grid gap-2 px-5 py-4 sm:grid-cols-[220px_1fr] sm:gap-6">
                <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-start">
                  <p className="font-medium">{c.name}</p>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-2xl font-bold tabular">{s ?? '—'}</span>
                    {s !== null && <Badge tone={s === 40 ? 'success' : s === 20 ? 'warning' : 'danger'}>{levelLabel.get(s)}</Badge>}
                  </div>
                </div>
                <p className="text-sm leading-relaxed text-ice/90">{item?.comment ?? <span className="text-mist">Sem comentário.</span>}</p>
              </li>
            );
          })}
        </ul>
      </Panel>

      {isLeader && corrections.length > 0 && (
        <Panel className="mt-6">
          <PanelHeader title="Histórico de correções" icon={<History />} />
          <ul className="divide-y divide-metal/50">
            {corrections.map((c) => (
              <li key={c.id} className="px-5 py-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={c.status === 'approved' ? 'success' : c.status === 'pending' ? 'warning' : 'neutral'}>{CORRECTION_STATUS_LABELS[c.status as keyof typeof CORRECTION_STATUS_LABELS]}</Badge>
                  <span className="text-mist">{formatDateTimeBR(c.created_at)}</span>
                </div>
                <p className="mt-1">{c.reason}</p>
                {c.review_note && <p className="mt-0.5 text-mist">Análise: {c.review_note}</p>}
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}
