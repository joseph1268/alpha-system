'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Camera, Save, Trash2 } from 'lucide-react';
import type { Member, MemberPrivate } from '@alphas/types';
import { MEMBER_CLASSES, calculateAge, isISODate, todayInSaoPaulo } from '@alphas/shared';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { Panel, PanelBody, PanelHeader } from '@/components/ui/panel';
import { Avatar } from '@/components/ui/avatar';
import { ErrorNote } from '@/components/ui/states';
import { saveMemberAction } from '@/app/actions/members';

export function MemberForm({ member, priv, photoUrl }: { member?: Member; priv?: MemberPrivate | null; photoUrl?: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(photoUrl ?? null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [birth, setBirth] = useState(member?.birth_date ?? '');
  const fileRef = useRef<HTMLInputElement>(null);
  const name = member?.full_name ?? 'Novo integrante';

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) {
      toast.error('Use uma imagem JPG, PNG ou WEBP.');
      e.target.value = '';
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      toast.error('A imagem deve ter no máximo 5 MB.');
      e.target.value = '';
      return;
    }
    setPreview(URL.createObjectURL(f));
    setRemovePhoto(false);
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        if (removePhoto) fd.set('remove_photo', '1');
        setError(null);
        start(async () => {
          const res = await saveMemberAction(member?.id ?? null, fd);
          if (!res.ok) {
            setError(res.error);
            setErrors(res.fieldErrors ?? {});
            return;
          }
          toast.success(res.message);
          router.push(`/integrantes/${res.data!.id}`);
          router.refresh();
        });
      }}
      className="grid gap-6 lg:grid-cols-[280px_1fr]"
    >
      <Panel className="h-fit">
        <PanelBody className="flex flex-col items-center gap-4 text-center">
          <Avatar name={name} src={preview} size="xl" ring="ring-2 ring-metal" />
          <input ref={fileRef} type="file" name="photo" accept="image/jpeg,image/png,image/webp" className="sr-only" id="photo" onChange={onFile} />
          <div className="flex flex-wrap justify-center gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
              <Camera />{preview ? 'Trocar foto' : 'Adicionar foto'}
            </Button>
            {preview && (
              <Button type="button" variant="ghost" size="sm" onClick={() => { setPreview(null); setRemovePhoto(true); if (fileRef.current) fileRef.current.value = ''; }}>
                <Trash2 />Remover
              </Button>
            )}
          </div>
          <p className="text-[12px] text-mist">JPG, PNG ou WEBP até 5 MB. A foto é privada e exibida apenas a usuários autenticados.</p>
        </PanelBody>
      </Panel>

      <div className="flex flex-col gap-6">
        {error && <ErrorNote>{error}</ErrorNote>}
        <Panel>
          <PanelHeader title="Dados do integrante" />
          <PanelBody className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome completo" htmlFor="full_name" error={errors.full_name} required className="sm:col-span-2">
              <Input id="full_name" name="full_name" defaultValue={member?.full_name} aria-invalid={!!errors.full_name} autoComplete="off" />
            </Field>
            <Field label="Data de nascimento" htmlFor="birth_date" error={errors.birth_date} required
              hint={isISODate(birth) && birth <= todayInSaoPaulo() ? `Idade: ${calculateAge(birth)} anos` : undefined}>
              <Input id="birth_date" name="birth_date" type="date" defaultValue={member?.birth_date} max={todayInSaoPaulo()} onChange={(e) => setBirth(e.target.value)} aria-invalid={!!errors.birth_date} />
            </Field>
            <Field label="Data de entrada no clube" htmlFor="entry_date" error={errors.entry_date} required>
              <Input id="entry_date" name="entry_date" type="date" defaultValue={member?.entry_date} max={todayInSaoPaulo()} aria-invalid={!!errors.entry_date} />
            </Field>
            <Field label="Classe atual" htmlFor="current_class" error={errors.current_class} required>
              <Select id="current_class" name="current_class" defaultValue={member?.current_class ?? ''} aria-invalid={!!errors.current_class}>
                <option value="" disabled>Selecione</option>
                {MEMBER_CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </Field>
            <Field label="Situação" htmlFor="status">
              <Select id="status" name="status" defaultValue={member?.status ?? 'active'}>
                <option value="active">Ativo</option>
                <option value="inactive">Inativo</option>
              </Select>
            </Field>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader title="Contato e responsáveis" description="Dados restritos aos líderes (LGPD). Preencha apenas o necessário." />
          <PanelBody className="grid gap-4 sm:grid-cols-2">
            <Field label="Telefone do integrante" htmlFor="phone" error={errors.phone}>
              <Input id="phone" name="phone" type="tel" inputMode="tel" defaultValue={priv?.phone ?? ''} placeholder="(11) 90000-0000" aria-invalid={!!errors.phone} />
            </Field>
            <Field label="Nome do responsável" htmlFor="guardian_name" error={errors.guardian_name}>
              <Input id="guardian_name" name="guardian_name" defaultValue={priv?.guardian_name ?? ''} />
            </Field>
            <Field label="Telefone do responsável" htmlFor="guardian_phone" error={errors.guardian_phone}>
              <Input id="guardian_phone" name="guardian_phone" type="tel" inputMode="tel" defaultValue={priv?.guardian_phone ?? ''} aria-invalid={!!errors.guardian_phone} />
            </Field>
            <Field label="Endereço" htmlFor="address" error={errors.address}>
              <Input id="address" name="address" defaultValue={priv?.address ?? ''} />
            </Field>
            <Field label="Informações adicionais" htmlFor="additional_info" error={errors.additional_info} className="sm:col-span-2"
              hint="Ex.: alergias ou cuidados relevantes para atividades. Evite dados desnecessários.">
              <Textarea id="additional_info" name="additional_info" defaultValue={priv?.additional_info ?? ''} />
            </Field>
          </PanelBody>
        </Panel>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => router.back()}>Cancelar</Button>
          <Button type="submit" loading={pending}>{!pending && <Save />}{member ? 'Salvar alterações' : 'Cadastrar integrante'}</Button>
        </div>
      </div>
    </form>
  );
}
