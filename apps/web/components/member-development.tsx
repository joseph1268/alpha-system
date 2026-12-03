import Link from 'next/link';
import { ClipboardList, Lightbulb, MessageSquareQuote, Sparkles } from 'lucide-react';
import type { EvaluationCategory, EvaluationWithItems } from '@alphas/types';
import {
  MAX_WEEKLY_SCORE, PERFORMANCE_LABELS, buildMemberDashboard, formatDateBR, formatShortDate,
  monthKeyLabel, performanceLevel,
} from '@alphas/shared';
import { Panel, PanelBody, PanelHeader } from '@/components/ui/panel';
import { Stat, StatStrip } from '@/components/ui/stat-strip';
import { EmptyState } from '@/components/ui/states';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { CategoryBars, ColumnChart, EvolutionChart } from '@/components/charts';
import { formatPoints, formatSigned } from '@/lib/utils';
import { unit } from '@/lib/unit';

function scoreTone(score: number | null): 'success' | 'warning' | 'danger' | 'neutral' {
  if (score === 40) return 'success';
  if (score === 20) return 'warning';
  if (score === 0) return 'danger';
  return 'neutral';
}

/**
 * Desenvolvimento individual: indicadores, evolução semanal/mensal,
 * desempenho por categoria, "Meu desenvolvimento" e "Onde posso melhorar?".
 * Recebe somente avaliações FINALIZADAS.
 */
export function MemberDevelopment({
  evaluations,
  categories,
  rankingPosition,
  isOwnView,
  unitWeekly,
}: {
  evaluations: EvaluationWithItems[];
  categories: EvaluationCategory[];
  rankingPosition?: number | null;
  isOwnView: boolean;
  /** Média semanal da unidade (agregado) para referência no gráfico. */
  unitWeekly?: Record<string, number>;
}) {
  const stats = buildMemberDashboard(evaluations, categories);
  const level = stats.averagePercent !== null ? performanceLevel(stats.averagePercent) : null;
  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const latest = stats.latest as EvaluationWithItems | null;

  if (stats.count === 0) {
    return (
      <Panel>
        <EmptyState
          icon={<ClipboardList />}
          title="Nenhuma avaliação finalizada ainda"
          description={isOwnView ? 'Suas pontuações e comentários dos líderes aparecerão aqui após o primeiro domingo avaliado.' : 'As avaliações finalizadas deste integrante aparecerão aqui.'}
        />
      </Panel>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <StatStrip>
        <Stat
          label="Pontuação da semana"
          value={formatPoints(latest?.total_score)}
          unit={`/ ${MAX_WEEKLY_SCORE}`}
          hint={stats.previousDelta !== null ? `${formatSigned(stats.previousDelta)} em relação à anterior` : latest ? `Domingo ${formatShortDate(latest.sunday_date)}` : undefined}
          tone={stats.previousDelta === null ? 'neutral' : stats.previousDelta >= 0 ? 'up' : 'down'}
        />
        <Stat label="Média geral" value={formatPoints(stats.average, 1)} hint={`${stats.count} avaliação(ões) finalizada(s)`} />
        <Stat label="Aproveitamento" value={formatPoints(stats.averagePercent, 1)} unit="%" hint={level ? PERFORMANCE_LABELS[level] : undefined} />
        <Stat label="Posição no ranking geral" value={rankingPosition ? `${rankingPosition}º` : '—'} hint={`Acumulado: ${formatPoints(stats.accumulated)} pts`} />
      </StatStrip>

      {isOwnView && level && (
        <p className="flex items-center gap-2 rounded-[var(--radius-panel)] border border-brand/30 bg-brand/10 px-4 py-3 text-sm">
          <Sparkles className="size-4 shrink-0 text-brand-light" aria-hidden />
          {unit.copy.motivational[level]}
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Panel>
          <PanelHeader title="Evolução semanal" description="Pontuação por domingo (máximo 320)." />
          <PanelBody>
            <EvolutionChart
              data={stats.weekly.map((w) => ({ label: formatShortDate(w.key), value: w.average, reference: unitWeekly?.[w.key] ?? null }))}
              valueName={isOwnView ? 'Minha pontuação' : 'Pontuação'}
              referenceName={unitWeekly ? 'Média da unidade' : undefined}
            />
          </PanelBody>
        </Panel>
        <Panel>
          <PanelHeader title="Evolução mensal" description="Média das avaliações de cada mês." />
          <PanelBody>
            <ColumnChart data={stats.monthly.map((m) => ({ label: monthKeyLabel(m.key), value: m.average }))} />
          </PanelBody>
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel>
          <PanelHeader title="Desempenho por categoria" description="Média de cada categoria (0 a 40)." />
          <PanelBody>
            <CategoryBars data={stats.categories.map((c) => ({ name: c.name, value: c.average }))} />
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader title="Onde posso melhorar?" icon={<Lightbulb />}
            description="Categorias com menor média nas últimas 4 avaliações, com as orientações dos líderes." />
          <PanelBody className="flex flex-col gap-4">
            {stats.improvement.length === 0 ? (
              <p className="text-sm text-mist">Nota máxima em todas as categorias recentes. Continue assim!</p>
            ) : (
              stats.improvement.map((a) => (
                <div key={a.category_id}>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <p className="font-medium">{a.name}</p>
                    <span className="text-[12.5px] text-mist tabular">média {formatPoints(a.average, 1)} de 40</span>
                  </div>
                  <Progress value={a.average} max={40} tone="warning" />
                  {a.comments.slice(0, 2).map((c) => (
                    <blockquote key={c.sunday_date} className="mt-2 border-l-2 border-metal pl-3 text-sm text-ice/85">
                      “{c.comment}”
                      <footer className="mt-0.5 text-[12px] text-mist">{formatDateBR(c.sunday_date)} · {c.score} pts</footer>
                    </blockquote>
                  ))}
                </div>
              ))
            )}
          </PanelBody>
        </Panel>
      </div>

      {latest && (
        <Panel>
          <PanelHeader
            title={isOwnView ? 'Meu desenvolvimento' : 'Feedback dos líderes'}
            icon={<MessageSquareQuote />}
            description={`Comentários da avaliação de ${formatDateBR(latest.sunday_date)}.`}
            action={<Link href={`/avaliacoes/minhas/${latest.id}`} className="text-sm text-brand-light hover:underline">Ver avaliação</Link>}
          />
          <ul className="divide-y divide-metal/50">
            {[...latest.items]
              .sort((a, b) => (categories.find((c) => c.id === a.category_id)?.position ?? 0) - (categories.find((c) => c.id === b.category_id)?.position ?? 0))
              .map((i) => (
                <li key={i.id} className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-start sm:gap-4">
                  <div className="flex w-48 shrink-0 items-center justify-between gap-2 sm:justify-start">
                    <span className="text-sm font-medium">{catName.get(i.category_id)}</span>
                    <Badge tone={scoreTone(i.score)} className="tabular">{i.score ?? '—'} pts</Badge>
                  </div>
                  <p className="text-sm text-ice/85">{i.comment ?? '—'}</p>
                </li>
              ))}
          </ul>
        </Panel>
      )}

      <Panel>
        <PanelHeader title="Histórico de avaliações" />
        <ul className="divide-y divide-metal/50">
          {[...evaluations].sort((a, b) => b.sunday_date.localeCompare(a.sunday_date)).map((e) => (
            <li key={e.id}>
              <Link href={`/avaliacoes/minhas/${e.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-metal/15">
                <span className="w-24 text-sm tabular">{formatDateBR(e.sunday_date)}</span>
                <Progress value={e.total_score} max={MAX_WEEKLY_SCORE} className="flex-1" />
                <span className="w-20 text-right font-display text-lg font-semibold tabular">{e.total_score}<span className="text-xs font-normal text-mist">/320</span></span>
              </Link>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
