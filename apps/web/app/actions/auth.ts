'use server';

import { redirect } from 'next/navigation';
import { changePasswordSchema, fieldErrors, forgotPasswordSchema, loginSchema } from '@alphas/validation';
import { isSyntheticEmail, loginIdentifierToEmail } from '@alphas/shared';
import { getServerClient } from '@/lib/supabase/server';
import { getAdminClient, isAdminConfigured } from '@/lib/supabase/admin';
import { publicEnv } from '@/lib/env';
import { fail, type ActionResult } from '@/lib/action-result';
import { unit } from '@/lib/unit';

function safeNext(next: string | undefined | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard';
}

export async function signInAction(input: { identifier: string; password: string; next?: string }): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return fail('Verifique os campos.', fieldErrors(parsed.error));

  const supabase = await getServerClient();
  const email = loginIdentifierToEmail(parsed.data.identifier, publicEnv.loginDomain);
  const { data, error } = await supabase.auth.signInWithPassword({ email, password: parsed.data.password });
  if (error || !data.user) {
    // Mensagem genérica: não revela se o usuário existe.
    return fail('Usuário ou senha incorretos.');
  }
  const { data: profile } = await supabase.from('profiles').select('active, must_change_password').eq('id', data.user.id).maybeSingle();
  if (!profile || !profile.active) {
    await supabase.auth.signOut();
    return fail(`Esta conta não pertence à Unidade ${unit.unitName} ou está desativada. Procure a liderança da unidade.`);
  }
  return { ok: true, data: { redirectTo: profile.must_change_password ? '/primeiro-acesso' : safeNext(input.next) } };
}

export async function requestPasswordResetAction(input: { email: string }): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return fail('Informe um e-mail válido.', fieldErrors(parsed.error));
  if (isSyntheticEmail(parsed.data.email, publicEnv.loginDomain)) {
    return fail('Contas de integrantes sem e-mail são redefinidas por um líder da unidade.');
  }
  const supabase = await getServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${publicEnv.siteUrl}/auth/callback?next=/redefinir-senha`,
  });
  if (error && error.status !== 429 && !/not.*found/i.test(error.message)) {
    // Falha de configuração (ex.: SMTP) — informada sem expor detalhes da conta.
    console.error('[recuperar-senha]', error.message);
    return fail('Não foi possível enviar o e-mail agora. Verifique a configuração de e-mail (SMTP) ou procure um líder.');
  }
  if (error?.status === 429) return fail('Muitas solicitações. Aguarde alguns minutos e tente novamente.');
  return { ok: true, message: 'Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.' };
}

export async function updatePasswordAction(input: { password: string; confirm: string }): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) return fail('Verifique a nova senha.', fieldErrors(parsed.error));

  const supabase = await getServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return fail('Sessão expirada. Abra novamente o link ou entre com sua senha temporária.');

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (/different from the old/i.test(error.message)) return fail('A nova senha deve ser diferente da atual.');
    if (/weak|least/i.test(error.message)) return fail('Senha fraca: use ao menos 8 caracteres com letras e números.');
    return fail('Não foi possível alterar a senha. Tente novamente.');
  }

  const { data: profile } = await supabase.from('profiles').select('must_change_password').eq('id', auth.user.id).maybeSingle();
  if (profile?.must_change_password) {
    if (!isAdminConfigured()) return fail('Senha alterada, mas o servidor não está configurado para concluir o primeiro acesso.');
    const admin = getAdminClient();
    const { error: metaError } = await admin.auth.admin.updateUserById(auth.user.id, {
      app_metadata: { ...auth.user.app_metadata, must_change_password: false },
    });
    if (metaError) return fail('Senha alterada, mas não foi possível concluir o primeiro acesso.');
  }
  return { ok: true, data: { redirectTo: '/dashboard' }, message: 'Senha alterada com sucesso.' };
}

export async function signOutAction(scope: 'local' | 'global' = 'local') {
  const supabase = await getServerClient();
  await supabase.auth.signOut({ scope });
  redirect('/login');
}
