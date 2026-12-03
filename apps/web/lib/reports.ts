import 'server-only';
import {
  ASSIGNMENT_STATUS_LABELS, EVALUATION_STATUS_LABELS, MAX_WEEKLY_SCORE, average, categoryAverages, formatDateBR, formatDateTimeBR,
  getRanking, getUnitWeeklySummary, listCategories, listEvaluations, listEvents, listMemberAchievements, listMembers, round1,
  sundaysBetween, toPercent, type AlphasClient, type Period,
} from '@alphas/shared';
import type { Member } from '@alphas/types';
import type { Cell, ReportColumn, ReportData, ReportType } from './report-types';
import { REPORT_TYPES } from './report-types';
import { unit } from '@/lib/unit';

const fmt = (n: number | null | undefined, digits = 1) =>
  n == null ? '—' : n.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: digits });
const pct = (n: number | null | undefined) => (n == null ? '—' : `${fmt(n)}%`);

interface Ctx {
  supabase: AlphasClient;
  period: Period;
  memberIds: string[];
  members: Member[];
}

/**
 * Monta o relatório no servidor com a sessão do líder (RLS aplicada).
 * Nunca inclui dados pessoais sensíveis (telefone, endereço, responsáveis).
 */
export async function buildReport(type: ReportType, ctx: Ctx): Promise<ReportData> {
  const def = REPORT_TYPES.find((r) => r.key === type)!;
  const selected = ctx.memberIds.length ? ctx.members.filter((m) => ctx.memberIds.includes(m.id)) : ctx.members.filter((m) => m.status === 'active');
  const scopeLabel = ctx.memberIds.length
    ? ctx.memberIds.length === 1 ? selected[0]?.full_name ?? '1 integrante' : `${ctx.memberIds.length} integrantes selecionados`
    : 'Todos os integrantes ativos';
  const base = {
    type,
    title: def.label,
    periodLabel: ctx.period.label,
    scopeLabel,
    generatedAt: formatDateTimeBR(new Date().toISOString()),
    notes: [] as string[],
    summary: [] as ReportData['summary'],
    emptyMessage: 'Nenhum dado encontrado para os filtros selecionados.',
  };
  const ids = selected.map((m) => m.id);
  const nameOf = new Map(ctx.members.map((m) => [m.id, m.full_name]));
  const { supabase, period } = ctx;

  switch (type) {
    case 'avaliacao-semanal': {
      const [cats, evals] = await Promise.all([listCategories(supabase), listEvaluations(supabase, { start: period.start, end: period.end, memberIds: ids })]);
      const byMember = new Map(evals.map((e) => [e.member_id, e]));
      const columns: ReportColumn[] = [
        { key: 'name', label: 'Integrante' },
        ...cats.map((c) => ({ key: c.id, label: c.name, align: 'center' as const })),
        { key: 'total', label: 'Total', align: 'right' },
        { key: 'status', label: 'Situação' },
      ];
      const rows = selected.map((m) => {
        const e = byMember.get(m.id);
        const row: Record<string, Cell> = { name: m.full_name, total: e?.status === 'finalized' ? e.total_score : null, status: e ? EVALUATION_STATUS_LABELS[e.status] : 'Pendente' };
        for (const c of cats) row[c.id] = e?.items.find((i) => i.category_id === c.id)?.score ?? null;
        return row;
      });
      const finals = evals.filter((e) => e.status === 'finalized' && ids.includes(e.member_id));
      return {
        ...base, columns, rows,
        summary: [
          { label: 'Avaliados', value: `${finals.length} de ${selected.length}` },
          { label: 'Média do domingo', value: finals.length ? `${fmt(average(finals.map((e) => e.total_score)))} / ${MAX_WEEKLY_SCORE}` : '—' },
          { label: 'Maior pontuação', value: finals.length ? String(Math.max(...finals.map((e) => e.total_score))) : '—' },
        ],
        notes: ['Avaliações pendentes ou em rascunho não contam como zero e não entram na média.'],
      };
    }

    case 'avaliacao-mensal': {
      const [cats, evals] = await Promise.all([
        listCategories(supabase),
        listEvaluations(supabase, { start: period.start, end: period.end, memberIds: ids, status: 'finalized' }),
      ]);
      const sundays = sundaysBetween(period.start, period.end).length;
      const rows = selected.map((m) => {
        const mine = evals.filter((e) => e.member_id === m.id);
        const avg = average(mine.map((e) => e.total_score));
        const catAvg = categoryAverages(mine, cats).filter((c) => c.average != null);
        const best = [...catAvg].sort((a, b) => b.average! - a.average!)[0];
        const worst = [...catAvg].sort((a, b) => a.average! - b.average!)[0];
        return {
          name: m.full_name,
          count: `${mine.length}/${sundays}`,
          total: mine.reduce((s, e) => s + e.total_score, 0),
          avg: avg == null ? null : fmt(avg),
          pct: avg == null ? null : pct(toPercent(avg)),
          // Empate entre todas as categorias: não há destaque nem ponto fraco a apontar.
          best: best && worst && best.average! > worst.average! ? best.name : null,
          worst: best && worst && worst.average! < best.average! ? worst.name : null,
        };
      });
      const avgAll = average(evals.map((e) => e.total_score));
      return {
        ...base,
        columns: [
          { key: 'name', label: 'Integrante' },
          { key: 'count', label: 'Avaliações', align: 'center' },
          { key: 'total', label: 'Pontos', align: 'right' },
          { key: 'avg', label: 'Média', align: 'right' },
          { key: 'pct', label: 'Aproveitamento', align: 'right' },
          { key: 'best', label: 'Ponto forte' },
          { key: 'worst', label: 'A melhorar' },
        ],
        rows,
        summary: [
          { label: 'Domingos no mês', value: String(sundays) },
          { label: 'Avaliações finalizadas', value: String(evals.length) },
          { label: 'Média da unidade', value: avgAll == null ? '—' : `${fmt(avgAll)} (${pct(toPercent(avgAll))})` },
        ],
        notes: ['Média = soma das avaliações finalizadas ÷ número de avaliações finalizadas.'],
      };
    }

    case 'historico-individual': {
      if (ctx.memberIds.length !== 1) {
        return { ...base, columns: [], rows: [], emptyMessage: 'Selecione exatamente um integrante para gerar o histórico individual.' };
      }
      const [cats, evals] = await Promise.all([
        listCategories(supabase),
        listEvaluations(supabase, { start: period.start, end: period.end, memberId: ctx.memberIds[0], status: 'finalized' }),
      ]);
      const sorted = [...evals].sort((a, b) => a.sunday_date.localeCompare(b.sunday_date));
      const rows = sorted.map((e) => {
        const row: Record<string, Cell> = { date: formatDateBR(e.sunday_date), total: e.total_score, pct: pct(toPercent(e.total_score)) };
        for (const c of cats) row[c.id] = e.items.find((i) => i.category_id === c.id)?.score ?? null;
        return row;
      });
      const avg = average(sorted.map((e) => e.total_score));
      const catAvg = categoryAverages(sorted, cats);
      return {
        ...base,
        columns: [
          { key: 'date', label: 'Domingo' },
          ...cats.map((c) => ({ key: c.id, label: c.name, align: 'center' as const })),
          { key: 'total', label: 'Total', align: 'right' },
          { key: 'pct', label: '%', align: 'right' },
        ],
        rows,
        summary: [
          { label: 'Avaliações', value: String(sorted.length) },
          { label: 'Média', value: avg == null ? '—' : `${fmt(avg)} / ${MAX_WEEKLY_SCORE}` },
          { label: 'Melhor semana', value: sorted.length ? String(Math.max(...sorted.map((e) => e.total_score))) : '—' },
          ...catAvg.filter((c) => c.average != null).map((c) => ({ label: `Média ${c.name}`, value: `${fmt(c.average)} / 40` })),
        ],
      };
    }

    case 'ranking': {
      const ranking = (await getRanking(supabase, period, false)).filter((r) => !ctx.memberIds.length || ctx.memberIds.includes(r.member_id));
      return {
        ...base,
        columns: [
          { key: 'pos', label: 'Posição', align: 'center' },
          { key: 'name', label: 'Integrante' },
          { key: 'class', label: 'Classe' },
          { key: 'total', label: 'Pontos', align: 'right' },
          { key: 'count', label: 'Avaliações', align: 'center' },
          { key: 'avg', label: 'Média', align: 'right' },
          { key: 'pct', label: 'Aproveitamento', align: 'right' },
          { key: 'evo', label: 'Evolução', align: 'right' },
        ],
        rows: ranking.map((r) => ({
          pos: `${r.position}º`, name: r.full_name, class: r.current_class, total: r.total_points, count: r.evaluations_count,
          avg: fmt(r.average), pct: pct(r.percent), evo: r.evolution == null ? '—' : `${r.evolution > 0 ? '+' : ''}${fmt(r.evolution)}`,
        })),
        notes: [
          'Classificação pela média das avaliações finalizadas no período. Empate: maior total de pontos e depois ordem alfabética.',
          'Domingos sem avaliação finalizada não contam como zero.',
          'Evolução: diferença da média em relação ao período anterior de mesma duração.',
        ],
      };
    }

    case 'evolucao-unidade': {
      const weekly = await getUnitWeeklySummary(supabase, period.start, period.end);
      const rows = weekly.map((w, i) => {
        const prev = weekly[i - 1];
        return {
          date: formatDateBR(w.sunday_date), count: w.evaluated_count, total: w.total_points, avg: fmt(w.average_score),
          pct: pct(toPercent(w.average_score)), delta: prev ? `${w.average_score - prev.average_score >= 0 ? '+' : ''}${fmt(round1(w.average_score - prev.average_score))}` : '—',
        };
      });
      const avgs = weekly.map((w) => w.average_score);
      return {
        ...base,
        scopeLabel: `Unidade ${unit.unitName} (integrantes avaliados)`,
        columns: [
          { key: 'date', label: 'Domingo' },
          { key: 'count', label: 'Avaliados', align: 'center' },
          { key: 'total', label: 'Pontos', align: 'right' },
          { key: 'avg', label: 'Média', align: 'right' },
          { key: 'pct', label: 'Aproveitamento', align: 'right' },
          { key: 'delta', label: 'Variação', align: 'right' },
        ],
        rows,
        summary: [
          { label: 'Domingos avaliados', value: String(weekly.length) },
          { label: 'Média do período', value: avgs.length ? fmt(average(avgs)) : '—' },
          { label: 'Melhor domingo', value: weekly.length ? (() => { const b = [...weekly].sort((a, b) => b.average_score - a.average_score)[0]!; return `${formatDateBR(b.sunday_date)} (${fmt(b.average_score)})`; })() : '—' },
        ],
      };
    }

    case 'desempenho-categoria': {
      const [cats, evals] = await Promise.all([
        listCategories(supabase),
        listEvaluations(supabase, { start: period.start, end: period.end, memberIds: ids, status: 'finalized' }),
      ]);
      const avgs = categoryAverages(evals, cats);
      const counts = (cid: string, score: number) => evals.filter((e) => e.items.find((i) => i.category_id === cid)?.score === score).length;
      return {
        ...base,
        columns: [
          { key: 'cat', label: 'Categoria' },
          { key: 'avg', label: 'Média (0–40)', align: 'right' },
          { key: 'pct', label: 'Aproveitamento', align: 'right' },
          { key: 'c40', label: 'Cumpriu (40)', align: 'center' },
          { key: 'c20', label: 'Parcial (20)', align: 'center' },
          { key: 'c0', label: 'Não cumpriu (0)', align: 'center' },
        ],
        rows: avgs.map((a) => ({
          cat: a.name, avg: fmt(a.average), pct: a.average == null ? '—' : pct(toPercent(a.average, 40)),
          c40: counts(a.category_id, 40), c20: counts(a.category_id, 20), c0: counts(a.category_id, 0),
        })),
        summary: [{ label: 'Avaliações consideradas', value: String(evals.length) }],
      };
    }

    case 'participacao': {
      const events = (await listEvents(supabase, { start: period.start, end: period.end, status: ['scheduled', 'completed'] }));
      const eventIds = events.map((e) => e.id);
      const [att, assignments] = await Promise.all([
        eventIds.length
          ? supabase.from('event_attendance').select('event_id, member_id, present').in('event_id', eventIds)
          : Promise.resolve({ data: [] as Array<{ event_id: string; member_id: string; present: boolean }>, error: null }),
        supabase.from('mission_assignments').select('member_id, status, missions!inner(due_date)').gte('missions.due_date', period.start).lte('missions.due_date', period.end),
      ]);
      if (att.error) throw att.error;
      if (assignments.error) throw assignments.error;
      const recorded = new Set((att.data ?? []).map((a) => a.event_id));
      const rows = selected.map((m) => {
        const mine = (att.data ?? []).filter((a) => a.member_id === m.id);
        const present = mine.filter((a) => a.present).length;
        const mm = (assignments.data ?? []).filter((a) => a.member_id === m.id);
        return {
          name: m.full_name,
          events: mine.length,
          present,
          absent: mine.length - present,
          rate: mine.length ? pct(round1((present / mine.length) * 100)) : '—',
          missions: mm.length ? `${mm.filter((a) => a.status === 'completed').length}/${mm.length}` : '—',
        };
      });
      return {
        ...base,
        columns: [
          { key: 'name', label: 'Integrante' },
          { key: 'events', label: 'Eventos c/ chamada', align: 'center' },
          { key: 'present', label: 'Presenças', align: 'center' },
          { key: 'absent', label: 'Faltas', align: 'center' },
          { key: 'rate', label: 'Frequência', align: 'right' },
          { key: 'missions', label: `Missões (${ASSIGNMENT_STATUS_LABELS.completed.toLowerCase()}s)`, align: 'center' },
        ],
        rows,
        summary: [
          { label: 'Eventos no período', value: String(events.length) },
          { label: 'Eventos com presença registrada', value: String(recorded.size) },
        ],
        notes: ['A frequência considera apenas eventos em que a presença foi registrada pelos líderes.', 'Missões contadas pelo prazo final dentro do período.'],
      };
    }

    case 'conquistas': {
      const all = await listMemberAchievements(supabase);
      const rows = all
        .filter((a) => {
          const d = a.reference_date ?? a.awarded_at.slice(0, 10);
          return d >= period.start && d <= period.end && (!ctx.memberIds.length || ctx.memberIds.includes(a.member_id));
        })
        .map((a) => ({
          date: formatDateBR(a.reference_date ?? a.awarded_at.slice(0, 10)),
          name: a.members?.full_name ?? nameOf.get(a.member_id) ?? '—',
          ach: a.achievements?.name ?? '—',
          origin: a.is_automatic ? 'Automática' : 'Manual',
          note: a.note ?? '',
        }));
      return {
        ...base,
        columns: [
          { key: 'date', label: 'Data' },
          { key: 'name', label: 'Integrante' },
          { key: 'ach', label: 'Conquista' },
          { key: 'origin', label: 'Origem' },
          { key: 'note', label: 'Observação' },
        ],
        rows,
        summary: [{ label: 'Conquistas concedidas', value: String(rows.length) }],
      };
    }
  }
}

export async function loadReportMembers(supabase: AlphasClient) {
  return listMembers(supabase, {});
}
