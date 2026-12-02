'use server';

import { revalidatePath } from 'next/cache';
import { categoryEditSchema, fieldErrors, scoreLevelSchema, settingsSchema } from '@alphas/validation';
import { ServiceError, updateCategory, updateScoreLevel, updateSettings } from '@alphas/shared';
import { actionSession } from '@/lib/auth';
import { fail, type ActionResult } from '@/lib/action-result';

export async function saveUnitSettingsAction(input: { member_ranking_visibility: string; correction_requires_second_leader: boolean }): Promise<ActionResult> {
  const auth = await actionSession(true);
  if ('error' in auth) return fail(auth.error!);
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return fail('Valores inválidos.', fieldErrors(parsed.error));
  try {
    await updateSettings(auth.session.supabase, { ...parsed.data, updated_by: auth.session.userId });
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Configurações salvas.' };
  } catch (e) {
    return fail(e instanceof ServiceError ? e.message : 'Não foi possível salvar.');
  }
}

export async function saveCategoryAction(id: string, input: { name: string; description: string }): Promise<ActionResult> {
  const auth = await actionSession(true);
  if ('error' in auth) return fail(auth.error!);
  const parsed = categoryEditSchema.safeParse(input);
  if (!parsed.success) return fail('Verifique os campos.', fieldErrors(parsed.error));
  try {
    await updateCategory(auth.session.supabase, id, parsed.data);
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Categoria atualizada.' };
  } catch (e) {
    return fail(e instanceof ServiceError ? e.message : 'Não foi possível salvar.');
  }
}

export async function saveScoreLevelAction(input: { points: number; label: string; description: string }): Promise<ActionResult> {
  const auth = await actionSession(true);
  if ('error' in auth) return fail(auth.error!);
  const parsed = scoreLevelSchema.safeParse(input);
  if (!parsed.success) return fail('Verifique os campos.', fieldErrors(parsed.error));
  try {
    await updateScoreLevel(auth.session.supabase, parsed.data.points, { label: parsed.data.label, description: parsed.data.description });
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Descrição da pontuação atualizada.' };
  } catch (e) {
    return fail(e instanceof ServiceError ? e.message : 'Não foi possível salvar.');
  }
}
