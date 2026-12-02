'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/field';
import { saveAttendanceAction } from '@/app/actions/events';

export function AttendanceForm({
  eventId,
  members,
  initial,
  disabled,
}: {
  eventId: string;
  members: Array<{ id: string; name: string }>;
  initial: Record<string, boolean>;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [state, setState] = useState<Record<string, boolean>>(() => Object.fromEntries(members.map((m) => [m.id, initial[m.id] ?? false])));
  const recorded = Object.keys(initial).length > 0;
  const present = Object.values(state).filter(Boolean).length;

  if (members.length === 0) return <p className="text-sm text-mist">Nenhum integrante ativo.</p>;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px] text-mist tabular">{present} de {members.length} presentes{!recorded && ' · ainda não registrado'}</p>
      <ul className="flex max-h-[360px] flex-col gap-1 overflow-y-auto">
        {members.map((m) => (
          <li key={m.id}>
            <label className="flex cursor-pointer items-center gap-2.5 rounded px-2 py-1.5 text-sm hover:bg-graphite-2">
              <Checkbox checked={state[m.id]} disabled={disabled} onChange={(e) => setState((s) => ({ ...s, [m.id]: e.target.checked }))} />
              {m.name}
            </label>
          </li>
        ))}
      </ul>
      <Button
        variant="secondary"
        disabled={disabled}
        loading={pending}
        onClick={() => start(async () => {
          const res = await saveAttendanceAction(eventId, members.map((m) => ({ member_id: m.id, present: !!state[m.id] })));
          if (!res.ok) return void toast.error(res.error);
          toast.success(res.message);
          router.refresh();
        })}
      >
        {!pending && <Save />}Salvar presença
      </Button>
    </div>
  );
}
