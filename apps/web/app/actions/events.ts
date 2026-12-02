'use server';

import { revalidatePath } from 'next/cache';
import { cancelEventSchema, eventSchema, fieldErrors } from '@alphas/validation';
import { ServiceError, createEvent, saveEventAttendance, setEventStatus, updateEvent } from '@alphas/shared';
import { actionSession } from '@/lib/auth';
import { fail, type ActionResult } from '@/lib/action-result';

function revalidate(id?: string) {
  revalidatePath('/agenda');
  revalidatePath('/dashboard');
  if (id) revalidatePath(`/agenda/${id}`);
}

export async function saveEventAction(id: string | null, input: Record<string, string>): Promise<ActionResult<{ id: string }>> {
  const auth = await actionSession(true);
  if ('error' in auth) return fail(auth.error!);
  const parsed = eventSchema.safeParse(input);
  if (!parsed.success) return fail('Verifique os campos destacados.', fieldErrors(parsed.error));
  try {
    const { supabase, userId } = auth.session;
    const ev = id
      ? await updateEvent(supabase, id, { ...parsed.data, updated_by: userId })
      : await createEvent(supabase, { ...parsed.data, created_by: userId, updated_by: userId });
    revalidate(ev.id);
    return { ok: true, data: { id: ev.id }, message: id ? 'Evento atualizado. Os integrantes foram avisados das alterações.' : 'Evento criado. Os integrantes foram avisados.' };
  } catch (e) {
    return fail(e instanceof ServiceError ? e.message : 'Não foi possível salvar o evento.');
  }
}

export async function cancelEventAction(id: string, reason: string): Promise<ActionResult> {
  const auth = await actionSession(true);
  if ('error' in auth) return fail(auth.error!);
  const parsed = cancelEventSchema.safeParse({ reason });
  if (!parsed.success) return fail('Informe o motivo do cancelamento.', fieldErrors(parsed.error));
  try {
    await setEventStatus(auth.session.supabase, id, 'cancelled', parsed.data.reason);
    revalidate(id);
    return { ok: true, message: 'Evento cancelado. Os integrantes foram avisados.' };
  } catch (e) {
    return fail(e instanceof ServiceError ? e.message : 'Não foi possível cancelar.');
  }
}

export async function setEventStatusAction(id: string, status: 'scheduled' | 'completed'): Promise<ActionResult> {
  const auth = await actionSession(true);
  if ('error' in auth) return fail(auth.error!);
  try {
    await setEventStatus(auth.session.supabase, id, status);
    revalidate(id);
    return { ok: true, message: status === 'completed' ? 'Evento concluído.' : 'Evento reaberto.' };
  } catch (e) {
    return fail(e instanceof ServiceError ? e.message : 'Não foi possível alterar o evento.');
  }
}

export async function saveAttendanceAction(eventId: string, rows: Array<{ member_id: string; present: boolean }>): Promise<ActionResult> {
  const auth = await actionSession(true);
  if ('error' in auth) return fail(auth.error!);
  try {
    await saveEventAttendance(auth.session.supabase, eventId, rows, auth.session.userId);
    revalidate(eventId);
    return { ok: true, message: 'Presenças registradas.' };
  } catch (e) {
    return fail(e instanceof ServiceError ? e.message : 'Não foi possível registrar as presenças.');
  }
}
