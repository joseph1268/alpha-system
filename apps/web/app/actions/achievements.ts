'use server';

import { revalidatePath } from 'next/cache';
import { achievementSchema, fieldErrors, grantAchievementSchema } from '@alphas/validation';
import { ServiceError, createAchievement, grantAchievement, revokeAchievement, updateAchievement } from '@alphas/shared';
import type { Json } from '@alphas/types';
import { actionSession } from '@/lib/auth';
import { fail, type ActionResult } from '@/lib/action-result';
import { removeImage, uploadImage } from '@/lib/photos';
import { unit } from '@/lib/unit';

function revalidate() {
  revalidatePath('/conquistas');
  revalidatePath('/dashboard');
  revalidatePath('/integrantes', 'layout');
}

export async function saveAchievementAction(id: string | null, fd: FormData): Promise<ActionResult> {
  const auth = await actionSession(true);
  if ('error' in auth) return fail(auth.error!);
  const parsed = achievementSchema.safeParse({
    key: fd.get('key'),
    name: fd.get('name'),
    description: fd.get('description'),
    criteria: fd.get('criteria'),
    icon: fd.get('icon') || undefined,
    color: fd.get('color') || undefined,
    rule: fd.get('rule'),
    rule_category_key: (fd.get('rule_category_key') as string) || undefined,
    rule_streak: (fd.get('rule_streak') as string) || undefined,
    active: fd.get('active') === 'on',
  });
  if (!parsed.success) return fail('Verifique os campos destacados.', fieldErrors(parsed.error));
  const { rule_category_key, rule_streak, ...data } = parsed.data;
  if (data.rule === 'category_streak' && !rule_category_key) return fail('Escolha a categoria da sequência.', { rule_category_key: 'Escolha a categoria.' });
  const rule_params: Json =
    data.rule === 'category_streak' ? { category_key: rule_category_key!, streak: rule_streak ?? 4 }
    : data.rule === 'improvement_streak' ? { streak: rule_streak ?? 3 }
    : {};
  const { supabase } = auth.session;
  const file = fd.get('image');
  const currentPath = (fd.get('current_image') as string) || null;
  try {
    let image_path: string | null | undefined;
    if (file instanceof File && file.size > 0) image_path = await uploadImage(supabase, unit.buckets.achievementImages, 'badges', file, true);
    else if (fd.get('remove_image') === 'on') image_path = null;
    if (id) {
      const { key: _k, ...patch } = data;
      await updateAchievement(supabase, id, { ...patch, rule_params, ...(image_path !== undefined ? { image_path } : {}) });
      if (image_path !== undefined && currentPath) await removeImage(supabase, unit.buckets.achievementImages, currentPath);
    } else {
      await createAchievement(supabase, { ...data, rule_params, image_path: image_path ?? null });
    }
    revalidate();
    return { ok: true, message: id ? 'Conquista atualizada.' : 'Conquista criada.' };
  } catch (e) {
    return fail(e instanceof ServiceError || e instanceof Error ? e.message : 'Não foi possível salvar.');
  }
}

export async function grantAchievementAction(input: { member_id: string; achievement_id: string; note?: string }): Promise<ActionResult> {
  const auth = await actionSession(true);
  if ('error' in auth) return fail(auth.error!);
  const parsed = grantAchievementSchema.safeParse(input);
  if (!parsed.success) return fail('Verifique os campos.', fieldErrors(parsed.error));
  try {
    await grantAchievement(auth.session.supabase, {
      memberId: parsed.data.member_id,
      achievementId: parsed.data.achievement_id,
      note: parsed.data.note ?? null,
      grantedBy: auth.session.userId,
    });
    revalidate();
    return { ok: true, message: 'Conquista concedida. O integrante foi avisado.' };
  } catch (e) {
    return fail(e instanceof ServiceError ? e.message : 'Não foi possível conceder.');
  }
}

export async function revokeAchievementAction(id: string): Promise<ActionResult> {
  const auth = await actionSession(true);
  if ('error' in auth) return fail(auth.error!);
  try {
    await revokeAchievement(auth.session.supabase, id);
    revalidate();
    return { ok: true, message: 'Conquista removida.' };
  } catch (e) {
    return fail(e instanceof ServiceError ? e.message : 'Não foi possível remover.');
  }
}
