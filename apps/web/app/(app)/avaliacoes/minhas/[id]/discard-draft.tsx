'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { deleteDraftAction } from '@/app/actions/evaluations';

export function DiscardDraftButton({ id, sunday }: { id: string; sunday: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button variant="ghost" loading={pending} onClick={() => {
      if (!confirm('Descartar este rascunho? As notas e comentários não salvos como finalizados serão perdidos.')) return;
      start(async () => {
        const res = await deleteDraftAction(id);
        if (!res.ok) return void toast.error(res.error);
        toast.success(res.message);
        router.push(`/avaliacoes?domingo=${sunday}`);
        router.refresh();
      });
    }}>
      <Trash2 />Descartar rascunho
    </Button>
  );
}
