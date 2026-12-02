/** Cadastro de integrantes, privacidade (LGPD) e acesso indevido entre membros. */
import { beforeAll, describe, expect, it } from 'vitest';
import { admin, createLeader, createMember, resetDatabase, type Client } from './helpers';

let leader: Client;

beforeAll(async () => {
  await resetDatabase();
  leader = (await createLeader()).client;
});

describe('cadastro de integrantes', () => {
  it('líder cadastra integrante com dados privados', async () => {
    const { data: m, error } = await leader
      .from('members')
      .insert({ full_name: 'Lucas Pereira', birth_date: '2013-02-01', entry_date: '2024-02-04', current_class: 'Companheiro' })
      .select()
      .single();
    expect(error).toBeNull();
    const { error: e2 } = await leader.from('members_private').insert({
      member_id: m!.id, phone: '(11) 91111-1111', guardian_name: 'Ana Pereira', guardian_phone: '(11) 92222-2222', address: 'Rua A, 1',
    });
    expect(e2).toBeNull();
    const { data: priv } = await leader.from('members_private').select('*').eq('member_id', m!.id).single();
    expect(priv!.guardian_name).toBe('Ana Pereira');
  });

  it('valida dados no banco (nome curto, classe inválida, entrada antes do nascimento)', async () => {
    const base = { full_name: 'Teste Válido', birth_date: '2013-02-01', entry_date: '2024-02-04', current_class: 'Amigo' };
    expect((await leader.from('members').insert({ ...base, full_name: 'A' })).error).not.toBeNull();
    expect((await leader.from('members').insert({ ...base, current_class: 'Inventada' })).error).not.toBeNull();
    expect((await leader.from('members').insert({ ...base, entry_date: '2010-01-01' })).error).not.toBeNull();
  });

  it('líder desativa integrante e a data é registrada', async () => {
    const { member } = await createMember('Para Desativar');
    const { data } = await leader.from('members').update({ status: 'inactive' }).eq('id', member.id).select().single();
    expect(data!.status).toBe('inactive');
    expect(data!.inactivated_at).not.toBeNull();
  });

  it('integrantes não podem ser excluídos diretamente', async () => {
    const { member } = await createMember('Não Excluir');
    await leader.from('members').delete().eq('id', member.id);
    const { data } = await admin.from('members').select('id').eq('id', member.id);
    expect(data).toHaveLength(1);
  });

  it('alterações ficam no histórico de auditoria (sem valores pessoais dos dados privados)', async () => {
    const { member } = await createMember('Auditado');
    await leader.from('members').update({ current_class: 'Pesquisador' }).eq('id', member.id);
    await leader.from('members_private').update({ address: 'Novo endereço secreto' }).eq('member_id', member.id);
    const { data: logs } = await leader.from('audit_logs').select('*').eq('record_id', member.id).order('created_at');
    expect(logs!.some((l) => l.table_name === 'members' && l.action === 'update')).toBe(true);
    const privLog = logs!.find((l) => l.table_name === 'members_private' && l.action === 'update');
    expect(privLog).toBeDefined();
    expect(JSON.stringify(privLog)).not.toContain('Novo endereço secreto');
    expect(JSON.stringify(privLog!.new_data)).toContain('address');
  });
});

describe('privacidade entre membros', () => {
  it('membro vê apenas o próprio cadastro e nunca os dados privados', async () => {
    const a = await createMember('Membro A', { withAccount: true });
    const b = await createMember('Membro B', { withAccount: true });

    const { data: visible } = await a.client!.from('members').select('*');
    expect(visible!.map((m) => m.id)).toEqual([a.member.id]);

    const { data: other } = await a.client!.from('members').select('*').eq('id', b.member.id);
    expect(other).toHaveLength(0);

    const { data: priv } = await a.client!.from('members_private').select('*');
    expect(priv).toHaveLength(0);
  });

  it('membro não cadastra nem altera integrantes', async () => {
    const a = await createMember('Membro C', { withAccount: true });
    const ins = await a.client!.from('members').insert({ full_name: 'Hacker', birth_date: '2013-01-01', entry_date: '2024-01-01', current_class: 'Amigo' });
    expect(ins.error).not.toBeNull();
    await a.client!.from('members').update({ full_name: 'Nome Alterado' }).eq('id', a.member.id);
    const { data } = await admin.from('members').select('full_name').eq('id', a.member.id).single();
    expect(data!.full_name).toBe('Membro C');
  });

  it('membro não lê perfis de outros nem auditoria', async () => {
    const a = await createMember('Membro D', { withAccount: true });
    const { data: profiles } = await a.client!.from('profiles').select('*');
    expect(profiles).toHaveLength(1);
    const { data: logs } = await a.client!.from('audit_logs').select('*');
    expect(logs).toHaveLength(0);
  });

  it('membro não envia arquivos ao storage', async () => {
    const a = await createMember('Membro E', { withAccount: true });
    const { error } = await a.client!.storage.from('member-photos').upload(`x/${Date.now()}.png`, new Blob(['x'], { type: 'image/png' }));
    expect(error).not.toBeNull();
  });
});

describe('LGPD — exportação e eliminação', () => {
  it('líder exporta e elimina dados de um integrante, anonimizando auditoria', async () => {
    const m = await createMember('Para Eliminar', { withAccount: true });
    const { data: exported, error } = await leader.rpc('export_member_data', { p_member_id: m.member.id });
    expect(error).toBeNull();
    expect(JSON.stringify(exported)).toContain('Para Eliminar');

    const short = await leader.rpc('erase_member', { p_member_id: m.member.id, p_reason: 'curto' });
    expect(short.error).not.toBeNull();

    const { data: res, error: e2 } = await leader.rpc('erase_member', {
      p_member_id: m.member.id, p_reason: 'Solicitação formal do responsável legal',
    });
    expect(e2).toBeNull();
    expect((res as { profile_ids: string[] }).profile_ids).toContain(m.userId);
    const { data: gone } = await admin.from('members').select('id').eq('id', m.member.id);
    expect(gone).toHaveLength(0);
    const { data: logs } = await admin.from('audit_logs').select('*').eq('record_id', m.member.id);
    expect(JSON.stringify(logs)).not.toContain('Para Eliminar');
    expect(logs!.some((l) => l.action === 'member_erased')).toBe(true);
  });

  it('membro não pode exportar nem eliminar dados', async () => {
    const m = await createMember('Membro F', { withAccount: true });
    expect((await m.client!.rpc('export_member_data', { p_member_id: m.member.id })).error).not.toBeNull();
    expect((await m.client!.rpc('erase_member', { p_member_id: m.member.id, p_reason: 'Tentativa indevida aqui' })).error).not.toBeNull();
  });
});
