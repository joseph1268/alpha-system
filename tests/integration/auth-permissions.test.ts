/** Login, perfis, permissões e bloqueio de acesso anônimo. */
import { beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, admin, anonClient, createLeader, createMember, createUser, resetDatabase, signIn } from './helpers';

beforeAll(resetDatabase);

describe('login e sessão', () => {
  it('autentica com credenciais válidas e rejeita senha incorreta', async () => {
    const u = await createUser('leader');
    const client = await signIn(u.email);
    const { data } = await client.auth.getUser();
    expect(data.user?.email).toBe(u.email);
    await expect(signIn(u.email, 'senhaErrada1')).rejects.toThrow();
  });

  it('cadastro público está desativado', async () => {
    const { error } = await anonClient().auth.signUp({ email: 'invasor@teste.local', password: PASSWORD });
    expect(error).not.toBeNull();
  });

  it('cria perfil com papel definido apenas pelo servidor (app_metadata)', async () => {
    const leader = await createLeader();
    const { data: isLeader } = await leader.client.rpc('is_leader');
    expect(isLeader).toBe(true);

    const { client } = await createMember('Integrante Escalada', { withAccount: true });
    const { data: before } = await client!.rpc('is_leader');
    expect(before).toBe(false);
    // tentativa de autopromoção via user_metadata
    await client!.auth.updateUser({ data: { role: 'leader' } });
    const { data: after } = await client!.rpc('is_leader');
    expect(after).toBe(false);
  });

  it('membro não consegue alterar o próprio papel', async () => {
    const { client, userId } = await createMember('Integrante Papel', { withAccount: true });
    const { data } = await client!.from('profiles').update({ role: 'leader' } as never).eq('id', userId!).select();
    expect(data ?? []).toHaveLength(0);
    const { data: profile } = await admin.from('profiles').select('role').eq('id', userId!).single();
    expect(profile!.role).toBe('member');
  });

  it('líder não pode desativar a si mesmo', async () => {
    const leader = await createLeader();
    const { data: me } = await leader.client.auth.getUser();
    const { error } = await leader.client.from('profiles').update({ active: false }).eq('id', me.user!.id);
    expect(error?.message).toMatch(/próprio/);
  });

  it('conta desativada perde acesso aos dados', async () => {
    const leader = await createLeader();
    const { client, userId } = await createMember('Integrante Desativado', { withAccount: true });
    const ok = await client!.from('events').select('id');
    expect(ok.error).toBeNull();
    await leader.client.from('profiles').update({ active: false }).eq('id', userId!);
    const { data: isActive } = await client!.rpc('is_active_user');
    expect(isActive).toBe(false);
    const { error } = await client!.rpc('get_ranking', { p_start: '2000-01-01', p_end: '2030-01-01' });
    expect(error?.code).toBe('42501');
  });
});

describe('acesso anônimo', () => {
  it('não lê nenhuma tabela', async () => {
    const anon = anonClient();
    for (const table of ['members', 'members_private', 'evaluations', 'events', 'announcements', 'profiles', 'audit_logs'] as const) {
      const { data, error } = await anon.from(table).select('*').limit(1);
      expect(error !== null || (data ?? []).length === 0, table).toBe(true);
    }
  });

  it('não executa funções de negócio', async () => {
    const { error } = await anonClient().rpc('get_ranking', { p_start: '2000-01-01', p_end: '2030-01-01' });
    expect(error).not.toBeNull();
  });
});
