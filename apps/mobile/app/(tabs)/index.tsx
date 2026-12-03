import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import {
  MAX_WEEKLY_SCORE, MOTIVATIONAL_MESSAGES, PERFORMANCE_LABELS, buildLeaderDashboard, buildMemberDashboard, currentSunday, formatDateBR,
  formatShortDate, formatTime, listCategories, listEvaluations, listEvents, listMembers, performanceLevel, recentSundays, todayInSaoPaulo,
} from '@alphas/shared';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { useData } from '@/lib/use-data';
import { colors } from '@/lib/theme';
import { Badge, Card, Empty, Loading, Notice, Screen, SectionTitle, Stat, StatStrip, T } from '@/components/ui';
import { CategoryBars, Columns } from '@/components/charts';

const fmt = (n: number | null | undefined) => (n == null ? '—' : n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }));

export default function Home() {
  const { isLeader } = useAuth();
  return isLeader ? <LeaderHome /> : <MemberHome />;
}

function UpcomingEvents({ events }: { events: Awaited<ReturnType<typeof listEvents>> }) {
  return (
    <>
      <SectionTitle title="Próximos compromissos" />
      {events.length === 0 ? <Card><T variant="muted">Nenhum evento agendado.</T></Card> : events.map((e) => (
        <Card key={e.id} accent={e.event_categories?.color ?? colors.brand} onPress={() => router.push(`/evento/${e.id}`)}>
          <T variant="label">{e.title}</T>
          <T variant="small">{formatShortDate(e.event_date)} · {formatTime(e.start_time)} · {e.location}</T>
        </Card>
      ))}
    </>
  );
}

function MemberHome() {
  const { profile } = useAuth();
  const memberId = profile?.member_id ?? '';
  const { data, error, loading, refreshing, reload } = useData(async () => {
    const [cats, evals, events] = await Promise.all([
      listCategories(supabase),
      listEvaluations(supabase, { memberId, status: 'finalized' }),
      listEvents(supabase, { start: todayInSaoPaulo(), status: 'scheduled', limit: 3 }),
    ]);
    return { cats, evals, events, stats: buildMemberDashboard(evals, cats) };
  }, [memberId]);

  if (loading) return <Screen scroll={false}><Loading /></Screen>;
  if (error || !data) return <Screen onRefresh={reload}><Notice tone="danger">{error ?? 'Erro.'}</Notice></Screen>;
  const s = data.stats;
  const level = s.averagePercent != null ? performanceLevel(s.averagePercent) : null;

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <View>
        <T variant="small">Bem-vindo de volta,</T>
        <T variant="display">{profile?.full_name}</T>
      </View>
      {s.count === 0 ? (
        <Card><Empty title="Nenhuma avaliação finalizada ainda" description="Suas pontuações e os comentários dos líderes aparecem aqui depois do primeiro domingo avaliado." /></Card>
      ) : (
        <>
          <T variant="heading" style={{ letterSpacing: 1 }}>MEU DESENVOLVIMENTO</T>
          <StatStrip>
            <Stat label="Última semana" value={`${s.latest?.total_score ?? '—'}`} hint={`de ${MAX_WEEKLY_SCORE} · ${fmt(s.latestPercent)}%`} />
            <Stat label="Média geral" value={fmt(s.average)} hint={level ? PERFORMANCE_LABELS[level] : undefined} />
            <Stat label="Acumulado" value={s.accumulated.toLocaleString('pt-BR')} hint={`${s.count} avaliações`} />
            <Stat label="Variação" value={s.previousDelta == null ? '—' : `${s.previousDelta > 0 ? '+' : ''}${fmt(s.previousDelta)}`} hint="vs. semana anterior"
              hintColor={s.previousDelta == null ? undefined : s.previousDelta >= 0 ? colors.success : colors.warning} />
          </StatStrip>
          {level && <Notice>{MOTIVATIONAL_MESSAGES[level]}</Notice>}
          <Card>
            <T variant="heading">Evolução semanal</T>
            <Columns max={MAX_WEEKLY_SCORE} data={s.weekly.slice(-8).map((p) => ({ label: formatDateBR(p.key).slice(0, 5), value: p.average }))} />
          </Card>
          <SectionTitle title="Onde posso melhorar?" />
          {s.improvement.length === 0 ? <Card><T variant="muted">Nota máxima em todas as categorias recentes. Continue assim!</T></Card> : s.improvement.map((a) => (
            <Card key={a.category_id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <T variant="label">{a.name}</T>
                <Badge tone="warning" label={`média ${fmt(a.average)} / 40`} />
              </View>
              {a.comments[0] && <T variant="muted">“{a.comments[0].comment}” — {formatDateBR(a.comments[0].sunday_date)}</T>}
            </Card>
          ))}
          <Card>
            <T variant="heading">Média por categoria</T>
            <CategoryBars data={s.categories.map((c) => ({ name: c.name, value: c.average }))} />
          </Card>
          {s.latest && (
            <Card onPress={() => router.push(`/avaliacao/${(s.latest as { id?: string }).id}`)}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View><T variant="label">Feedback dos líderes</T><T variant="small">Domingo {formatDateBR(s.latest.sunday_date)}</T></View>
                <ChevronRight color={colors.mist} size={18} />
              </View>
            </Card>
          )}
        </>
      )}
      <UpcomingEvents events={data.events} />
    </Screen>
  );
}

function LeaderHome() {
  const { data, error, loading, refreshing, reload } = useData(async () => {
    const sunday = currentSunday();
    const sundays = recentSundays(12);
    const [members, cats, evals, events] = await Promise.all([
      listMembers(supabase, {}),
      listCategories(supabase),
      listEvaluations(supabase, { start: sundays[sundays.length - 1] }),
      listEvents(supabase, { start: todayInSaoPaulo(), status: 'scheduled', limit: 3 }),
    ]);
    return { sunday, events, stats: buildLeaderDashboard({ sunday, members, evaluations: evals, categories: cats }) };
  });

  if (loading) return <Screen scroll={false}><Loading /></Screen>;
  if (error || !data) return <Screen onRefresh={reload}><Notice tone="danger">{error ?? 'Erro.'}</Notice></Screen>;
  const s = data.stats;
  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <View>
        <T variant="display">Painel da alcateia</T>
        <T variant="small">Domingo de referência: {formatDateBR(data.sunday)}</T>
      </View>
      <StatStrip>
        <Stat label="Integrantes ativos" value={String(s.activeMembers)} />
        <Stat label="Avaliados no domingo" value={`${s.evaluatedThisWeek}/${s.activeMembers}`} hint={s.draftsThisWeek ? `${s.draftsThisWeek} rascunho(s)` : undefined} />
        <Stat label="Média do domingo" value={fmt(s.weekAverage)} hint={s.weekDelta == null ? undefined : `${s.weekDelta >= 0 ? '+' : ''}${fmt(s.weekDelta)} vs. anterior`}
          hintColor={s.weekDelta == null ? undefined : s.weekDelta >= 0 ? colors.success : colors.warning} />
        <Stat label="Média geral" value={fmt(s.overallAverage)} hint={`${s.totalFinalized} avaliações`} />
      </StatStrip>

      <SectionTitle title={`Pendentes (${s.pendingMembers.length})`} />
      {s.pendingMembers.length === 0 ? <Card><T variant="muted">Todos avaliados neste domingo. 🐺</T></Card> : (
        <Card style={{ padding: 0, gap: 0 }}>
          {s.pendingMembers.map((m, i) => (
            <Pressable key={m.id} onPress={() => router.push(`/lancar/${m.id}?domingo=${data.sunday}`)} accessibilityRole="button"
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.metal }}>
              <T variant="label">{m.full_name}</T>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><T variant="small" style={{ color: colors.brandLight }}>Avaliar</T><ChevronRight color={colors.brandLight} size={16} /></View>
            </Pressable>
          ))}
        </Card>
      )}

      <Card>
        <T variant="heading">Evolução semanal da unidade</T>
        <Columns max={MAX_WEEKLY_SCORE} data={s.weekly.slice(-8).map((p) => ({ label: formatDateBR(p.key).slice(0, 5), value: p.average }))} />
      </Card>
      {s.attentionCategories.length > 0 && (
        <Card>
          <T variant="heading">Pontos de atenção (domingo)</T>
          <CategoryBars data={s.attentionCategories.map((c) => ({ name: c.name, value: c.average }))} />
        </Card>
      )}
      <UpcomingEvents events={data.events} />
    </Screen>
  );
}
