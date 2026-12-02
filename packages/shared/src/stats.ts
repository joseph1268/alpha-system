/**
 * Agregações para os dashboards (calculadas a partir de dados reais do banco).
 * Avaliações pendentes/rascunhos NUNCA são contabilizadas como zero.
 */
import { MAX_WEEKLY_SCORE } from './constants';
import { addDays, monthKey, type ISODate } from './dates';
import {
  average,
  categoryAverages,
  delta,
  improvementAreas,
  round1,
  strengths,
  toPercent,
  type CategoryAverage,
  type CategoryRef,
  type EvaluationLike,
  type ImprovementArea,
} from './scoring';

export interface StatsEvaluation extends EvaluationLike {
  id: string;
  member_id: string;
  status: 'draft' | 'finalized';
}

export interface StatsMember {
  id: string;
  full_name: string;
  photo_path?: string | null;
  status: 'active' | 'inactive';
}

export interface SeriesPoint {
  key: string;
  average: number | null;
  count: number;
  total: number;
}

/** Série semanal: média das avaliações finalizadas por domingo. */
export function weeklySeries(evaluations: ReadonlyArray<StatsEvaluation | EvaluationLike & { status?: string }>): SeriesPoint[] {
  const map = new Map<string, number[]>();
  for (const e of evaluations) {
    if ('status' in e && e.status !== 'finalized') continue;
    const arr = map.get(e.sunday_date) ?? [];
    arr.push(e.total_score);
    map.set(e.sunday_date, arr);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, values]) => ({
      key,
      average: average(values),
      count: values.length,
      total: values.reduce((a, b) => a + b, 0),
    }));
}

/** Série mensal: média das avaliações finalizadas por mês (YYYY-MM). */
export function monthlySeries(evaluations: ReadonlyArray<StatsEvaluation | EvaluationLike & { status?: string }>): SeriesPoint[] {
  const map = new Map<string, number[]>();
  for (const e of evaluations) {
    if ('status' in e && e.status !== 'finalized') continue;
    const k = monthKey(e.sunday_date);
    const arr = map.get(k) ?? [];
    arr.push(e.total_score);
    map.set(k, arr);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, values]) => ({
      key,
      average: average(values),
      count: values.length,
      total: values.reduce((a, b) => a + b, 0),
    }));
}

export interface LeaderDashboardStats {
  sunday: ISODate;
  activeMembers: number;
  evaluatedThisWeek: number;
  draftsThisWeek: number;
  pendingThisWeek: number;
  pendingMembers: StatsMember[];
  weekAverage: number | null;
  previousWeekAverage: number | null;
  weekDelta: number | null;
  weekTotal: number;
  overallAverage: number | null;
  accumulatedPoints: number;
  totalFinalized: number;
  bestOfWeek: Array<{ member: StatsMember; score: number }>;
  categoryWeek: CategoryAverage[];
  bestCategories: CategoryAverage[];
  attentionCategories: CategoryAverage[];
  weekly: SeriesPoint[];
  monthly: SeriesPoint[];
  memberTotals: Array<{ member: StatsMember; total: number; count: number; average: number | null }>;
}

export function buildLeaderDashboard(input: {
  sunday: ISODate;
  members: ReadonlyArray<StatsMember>;
  evaluations: ReadonlyArray<StatsEvaluation>;
  categories: ReadonlyArray<CategoryRef>;
}): LeaderDashboardStats {
  const { sunday, members, evaluations, categories } = input;
  const active = members.filter((m) => m.status === 'active');
  const finalized = evaluations.filter((e) => e.status === 'finalized');
  const thisWeek = evaluations.filter((e) => e.sunday_date === sunday);
  const weekFinal = thisWeek.filter((e) => e.status === 'finalized');
  const previousSunday = addDays(sunday, -7);
  const prevFinal = finalized.filter((e) => e.sunday_date === previousSunday);

  const finalizedIds = new Set(weekFinal.map((e) => e.member_id));
  const pendingMembers = active.filter((m) => !finalizedIds.has(m.id));

  const weekAverage = average(weekFinal.map((e) => e.total_score));
  const previousWeekAverage = average(prevFinal.map((e) => e.total_score));

  const memberById = new Map(members.map((m) => [m.id, m]));
  const maxWeek = weekFinal.reduce((m, e) => Math.max(m, e.total_score), -1);
  const bestOfWeek =
    maxWeek > 0
      ? weekFinal
          .filter((e) => e.total_score === maxWeek)
          .map((e) => ({ member: memberById.get(e.member_id)!, score: e.total_score }))
          .filter((x) => x.member)
      : [];

  const categoryWeek = categoryAverages(weekFinal, categories);
  const withData = categoryWeek.filter((c) => c.average !== null);
  const bestCategories = [...withData].sort((a, b) => (b.average ?? 0) - (a.average ?? 0)).slice(0, 3);
  const attentionCategories = [...withData]
    .filter((c) => (c.average ?? 40) < 40)
    .sort((a, b) => (a.average ?? 0) - (b.average ?? 0))
    .slice(0, 3);

  const totals = new Map<string, number[]>();
  for (const e of finalized) {
    const arr = totals.get(e.member_id) ?? [];
    arr.push(e.total_score);
    totals.set(e.member_id, arr);
  }
  const memberTotals = active
    .map((m) => {
      const v = totals.get(m.id) ?? [];
      return { member: m, total: v.reduce((a, b) => a + b, 0), count: v.length, average: average(v) };
    })
    .sort((a, b) => (b.average ?? -1) - (a.average ?? -1));

  return {
    sunday,
    activeMembers: active.length,
    evaluatedThisWeek: weekFinal.length,
    draftsThisWeek: thisWeek.filter((e) => e.status === 'draft').length,
    pendingThisWeek: pendingMembers.length,
    pendingMembers,
    weekAverage,
    previousWeekAverage,
    weekDelta: delta(weekAverage, previousWeekAverage),
    weekTotal: weekFinal.reduce((a, e) => a + e.total_score, 0),
    overallAverage: average(finalized.map((e) => e.total_score)),
    accumulatedPoints: finalized.reduce((a, e) => a + e.total_score, 0),
    totalFinalized: finalized.length,
    bestOfWeek,
    categoryWeek,
    bestCategories,
    attentionCategories,
    weekly: weeklySeries(finalized),
    monthly: monthlySeries(finalized),
    memberTotals,
  };
}

export interface MemberDashboardStats {
  latest: EvaluationLike | null;
  latestPercent: number | null;
  average: number | null;
  averagePercent: number | null;
  accumulated: number;
  count: number;
  previousDelta: number | null;
  weekly: SeriesPoint[];
  monthly: SeriesPoint[];
  categories: CategoryAverage[];
  improvement: ImprovementArea[];
  strengths: CategoryAverage[];
}

/** Painel individual: recebe apenas avaliações FINALIZADAS do integrante. */
export function buildMemberDashboard(
  evaluations: ReadonlyArray<EvaluationLike>,
  categories: ReadonlyArray<CategoryRef>,
): MemberDashboardStats {
  const sorted = [...evaluations].sort((a, b) => b.sunday_date.localeCompare(a.sunday_date));
  const latest = sorted[0] ?? null;
  const previous = sorted[1] ?? null;
  const avg = average(sorted.map((e) => e.total_score));
  return {
    latest,
    latestPercent: latest ? toPercent(latest.total_score) : null,
    average: avg,
    averagePercent: avg === null ? null : toPercent(avg, MAX_WEEKLY_SCORE),
    accumulated: sorted.reduce((a, e) => a + e.total_score, 0),
    count: sorted.length,
    previousDelta: latest && previous ? round1(latest.total_score - previous.total_score) : null,
    weekly: weeklySeries(sorted),
    monthly: monthlySeries(sorted),
    categories: categoryAverages(sorted, categories),
    improvement: improvementAreas(sorted, categories),
    strengths: strengths(sorted, categories),
  };
}
