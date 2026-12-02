'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { reviewCorrectionAction } from '@/app/actions/evaluations';

export function ReviewButtons({ id, ownRequest }: { id: string; ownRequest: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const review = (approve: boolean) =>
    start(async () => {
      const note = approve ? undefined : prompt('Motivo da rejeição (opcional):') ?? undefined;
      const res = await reviewCorrectionAction(id, approve, note);
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message);
      router.refresh();
    });
  if (ownRequest) return <p className="text-[12.5px] text-mist">Aguardando outro líder</p>;
  return (
    <div className="flex gap-2">
      <Button size="sm" variant="ghost" loading={pending} onClick={() => review(false)}><X />Rejeitar</Button>
      <Button size="sm" loading={pending} onClick={() => review(true)}><Check />Aprovar</Button>
    </div>
  );
}
