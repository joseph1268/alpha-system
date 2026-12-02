'use server';

import { revalidatePath } from 'next/cache';
import { ServiceError, markAllNotificationsRead, markNotificationRead } from '@alphas/shared';
import { actionSession } from '@/lib/auth';
import { fail, type ActionResult } from '@/lib/action-result';

export async function markReadAction(id: string): Promise<ActionResult> {
  const auth = await actionSession();
  if ('error' in auth) return fail(auth.error!);
  try {
    await markNotificationRead(auth.session.supabase, id);
    revalidatePath('/', 'layout');
    return { ok: true };
  } catch (e) {
    return fail(e instanceof ServiceError ? e.message : 'Falha ao marcar como lida.');
  }
}

export async function markAllReadAction(): Promise<ActionResult> {
  const auth = await actionSession();
  if ('error' in auth) return fail(auth.error!);
  try {
    await markAllNotificationsRead(auth.session.supabase);
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Todas marcadas como lidas.' };
  } catch (e) {
    return fail(e instanceof ServiceError ? e.message : 'Falha ao marcar como lidas.');
  }
}
