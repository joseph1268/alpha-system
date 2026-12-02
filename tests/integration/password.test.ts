import { beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, admin, anonClient, createMember, resetDatabase, signIn } from './helpers';

describe('troca da própria senha (change_own_password)', () => {
  beforeAll(async () => {
    await resetDatabase();
  });

  it('troca a senha, limpa must_change_password e invalida a senha antiga', async () => {
    const { client, userId } = await createMember('Integrante Senha', { withAccount: true });
    await admin.auth.admin.updateUserById(userId!, { app_metadata: { role: 'member', must_change_password: true } });
    const { data: before } = await admin.from('profiles').select('must_change_password').eq('id', userId!).single();
    expect(before!.must_change_password).toBe(true);

    const { error } = await client!.rpc('change_own_password', { p_new_password: 'NovaSenha2026' });
    expect(error).toBeNull();

    const { data: after } = await admin.from('profiles').select('must_change_password, role').eq('id', userId!).single();
    expect(after).toEqual({ must_change_password: false, role: 'member' });

    const { data: user } = await admin.auth.admin.getUserById(userId!);
    await expect(signIn(user.user!.email!, PASSWORD)).rejects.toBeTruthy();
    await expect(signIn(user.user!.email!, 'NovaSenha2026')).resolves.toBeTruthy();
  });

  it('rejeita senha fraca ou igual à atual', async () => {
    const { client } = await createMember('Integrante Fraca', { withAccount: true });
    expect((await client!.rpc('change_own_password', { p_new_password: 'curta1' })).error?.code).toBe('22023');
    expect((await client!.rpc('change_own_password', { p_new_password: 'somenteletras' })).error?.code).toBe('22023');
    expect((await client!.rpc('change_own_password', { p_new_password: PASSWORD })).error?.code).toBe('22023');
  });

  it('não pode ser chamada sem login', async () => {
    const { error } = await anonClient().rpc('change_own_password', { p_new_password: 'Qualquer2026' });
    expect(error).not.toBeNull();
  });
});
