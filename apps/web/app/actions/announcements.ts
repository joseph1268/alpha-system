'use server';

import { revalidatePath } from 'next/cache';
import { announcementSchema, fieldErrors } from '@alphas/validation';
import { ServiceError, createAnnouncement, deleteAnnouncement, updateAnnouncement } from '@alphas/shared';
import { actionSession } from '@/lib/auth';
import { fail, type ActionResult } from '@/lib/action-result';
import { removeImage, uploadImage } from '@/lib/photos';
import { unit } from '@/lib/unit';

function revalidate() {
  revalidatePath('/mural');
  revalidatePath('/dashboard');
}

export async function saveAnnouncementAction(id: string | null, fd: FormData): Promise<ActionResult> {
  const auth = await actionSession(true);
  if ('error' in auth) return fail(auth.error!);
  const parsed = announcementSchema.safeParse({
    title: fd.get('title'),
    body: fd.get('body'),
    category: fd.get('category'),
    pinned: fd.get('pinned') === 'on',
  });
  if (!parsed.success) return fail('Verifique os campos destacados.', fieldErrors(parsed.error));
  const { supabase, userId, profile } = auth.session;
  const file = fd.get('image');
  const removeCurrent = fd.get('remove_image') === 'on';
  const currentPath = (fd.get('current_image') as string) || null;
  try {
    let image_path: string | null | undefined = undefined;
    if (file instanceof File && file.size > 0) {
      image_path = await uploadImage(supabase, unit.buckets.announcementImages, 'mural', file);
    } else if (removeCurrent) {
      image_path = null;
    }
    if (id) {
      await updateAnnouncement(supabase, id, { ...parsed.data, ...(image_path !== undefined ? { image_path } : {}) });
      if (image_path !== undefined && currentPath) await removeImage(supabase, unit.buckets.announcementImages, currentPath);
    } else {
      await createAnnouncement(supabase, { ...parsed.data, image_path: image_path ?? null, author_id: userId, author_name: profile.full_name });
    }
    revalidate();
    return { ok: true, message: id ? 'Publicação atualizada.' : 'Publicado no mural. Os integrantes foram avisados.' };
  } catch (e) {
    return fail(e instanceof ServiceError || e instanceof Error ? e.message : 'Não foi possível publicar.');
  }
}

export async function deleteAnnouncementAction(id: string, imagePath: string | null): Promise<ActionResult> {
  const auth = await actionSession(true);
  if ('error' in auth) return fail(auth.error!);
  try {
    await deleteAnnouncement(auth.session.supabase, id);
    await removeImage(auth.session.supabase, unit.buckets.announcementImages, imagePath);
    revalidate();
    return { ok: true, message: 'Publicação removida.' };
  } catch (e) {
    return fail(e instanceof ServiceError ? e.message : 'Não foi possível remover.');
  }
}
