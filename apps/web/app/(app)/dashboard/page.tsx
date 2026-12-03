import type { Metadata } from 'next';
import Link from 'next/link';
import { Award, CalendarClock, ClipboardPlus, Crown, Megaphone, MapPin, Target, Trophy, Users } from 'lucide-react';
import {
  ALL_TIME_START, addDays, buildLeaderDashboard, currentSunday, formatDateBR, formatShortDate, formatTime, getRanking,
  getUnitCategoryAverages, getUnitWeeklySummary, listAnnouncements, listCategories, listEvaluations, listEvents, listMemberAchievements,
  listMembers, monthKeyLabel, todayInSaoPaulo,
} from '@alphas/shared';
import { requireUser, type SessionContext } from '@/lib/auth';
import { memberPhotoUrls } from '@/lib/photos';
import { parsePeriod, type PeriodSearch } from '@/lib/period';
import { PageHeader } from '@/components/ui/page-header';
import { Panel, PanelBody, PanelHeader } from '@/components/ui/panel';
import { Stat, StatStrip } from '@/components/ui/stat-strip';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { EmptyState, InfoNote } from '@/components/ui/states';
import { CategoryBars, ColumnChart, EvolutionChart } from '@/components/charts';
import { PeriodFilter } from '@/components/period-filter';
import { RankingTable } from '@/components/ranking-table';
import { MemberDevelopment } from '@/components/member-development';
import { formatPoints, formatSigned } from '@/lib/utils';
import { unit } from '@/lib/unit';

export const metadata: Metadata = { title: 'Dashboard' };

type SP = PeriodSearch & { acesso?: string };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const session = await requireUser();
  return (
    <>
      {sp.acesso === 'negado' && <InfoNote className="mb-4">Essa área é exclusiva dos líderes da unidade.</InfoNote>}
      {session.isLeader ? <LeaderDashboard session={session} sp={sp} /> : <MemberDashboard session={session} />}
    </>
  );
}

async function upcoming(session: SessionContext, limit: number) {
  return listEvents(session.supabase, { start: todayInSaoPaulo(), status: 'scheduled', limit });
}

function EventLine({ e }: { e: Awaited<ReturnType<typeof upcoming>>[number] }) {
  return (
    <Link href={`/agenda/${e.id}`} className="flex gap-3 rounded-[var(--radius-control)] p-2 hover:bg-metal/20">
      <div className="w-12 shrink-0 rounded border border-metal/70 py-1 text-center">
        <p className="font-display text-xl font-bold leading-none tabular">{e.event_date.slice(8, 10)}</p>
        <p className="text-[10.5px] text-mist">{formatShortDate(e.event_date).slice(3)}</p>
      </div>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{e.title}</p>
        <p className="flex items-center gap-1 truncate text-[12px] text-mist">
          {formatTime(e.start_time)}–{formatTime(e.end_time)} <MapPin className="size-3" aria-hidden /> {e.location}
        </p>
      </div>
    </Link>
  );
}

async function LeaderDashboard({ session, sp }: { session: SessionContext; sp: SP }) {
  const { supabase } = session;
  const sunday = currentSunday();
  const { param, period } = parsePeriod(sp, 'semana');
  const [members, categories, evaluations, events, ranking, catAvg] = await Promise.all([
    listMembers(supabase, { status: 'all' }),
    listCategories(supabase),
    listEvaluations(supabase),
    upcoming(session, 6),
    getRanking(supabase, period),
    getUnitCategoryAverages(supabase, period.start, period.end),
  ]);
  const stats = buildLeaderDashboard({ sunday, members, evaluations, categories });
  const photos = await memberPhotoUrls(supabase, [...members.map((m) => m.photo_path), ...ranking.map((r) => r.photo_path)]);
  const nextMeeting = events.find((e) => ['reuniao_unidade', 'reuniao_clube'].includes(e.event_categories?.key ?? ''));
  const nextEvent = events[0];
  const weekly = stats.weekly.slice(-12);

  return (
    <>
      <PageHeader
        title={unit.copy.dashboardTitle}
        description={`Domingo de referência: ${formatDateBR(sunday)}. Dados atualizados a partir das avaliações finalizadas.`}
        actions={
          <>
            <Button asChild><Link href={`/avaliacoes?domingo=${sunday}`}><ClipboardPlus />Lançar avaliações{stats.pendingThisWeek > 0 && <Badge className="bg-white/20 text-white">{stats.pendingThisWeek}</Badge>}</Link></Button>
            <Button asChild variant="secondary"><Link href="/agenda/novo"><CalendarClock />Novo evento</Link></Button>
          </>
        }
      />

      <StatStrip>
        <Stat label="Integrantes ativos" value={stats.activeMembers} hint={`${members.length - stats.activeMembers} inativo(s)`} />
        <Stat label="Avaliações do domingo" value={stats.evaluatedThisWeek} unit={`/ ${stats.activeMembers}`} hint={`${stats.totalFinalized} realizadas no total`} />
        <Stat label="Pendentes" value={stats.pendingThisWeek} tone={stats.pendingThisWeek ? 'down' : 'up'} hint={stats.pendingThisWeek ? 'Aguardando avaliação' : 'Domingo concluído'} />
        <Stat label="Média do domingo" value={formatPoints(stats.weekAverage, 1)} unit="/ 320"
          hint={stats.weekDelta !== null ? `${formatSigned(stats.weekDelta)} vs. semana anterior` : 'Sem comparação disponível'}
          tone={stats.weekDelta === null ? 'neutral' : stats.weekDelta >= 0 ? 'up' : 'down'} />
      </StatStrip>
      <StatStrip className="mt-3">
        <Stat label="Média geral da unidade" value={formatPoints(stats.overallAverage, 1)} hint="Todas as avaliações finalizadas" />
        <Stat label="Pontuação acumulada" value={formatPoints(stats.accumulatedPoints)} hint="Soma de todo o histórico" />
        <Stat label="Melhor desempenho da semana" value={stats.bestOfWeek[0] ? stats.bestOfWeek[0].score : '—'}
          hint={stats.bestOfWeek.length ? stats.bestOfWeek.map((b) => b.member.full_name.split(' ')[0]).join(', ') : 'Sem avaliações finalizadas'} />
        <Stat label="Próxima reunião" value={nextMeeting ? formatShortDate(nextMeeting.event_date) : '—'}
          hint={nextMeeting ? `${formatTime(nextMeeting.start_time)} · ${nextMeeting.location}` : 'Nenhuma reunião agendada'} />
      </StatStrip>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Panel>
          <PanelHeader title="Evolução semanal da unidade" description="Média das avaliações finalizadas nos últimos 12 domingos com avaliação." />
          <PanelBody>
            {weekly.length ? <EvolutionChart data={weekly.map((w) => ({ label: formatShortDate(w.key), value: w.average }))} valueName="Média da unidade" />
              : <p className="py-10 text-center text-sm text-mist">Sem avaliações finalizadas.</p>}
          </PanelBody>
        </Panel>
        <Panel>
          <PanelHeader title="Agenda" icon={<CalendarClock />} action={<Link href="/agenda" className="text-sm text-brand-light hover:underline">Ver agenda</Link>}
            description={nextEvent ? `Próximo compromisso: ${nextEvent.title}` : undefined} />
          <PanelBody className="flex flex-col gap-1 p-3">
            {events.length === 0 ? <EmptyState title="Nenhum evento agendado" action={<Button asChild size="sm"><Link href="/agenda/novo">Criar evento</Link></Button>} className="py-6" />
              : events.map((e) => <EventLine key={e.id} e={e} />)}
          </PanelBody>
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel>
          <PanelHeader title="Evolução mensal" description="Média das avaliações finalizadas por mês." />
          <PanelBody>
            {stats.monthly.length ? <ColumnChart data={stats.monthly.slice(-8).map((m) => ({ label: monthKeyLabel(m.key), value: m.average }))} />
              : <p className="py-10 text-center text-sm text-mist">Sem dados.</p>}
          </PanelBody>
        </Panel>
        <Panel>
          <PanelHeader title="Desempenho dos integrantes" icon={<Users />} description="Média geral de cada integrante ativo (máximo 320)." />
          <PanelBody>
            {stats.memberTotals.some((m) => m.count) ? (
              <CategoryBars max={320} labelWidth={150} data={stats.memberTotals.filter((m) => m.count).slice(0, 15).map((m) => ({ name: m.member.full_name.split(' ').slice(0, 2).join(' '), value: m.average }))} />
            ) : <p className="py-10 text-center text-sm text-mist">Sem avaliações finalizadas.</p>}
          </PanelBody>
        </Panel>
      </div>

      <div className="mt-6">
        <PeriodFilter param={param} start={period.start} end={period.end} />
      </div>
      <div className="mt-4 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Panel>
          <PanelHeader title="Ranking" icon={<Trophy />} description={period.label} action={<Link href="/ranking" className="text-sm text-brand-light hover:underline">Ranking completo</Link>} />
          {ranking.length ? <RankingTable rows={ranking.slice(0, 10)} photos={photos} linkProfiles compact />
            : <EmptyState title="Sem avaliações finalizadas no período" className="py-8" />}
        </Panel>
        <Panel>
          <PanelHeader title="Comparação entre categorias" description={period.label} />
          <PanelBody><CategoryBars data={catAvg.map((c) => ({ name: c.category_name, value: c.average_score }))} /></PanelBody>
        </Panel>
      </div>
    </>
  );
}

async function MemberDashboard({ session }: { session: SessionContext }) {
  const { supabase, profile } = session;
  if (!profile.member_id) {
    return <EmptyState title="Conta sem integrante vinculado" description="Procure um líder para vincular seu cadastro." />;
  }
  const today = todayInSaoPaulo();
  const [categories, evaluations, ranking, unitWeekly, events, achievements, announcements, missions] = await Promise.all([
    listCategories(supabase),
    listEvaluations(supabase, { memberId: profile.member_id, status: 'finalized' }),
    getRanking(supabase, { start: ALL_TIME_START, end: today }).catch(() => []),
    getUnitWeeklySummary(supabase, addDays(today, -400), today).catch(() => []),
    upcoming(session, 4),
    listMemberAchievements(supabase, profile.member_id),
    listAnnouncements(supabase, 2),
    supabase.from('mission_assignments').select('status, missions(id, title, due_date, status)').eq('member_id', profile.member_id).eq('status', 'pending'),
  ]);
  const me = ranking.find((r) => r.is_self);
  const { data: member } = await supabase.from('members').select('full_name, photo_path').eq('id', profile.member_id).maybeSingle();
  const photos = await memberPhotoUrls(supabase, [member?.photo_path]);
  const activeMissions = (missions.data ?? []).map((m) => m.missions as { id: string; title: string; due_date: string; status: string } | null).filter((m) => m && m.status === 'active');

  return (
    <>
      <div className="mb-6 flex items-center gap-4">
        <Avatar name={member?.full_name ?? profile.full_name} src={member?.photo_path ? photos[member.photo_path] : null} size="lg" ring="ring-2 ring-brand/60" />
        <div>
          <p className="text-sm text-mist">Bem-vindo de volta,</p>
          <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">{member?.full_name ?? profile.full_name}</h1>
        </div>
      </div>
      <div className="grid gap-6 2xl:grid-cols-[1fr_340px]">
        <MemberDevelopment evaluations={evaluations} categories={categories} rankingPosition={me?.position ?? null} isOwnView
          unitWeekly={Object.fromEntries(unitWeekly.map((w) => [w.sunday_date, w.average_score]))} />
        <div className="flex flex-col gap-6">
          <Panel>
            <PanelHeader title="Próximos compromissos" icon={<CalendarClock />} action={<Link href="/agenda" className="text-sm text-brand-light hover:underline">Agenda</Link>} />
            <PanelBody className="flex flex-col gap-1 p-3">
              {events.length ? events.map((e) => <EventLine key={e.id} e={e} />) : <p className="p-2 text-sm text-mist">Nenhum evento agendado.</p>}
            </PanelBody>
          </Panel>
          <Panel>
            <PanelHeader title="Minhas missões" icon={<Target />} action={<Link href="/missoes" className="text-sm text-brand-light hover:underline">Ver todas</Link>} />
            <PanelBody className="flex flex-col gap-2">
              {activeMissions.length ? activeMissions.map((m) => (
                <Link key={m!.id} href={`/missoes/${m!.id}`} className="flex items-center justify-between gap-2 text-sm hover:text-brand-light">
                  <span className="truncate">{m!.title}</span><span className="shrink-0 text-[12px] text-mist">até {formatShortDate(m!.due_date)}</span>
                </Link>
              )) : <p className="text-sm text-mist">Nenhuma missão em andamento.</p>}
            </PanelBody>
          </Panel>
          <Panel>
            <PanelHeader title="Conquistas" icon={<Award />} action={<Link href="/conquistas" className="text-sm text-brand-light hover:underline">Ver todas</Link>} />
            <PanelBody>
              {achievements.length ? (
                <p className="text-sm"><Crown className="mr-1 inline size-4 text-gold" aria-hidden />{achievements.length} conquista(s). Última: <strong>{(achievements[0]!.achievements as { name: string } | null)?.name}</strong></p>
              ) : <p className="text-sm text-mist">Suas conquistas aparecerão aqui.</p>}
            </PanelBody>
          </Panel>
          <Panel>
            <PanelHeader title="Mural" icon={<Megaphone />} action={<Link href="/mural" className="text-sm text-brand-light hover:underline">Ver mural</Link>} />
            <PanelBody className="flex flex-col gap-3">
              {announcements.length ? announcements.map((a) => (
                <div key={a.id}><p className="text-sm font-medium">{a.title}</p><p className="line-clamp-2 text-[13px] text-mist">{a.body}</p></div>
              )) : <p className="text-sm text-mist">Nenhum comunicado.</p>}
            </PanelBody>
          </Panel>
        </div>
      </div>
    </>
  );
}
