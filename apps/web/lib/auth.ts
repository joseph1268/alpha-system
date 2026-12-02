import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import type { Profile } from '@alphas/types';
import { getServerClient } from '@/lib/supabase/server';

export interface SessionContext {
  userId: string;
  email: string | null;
  profile: Profile;
  isLeader: boolean;
  supabase: Awaited<ReturnType<typeof getServerClient>>;
}

/** Sessão validada no servidor (getUser consulta o Auth — não confia só no cookie). */
export const getSession = cache(async (): Promise<SessionContext | null> => {
  const supabase = await getServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', data.user.id).maybeSingle();
  if (!profile || !profile.active) return null;
  return {
    userId: data.user.id,
    email: data.user.email ?? null,
    profile,
    isLeader: profile.role === 'leader',
    supabase,
  };
});

/** Exige usuário autenticado e ativo (e troca de senha temporária concluída). */
export async function requireUser(opts: { allowPasswordChange?: boolean } = {}): Promise<SessionContext> {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.profile.must_change_password && !opts.allowPasswordChange) redirect('/primeiro-acesso');
  return session;
}

/** Exige papel de líder — verificação no servidor, não apenas na interface. */
export async function requireLeader(): Promise<SessionContext> {
  const session = await requireUser();
  if (!session.isLeader) redirect('/dashboard?acesso=negado');
  return session;
}

/** Para server actions: retorna erro em vez de redirecionar. */
export async function actionSession(requireLeaderRole = false) {
  const session = await getSession();
  if (!session) return { error: 'Sua sessão expirou. Entre novamente.' } as const;
  if (requireLeaderRole && !session.isLeader) return { error: 'Acesso negado: ação exclusiva de líderes.' } as const;
  return { session } as const;
}
