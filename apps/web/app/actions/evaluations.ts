'use server';

import { revalidatePath } from 'next/cache';
import type { EvaluationItemInput } from '@alphas/types';
import { correctionSchema, evaluationDraftSchema, evaluationFinalSchema, fieldErrors } from '@alphas/validation';
import {
  ServiceError, deleteEvaluationDraft, requestCorrection, reviewCorrection, saveEvaluation,
} from '@alphas/shared';
import { actionSession } from '@/lib/auth';
import { fail, type ActionResult } from '@/lib/action-result';

function revalidateEvaluations() {
  revalidatePath('/avaliacoes');
  revalidatePath('/dashboard');
  revalidatePath('/ranking');
}

export async function saveEvaluationAction(input: {
  memberId: string;
  sunday: string;
  items: EvaluationItemInput[];
  finalize: boolean;
}): Promise<ActionResult<{ id: string; nextMemberId: string | null }>> {
  const auth = await actionSession(true);
  if ('error' in auth) return fail(auth.error!);
  const { supabase } = auth.session;

  const payload = { member_id: input.memberId, sunday_date: input.sunday, items: input.items };
  const parsed = input.finalize ? evaluationFinalSchema.safeParse(payload) : evaluationDraftSchema.safeParse(payload);
  if (!parsed.success) {
    return fail(
      input.finalize ? 'Para finalizar, preencha a pontuação e o comentário (mín. 5 caracteres) de todas as categorias.' : 'Dados inválidos.',
      fieldErrors(parsed.error),
    );
  }

  try {
    const id = await saveEvaluation(supabase, {
      memberId: input.memberId,
      sunday: input.sunday,
      items: parsed.data.items as EvaluationItemInput[],
      finalize: input.finalize,
    });

    let nextMemberId: string | null = null;
    if (input.finalize) {
      const [{ data: members }, { data: done }] = await Promise.all([
        supabase.from('members').select('id, full_name').eq('status', 'active').order('full_name'),
        supabase.from('evaluations').select('member_id').eq('sunday_date', input.sunday).eq('status', 'finalized'),
      ]);
      const doneIds = new Set((done ?? []).map((d) => d.member_id));
      nextMemberId = (members ?? []).find((m) => !doneIds.has(m.id) && m.id !== input.memberId)?.id ?? null;
    }
    revalidateEvaluations();
    revalidatePath(`/integrantes/${input.memberId}`);
    return { ok: true, data: { id, nextMemberId }, message: input.finalize ? 'Avaliação finalizada.' : 'Rascunho salvo.' };
  } catch (e) {
    return fail(e instanceof ServiceError ? e.message : 'Não foi possível salvar a avaliação.');
  }
}

export async function deleteDraftAction(evaluationId: string): Promise<ActionResult> {
  const auth = await actionSession(true);
  if ('error' in auth) return fail(auth.error!);
  try {
    await deleteEvaluationDraft(auth.session.supabase, evaluationId);
    revalidateEvaluations();
    return { ok: true, message: 'Rascunho descartado.' };
  } catch (e) {
    return fail(e instanceof ServiceError ? e.message : 'Não foi possível descartar.');
  }
}

export async function requestCorrectionAction(input: {
  evaluationId: string;
  memberId: string;
  sunday: string;
  items: EvaluationItemInput[];
  reason: string;
}): Promise<ActionResult<{ status: 'pending' | 'approved' }>> {
  const auth = await actionSession(true);
  if ('error' in auth) return fail(auth.error!);
  const reason = correctionSchema.safeParse({ reason: input.reason });
  const items = evaluationFinalSchema.safeParse({ member_id: input.memberId, sunday_date: input.sunday, items: input.items });
  if (!reason.success || !items.success) {
    return fail('Verifique o motivo e preencha todas as categorias.', {
      ...(reason.success ? {} : fieldErrors(reason.error)),
      ...(items.success ? {} : fieldErrors(items.error)),
    });
  }
  try {
    const res = await requestCorrection(auth.session.supabase, {
      evaluationId: input.evaluationId,
      items: items.data.items as EvaluationItemInput[],
      reason: reason.data.reason,
    });
    revalidateEvaluations();
    revalidatePath(`/avaliacoes/minhas/${input.evaluationId}`);
    return {
      ok: true,
      data: { status: res.status },
      message: res.status === 'approved' ? 'Correção aplicada e registrada na auditoria.' : 'Correção enviada para aprovação de outro líder.',
    };
  } catch (e) {
    return fail(e instanceof ServiceError ? e.message : 'Não foi possível solicitar a correção.');
  }
}

export async function reviewCorrectionAction(correctionId: string, approve: boolean, note?: string): Promise<ActionResult> {
  const auth = await actionSession(true);
  if ('error' in auth) return fail(auth.error!);
  try {
    await reviewCorrection(auth.session.supabase, correctionId, approve, note);
    revalidateEvaluations();
    revalidatePath('/avaliacoes/correcoes');
    return { ok: true, message: approve ? 'Correção aprovada e aplicada.' : 'Correção rejeitada.' };
  } catch (e) {
    return fail(e instanceof ServiceError ? e.message : 'Não foi possível analisar a correção.');
  }
}
