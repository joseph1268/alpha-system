'use server';

import { randomInt } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { createAccountSchema, fieldErrors } from '@alphas/validation';
import { generateTemporaryPassword, normalizeUsername, usernameToEmail } from '@alphas/shared';
import { actionSession } from '@/lib/auth';
import { getAdminClient, isAdminConfigured } from '@/lib/supabase/admin';
import { publicEnv } from '@/lib/env';
import { fail, type ActionResult } from '@/lib/action-result';
import { unit } from '@/lib/unit';

const cryptoRandom = () => randomInt(0, 1_000_000) / 1_000_000;

/**
 * Gestão de contas. Todas as ações:
 *  1) verificam no servidor que o solicitante é líder ativo;
 *  2) só então usam a chave administrativa (que nunca sai do servidor).
 */
async function leaderWithAdmin() {
  const auth = await actionSession(true);
  if ('error' in auth) return { error: auth.error! } as const;
  if (!isAdminConfigured()) return { error: 'SUPABASE_SERVICE_ROLE_KEY não configurada no servidor.' } as const;
  return { session: auth.session, admin: getAdminClient() } as const;
}

/** Cria acesso de integrante: usuário + senha temporária (troca obrigatória). */
export async function createMemberAccessAction(input: { memberId: string; username: string }): Promise<ActionResult<{ username: string; password: string }>> {
  const ctx = await leaderWithAdmin();
  if ('error' in ctx) return fail(ctx.error!);

  const { data: member } = await ctx.session.supabase.from('members').select('id, full_name, status').eq('id', input.memberId).maybeSingle();
  if (!member) return fail('Integrante não encontrado.');
  if (member.status !== 'active') return fail('Reative o integrante antes de criar o acesso.');

  const parsed = createAccountSchema.safeParse({ role: 'member', full_name: member.full_name, username: normalizeUsername(input.username), member_id: member.id });
  if (!parsed.success) return fail('Verifique o usuário.', fieldErrors(parsed.error));
  const username = parsed.data.username!;

  const { data: existing } = await ctx.session.supabase.from('profiles').select('id, username, member_id').or(`username.eq.${username},member_id.eq.${member.id}`);
  if (existing?.some((p) => p.member_id === member.id)) return fail('Este integrante já possui acesso.');
  if (existing?.some((p) => p.username === username)) return fail('Nome de usuário já utilizado.', { username: 'Escolha outro nome de usuário.' });

  const password = generateTemporaryPassword(cryptoRandom);
  const { error } = await ctx.admin.auth.admin.createUser({
    email: usernameToEmail(username, publicEnv.loginDomain),
    password,
    email_confirm: true,
    app_metadata: { role: 'member', member_id: member.id, username, must_change_password: true },
    user_metadata: { full_name: member.full_name, unit: unit.key },
  });
  if (error) return fail(/already/i.test(error.message) ? 'Nome de usuário já utilizado.' : 'Não foi possível criar o acesso.');
  revalidatePath(`/integrantes/${member.id}`);
  revalidatePath('/configuracoes');
  return { ok: true, data: { username, password }, message: 'Acesso criado.' };
}

/** Cria líder: conta com e-mail + link de uso único para definir a senha. */
export async function createLeaderAction(input: { full_name: string; email: string }): Promise<ActionResult<{ link: string }>> {
  const ctx = await leaderWithAdmin();
  if ('error' in ctx) return fail(ctx.error!);
  const parsed = createAccountSchema.safeParse({ role: 'leader', full_name: input.full_name, email: input.email });
  if (!parsed.success) return fail('Verifique os campos.', fieldErrors(parsed.error));
  const email = parsed.data.email!.toLowerCase();

  const { data: created, error } = await ctx.admin.auth.admin.createUser({
    email,
    email_confirm: true,
    app_metadata: { role: 'leader' },
    user_metadata: { full_name: parsed.data.full_name, unit: unit.key },
  });
  if (error || !created.user) return fail(/already/i.test(error?.message ?? '') ? 'Já existe uma conta com este e-mail.' : 'Não foi possível criar o líder.');

  const { data: link, error: linkError } = await ctx.admin.auth.admin.generateLink({ type: 'recovery', email });
  if (linkError) return fail('Conta criada, mas o link de definição de senha falhou. Use "Gerar novo link".');
  revalidatePath('/configuracoes');
  return {
    ok: true,
    data: { link: `${publicEnv.siteUrl}/auth/callback?token_hash=${link.properties.hashed_token}&type=recovery&next=/redefinir-senha` },
    message: 'Líder criado.',
  };
}

/** Redefine senha: integrantes recebem nova senha temporária; líderes, novo link. */
export async function resetAccessAction(profileId: string): Promise<ActionResult<{ password?: string; link?: string; username?: string | null }>> {
  const ctx = await leaderWithAdmin();
  if ('error' in ctx) return fail(ctx.error!);
  const { data: profile } = await ctx.session.supabase.from('profiles').select('*').eq('id', profileId).maybeSingle();
  if (!profile) return fail('Usuário não encontrado.');
  const { data: user } = await ctx.admin.auth.admin.getUserById(profileId);
  if (!user.user) return fail('Usuário não encontrado.');

  if (profile.role === 'member') {
    const password = generateTemporaryPassword(cryptoRandom);
    const { error } = await ctx.admin.auth.admin.updateUserById(profileId, {
      password,
      app_metadata: { ...user.user.app_metadata, must_change_password: true },
    });
    if (error) return fail('Não foi possível redefinir a senha.');
    return { ok: true, data: { password, username: profile.username }, message: 'Senha temporária gerada.' };
  }
  const { data: link, error } = await ctx.admin.auth.admin.generateLink({ type: 'recovery', email: user.user.email! });
  if (error) return fail('Não foi possível gerar o link.');
  return {
    ok: true,
    data: { link: `${publicEnv.siteUrl}/auth/callback?token_hash=${link.properties.hashed_token}&type=recovery&next=/redefinir-senha` },
    message: 'Link gerado.',
  };
}

/** Ativa/desativa conta: perfil (RLS) + bloqueio no Auth (encerra sessões). */
export async function setAccountActiveAction(profileId: string, active: boolean): Promise<ActionResult> {
  const ctx = await leaderWithAdmin();
  if ('error' in ctx) return fail(ctx.error!);
  if (profileId === ctx.session.userId) return fail('Você não pode desativar a própria conta.');
  const { error } = await ctx.session.supabase.from('profiles').update({ active }).eq('id', profileId);
  if (error) return fail(error.message);
  await ctx.admin.auth.admin.updateUserById(profileId, { ban_duration: active ? 'none' : '876000h' });
  // Conta inativa perde acesso imediato aos dados (RLS: is_active_user) e não renova o token.
  revalidatePath('/configuracoes');
  return { ok: true, message: active ? 'Conta reativada.' : 'Conta desativada.' };
}
