'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { CheckCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { markAllReadAction, markReadAction } from '@/app/actions/notifications';

export function MarkAllButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button variant="secondary" loading={pending} onClick={() => start(async () => {
      const res = await markAllReadAction();
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message);
      router.refresh();
    })}>
      <CheckCheck />Marcar todas como lidas
    </Button>
  );
}

export function NotificationLink({ id, href, unread, children }: { id: string; href: string | null; unread: boolean; children: React.ReactNode }) {
  const router = useRouter();
  const [, start] = useTransition();
  return (
    <button
      type="button"
      className="block w-full cursor-pointer px-5 py-3.5 text-left hover:bg-graphite-2"
      onClick={() => start(async () => {
        if (unread) await markReadAction(id);
        if (href && href.startsWith('/')) router.push(href);
        else router.refresh();
      })}
    >
      {children}
    </button>
  );
}
