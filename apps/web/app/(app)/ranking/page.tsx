import type { Metadata } from 'next';
import { Info, Trophy } from 'lucide-react';
import type { RankingRow } from '@alphas/types';
import { RANKING_VISIBILITY_LABELS, getRanking, getSettings } from '@alphas/shared';
import { requireUser } from '@/lib/auth';
import { memberPhotoUrls } from '@/lib/photos';
import { parsePeriod, type PeriodSearch } from '@/lib/period';
import { PageHeader } from '@/components/ui/page-header';
import { Panel, PanelBody, PanelHeader } from '@/components/ui/panel';
import { Avatar } from '@/components/ui/avatar';
import { EmptyState } from '@/components/ui/states';
import { PeriodFilter } from '@/components/period-filter';
import { Evolution, RankingTable } from '@/components/ranking-table';
import { cn, formatPoints } from '@/lib/utils';
import { unit } from '@/lib/unit';

export const metadata: Metadata = { title: 'Ranking' };

export default async function RankingPage({ searchParams }: { searchParams: Promise<PeriodSearch> }) {
  const sp = await searchParams;
  const { supabase, isLeader } = await requireUser();
  const { param, period } = parsePeriod(sp, 'semana');
  const onlyComplete = sp.completos === '1';
  const [rows, settings] = await Promise.all([getRanking(supabase, period, onlyComplete), getSettings(supabase)]);
  const photos = await memberPhotoUrls(supabase, rows.map((r) => r.photo_path));
  const podium = rows.filter((r) => r.position <= 3);

  return (
    <>
      <PageHeader title={`Ranking ${unit.unitName}`} description={`${period.label}. Competição saudável: cada um contra a sua melhor versão.`} />
      <div className="mb-6">
        <PeriodFilter param={param} start={period.start} end={period.end} showComplete onlyComplete={onlyComplete} />
      </div>

      {rows.length === 0 ? (
        <Panel>
          <EmptyState icon={<Trophy />} title="Sem avaliações finalizadas no período"
            description={onlyComplete ? 'Nenhum integrante foi avaliado em todos os domingos do período. Desmarque o filtro para ver todos.' : 'O ranking é calculado automaticamente assim que as avaliações forem finalizadas.'} />
        </Panel>
      ) : (
        <>
          {podium.length > 0 && <Podium rows={podium} photos={photos} />}
          <Panel className="mt-6">
            <PanelHeader title="Classificação" description={!isLeader && settings.member_ranking_visibility !== 'full' ? RANKING_VISIBILITY_LABELS[settings.member_ranking_visibility] : undefined} />
            <RankingTable rows={rows} photos={photos} linkProfiles={isLeader} />
          </Panel>
        </>
      )}

      <Panel className="mt-6">
        <PanelHeader title="Como o ranking é calculado" icon={<Info />} />
        <PanelBody>
          <ul className="grid list-disc gap-1.5 pl-5 text-sm text-ice/85 md:grid-cols-2 md:gap-x-10">
            <li>Considera somente avaliações <strong>finalizadas</strong> no período.</li>
            <li>Rascunhos e domingos sem avaliação <strong>não contam como zero</strong>.</li>
            <li>A classificação é pela <strong>média semanal</strong> (pontos ÷ avaliações), máximo de 320.</li>
            <li>Desempate: maior pontuação acumulada e, depois, mais avaliações.</li>
            <li>Evolução: média do período comparada ao período anterior de mesma duração.</li>
            <li>O filtro de concluídas mostra apenas quem foi avaliado em todos os domingos com reunião.</li>
            <li>Somente integrantes ativos participam. Nenhum dado pessoal é exibido.</li>
          </ul>
        </PanelBody>
      </Panel>
    </>
  );
}

function Podium({ rows, photos }: { rows: RankingRow[]; photos: Record<string, string> }) {
  const style = {
    1: { order: 'sm:order-2', h: 'sm:pt-0', ring: 'ring-gold', text: 'text-gold', label: 'Ouro', bar: 'from-gold/25' },
    2: { order: 'sm:order-1', h: 'sm:pt-8', ring: 'ring-silver', text: 'text-silver', label: 'Prata', bar: 'from-silver/20' },
    3: { order: 'sm:order-3', h: 'sm:pt-12', ring: 'ring-bronze', text: 'text-bronze', label: 'Bronze', bar: 'from-bronze/20' },
  } as const;
  return (
    <div className="grid gap-4 sm:grid-cols-3 sm:items-end">
      {rows.map((r) => {
        const s = style[r.position as 1 | 2 | 3];
        return (
          <div key={r.member_id} className={cn(s.order, s.h)}>
            <div className={cn('flex flex-col items-center rounded-[var(--radius-panel)] border border-metal/70 bg-gradient-to-b to-graphite px-4 pb-5 pt-6 text-center', s.bar)}>
              <span className={cn('font-display text-sm font-semibold tracking-wide', s.text)}>{r.position}º lugar · {s.label}</span>
              <Avatar name={r.full_name} src={r.photo_path ? photos[r.photo_path] : null} size="lg" ring={cn('ring-[3px] mt-3', s.ring)} />
              <p className="mt-3 font-display text-xl font-semibold leading-tight">{r.full_name}</p>
              <p className="mt-1 font-display text-4xl font-bold tabular">{formatPoints(r.average, 1)}</p>
              <p className="text-[12px] text-mist">média · {formatPoints(r.total_points)} pts em {r.evaluations_count} avaliação(ões)</p>
              <div className="mt-2"><Evolution value={r.evolution} /></div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
