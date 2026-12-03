'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Save } from 'lucide-react';
import type { Mission } from '@alphas/types';
import { addDays, todayInSaoPaulo } from '@alphas/shared';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/field';
import { Panel, PanelBody } from '@/components/ui/panel';
import { ErrorNote, InfoNote } from '@/components/ui/states';
import { saveMissionAction } from '@/app/actions/missions';

export function MissionForm({
  mission,
  assigned = [],
  members,
  achievements,
  defaultResponsible,
}: {
  mission?: Mission;
  assigned?: string[];
  members: Array<{ id: string; name: string }>;
  achievements: Array<{ id: string; name: string }>;
  defaultResponsible: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [type, setType] = useState<'individual' | 'collective'>(mission?.mission_type ?? 'individual');
  const [selected, setSelected] = useState<Set<string>>(new Set(assigned));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const today = todayInSaoPaulo();

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const data = {
          title: String(fd.get('title') ?? ''),
          description: String(fd.get('description') ?? ''),
          start_date: String(fd.get('start_date') ?? ''),
          due_date: String(fd.get('due_date') ?? ''),
          responsible: String(fd.get('responsible') ?? ''),
          mission_type: type,
          completion_criteria: String(fd.get('completion_criteria') ?? ''),
          achievement_id: String(fd.get('achievement_id') ?? ''),
          member_ids: [...selected],
        };
        setError(null);
        start(async () => {
          const res = await saveMissionAction(mission?.id ?? null, data);
          if (!res.ok) {
            setError(res.error);
            setErrors(res.fieldErrors ?? {});
            return;
          }
          toast.success(res.message);
          router.push(`/missoes/${res.data!.id}`);
          router.refresh();
        });
      }}
    >
      <Panel>
        <PanelBody className="grid gap-4 sm:grid-cols-2">
          {error && <div className="sm:col-span-2"><ErrorNote>{error}</ErrorNote></div>}
          <Field label="Nome da missão" htmlFor="title" required error={errors.title} className="sm:col-span-2">
            <Input id="title" name="title" defaultValue={mission?.title} placeholder="Ex.: Ler o livro de Marcos" />
          </Field>
          <Field label="Descrição" htmlFor="description" required error={errors.description} className="sm:col-span-2">
            <Textarea id="description" name="description" defaultValue={mission?.description} />
          </Field>
          <Field label="Início" htmlFor="start_date" required error={errors.start_date}>
            <Input id="start_date" name="start_date" type="date" defaultValue={mission?.start_date ?? today} />
          </Field>
          <Field label="Prazo final" htmlFor="due_date" required error={errors.due_date}>
            <Input id="due_date" name="due_date" type="date" defaultValue={mission?.due_date ?? addDays(today, 14)} />
          </Field>
          <Field label="Responsável" htmlFor="responsible" required error={errors.responsible}>
            <Input id="responsible" name="responsible" defaultValue={mission?.responsible ?? defaultResponsible} />
          </Field>
          <Field label="Conquista vinculada" htmlFor="achievement_id" hint="Concedida automaticamente a quem cumprir a missão.">
            <Select id="achievement_id" name="achievement_id" defaultValue={mission?.achievement_id ?? ''}>
              <option value="">Nenhuma</option>
              {achievements.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </Select>
          </Field>
          <Field label="Critério de conclusão" htmlFor="completion_criteria" required error={errors.completion_criteria} className="sm:col-span-2">
            <Textarea id="completion_criteria" name="completion_criteria" defaultValue={mission?.completion_criteria} placeholder="Ex.: Apresentar um resumo oral na reunião de domingo." />
          </Field>
          <fieldset className="sm:col-span-2">
            <legend className="mb-2 text-[13px] font-medium text-ice/90">Tipo</legend>
            <div className="flex gap-2">
              {(['individual', 'collective'] as const).map((t) => (
                <label key={t} className="flex cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-metal px-3 py-2 text-sm has-[:checked]:border-brand-light has-[:checked]:bg-brand/15">
                  <input type="radio" name="mission_type" value={t} checked={type === t} onChange={() => setType(t)} className="accent-brand-light" disabled={!!mission} />
                  {t === 'individual' ? 'Individual' : 'Coletiva (toda a unidade)'}
                </label>
              ))}
            </div>
          </fieldset>
          {type === 'individual' ? (
            <fieldset className="sm:col-span-2">
              <legend className="mb-2 text-[13px] font-medium text-ice/90">Integrantes <span className="text-danger">*</span></legend>
              {errors.member_ids && <p className="mb-2 text-[12.5px] text-danger" role="alert">{errors.member_ids}</p>}
              <div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
                {members.map((m) => {
                  const locked = assigned.includes(m.id);
                  return (
                    <label key={m.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-graphite-2">
                      <Checkbox
                        checked={selected.has(m.id)}
                        disabled={locked}
                        onChange={(e) => setSelected((s) => {
                          const n = new Set(s);
                          if (e.target.checked) n.add(m.id); else n.delete(m.id);
                          return n;
                        })}
                      />
                      {m.name}
                    </label>
                  );
                })}
              </div>
              {mission && <p className="mt-2 text-[12px] text-mist">Integrantes já atribuídos não podem ser removidos aqui; o histórico da missão é preservado.</p>}
            </fieldset>
          ) : (
            <div className="sm:col-span-2"><InfoNote>Missões coletivas são atribuídas a todos os integrantes ativos.</InfoNote></div>
          )}
        </PanelBody>
      </Panel>
      <div className="mt-4 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={() => router.back()}>Cancelar</Button>
        <Button type="submit" loading={pending}>{!pending && <Save />}{mission ? 'Salvar alterações' : 'Criar missão'}</Button>
      </div>
    </form>
  );
}
