'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Save } from 'lucide-react';
import type { AgendaEvent, EventCategory } from '@alphas/types';
import { todayInSaoPaulo } from '@alphas/shared';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { Panel, PanelBody } from '@/components/ui/panel';
import { ErrorNote } from '@/components/ui/states';
import { saveEventAction } from '@/app/actions/events';

export function EventForm({ event, categories, defaultResponsible }: { event?: AgendaEvent; categories: EventCategory[]; defaultResponsible: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const data = Object.fromEntries([...new FormData(e.currentTarget).entries()].map(([k, v]) => [k, String(v)]));
        setError(null);
        start(async () => {
          const res = await saveEventAction(event?.id ?? null, data);
          if (!res.ok) {
            setError(res.error);
            setErrors(res.fieldErrors ?? {});
            return;
          }
          toast.success(res.message);
          router.push(`/agenda/${res.data!.id}`);
          router.refresh();
        });
      }}
    >
      <Panel>
        <PanelBody className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {error && <div className="sm:col-span-2 lg:col-span-4"><ErrorNote>{error}</ErrorNote></div>}
          <Field label="Nome do evento" htmlFor="title" required error={errors.title} className="sm:col-span-2">
            <Input id="title" name="title" defaultValue={event?.title} aria-invalid={!!errors.title} />
          </Field>
          <Field label="Categoria" htmlFor="category_id" required error={errors.category_id}>
            <Select id="category_id" name="category_id" defaultValue={event?.category_id ?? ''} aria-invalid={!!errors.category_id}>
              <option value="" disabled>Selecione</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <Field label="Responsável" htmlFor="responsible" required error={errors.responsible}>
            <Input id="responsible" name="responsible" defaultValue={event?.responsible ?? defaultResponsible} />
          </Field>
          <Field label="Data" htmlFor="event_date" required error={errors.event_date}>
            <Input id="event_date" name="event_date" type="date" defaultValue={event?.event_date ?? todayInSaoPaulo()} />
          </Field>
          <Field label="Início" htmlFor="start_time" required error={errors.start_time}>
            <Input id="start_time" name="start_time" type="time" defaultValue={event?.start_time?.slice(0, 5) ?? '09:00'} />
          </Field>
          <Field label="Término" htmlFor="end_time" required error={errors.end_time}>
            <Input id="end_time" name="end_time" type="time" defaultValue={event?.end_time?.slice(0, 5) ?? '11:00'} aria-invalid={!!errors.end_time} />
          </Field>
          <Field label="Local" htmlFor="location" required error={errors.location}>
            <Input id="location" name="location" defaultValue={event?.location} aria-invalid={!!errors.location} />
          </Field>
          <Field label="Descrição" htmlFor="description" error={errors.description} className="sm:col-span-2">
            <Textarea id="description" name="description" defaultValue={event?.description} />
          </Field>
          <Field label="Objetivo" htmlFor="objective" error={errors.objective} className="sm:col-span-2">
            <Textarea id="objective" name="objective" defaultValue={event?.objective} />
          </Field>
          <Field label="Materiais necessários" htmlFor="materials" error={errors.materials} className="sm:col-span-2" hint="Visível para todos os integrantes.">
            <Textarea id="materials" name="materials" defaultValue={event?.materials} placeholder="Ex.: Bíblia, uniforme de gala, lanterna" />
          </Field>
          <Field label="Observações" htmlFor="notes" error={errors.notes} className="sm:col-span-2">
            <Textarea id="notes" name="notes" defaultValue={event?.notes} />
          </Field>
        </PanelBody>
      </Panel>
      <div className="mt-4 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={() => router.back()}>Cancelar</Button>
        <Button type="submit" loading={pending}>{!pending && <Save />}{event ? 'Salvar alterações' : 'Criar evento'}</Button>
      </div>
    </form>
  );
}
