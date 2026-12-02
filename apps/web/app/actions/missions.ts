'use server';

import { revalidatePath } from 'next/cache';
import { fieldErrors, missionSchema } from '@alphas/validation';
import { ServiceError, assignMission, createMission, setAssignmentStatus, updateMission } from '@alphas/shared';
import { actionSession } from '@/lib/auth';
import { fail, type ActionResult } from '@/lib/action-result';

function revalidate(id?: string) {
  revalidatePath('/missoes');
  revalidatePath('/dashboard');
  if (id) revalidatePath(`/missoes/${id}`);
}

export async function saveMissionAction(id: string | null, input: Record<string, unknown>): Promise<ActionResult<{ id: string }>> {
  const auth = await actionSession(true);
  if ('error' in auth) return fail(auth.error!);
  const parsed = missionSchema.safeParse(input);
  if (!parsed.success) return fail('Verifique os campos destacados.', fieldErrors(parsed.error));
  const { member_ids, ...data } = parsed.data;
  const row = { ...data, achievement_id: data.achievement_id ?? null };
  try {
    const { supabase, userId } = auth.session;
    if (id) {
      await updateMission(supabase, id, row);
      // Novos integrantes podem ser incluídos; atribuições existentes são preservadas.
      await assignMission(supabase, id, row.mission_type === 'collective' ? null : member_ids);
      revalidate(id);
      return { ok: true, data: { id }, message: 'Missão atualizada.' };
    }
    const m = await createMission(supabase, { ...row, created_by: userId }, row.mission_type === 'collective' ? null : member_ids);
    revalidate(m.id);
    return { ok: true, data: { id: m.id }, message: 'Missão criada. Os integrantes foram avisados.' };
  } catch (e) {
    return fail(e instanceof ServiceError ? e.message : 'Não foi possível salvar a missão.');
  }
}

export async function setMissionStatusAction(id: string, status: 'active' | 'completed' | 'cancelled'): Promise<ActionResult> {
  const auth = await actionSession(true);
  if ('error' in auth) return fail(auth.error!);
  try {
    await updateMission(auth.session.supabase, id, { status });
    revalidate(id);
    return { ok: true, message: status === 'active' ? 'Missão reaberta.' : status === 'completed' ? 'Missão encerrada.' : 'Missão cancelada.' };
  } catch (e) {
    return fail(e instanceof ServiceError ? e.message : 'Não foi possível alterar a missão.');
  }
}

export async function setAssignmentStatusAction(
  missionId: string,
  assignmentId: string,
  status: 'pending' | 'completed' | 'not_completed',
  note?: string,
): Promise<ActionResult> {
  const auth = await actionSession(true);
  if ('error' in auth) return fail(auth.error!);
  try {
    await setAssignmentStatus(auth.session.supabase, assignmentId, status, note?.trim() || undefined);
    revalidate(missionId);
    return { ok: true, message: status === 'completed' ? 'Missão marcada como cumprida.' : status === 'not_completed' ? 'Marcada como não cumprida.' : 'Status redefinido.' };
  } catch (e) {
    return fail(e instanceof ServiceError ? e.message : 'Não foi possível atualizar.');
  }
}
