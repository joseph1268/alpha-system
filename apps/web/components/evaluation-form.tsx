'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Check, FileWarning, Save, SendHorizonal } from 'lucide-react';
import type { EvaluationCategory, EvaluationItemInput, Score, ScoreLevel } from '@alphas/types';
import { MAX_WEEKLY_SCORE, MIN_COMMENT_LENGTH, calculateTotal, formatLongDate, validateForFinalize } from '@alphas/shared';
import { Button } from '@/components/ui/button';
import { Textarea, Field } from '@/components/ui/field';
import { ErrorNote, InfoNote } from '@/components/ui/states';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { requestCorrectionAction, saveEvaluationAction } from '@/app/actions/evaluations';

type ItemState = { score: Score | null; comment: string };

const SCORE_STYLE: Record<number, string> = {
  0: 'data-[on=true]:border-danger data-[on=true]:bg-danger/15 data-[on=true]:text-ice',
  20: 'data-[on=true]:border-warning data-[on=true]:bg-warning/15 data-[on=true]:text-ice',
  40: 'data-[on=true]:border-success data-[on=true]:bg-success/15 data-[on=true]:text-ice',
};

export function EvaluationForm({
  memberId,
  memberName,
  sunday,
  categories,
  scoreLevels,
  initial,
  mode,
  evaluationId,
}: {
  memberId: string;
  memberName: string;
  sunday: string;
  categories: EvaluationCategory[];
  scoreLevels: ScoreLevel[];
  initial: Record<string, ItemState>;
  mode: 'evaluate' | 'correct';
  evaluationId?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [items, setItems] = useState<Record<string, ItemState>>(() =>
    Object.fromEntries(categories.map((c) => [c.id, initial[c.id] ?? { score: null, comment: '' }])),
  );
  const [showMissing, setShowMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | undefined>();
  const [dirty, setDirty] = useState(false);

  const list = useMemo(
    () => categories.map((c) => ({ category_id: c.id, score: items[c.id]?.score ?? null, comment: items[c.id]?.comment ?? '' })),
    [categories, items],
  );
  const total = calculateTotal(list);
  const validation = validateForFinalize(list, categories);
  const missing = new Map(validation.missing.map((m) => [m.category_id, m]));
  const complete = categories.length - validation.missing.length;
  const levelLabel = new Map(scoreLevels.map((l) => [l.points, l]));

  function update(categoryId: string, patch: Partial<ItemState>) {
    setItems((prev) => ({ ...prev, [categoryId]: { ...prev[categoryId]!, ...patch } }));
    setDirty(true);
  }

  function payload(): EvaluationItemInput[] {
    return list.map((i) => ({ category_id: i.category_id, score: i.score as Score | null, comment: i.comment.trim() || null }));
  }

  function submit(finalize: boolean) {
    setError(null);
    if (finalize && !validation.ok) {
      setShowMissing(true);
      setError(`Faltam ${validation.missing.length} categoria(s): ${validation.missing.map((m) => m.name).join(', ')}.`);
      document.getElementById(`cat-${validation.missing[0]!.category_id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    start(async () => {
      if (mode === 'correct') {
        const res = await requestCorrectionAction({ evaluationId: evaluationId!, memberId, sunday, items: payload(), reason });
        if (!res.ok) {
          setError(res.error);
          setReasonError(res.fieldErrors?.reason);
          return;
        }
        toast.success(res.message);
        router.push(`/avaliacoes/minhas/${evaluationId}`);
        router.refresh();
        return;
      }
      const res = await saveEvaluationAction({ memberId, sunday, items: payload(), finalize });
      if (!res.ok) {
        setError(res.error);
        if (finalize) setShowMissing(true);
        return;
      }
      setDirty(false);
      toast.success(res.message);
      if (finalize) {
        router.push(res.data!.nextMemberId ? `/avaliacoes/lancar/${res.data!.nextMemberId}?domingo=${sunday}` : `/avaliacoes?domingo=${sunday}`);
      }
      router.refresh();
    });
  }

  return (
    <div className="pb-28">
      <p className="mb-4 text-sm text-mist">
        Domingo, {formatLongDate(sunday).replace(/^domingo, /, '')} · Avaliando <strong className="text-ice">{memberName}</strong>
      </p>

      {mode === 'correct' && (
        <InfoNote className="mb-4">
          Esta avaliação já foi finalizada. A correção exige um motivo, gera uma nova versão e fica registrada na auditoria com os valores anteriores.
        </InfoNote>
      )}
      {error && <div className="mb-4"><ErrorNote>{error}</ErrorNote></div>}

      <ol className="grid gap-4 lg:grid-cols-2">
        {categories.map((c, idx) => {
          const item = items[c.id]!;
          const miss = showMissing ? missing.get(c.id) : undefined;
          const commentLen = item.comment.trim().length;
          return (
            <li
              key={c.id}
              id={`cat-${c.id}`}
              className={cn(
                'rounded-[var(--radius-panel)] border bg-graphite p-4 transition-colors',
                miss ? 'border-danger/70' : item.score !== null && commentLen >= MIN_COMMENT_LENGTH ? 'border-success/40' : 'border-metal/70',
              )}
            >
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-semibold leading-tight">
                    <span className="mr-2 text-mist tabular">{idx + 1}.</span>
                    {c.name}
                  </h3>
                  {c.description && <p className="mt-0.5 text-[12.5px] text-mist">{c.description}</p>}
                </div>
                {item.score !== null && commentLen >= MIN_COMMENT_LENGTH && <Check className="size-5 shrink-0 text-success" aria-label="Categoria completa" />}
              </div>

              <div role="radiogroup" aria-label={`Pontuação de ${c.name}`} className="grid grid-cols-3 gap-2">
                {([0, 20, 40] as const).map((p) => {
                  const on = item.score === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      data-on={on}
                      onClick={() => update(c.id, { score: p })}
                      className={cn(
                        'flex flex-col items-center rounded-[var(--radius-control)] border border-metal px-2 py-2 text-mist transition-colors hover:border-metal-light hover:text-ice cursor-pointer',
                        SCORE_STYLE[p],
                      )}
                    >
                      <span className="font-display text-2xl font-bold leading-none tabular">{p}</span>
                      <span className="mt-1 text-center text-[11px] leading-tight">{levelLabel.get(p)?.label}</span>
                    </button>
                  );
                })}
              </div>
              {miss?.missingScore && <p className="mt-1.5 text-[12.5px] text-danger" role="alert">Escolha a pontuação.</p>}

              <Field
                label="Comentário (obrigatório)"
                htmlFor={`comment-${c.id}`}
                className="mt-3"
                error={miss?.missingComment ? `Explique o motivo da pontuação (mín. ${MIN_COMMENT_LENGTH} caracteres).` : undefined}
                hint={`Seja claro, construtivo e respeitoso. ${commentLen}/1000`}
              >
                <Textarea
                  id={`comment-${c.id}`}
                  value={item.comment}
                  maxLength={1000}
                  rows={2}
                  className="min-h-[64px]"
                  aria-invalid={!!miss?.missingComment}
                  placeholder={item.score === 40 ? 'Ex.: Cumpriu totalmente e demonstrou comprometimento.' : item.score === 20 ? 'Ex.: Cumpriu em parte. Precisa ter mais atenção em…' : 'Descreva o que aconteceu e como melhorar.'}
                  onChange={(e) => update(c.id, { comment: e.target.value })}
                />
              </Field>
            </li>
          );
        })}
      </ol>

      {mode === 'correct' && (
        <Field label="Motivo da correção" htmlFor="reason" required error={reasonError} className="mt-6" hint="Mínimo de 10 caracteres. Ficará registrado na auditoria.">
          <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: Pontualidade foi lançada incorretamente." />
        </Field>
      )}

      {/* Barra de ações fixa */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-metal bg-abyss/95 backdrop-blur lg:left-[248px]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="min-w-[180px] flex-1">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-3xl font-bold leading-none tabular">{total}</span>
              <span className="text-sm text-mist">/ {MAX_WEEKLY_SCORE} pts</span>
              <span className="ml-auto text-[12.5px] text-mist tabular">{complete}/8 completas</span>
            </div>
            <Progress value={total} max={MAX_WEEKLY_SCORE} className="mt-2" />
          </div>
          <div className="flex gap-2">
            {mode === 'evaluate' ? (
              <>
                <Button variant="secondary" loading={pending} onClick={() => submit(false)} disabled={!dirty && pending}>
                  {!pending && <Save />}Salvar rascunho
                </Button>
                <Button loading={pending} onClick={() => submit(true)}>
                  {!pending && <SendHorizonal />}Finalizar
                </Button>
              </>
            ) : (
              <Button loading={pending} onClick={() => submit(true)}>
                {!pending && <FileWarning />}Aplicar correção
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
