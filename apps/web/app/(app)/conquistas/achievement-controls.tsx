'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Gift, Pencil, Plus, X } from 'lucide-react';
import type { Achievement } from '@alphas/types';
import { ACHIEVEMENT_RULE_LABELS } from '@alphas/shared';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/field';
import { ErrorNote } from '@/components/ui/states';
import { ACHIEVEMENT_ICONS, AchievementBadge } from '@/components/achievement-badge';
import { grantAchievementAction, revokeAchievementAction, saveAchievementAction } from '@/app/actions/achievements';
import { unit } from '@/lib/unit';

export function AchievementEditor({ achievement: a, categories }: { achievement?: Achievement; categories: Array<{ key: string; name: string }> }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [rule, setRule] = useState<string>(a?.rule ?? 'manual');
  const [icon, setIcon] = useState(a?.icon ?? 'award');
  const [color, setColor] = useState(a?.color ?? '#F0C24C');
  const params = (a?.rule_params ?? {}) as { category_key?: string; streak?: number };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {a ? <Button size="icon" variant="ghost" aria-label={`Editar ${a.name}`}><Pencil /></Button> : <Button><Plus />Nova conquista</Button>}
      </DialogTrigger>
      <DialogContent title={a ? 'Editar conquista' : 'Nova conquista'} className="max-w-xl">
        <form
          className="grid gap-4 sm:grid-cols-2"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            setError(null);
            start(async () => {
              const res = await saveAchievementAction(a?.id ?? null, fd);
              if (!res.ok) {
                setError(res.error);
                setErrors(res.fieldErrors ?? {});
                return;
              }
              toast.success(res.message);
              setOpen(false);
              router.refresh();
            });
          }}
        >
          {error && <div className="sm:col-span-2"><ErrorNote>{error}</ErrorNote></div>}
          <div className="flex items-center gap-4 sm:col-span-2">
            <AchievementBadge icon={icon} color={color} size={56} label="Prévia" />
            <p className="text-[12.5px] text-mist">Prévia da insígnia. Uma imagem enviada substitui o ícone.</p>
          </div>
          <Field label="Nome" htmlFor="ach-name" required error={errors.name}><Input id="ach-name" name="name" defaultValue={a?.name} /></Field>
          <Field label="Identificador" htmlFor="ach-key" required error={errors.key} hint={a ? 'Não pode ser alterado.' : `Ex.: ${unit.copy.achievementKeyExample}`}>
            <Input id="ach-key" name="key" defaultValue={a?.key} readOnly={!!a} />
          </Field>
          <Field label="Descrição" htmlFor="ach-desc" required error={errors.description} className="sm:col-span-2"><Textarea id="ach-desc" name="description" defaultValue={a?.description} rows={2} /></Field>
          <Field label="Critério (visível aos membros)" htmlFor="ach-crit" required error={errors.criteria} className="sm:col-span-2"><Textarea id="ach-crit" name="criteria" defaultValue={a?.criteria} rows={2} /></Field>
          <Field label="Ícone" htmlFor="ach-icon">
            <Select id="ach-icon" name="icon" value={icon} onChange={(e) => setIcon(e.target.value)}>
              {Object.keys(ACHIEVEMENT_ICONS).map((k) => <option key={k} value={k}>{k}</option>)}
            </Select>
          </Field>
          <Field label="Cor" htmlFor="ach-color" error={errors.color}>
            <Input id="ach-color" name="color" type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-10 p-1" />
          </Field>
          <Field label="Regra" htmlFor="ach-rule" className="sm:col-span-2">
            <Select id="ach-rule" name="rule" value={rule} onChange={(e) => setRule(e.target.value)}>
              {Object.entries(ACHIEVEMENT_RULE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          {rule === 'category_streak' && (
            <Field label="Categoria" htmlFor="ach-cat" required error={errors.rule_category_key}>
              <Select id="ach-cat" name="rule_category_key" defaultValue={params.category_key ?? ''}>
                <option value="" disabled>Selecione</option>
                {categories.map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}
              </Select>
            </Field>
          )}
          {(rule === 'category_streak' || rule === 'improvement_streak') && (
            <Field label="Semanas seguidas" htmlFor="ach-streak" error={errors.rule_streak}>
              <Input id="ach-streak" name="rule_streak" type="number" min={1} max={52} defaultValue={params.streak ?? (rule === 'improvement_streak' ? 3 : 4)} />
            </Field>
          )}
          {rule === 'mission_completion' && <p className="text-[12.5px] text-mist sm:col-span-2">Vincule esta conquista a uma missão: quem cumprir a missão a recebe automaticamente.</p>}
          <Field label="Imagem (opcional)" htmlFor="ach-image" hint="PNG, JPG, WEBP ou SVG até 5 MB." className="sm:col-span-2">
            <Input id="ach-image" name="image" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" />
          </Field>
          {a?.image_path && (
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <Checkbox name="remove_image" />Remover imagem atual
              <input type="hidden" name="current_image" value={a.image_path} />
            </label>
          )}
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><Checkbox name="active" defaultChecked={a?.active ?? true} />Ativa</label>
          {rule !== 'manual' && <p className="text-[12px] text-mist sm:col-span-2">Regras automáticas são verificadas sempre que uma avaliação é finalizada ou corrigida.</p>}
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" loading={pending}>{a ? 'Salvar' : 'Criar conquista'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function GrantDialog({ members, achievements, presetMemberId }: { members: Array<{ id: string; name: string }>; achievements: Array<{ id: string; name: string }>; presetMemberId?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="secondary"><Gift />Conceder conquista</Button></DialogTrigger>
      <DialogContent title="Conceder conquista" description="O integrante recebe um aviso interno.">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            start(async () => {
              const res = await grantAchievementAction({
                member_id: String(fd.get('member_id') ?? ''),
                achievement_id: String(fd.get('achievement_id') ?? ''),
                note: String(fd.get('note') ?? '') || undefined,
              });
              if (!res.ok) {
                setErrors(res.fieldErrors ?? { _form: res.error });
                return;
              }
              toast.success(res.message);
              setOpen(false);
              router.refresh();
            });
          }}
        >
          {errors._form && <ErrorNote>{errors._form}</ErrorNote>}
          <Field label="Integrante" htmlFor="g-member" required error={errors.member_id}>
            <Select id="g-member" name="member_id" defaultValue={presetMemberId ?? ''}>
              <option value="" disabled>Selecione</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </Select>
          </Field>
          <Field label="Conquista" htmlFor="g-ach" required error={errors.achievement_id}>
            <Select id="g-ach" name="achievement_id" defaultValue="">
              <option value="" disabled>Selecione</option>
              {achievements.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </Select>
          </Field>
          <Field label="Motivo / observação" htmlFor="g-note" error={errors.note}><Textarea id="g-note" name="note" rows={2} /></Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" loading={pending}>Conceder</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RevokeButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button size="sm" variant="ghost" loading={pending} className="text-danger hover:text-danger"
      onClick={() => {
        if (!confirm('Remover esta conquista manual do integrante?')) return;
        start(async () => {
          const res = await revokeAchievementAction(id);
          if (!res.ok) return void toast.error(res.error);
          toast.success(res.message);
          router.refresh();
        });
      }}>
      <X />Remover
    </Button>
  );
}
