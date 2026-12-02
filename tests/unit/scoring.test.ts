import { describe, expect, it } from 'vitest';
import {
  MAX_WEEKLY_SCORE, buildLeaderDashboard, buildMemberDashboard, calculateTotal, categoryAverages,
  improvementAreas, isValidScore, performanceLevel, toPercent, validateForFinalize, weeklySeries,
} from '@alphas/shared';

const cats = Array.from({ length: 8 }, (_, i) => ({ id: `c${i + 1}`, name: `Categoria ${i + 1}`, position: i + 1 }));
const full = (score: 0 | 20 | 40, comment = 'Comentário construtivo') =>
  cats.map((c) => ({ category_id: c.id, score, comment }));

describe('pontuação', () => {
  it('aceita apenas 0, 20 e 40', () => {
    expect([0, 20, 40].every(isValidScore)).toBe(true);
    expect([10, 30, 50, -20, null, '40'].some(isValidScore)).toBe(false);
  });

  it('pontuação máxima semanal é 320', () => {
    expect(MAX_WEEKLY_SCORE).toBe(320);
    expect(calculateTotal(full(40))).toBe(320);
    expect(calculateTotal(full(20))).toBe(160);
  });

  it('itens sem nota não somam (rascunho)', () => {
    expect(calculateTotal([{ score: 40 }, { score: null }, { score: 20 }])).toBe(60);
  });

  it('exige nota e comentário em todas as categorias para finalizar', () => {
    expect(validateForFinalize(full(40), cats).ok).toBe(true);

    const items = full(40);
    items[2] = { ...items[2]!, comment: '  ' };
    items[5] = { ...items[5]!, score: null as unknown as 40 };
    const result = validateForFinalize(items.slice(0, 7), cats);
    expect(result.ok).toBe(false);
    expect(result.missing.map((m) => m.category_id)).toEqual(['c3', 'c6', 'c8']);
    expect(result.missing[0]).toMatchObject({ missingComment: true, missingScore: false });
    expect(result.missing[1]).toMatchObject({ missingScore: true });
  });

  it('comentário muito curto não é aceito', () => {
    expect(validateForFinalize(full(40, 'ok'), cats).ok).toBe(false);
  });

  it('percentual e faixas de desempenho', () => {
    expect(toPercent(240)).toBe(75);
    expect(performanceLevel(95)).toBe('excelente');
    expect(performanceLevel(75)).toBe('muito_bom');
    expect(performanceLevel(50)).toBe('bom');
    expect(performanceLevel(10)).toBe('em_desenvolvimento');
  });
});

describe('desenvolvimento individual', () => {
  const evals = [
    { sunday_date: '2026-11-15', total_score: 280, items: full(40).map((i, k) => (k === 1 ? { ...i, score: 0 as const, comment: 'Sem uniforme' } : i)) },
    { sunday_date: '2026-11-22', total_score: 300, items: full(40).map((i, k) => (k === 1 ? { ...i, score: 20 as const, comment: 'Uniforme incompleto' } : k === 4 ? { ...i, score: 20 as const, comment: 'Leitura atrasada' } : i)) },
  ];

  it('identifica onde melhorar, com comentários dos líderes', () => {
    const areas = improvementAreas(evals, cats);
    expect(areas.map((a) => a.category_id)).toEqual(['c2', 'c5']);
    expect(areas[0]!.average).toBe(10);
    expect(areas[0]!.comments[0]!.comment).toBe('Uniforme incompleto');
  });

  it('não sugere melhoria em categorias com nota máxima', () => {
    expect(improvementAreas([{ sunday_date: '2026-11-01', total_score: 320, items: full(40) }], cats)).toEqual([]);
  });

  it('calcula médias por categoria', () => {
    const avg = categoryAverages(evals, cats);
    expect(avg.find((c) => c.category_id === 'c2')!.average).toBe(10);
    expect(avg.find((c) => c.category_id === 'c1')!.percent).toBe(100);
  });

  it('painel do membro', () => {
    const d = buildMemberDashboard(evals, cats);
    expect(d.latest!.sunday_date).toBe('2026-11-22');
    expect(d.average).toBe(290);
    expect(d.previousDelta).toBe(20);
    expect(d.accumulated).toBe(580);
  });
});

describe('dashboard dos líderes', () => {
  const members = [
    { id: 'm1', full_name: 'A', status: 'active' as const },
    { id: 'm2', full_name: 'B', status: 'active' as const },
    { id: 'm3', full_name: 'C', status: 'active' as const },
    { id: 'm4', full_name: 'D', status: 'inactive' as const },
  ];
  const ev = (id: string, member: string, sunday: string, score: number, status: 'draft' | 'finalized' = 'finalized') => ({
    id, member_id: member, sunday_date: sunday, total_score: score, status, items: [],
  });
  const evaluations = [
    ev('1', 'm1', '2026-11-29', 300),
    ev('2', 'm2', '2026-11-29', 200, 'draft'),
    ev('3', 'm1', '2026-11-22', 200),
    ev('4', 'm2', '2026-11-22', 240),
  ];

  it('não conta pendências nem rascunhos como zero', () => {
    const s = buildLeaderDashboard({ sunday: '2026-11-29', members, evaluations, categories: cats });
    expect(s.activeMembers).toBe(3);
    expect(s.evaluatedThisWeek).toBe(1);
    expect(s.draftsThisWeek).toBe(1);
    expect(s.pendingThisWeek).toBe(2);
    expect(s.weekAverage).toBe(300); // apenas a finalizada
    expect(s.previousWeekAverage).toBe(220);
    expect(s.weekDelta).toBe(80);
    expect(s.bestOfWeek.map((b) => b.member.id)).toEqual(['m1']);
    expect(s.accumulatedPoints).toBe(740);
  });

  it('série semanal ignora rascunhos', () => {
    expect(weeklySeries(evaluations)).toEqual([
      { key: '2026-11-22', average: 220, count: 2, total: 440 },
      { key: '2026-11-29', average: 300, count: 1, total: 300 },
    ]);
  });
});
