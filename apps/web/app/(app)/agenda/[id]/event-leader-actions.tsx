'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Ban, CheckCircle2, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Field, Textarea } from '@/components/ui/field';
import { cancelEventAction, setEventStatusAction } from '@/app/actions/events';

export function EventLeaderActions({ id, status }: { id: string; status: 'scheduled' | 'completed' | 'cancelled' }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();

  const setStatus = (s: 'scheduled' | 'completed') =>
    start(async () => {
      const res = await setEventStatusAction(id, s);
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message);
      router.refresh();
    });

  return (
    <>
      {status === 'scheduled' && (
        <Button variant="secondary" loading={pending} onClick={() => setStatus('completed')}><CheckCircle2 />Marcar como concluído</Button>
      )}
      {status !== 'scheduled' && (
        <Button variant="ghost" loading={pending} onClick={() => setStatus('scheduled')}><RotateCcw />Reabrir</Button>
      )}
      {status !== 'cancelled' && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button variant="ghost" className="text-danger hover:text-danger"><Ban />Cancelar evento</Button>
          </DialogTrigger>
          <DialogContent title="Cancelar evento" description="Todos os integrantes recebem um aviso interno com o motivo.">
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                start(async () => {
                  const res = await cancelEventAction(id, reason);
                  if (!res.ok) return void setError(res.fieldErrors?.reason ?? res.error);
                  toast.success(res.message);
                  setOpen(false);
                  router.refresh();
                });
              }}
            >
              <Field label="Motivo do cancelamento" htmlFor="cancel-reason" required error={error}>
                <Textarea id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: Previsão de chuva forte no local." />
              </Field>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Voltar</Button>
                <Button type="submit" variant="danger" loading={pending}>Cancelar evento</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
