import type { Metadata } from 'next';
import Link from 'next/link';
import { FileClock } from 'lucide-react';
import { CORRECTION_STATUS_LABELS, formatDateBR, formatDateTimeBR, getSettings, listCorrections } from '@alphas/shared';
import { requireLeader } from '@/lib/auth';
import { PageHeader } from '@/components/ui/page-header';
import { Panel } from '@/components/ui/panel';
import { Badge } from '@/components/ui/badge';
import { EmptyState, InfoNote } from '@/components/ui/states';
import { ReviewButtons } from './review-buttons';

export const metadata: Metadata = { title: 'Correções de avaliações' };

export default async function CorrectionsPage() {
  const { supabase, userId } = await requireLeader();
  const [corrections, settings] = await Promise.all([listCorrections(supabase), getSettings(supabase)]);

  return (
    <>
      <PageHeader
        title="Correções de avaliações"
        description="Avaliações finalizadas só mudam por este fluxo: cada correção tem motivo, autorização e registro de auditoria."
        back={{ href: '/avaliacoes', label: 'Avaliação semanal' }}
      />
      <InfoNote className="mb-6">
        {settings.correction_requires_second_leader
          ? 'Configuração atual: a correção precisa ser aprovada por um líder diferente de quem a solicitou.'
          : 'Configuração atual: o líder solicitante autoriza a própria correção (registrada na auditoria). Altere em Configurações.'}
      </InfoNote>
      <Panel>
        {corrections.length === 0 ? (
          <EmptyState icon={<FileClock />} title="Nenhuma correção registrada" description="Para corrigir, abra uma avaliação finalizada e use “Solicitar correção”." />
        ) : (
          <ul className="divide-y divide-metal/50">
            {corrections.map((c) => {
              const ev = c.evaluations as { sunday_date: string; total_score: number; member_id: string; members: { full_name: string } | null } | null;
              return (
                <li key={c.id} className="flex flex-wrap items-start gap-4 px-5 py-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/avaliacoes/minhas/${c.evaluation_id}`} className="font-medium hover:text-brand-light">
                        {ev?.members?.full_name ?? 'Integrante'} · {ev ? formatDateBR(ev.sunday_date) : ''}
                      </Link>
                      <Badge tone={c.status === 'approved' ? 'success' : c.status === 'pending' ? 'warning' : 'neutral'}>{CORRECTION_STATUS_LABELS[c.status]}</Badge>
                    </div>
                    <p className="mt-1 text-sm">{c.reason}</p>
                    <p className="mt-0.5 text-[12px] text-mist">Solicitada em {formatDateTimeBR(c.created_at)}{c.review_note ? ` · ${c.review_note}` : ''}</p>
                  </div>
                  {c.status === 'pending' && <ReviewButtons id={c.id} ownRequest={c.requested_by === userId} />}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </>
  );
}
