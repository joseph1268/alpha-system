'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Copy, LogOut, Save, UserPlus } from 'lucide-react';
import type { EvaluationCategory, ScoreLevel } from '@alphas/types';
import { RANKING_VISIBILITY_LABELS } from '@alphas/shared';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/field';
import { ErrorNote, InfoNote } from '@/components/ui/states';
import { saveCategoryAction, saveScoreLevelAction, saveUnitSettingsAction } from '@/app/actions/settings';
import { createLeaderAction, resetAccessAction, setAccountActiveAction } from '@/app/actions/accounts';
import { signOutAction } from '@/app/actions/auth';

export function SignOutEverywhere() {
  const [pending, start] = useTransition();
  return (
    <Button variant="secondary" loading={pending} onClick={() => start(async () => { await signOutAction('global'); })}>
      <LogOut />Sair de todos os aparelhos
    </Button>
  );
}

export function UnitSettingsForm({ visibility, secondLeader, activeLeaders }: { visibility: string; secondLeader: boolean; activeLeaders: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [vis, setVis] = useState(visibility);
  const [second, setSecond] = useState(secondLeader);
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await saveUnitSettingsAction({ member_ranking_visibility: vis, correction_requires_second_leader: second });
          if (!res.ok) return void toast.error(res.error);
          toast.success(res.message);
          router.refresh();
        });
      }}
    >
      <Field label="O que os integrantes veem no ranking" htmlFor="vis" hint="Líderes sempre veem o ranking completo. Nenhum dado pessoal é exibido no ranking.">
        <Select id="vis" value={vis} onChange={(e) => setVis(e.target.value)}>
          {Object.entries(RANKING_VISIBILITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </Field>
      <div>
        <label className="flex items-start gap-2.5 text-sm">
          <Checkbox checked={second} onChange={(e) => setSecond(e.target.checked)} className="mt-0.5" />
          <span>
            Correções de avaliações finalizadas exigem aprovação de um segundo líder
            <span className="mt-0.5 block text-[12.5px] text-mist">Quem solicita a correção não pode aprová-la. Todas as correções ficam na auditoria com os valores anteriores.</span>
          </span>
        </label>
        {second && activeLeaders < 2 && (
          <InfoNote className="mt-3">Há apenas {activeLeaders} líder ativo. Cadastre outro líder em Usuários para que as correções possam ser aprovadas.</InfoNote>
        )}
      </div>
      <Button type="submit" loading={pending} className="self-start">{!pending && <Save />}Salvar</Button>
    </form>
  );
}

export function ScoreLevelEditor({ level }: { level: ScoreLevel }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [label, setLabel] = useState(level.label);
  const [description, setDescription] = useState(level.description ?? '');
  const dirty = label !== level.label || description !== (level.description ?? '');
  return (
    <div className="rounded-[var(--radius-control)] border border-metal/60 p-3">
      <p className="mb-2 font-display text-2xl font-bold leading-none tabular">{level.points}<span className="ml-1 text-sm font-normal text-mist">pontos</span></p>
      <div className="grid gap-2">
        <Input aria-label={`Rótulo de ${level.points} pontos`} value={label} onChange={(e) => setLabel(e.target.value)} />
        <Textarea aria-label={`Descrição de ${level.points} pontos`} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Descrição (opcional)" />
        {dirty && (
          <Button size="sm" className="self-start" loading={pending} onClick={() => start(async () => {
            const res = await saveScoreLevelAction({ points: level.points, label, description });
            if (!res.ok) return void toast.error(res.error);
            toast.success(res.message);
            router.refresh();
          })}>Salvar</Button>
        )}
      </div>
    </div>
  );
}

export function CategoryEditor({ category }: { category: EvaluationCategory }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState(category.name);
  const [description, setDescription] = useState(category.description ?? '');
  const dirty = name !== category.name || description !== (category.description ?? '');
  return (
    <div className="grid gap-2 border-b border-metal/40 pb-3 last:border-0">
      <Input aria-label="Nome da categoria" value={name} onChange={(e) => setName(e.target.value)} className="font-medium" />
      <Textarea aria-label={`Descrição de ${category.name}`} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Descrição que orienta o avaliador" />
      {dirty && (
        <Button size="sm" className="self-start" loading={pending} onClick={() => start(async () => {
          const res = await saveCategoryAction(category.id, { name, description });
          if (!res.ok) return void toast.error(res.error);
          toast.success(res.message);
          router.refresh();
        })}>Salvar</Button>
      )}
    </div>
  );
}

function LinkBox({ link }: { link: string }) {
  return (
    <InfoNote className="flex flex-col gap-2">
      <p>Envie este link somente à própria pessoa. Ele é de uso único e expira em 1 hora; ao abrir, ela definirá a própria senha.</p>
      <p className="break-all font-mono text-[12px]">{link}</p>
      <Button size="sm" variant="secondary" className="self-start" onClick={() => { void navigator.clipboard.writeText(link); toast.success('Link copiado.'); }}><Copy />Copiar link</Button>
    </InfoNote>
  );
}

export function NewLeaderDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setLink(null); setError(null); setErrors({}); } }}>
      <DialogTrigger asChild><Button size="sm"><UserPlus />Novo líder</Button></DialogTrigger>
      <DialogContent title="Cadastrar líder" description="Nenhuma senha é definida por você: o novo líder recebe um link para criar a própria senha.">
        {link ? (
          <div className="flex flex-col gap-4">
            <LinkBox link={link} />
            <Button className="self-end" onClick={() => setOpen(false)}>Concluir</Button>
          </div>
        ) : (
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              start(async () => {
                const res = await createLeaderAction({ full_name: String(fd.get('full_name') ?? ''), email: String(fd.get('email') ?? '') });
                if (!res.ok) {
                  setError(res.error);
                  setErrors(res.fieldErrors ?? {});
                  return;
                }
                toast.success(res.message);
                setLink(res.data!.link);
                router.refresh();
              });
            }}
          >
            {error && <ErrorNote>{error}</ErrorNote>}
            <Field label="Nome completo" htmlFor="l-name" required error={errors.full_name}><Input id="l-name" name="full_name" /></Field>
            <Field label="E-mail" htmlFor="l-email" required error={errors.email}><Input id="l-email" name="email" type="email" autoComplete="off" /></Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
              <Button type="submit" loading={pending}>Cadastrar líder</Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function LeaderAccountActions({ profileId, active }: { profileId: string; active: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [link, setLink] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex justify-end gap-1">
        <Button size="sm" variant="secondary" loading={pending} onClick={() => start(async () => {
          const res = await resetAccessAction(profileId);
          if (!res.ok) return void toast.error(res.error);
          setLink(res.data!.link ?? null);
        })}>Gerar link de senha</Button>
        <Button size="sm" variant="ghost" loading={pending} onClick={() => {
          if (active && !confirm('Desativar este líder? Ele perderá o acesso imediatamente.')) return;
          start(async () => {
            const res = await setAccountActiveAction(profileId, !active);
            if (!res.ok) return void toast.error(res.error);
            toast.success(res.message);
            router.refresh();
          });
        }}>{active ? 'Desativar' : 'Reativar'}</Button>
      </div>
      {link && <div className="max-w-md text-left"><LinkBox link={link} /></div>}
    </div>
  );
}
