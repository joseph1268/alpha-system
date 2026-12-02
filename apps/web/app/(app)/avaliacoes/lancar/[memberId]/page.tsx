import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { UserX } from 'lucide-react';
import { currentSunday, findEvaluation, getMember, isSunday, listCategories, listScoreLevels, todayInSaoPaulo } from '@alphas/shared';
import { requireLeader } from '@/lib/auth';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/states';
import { EvaluationForm } from '@/components/evaluation-form';
import type { Score } from '@alphas/types';

export const metadata: Metadata = { title: 'Lançar avaliação' };

export default async function LaunchEvaluationPage({ params, searchParams }: { params: Promise<{ memberId: string }>; searchParams: Promise<{ domingo?: string }> }) {
  const [{ memberId }, { domingo }] = await Promise.all([params, searchParams]);
  const { supabase } = await requireLeader();
  const sunday = domingo && isSunday(domingo) && domingo <= todayInSaoPaulo() ? domingo : currentSunday();
  const member = await getMember(supabase, memberId).catch(() => null);
  if (!member) notFound();

  const existing = await findEvaluation(supabase, memberId, sunday);
  if (existing?.status === 'finalized') redirect(`/avaliacoes/minhas/${existing.id}`);

  const back = { href: `/avaliacoes?domingo=${sunday}`, label: 'Avaliação semanal' };
  if (member.status !== 'active') {
    return (
      <>
        <PageHeader title={member.full_name} back={back} />
        <EmptyState icon={<UserX />} title="Integrante inativo" description="Integrantes inativos não recebem novas avaliações. Reative o cadastro para avaliar." />
      </>
    );
  }

  const [categories, levels] = await Promise.all([listCategories(supabase), listScoreLevels(supabase)]);
  const initial = Object.fromEntries((existing?.items ?? []).map((i) => [i.category_id, { score: i.score as Score | null, comment: i.comment ?? '' }]));

  return (
    <>
      <PageHeader title={existing ? 'Continuar avaliação' : 'Nova avaliação'} back={back} />
      <EvaluationForm
        key={`${memberId}-${sunday}`}
        memberId={memberId}
        memberName={member.full_name}
        sunday={sunday}
        categories={categories}
        scoreLevels={levels}
        initial={initial}
        mode="evaluate"
      />
    </>
  );
}
