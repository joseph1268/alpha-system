/**
 * Regras de pontuação das avaliações semanais (fonte única para web e mobile).
 * O banco aplica as mesmas regras em save_evaluation (defesa no servidor).
 */
import {
  MAX_SCORE_PER_CATEGORY,
  MAX_WEEKLY_SCORE,
  MIN_COMMENT_LENGTH,
  SCORE_OPTIONS,
} from './constants';

export type ScoreValue = (typeof SCORE_OPTIONS)[number];

export interface ScorableItem {
  category_id: string;
  score: number | null | undefined;
  comment?: string | null;
}

export interface CategoryRef {
  id: string;
  key?: string;
  name: string;
  position?: number;
}

export function isValidScore(value: unknown): value is ScoreValue {
  return typeof value === 'number' && (SCORE_OPTIONS as readonly number[]).includes(value);
}

/** Soma das notas preenchidas (itens sem nota não somam). */
export function calculateTotal(items: ReadonlyArray<Pick<ScorableItem, 'score'>>): number {
  return items.reduce((sum, i) => sum + (isValidScore(i.score) ? i.score : 0), 0);
}

export function toPercent(value: number, max: number = MAX_WEEKLY_SCORE): number {
  if (max <= 0) return 0;
  return Math.round((value / max) * 1000) / 10;
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function average(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return round1(values.reduce((a, b) => a + b, 0) / values.length);
}

export interface MissingItem {
  category_id: string;
  name: string;
  missingScore: boolean;
  missingComment: boolean;
}

export interface FinalizeValidation {
  ok: boolean;
  missing: MissingItem[];
  total: number;
}

/**
 * Valida se uma avaliação pode ser finalizada: todas as categorias com nota
 * válida (0, 20, 40) e comentário com ao menos MIN_COMMENT_LENGTH caracteres.
 */
export function validateForFinalize(
  items: ReadonlyArray<ScorableItem>,
  categories: ReadonlyArray<CategoryRef>,
): FinalizeValidation {
  const byCategory = new Map(items.map((i) => [i.category_id, i]));
  const missing: MissingItem[] = [];
  for (const c of categories) {
    const item = byCategory.get(c.id);
    const missingScore = !item || !isValidScore(item.score);
    const missingComment = !item || (item.comment ?? '').trim().length < MIN_COMMENT_LENGTH;
    if (missingScore || missingComment) {
      missing.push({ category_id: c.id, name: c.name, missingScore, missingComment });
    }
  }
  return { ok: missing.length === 0, missing, total: calculateTotal(items) };
}

export type PerformanceLevel = 'excelente' | 'muito_bom' | 'bom' | 'em_desenvolvimento';

export function performanceLevel(percent: number): PerformanceLevel {
  if (percent >= 90) return 'excelente';
  if (percent >= 75) return 'muito_bom';
  if (percent >= 50) return 'bom';
  return 'em_desenvolvimento';
}

export const PERFORMANCE_LABELS: Record<PerformanceLevel, string> = {
  excelente: 'Excelente',
  muito_bom: 'Muito bom',
  bom: 'Bom',
  em_desenvolvimento: 'Em desenvolvimento',
};

/** Mensagens motivadoras (nunca constrangedoras), por faixa de desempenho. */
export const MOTIVATIONAL_MESSAGES: Record<PerformanceLevel, string> = {
  excelente: 'Desempenho de verdadeiro Alpha! Continue liderando pelo exemplo.',
  muito_bom: 'Muito bem! Você está entre os que fortalecem a alcateia.',
  bom: 'Bom caminho! Pequenos ajustes vão levar você ainda mais longe.',
  em_desenvolvimento: 'Toda jornada começa com um passo. A alcateia caminha com você!',
};

export interface EvaluationLike {
  id?: string;
  sunday_date: string;
  total_score: number;
  items: ReadonlyArray<ScorableItem>;
}

export interface CategoryAverage {
  category_id: string;
  name: string;
  key?: string;
  average: number | null;
  count: number;
  percent: number | null;
}

/** Média por categoria a partir de uma lista de avaliações (finalizadas). */
export function categoryAverages(
  evaluations: ReadonlyArray<EvaluationLike>,
  categories: ReadonlyArray<CategoryRef>,
): CategoryAverage[] {
  return [...categories]
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .map((c) => {
      const values = evaluations
        .map((e) => e.items.find((i) => i.category_id === c.id)?.score)
        .filter(isValidScore);
      const avg = average(values);
      return {
        category_id: c.id,
        name: c.name,
        key: c.key,
        average: avg,
        count: values.length,
        percent: avg === null ? null : toPercent(avg, MAX_SCORE_PER_CATEGORY),
      };
    });
}

export interface ImprovementArea {
  category_id: string;
  name: string;
  average: number;
  latestScore: number | null;
  comments: Array<{ sunday_date: string; score: number | null; comment: string }>;
}

/**
 * "ONDE POSSO MELHORAR?" — categorias com menor média nas últimas
 * `lookback` avaliações, que ainda não estão no máximo, com os comentários
 * correspondentes dos líderes (mais recentes primeiro).
 */
export function improvementAreas(
  evaluations: ReadonlyArray<EvaluationLike>,
  categories: ReadonlyArray<CategoryRef>,
  options: { lookback?: number; limit?: number } = {},
): ImprovementArea[] {
  const lookback = options.lookback ?? 4;
  const limit = options.limit ?? 3;
  const recent = [...evaluations]
    .sort((a, b) => b.sunday_date.localeCompare(a.sunday_date))
    .slice(0, lookback);
  if (recent.length === 0) return [];

  const areas: ImprovementArea[] = [];
  for (const c of categories) {
    const entries = recent
      .map((e) => ({ e, item: e.items.find((i) => i.category_id === c.id) }))
      .filter((x) => x.item && isValidScore(x.item.score));
    if (entries.length === 0) continue;
    const avg = average(entries.map((x) => x.item!.score as number))!;
    if (avg >= MAX_SCORE_PER_CATEGORY) continue;
    areas.push({
      category_id: c.id,
      name: c.name,
      average: avg,
      latestScore: (entries[0]?.item?.score as number | undefined) ?? null,
      comments: entries
        .filter((x) => (x.item!.comment ?? '').trim().length > 0)
        .map((x) => ({
          sunday_date: x.e.sunday_date,
          score: (x.item!.score as number) ?? null,
          comment: x.item!.comment!.trim(),
        })),
    });
  }
  return areas
    .sort((a, b) => a.average - b.average || a.name.localeCompare(b.name))
    .slice(0, limit);
}

/** Categorias em destaque (média máxima ou mais alta). */
export function strengths(
  evaluations: ReadonlyArray<EvaluationLike>,
  categories: ReadonlyArray<CategoryRef>,
  limit = 3,
): CategoryAverage[] {
  return categoryAverages(evaluations, categories)
    .filter((c) => c.average !== null)
    .sort((a, b) => (b.average ?? 0) - (a.average ?? 0))
    .slice(0, limit);
}

/** Variação entre dois valores (null quando não há base de comparação). */
export function delta(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null) return null;
  return round1(current - previous);
}
