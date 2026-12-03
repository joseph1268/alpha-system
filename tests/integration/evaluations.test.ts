/** Avaliações semanais: cálculo, comentários opcionais, duplicidade, correções e conquistas. */
import { beforeAll, describe, expect, it } from 'vitest';
import { addDays, currentSunday } from '@alphas/shared';
import { admin, categories, createLeader, createMember, fullItems, pastSundays, resetDatabase, type Client } from './helpers';

let leader: Client;
let leaderId: string;
let cats: Awaited<ReturnType<typeof categories>>;

beforeAll(async () => {
  await resetDatabase();
  const l = await createLeader();
  leader = l.client;
  leaderId = (await leader.auth.getUser()).data.user!.id;
  cats = await categories();
});

describe('regras básicas', () => {
  it('existem exatamente 8 categorias oficiais', () => {
    expect(cats.map((c) => c.key)).toEqual([
      'pontualidade', 'uniforme', 'espirito_equipe', 'devocao_pessoal', 'ano_biblico', 'classe_regular', 'disciplina', 'mensalidade',
    ]);
  });

  it('salva rascunho parcial e calcula a pontuação automaticamente', async () => {
    const { member } = await createMember('Rascunho');
    const sunday = pastSundays(1)[0]!;
    const items = fullItems(cats).slice(0, 3).map((i, k) => ({ ...i, score: ([40, 20, 0] as const)[k]!, comment: k === 2 ? null : i.comment }));
    const { data: id, error } = await leader.rpc('save_evaluation', { p_member_id: member.id, p_sunday: sunday, p_items: items, p_finalize: false });
    expect(error).toBeNull();
    const { data: ev } = await leader.from('evaluations').select('*').eq('id', id!).single();
    expect(ev!.status).toBe('draft');
    expect(ev!.total_score).toBe(60);
  });

  it('impede finalizar sem pontuação em todas as categorias', async () => {
    const { member } = await createMember('Incompleto');
    const sunday = pastSundays(1)[0]!;
    const missingScore = fullItems(cats).slice(0, 7);
    const r2 = await leader.rpc('save_evaluation', { p_member_id: member.id, p_sunday: sunday, p_items: missingScore, p_finalize: true });
    expect(r2.error?.message).toMatch(/Mensalidade/);
    // nada foi finalizado
    const { data } = await admin.from('evaluations').select('status').eq('member_id', member.id);
    expect(data!.every((e) => e.status === 'draft')).toBe(true);
  });

  it('finaliza com nota em todas as categorias e sem comentários', async () => {
    const { member } = await createMember('Sem comentário');
    const sunday = pastSundays(1)[0]!;
    const items = fullItems(cats, 20).map((i, k) => ({ ...i, comment: k % 2 === 0 ? null : '' }));
    const { data: id, error } = await leader.rpc('save_evaluation', { p_member_id: member.id, p_sunday: sunday, p_items: items, p_finalize: true });
    expect(error).toBeNull();
    const { data: ev } = await leader.from('evaluations').select('status, total_score').eq('id', id!).single();
    expect(ev).toMatchObject({ status: 'finalized', total_score: 160 });
  });

  it('rejeita notas diferentes de 0, 20 ou 40', async () => {
    const { member } = await createMember('Nota Inválida');
    const items = fullItems(cats).map((i, k) => (k === 0 ? { ...i, score: 30 } : i));
    const { error } = await leader.rpc('save_evaluation', { p_member_id: member.id, p_sunday: pastSundays(1)[0]!, p_items: items as never, p_finalize: false });
    expect(error?.message).toMatch(/0, 20 ou 40/);
  });

  it('rejeita data que não é domingo e domingos futuros', async () => {
    const { member } = await createMember('Datas');
    const monday = addDays(pastSundays(1)[0]!, 1);
    expect((await leader.rpc('save_evaluation', { p_member_id: member.id, p_sunday: monday, p_items: [], p_finalize: false })).error?.message).toMatch(/domingo/);
    const future = addDays(currentSunday(), 14);
    expect((await leader.rpc('save_evaluation', { p_member_id: member.id, p_sunday: future, p_items: [], p_finalize: false })).error?.message).toMatch(/futuro/);
  });

  it('integrantes inativos não recebem novas avaliações', async () => {
    const { member } = await createMember('Inativo', { status: 'inactive' });
    const { error } = await leader.rpc('save_evaluation', { p_member_id: member.id, p_sunday: pastSundays(1)[0]!, p_items: fullItems(cats), p_finalize: true });
    expect(error?.message).toMatch(/inativos/);
  });

  it('finaliza avaliação completa: 320 pontos máximo, membro notificado', async () => {
    const m = await createMember('Completo', { withAccount: true });
    const sunday = pastSundays(1)[0]!;
    const { data: id, error } = await leader.rpc('save_evaluation', { p_member_id: m.member.id, p_sunday: sunday, p_items: fullItems(cats), p_finalize: true });
    expect(error).toBeNull();
    const { data: ev } = await admin.from('evaluations').select('*').eq('id', id!).single();
    expect(ev).toMatchObject({ status: 'finalized', total_score: 320, finalized_by: leaderId });
    const { data: notes } = await m.client!.from('notifications').select('*').eq('type', 'evaluation_finalized');
    expect(notes).toHaveLength(1);
    expect(notes![0]!.push_status).toBe('not_configured');
  });
});

describe('duplicidade e imutabilidade', () => {
  it('bloqueia segunda avaliação para o mesmo integrante e domingo', async () => {
    const { member } = await createMember('Duplicado');
    const sunday = pastSundays(2)[1]!;
    await leader.rpc('save_evaluation', { p_member_id: member.id, p_sunday: sunday, p_items: fullItems(cats, 20), p_finalize: true });
    const { error } = await leader.rpc('save_evaluation', { p_member_id: member.id, p_sunday: sunday, p_items: fullItems(cats, 40), p_finalize: true });
    expect(error?.message).toMatch(/correção/);
    // restrição única no banco também impede inserção direta
    const direct = await admin.from('evaluations').insert({ member_id: member.id, sunday_date: sunday });
    expect(direct.error?.code).toBe('23505');
    const { data } = await admin.from('evaluations').select('total_score').eq('member_id', member.id);
    expect(data).toEqual([{ total_score: 160 }]);
  });

  it('avaliação finalizada não pode ser alterada diretamente (nem por líder, nem por service role)', async () => {
    const { member } = await createMember('Imutável');
    const sunday = pastSundays(1)[0]!;
    const { data: id } = await leader.rpc('save_evaluation', { p_member_id: member.id, p_sunday: sunday, p_items: fullItems(cats, 20), p_finalize: true });
    const r1 = await leader.from('evaluations').update({ total_score: 320 }).eq('id', id!);
    expect(r1.error).not.toBeNull();
    const r2 = await leader.from('evaluation_items').update({ score: 40 }).eq('evaluation_id', id!);
    expect(r2.error).not.toBeNull();
    const r3 = await admin.from('evaluation_items').update({ score: 40 }).eq('evaluation_id', id!);
    expect(r3.error?.message).toMatch(/correção autorizado/);
    const r4 = await admin.from('evaluations').delete().eq('id', id!);
    expect(r4.error).not.toBeNull();
    const { data } = await admin.from('evaluations').select('total_score').eq('id', id!).single();
    expect(data!.total_score).toBe(160);
  });

  it('rascunho pode ser descartado; finalizada não', async () => {
    const { member } = await createMember('Descartar');
    const [s1, s2] = pastSundays(2) as [string, string];
    const { data: draft } = await leader.rpc('save_evaluation', { p_member_id: member.id, p_sunday: s1, p_items: [], p_finalize: false });
    const { data: fin } = await leader.rpc('save_evaluation', { p_member_id: member.id, p_sunday: s2, p_items: fullItems(cats), p_finalize: true });
    expect((await leader.rpc('delete_evaluation_draft', { p_evaluation_id: draft! })).error).toBeNull();
    expect((await leader.rpc('delete_evaluation_draft', { p_evaluation_id: fin! })).error).not.toBeNull();
  });
});

describe('visibilidade para membros', () => {
  it('membro vê apenas as próprias avaliações finalizadas, com comentários', async () => {
    const a = await createMember('Visível A', { withAccount: true });
    const b = await createMember('Visível B', { withAccount: true });
    const [s1, s2] = pastSundays(2) as [string, string];
    await leader.rpc('save_evaluation', { p_member_id: a.member.id, p_sunday: s1, p_items: fullItems(cats, 20), p_finalize: true });
    await leader.rpc('save_evaluation', { p_member_id: a.member.id, p_sunday: s2, p_items: fullItems(cats, 20), p_finalize: false });
    await leader.rpc('save_evaluation', { p_member_id: b.member.id, p_sunday: s1, p_items: fullItems(cats, 40), p_finalize: true });

    const { data } = await a.client!.from('evaluations').select('*, evaluation_items(score, evaluation_comments(comment))');
    expect(data).toHaveLength(1);
    expect(data![0]!.sunday_date).toBe(s1);
    expect(data![0]!.evaluation_items).toHaveLength(8);
    expect(JSON.stringify(data)).toContain('Comentário construtivo');

    const { data: items } = await a.client!.from('evaluation_items').select('id');
    expect(items).toHaveLength(8);
    const { data: comments } = await a.client!.from('evaluation_comments').select('id');
    expect(comments).toHaveLength(8);
  });

  it('membro não consegue avaliar, corrigir ou escrever comentários', async () => {
    const a = await createMember('Sem Permissão', { withAccount: true });
    const r1 = await a.client!.rpc('save_evaluation', { p_member_id: a.member.id, p_sunday: pastSundays(1)[0]!, p_items: fullItems(cats), p_finalize: true });
    expect(r1.error?.code).toBe('42501');
    const r2 = await a.client!.from('evaluations').insert({ member_id: a.member.id, sunday_date: pastSundays(1)[0]! });
    expect(r2.error).not.toBeNull();
    const r3 = await a.client!.from('evaluation_comments').insert({ evaluation_item_id: '00000000-0000-4000-8000-000000000000', comment: 'x' });
    expect(r3.error).not.toBeNull();
  });
});

describe('fluxo de correção com autorização e auditoria', () => {
  it('correção autorizada pelo próprio líder (configuração padrão) gera nova versão e auditoria', async () => {
    const m = await createMember('Corrigido', { withAccount: true });
    const sunday = pastSundays(1)[0]!;
    const { data: id } = await leader.rpc('save_evaluation', { p_member_id: m.member.id, p_sunday: sunday, p_items: fullItems(cats, 20), p_finalize: true });

    const short = await leader.rpc('request_evaluation_correction', { p_evaluation_id: id!, p_items: fullItems(cats, 40), p_reason: 'erro' });
    expect(short.error?.message).toMatch(/motivo/);

    const items = fullItems(cats, 20).map((i, k) => (k === 0 ? { ...i, score: 40 as const, comment: 'Chegou no horário, registro corrigido.' } : i));
    const { data: res, error } = await leader.rpc('request_evaluation_correction', {
      p_evaluation_id: id!, p_items: items, p_reason: 'Pontualidade lançada incorretamente na planilha',
    });
    expect(error).toBeNull();
    expect(res).toMatchObject({ status: 'approved' });

    const { data: ev } = await admin.from('evaluations').select('*').eq('id', id!).single();
    expect(ev).toMatchObject({ total_score: 180, version: 2, status: 'finalized' });

    const { data: logs } = await leader.from('audit_logs').select('*').eq('record_id', id!).eq('action', 'evaluation_correction');
    expect(logs).toHaveLength(1);
    expect((logs![0]!.old_data as { total_score: number }).total_score).toBe(160);
    expect((logs![0]!.new_data as { total_score: number }).total_score).toBe(180);
    expect(logs![0]!.reason).toMatch(/Pontualidade/);

    const { data: notes } = await m.client!.from('notifications').select('type');
    expect(notes!.map((n) => n.type)).toContain('evaluation_corrected');
  });

  it('com exigência de segundo líder, o solicitante não aprova a própria correção', async () => {
    await admin.from('unit_settings').update({ correction_requires_second_leader: true }).eq('id', 1);
    try {
      const second = await createLeader('Segundo Líder');
      const { member } = await createMember('Dois Líderes');
      const { data: id } = await leader.rpc('save_evaluation', { p_member_id: member.id, p_sunday: pastSundays(1)[0]!, p_items: fullItems(cats, 0), p_finalize: true });
      const { data: res } = await leader.rpc('request_evaluation_correction', { p_evaluation_id: id!, p_items: fullItems(cats, 20), p_reason: 'Notas lançadas no integrante errado' });
      expect(res).toMatchObject({ status: 'pending' });
      const corrId = (res as { id: string }).id;

      // pendente: avaliação ainda inalterada
      expect((await admin.from('evaluations').select('total_score').eq('id', id!).single()).data!.total_score).toBe(0);
      // segunda solicitação pendente bloqueada
      expect((await leader.rpc('request_evaluation_correction', { p_evaluation_id: id!, p_items: fullItems(cats, 40), p_reason: 'Outra correção qualquer aqui' })).error).not.toBeNull();

      const self = await leader.rpc('review_evaluation_correction', { p_correction_id: corrId, p_approve: true });
      expect(self.error?.message).toMatch(/outro líder/);

      const ok = await second.client.rpc('review_evaluation_correction', { p_correction_id: corrId, p_approve: true, p_note: 'Conferido' });
      expect(ok.error).toBeNull();
      expect((await admin.from('evaluations').select('total_score').eq('id', id!).single()).data!.total_score).toBe(160);
    } finally {
      await admin.from('unit_settings').update({ correction_requires_second_leader: false }).eq('id', 1);
    }
  });
});

describe('conquistas automáticas', () => {
  it('semana perfeita concede Compromisso Total e Destaque da Semana', async () => {
    const m = await createMember('Perfeito', { withAccount: true });
    const other = await createMember('Segundo');
    const sunday = pastSundays(3)[2]!;
    await leader.rpc('save_evaluation', { p_member_id: m.member.id, p_sunday: sunday, p_items: fullItems(cats, 40), p_finalize: true });
    await leader.rpc('save_evaluation', { p_member_id: other.member.id, p_sunday: sunday, p_items: fullItems(cats, 20), p_finalize: true });
    const { data } = await m.client!.from('member_achievements').select('reference_key, achievements(key)');
    const keys = data!.map((d) => (d.achievements as { key: string }).key).sort();
    expect(keys).toEqual(['compromisso_total', 'destaque_semana']);
    const { data: otherAch } = await admin.from('member_achievements').select('id').eq('member_id', other.member.id);
    expect(otherAch).toHaveLength(0);
  });

  it('sequência de 4 semanas com 40 em Pontualidade concede Lobo Pontual; correção remove', async () => {
    const { member } = await createMember('Pontual');
    const sundays = pastSundays(8).slice(4).reverse(); // 4 domingos em ordem crescente
    const ids: string[] = [];
    for (const s of sundays) {
      const { data } = await leader.rpc('save_evaluation', { p_member_id: member.id, p_sunday: s, p_items: fullItems(cats, (i) => (i === 0 ? 40 : 20)), p_finalize: true });
      ids.push(data!);
    }
    const has = async () => {
      const { data } = await admin.from('member_achievements').select('achievements!inner(key)').eq('member_id', member.id).eq('achievements.key', 'lobo_pontual');
      return data!.length;
    };
    expect(await has()).toBe(1);
    await leader.rpc('request_evaluation_correction', {
      p_evaluation_id: ids[1]!, p_items: fullItems(cats, 20), p_reason: 'Atraso não registrado inicialmente',
    });
    expect(await has()).toBe(0);
  });

  it('líder concede conquista manual; membro não', async () => {
    const m = await createMember('Exemplar', { withAccount: true });
    const { data: ach } = await admin.from('achievements').select('id').eq('key', 'companheiro_exemplar').single();
    const { error } = await leader.from('member_achievements').insert({ member_id: m.member.id, achievement_id: ach!.id, awarded_by: leaderId, note: 'Ajudou um colega' });
    expect(error).toBeNull();
    const selfGrant = await m.client!.from('member_achievements').insert({ member_id: m.member.id, achievement_id: ach!.id, awarded_by: m.userId! });
    expect(selfGrant.error).not.toBeNull();
    const fakeAuto = await leader.from('member_achievements').insert({ member_id: m.member.id, achievement_id: ach!.id, awarded_by: leaderId, is_automatic: true });
    expect(fakeAuto.error).not.toBeNull();
  });
});
