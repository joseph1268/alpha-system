'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { Announcement } from '@alphas/types';
import { ANNOUNCEMENT_CATEGORY_LABELS } from '@alphas/shared';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/field';
import { ErrorNote } from '@/components/ui/states';
import { deleteAnnouncementAction, saveAnnouncementAction } from '@/app/actions/announcements';

export function AnnouncementEditor({ post, trigger }: { post?: Announcement; trigger?: React.ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger ?? <Button><Plus />Nova publicação</Button>}</DialogTrigger>
      <DialogContent title={post ? 'Editar publicação' : 'Nova publicação'} description={post ? undefined : 'Todos os integrantes recebem um aviso interno.'} className="max-w-xl">
        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            setError(null);
            start(async () => {
              const res = await saveAnnouncementAction(post?.id ?? null, fd);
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
          {error && <ErrorNote>{error}</ErrorNote>}
          <Field label="Título" htmlFor="a-title" required error={errors.title}>
            <Input id="a-title" name="title" defaultValue={post?.title} />
          </Field>
          <Field label="Categoria" htmlFor="a-category" required>
            <Select id="a-category" name="category" defaultValue={post?.category ?? 'aviso'}>
              {Object.entries(ANNOUNCEMENT_CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          <Field label="Texto" htmlFor="a-body" required error={errors.body}>
            <Textarea id="a-body" name="body" defaultValue={post?.body} rows={6} />
          </Field>
          <Field label="Imagem (opcional)" htmlFor="a-image" hint="JPG, PNG ou WEBP até 5 MB. Não publique fotos de menores sem autorização dos responsáveis.">
            <Input id="a-image" name="image" type="file" accept="image/jpeg,image/png,image/webp" />
          </Field>
          {post?.image_path && (
            <label className="flex items-center gap-2 text-sm">
              <Checkbox name="remove_image" />Remover imagem atual
              <input type="hidden" name="current_image" value={post.image_path} />
            </label>
          )}
          <label className="flex items-center gap-2 text-sm"><Checkbox name="pinned" defaultChecked={post?.pinned} />Fixar no topo do mural</label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" loading={pending}>{post ? 'Salvar' : 'Publicar'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AnnouncementItemActions({ post }: { post: Announcement }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="flex gap-1">
      <AnnouncementEditor post={post} trigger={<Button size="icon" variant="ghost" aria-label="Editar publicação"><Pencil /></Button>} />
      <Button
        size="icon"
        variant="ghost"
        aria-label="Excluir publicação"
        className="text-danger hover:text-danger"
        loading={pending}
        onClick={() => {
          if (!confirm('Excluir esta publicação do mural?')) return;
          start(async () => {
            const res = await deleteAnnouncementAction(post.id, post.image_path);
            if (!res.ok) return void toast.error(res.error);
            toast.success(res.message);
            router.refresh();
          });
        }}
      >
        <Trash2 />
      </Button>
    </div>
  );
}
