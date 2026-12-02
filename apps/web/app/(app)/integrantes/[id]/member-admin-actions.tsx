'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Download, Power, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Field, Input, Textarea } from '@/components/ui/field';
import { ErrorNote } from '@/components/ui/states';
import { eraseMemberAction, exportMemberDataAction, setMemberStatusAction } from '@/app/actions/members';

export function MemberAdminActions({ memberId, name, status }: { memberId: string; name: string; status: 'active' | 'inactive' }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [eraseOpen, setEraseOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  return (
    <>
      <Dialog open={statusOpen} onOpenChange={setStatusOpen}>
        <DialogTrigger asChild>
          <Button variant="secondary"><Power />{status === 'active' ? 'Desativar' : 'Reativar'}</Button>
        </DialogTrigger>
        <DialogContent
          title={status === 'active' ? `Desativar ${name}?` : `Reativar ${name}?`}
          description={status === 'active'
            ? 'Integrantes inativos não recebem novas avaliações e saem do ranking. O histórico é preservado.'
            : 'O integrante volta a receber avaliações e a aparecer no ranking.'}
        >
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setStatusOpen(false)}>Cancelar</Button>
            <Button
              loading={pending}
              onClick={() => start(async () => {
                const res = await setMemberStatusAction(memberId, status === 'active' ? 'inactive' : 'active');
                if (!res.ok) return void toast.error(res.error);
                toast.success(res.message);
                setStatusOpen(false);
                router.refresh();
              })}
            >
              {status === 'active' ? 'Desativar integrante' : 'Reativar integrante'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Button
        variant="ghost"
        title="Exportar dados (LGPD)"
        onClick={() => start(async () => {
          const res = await exportMemberDataAction(memberId);
          if (!res.ok) return void toast.error(res.error);
          const blob = new Blob([res.data!.json], { type: 'application/json' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = res.data!.filename;
          a.click();
          URL.revokeObjectURL(a.href);
          toast.success('Dados exportados.');
        })}
      >
        <Download />Exportar dados
      </Button>

      <Dialog open={eraseOpen} onOpenChange={setEraseOpen}>
        <DialogTrigger asChild>
          <Button variant="ghost" className="text-danger hover:text-danger"><Trash2 />Eliminar dados</Button>
        </DialogTrigger>
        <DialogContent
          title="Eliminar dados definitivamente"
          description="Use somente quando legalmente aplicável (ex.: solicitação do responsável, LGPD art. 18). Remove cadastro, avaliações, conquistas, foto e conta de acesso. Não pode ser desfeito."
        >
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              setError(null);
              start(async () => {
                const res = await eraseMemberAction(memberId, { reason: String(fd.get('reason') ?? ''), confirmation: String(fd.get('confirmation') ?? '') });
                if (!res.ok) {
                  setError(res.error);
                  setErrors(res.fieldErrors ?? {});
                  return;
                }
                toast.success(res.message);
                router.push('/integrantes');
                router.refresh();
              });
            }}
          >
            {error && <ErrorNote>{error}</ErrorNote>}
            <Field label="Motivo / base legal" htmlFor="reason" error={errors.reason} required>
              <Textarea id="reason" name="reason" placeholder="Ex.: solicitação formal do responsável em 02/12/2026." />
            </Field>
            <Field label='Digite "EXCLUIR" para confirmar' htmlFor="confirmation" error={errors.confirmation} required>
              <Input id="confirmation" name="confirmation" autoComplete="off" />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setEraseOpen(false)}>Cancelar</Button>
              <Button type="submit" variant="danger" loading={pending}>Eliminar definitivamente</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
