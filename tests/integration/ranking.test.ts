/** Ranking semanal, mensal e geral; critérios justos e visibilidade. */
import { beforeAll, describe, expect, it } from 'vitest';
import { ALL_TIME_START, addDays, currentSunday, monthRange, todayInSaoPaulo } from '@alphas/shared';
import { admin, categories, createLeader, createMember, fullItems, resetDatabase, type Client } from './helpers';

let leader: Client;
let cats: Awaited<ReturnType<typeof categories>>;
const S = (n: number) => addDays(currentSunday(), -7 * n); // S(1)=domingo passado

let alpha: Awaited<ReturnType<typeof createMember>>;
let beta: Awaited<ReturnType<typeof createMember>>;
let gamma: Awaited<ReturnType<typeof createMember>>;
let delta: Awaited<ReturnType<typeof createMember>>;

async function evaluate(memberId: string, sunday: string, score: (i: number) => 0 | 20 | 40, finalize = true) {
  const { error } = await leader.rpc('save_evaluation', { p_member_id: memberId, p_sunday: sunday, p_items: fullItems(cats, score), p_finalize: finalize });
  if (error) throw error;
}

beforeAll(async () => {
  await resetDatabase();
  leader = (await createLeader()).client;
  cats = await categories();
  alpha = await createMember('Alpha', { withAccount: true });
  beta = await createMember('Beta', { withAccount: true });
  gamma = await createMember('Gama', { withAccount: true });
  delta = await createMember('Delta');

  // S(2): alpha 240, beta 320, gamma 160
  await evaluate(alpha.member.id, S(2), (i) => (i < 4 ? 40 : 20));
  await evaluate(beta.member.id, S(2), () => 40);
  await evaluate(gamma.member.id, S(2), () => 20);
  // S(1): alpha 320, beta pendente (rascunho), gamma 200; delta só rascunho
  await evaluate(alpha.member.id, S(1), () => 40);
  await evaluate(beta.member.id, S(1), () => 0, false);
  await evaluate(gamma.member.id, S(1), (i) => (i < 2 ? 40 : 20));
  await evaluate(delta.member.id, S(1), () => 40, false);
});

describe('ranking semanal', () => {
  it('ordena pelas avaliações finalizadas do domingo; rascunhos não aparecem', async () => {
    const { data } = await leader.rpc('get_ranking', { p_start: S(1), p_end: S(1) });
    expect(data!.map((r) => [r.full_name, r.position, r.total_points])).toEqual([
      ['Alpha', 1, 320],
      ['Gama', 2, 200],
    ]);
  });
});

describe('ranking geral / por período', () => {
  it('pendências não contam como zero: classificação pela média', async () => {
    const { data } = await leader.rpc('get_ranking', { p_start: ALL_TIME_START, p_end: todayInSaoPaulo() });
    const rows = data!.map((r) => ({ n: r.full_name, pos: r.position, avg: Number(r.average), cnt: r.evaluations_count }));
    // Beta: 1 avaliação (320) => média 320; Alpha: (240+320)/2 = 280; Gama: 180
    expect(rows).toEqual([
      { n: 'Beta', pos: 1, avg: 320, cnt: 1 },
      { n: 'Alpha', pos: 2, avg: 280, cnt: 2 },
      { n: 'Gama', pos: 3, avg: 180, cnt: 2 },
    ]);
  });

  it('filtro "somente avaliações concluídas" exclui quem tem domingos pendentes', async () => {
    const { data } = await leader.rpc('get_ranking', { p_start: ALL_TIME_START, p_end: todayInSaoPaulo(), p_only_complete: true });
    expect(data!.map((r) => r.full_name)).toEqual(['Alpha', 'Gama']);
    expect(data!.map((r) => r.position)).toEqual([1, 2]);
  });

  it('calcula evolução em relação ao período anterior', async () => {
    const { data } = await leader.rpc('get_ranking', { p_start: S(1), p_end: S(1) });
    const alphaRow = data!.find((r) => r.full_name === 'Alpha')!;
    expect(Number(alphaRow.previous_average)).toBe(240);
    expect(Number(alphaRow.evolution)).toBe(80);
    expect(Number(alphaRow.percent)).toBe(100);
  });

  it('ranking mensal respeita o intervalo do mês', async () => {
    const sunday = S(1);
    const [y, m] = sunday.split('-').map(Number) as [number, number];
    const { start, end } = monthRange(y, m);
    const { data } = await leader.rpc('get_ranking', { p_start: start, p_end: end });
    const expected = new Set<string>();
    if (S(1) >= start) ['Alpha', 'Gama'].forEach((n) => expected.add(n));
    if (S(2) >= start) ['Alpha', 'Beta', 'Gama'].forEach((n) => expected.add(n));
    expect(new Set(data!.map((r) => r.full_name))).toEqual(expected);
  });

  it('não expõe dados pessoais sensíveis', async () => {
    const { data } = await alpha.client!.rpc('get_ranking', { p_start: ALL_TIME_START, p_end: todayInSaoPaulo() });
    const keys = Object.keys(data![0]!);
    for (const forbidden of ['phone', 'address', 'guardian_name', 'guardian_phone', 'birth_date']) {
      expect(keys).not.toContain(forbidden);
    }
    expect(JSON.stringify(data)).not.toContain('(11)');
  });

  it('inativos não aparecem no ranking', async () => {
    await leader.from('members').update({ status: 'inactive' }).eq('id', gamma.member.id);
    const { data } = await leader.rpc('get_ranking', { p_start: ALL_TIME_START, p_end: todayInSaoPaulo() });
    expect(data!.map((r) => r.full_name)).not.toContain('Gama');
    await leader.from('members').update({ status: 'active' }).eq('id', gamma.member.id);
  });
});

describe('visibilidade do ranking para membros', () => {
  it('full: membro vê todos e identifica a si mesmo', async () => {
    const { data } = await gamma.client!.rpc('get_ranking', { p_start: ALL_TIME_START, p_end: todayInSaoPaulo() });
    expect(data).toHaveLength(3);
    expect(data!.find((r) => r.is_self)!.full_name).toBe('Gama');
  });

  it('podium: membro vê top 3 e a si mesmo; self: apenas a si mesmo', async () => {
    try {
      await admin.from('unit_settings').update({ member_ranking_visibility: 'self' }).eq('id', 1);
      const { data } = await gamma.client!.rpc('get_ranking', { p_start: ALL_TIME_START, p_end: todayInSaoPaulo() });
      expect(data!.map((r) => r.full_name)).toEqual(['Gama']);
      expect(data![0]!.position).toBe(3);
      // líderes sempre veem tudo
      const { data: all } = await leader.rpc('get_ranking', { p_start: ALL_TIME_START, p_end: todayInSaoPaulo() });
      expect(all).toHaveLength(3);
    } finally {
      await admin.from('unit_settings').update({ member_ranking_visibility: 'full' }).eq('id', 1);
    }
  });
});

describe('agregados da unidade', () => {
  it('resumo semanal e médias por categoria ignoram rascunhos', async () => {
    const { data: weekly } = await alpha.client!.rpc('get_unit_weekly_summary', { p_start: S(2), p_end: S(1) });
    expect(weekly!.map((w) => [w.sunday_date, w.evaluated_count, Number(w.average_score)])).toEqual([
      [S(2), 3, 240],
      [S(1), 2, 260],
    ]);
    const { data: cat } = await leader.rpc('get_unit_category_averages', { p_start: S(1), p_end: S(1) });
    expect(cat).toHaveLength(8);
    expect(Number(cat![0]!.average_score)).toBe(40);
    expect(Number(cat![7]!.average_score)).toBe(30);
  });
});
