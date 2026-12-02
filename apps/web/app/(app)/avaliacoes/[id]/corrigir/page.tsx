import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import type { Score } from '@alphas/types';
import { getEvaluation, getMember, listCategories, listScoreLevels } from '@alphas/shared';
import { requireLeader } from '@/lib/auth';
import { PageHeader } from '@/components/ui/page-header';
import { EvaluationForm } from '@/components/evaluation-form';

export const metadata: Metadata = { title: 'Corrigir avaliação' };

export default async function CorrectEvaluationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireLeader();
  const ev = await getEvaluation(supabase, id);
  if (!ev) notFound();
  if (ev.status !== 'finalized') redirect(`/avaliacoes/lancar/${ev.member_id}?domingo=${ev.sunday_date}`);
  const [member, categories, levels] = await Promise.all([getMember(supabase, ev.member_id), listCategories(supabase), listScoreLevels(supabase)]);
  const initial = Object.fromEntries(ev.items.map((i) => [i.category_id, { score: i.score as Score | null, comment: i.comment ?? '' }]));
  return (
    <>
      <PageHeader title="Corrigir avaliação" back={{ href: `/avaliacoes/minhas/${id}`, label: 'Avaliação' }} />
      <EvaluationForm memberId={ev.member_id} memberName={member?.full_name ?? ''} sunday={ev.sunday_date} categories={categories}
        scoreLevels={levels} initial={initial} mode="correct" evaluationId={id} />
    </>
  );
}
