'use server';

import { revalidatePath } from 'next/cache';
import { eraseMemberSchema, fieldErrors, memberSchema } from '@alphas/validation';
import { createMember, setMemberStatus, updateMember, ServiceError } from '@alphas/shared';
import { actionSession } from '@/lib/auth';
import { getAdminClient } from '@/lib/supabase/admin';
import { removeImage, uploadImage } from '@/lib/photos';
import { fail, type ActionResult } from '@/lib/action-result';
import { unit } from '@/lib/unit';

function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === 'string' ? v : '';
}

/** Cria ou atualiza integrante (dados básicos + privados + foto). */
export async function saveMemberAction(memberId: string | null, fd: FormData): Promise<ActionResult<{ id: string }>> {
  const auth = await actionSession(true);
  if ('error' in auth) return fail(auth.error!);
  const { supabase } = auth.session;

  const parsed = memberSchema.safeParse({
    full_name: str(fd, 'full_name'),
    birth_date: str(fd, 'birth_date'),
    entry_date: str(fd, 'entry_date'),
    current_class: str(fd, 'current_class'),
    status: str(fd, 'status') || 'active',
    phone: str(fd, 'phone'),
    guardian_name: str(fd, 'guardian_name'),
    guardian_phone: str(fd, 'guardian_phone'),
    address: str(fd, 'address'),
    additional_info: str(fd, 'additional_info'),
  });
  if (!parsed.success) return fail('Verifique os campos destacados.', fieldErrors(parsed.error));
  const d = parsed.data;
  const base = { full_name: d.full_name, birth_date: d.birth_date, entry_date: d.entry_date, current_class: d.current_class, status: d.status };
  const priv = {
    phone: d.phone ?? null,
    guardian_name: d.guardian_name ?? null,
    guardian_phone: d.guardian_phone ?? null,
    address: d.address ?? null,
    additional_info: d.additional_info ?? null,
  };

  try {
    const member = memberId
      ? await updateMember(supabase, memberId, base, priv)
      : await createMember(supabase, { ...base, created_by: auth.session.userId }, priv);

    const photo = fd.get('photo');
    const removePhoto = str(fd, 'remove_photo') === '1';
    if (photo instanceof File && photo.size > 0) {
      const path = await uploadImage(supabase, unit.buckets.memberPhotos, member.id, photo);
      await updateMember(supabase, member.id, { photo_path: path });
      await removeImage(supabase, unit.buckets.memberPhotos, member.photo_path);
    } else if (removePhoto && member.photo_path) {
      await updateMember(supabase, member.id, { photo_path: null });
      await removeImage(supabase, unit.buckets.memberPhotos, member.photo_path);
    }
    revalidatePath('/integrantes');
    revalidatePath(`/integrantes/${member.id}`);
    return { ok: true, data: { id: member.id }, message: memberId ? 'Cadastro atualizado.' : 'Integrante cadastrado.' };
  } catch (e) {
    return fail(e instanceof Error ? e.message : 'Não foi possível salvar.');
  }
}

export async function setMemberStatusAction(memberId: string, status: 'active' | 'inactive'): Promise<ActionResult> {
  const auth = await actionSession(true);
  if ('error' in auth) return fail(auth.error!);
  try {
    await setMemberStatus(auth.session.supabase, memberId, status);
    revalidatePath('/integrantes');
    revalidatePath(`/integrantes/${memberId}`);
    return { ok: true, message: status === 'active' ? 'Integrante reativado.' : 'Integrante desativado.' };
  } catch (e) {
    return fail(e instanceof ServiceError ? e.message : 'Não foi possível alterar a situação.');
  }
}

/** LGPD: exporta todos os dados do integrante (JSON). */
export async function exportMemberDataAction(memberId: string): Promise<ActionResult<{ json: string; filename: string }>> {
  const auth = await actionSession(true);
  if ('error' in auth) return fail(auth.error!);
  const { data, error } = await auth.session.supabase.rpc('export_member_data', { p_member_id: memberId });
  if (error) return fail(error.message);
  return { ok: true, data: { json: JSON.stringify(data, null, 2), filename: `alphas-dados-integrante-${memberId}.json` } };
}

/** LGPD: eliminação definitiva (cadastro, histórico, foto e conta de acesso). */
export async function eraseMemberAction(memberId: string, input: { reason: string; confirmation: string }): Promise<ActionResult> {
  const auth = await actionSession(true);
  if ('error' in auth) return fail(auth.error!);
  const parsed = eraseMemberSchema.safeParse(input);
  if (!parsed.success) return fail('Verifique os campos.', fieldErrors(parsed.error));

  const { data, error } = await auth.session.supabase.rpc('erase_member', { p_member_id: memberId, p_reason: parsed.data.reason });
  if (error) return fail(error.message);
  const result = data as { profile_ids: string[]; photo_path: string | null };
  await removeImage(auth.session.supabase, unit.buckets.memberPhotos, result.photo_path);
  if (result.profile_ids.length) {
    const admin = getAdminClient();
    for (const id of result.profile_ids) await admin.auth.admin.deleteUser(id);
  }
  revalidatePath('/integrantes');
  return { ok: true, message: 'Dados do integrante eliminados definitivamente.' };
}
