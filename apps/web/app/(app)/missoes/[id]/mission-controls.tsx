'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Ban, Check, CheckCircle2, RotateCcw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { setAssignmentStatusAction, setMissionStatusAction } from '@/app/actions/missions';

export function MissionStatusControls({ id, status }: { id: string; status: 'active' | 'completed' | 'cancelled' }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (s: 'active' | 'completed' | 'cancelled') =>
    start(async () => {
      const res = await setMissionStatusAction(id, s);
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message);
      router.refresh();
    });
  if (status !== 'active') return <Button variant="ghost" loading={pending} onClick={() => run('active')}><RotateCcw />Reabrir</Button>;
  return (
    <>
      <Button variant="secondary" loading={pending} onClick={() => run('completed')}><CheckCircle2 />Encerrar missão</Button>
      <Button variant="ghost" className="text-danger hover:text-danger" loading={pending} onClick={() => { if (confirm('Cancelar esta missão?')) run('cancelled'); }}><Ban />Cancelar</Button>
    </>
  );
}

export function AssignmentControls({ missionId, assignmentId, status, disabled }: { missionId: string; assignmentId: string; status: 'pending' | 'completed' | 'not_completed'; disabled?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (s: 'pending' | 'completed' | 'not_completed') =>
    start(async () => {
      const note = s === 'not_completed' ? (prompt('Observação (opcional):') ?? undefined) : undefined;
      const res = await setAssignmentStatusAction(missionId, assignmentId, s, note);
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message);
      router.refresh();
    });
  if (disabled) return null;
  return (
    <div className="flex justify-end gap-1">
      {status !== 'completed' && <Button size="sm" variant="secondary" loading={pending} onClick={() => run('completed')}><Check />Cumpriu</Button>}
      {status !== 'not_completed' && <Button size="sm" variant="ghost" loading={pending} onClick={() => run('not_completed')}><X />Não cumpriu</Button>}
      {status !== 'pending' && <Button size="sm" variant="ghost" loading={pending} onClick={() => run('pending')} title="Voltar para em andamento"><RotateCcw /></Button>}
    </div>
  );
}
