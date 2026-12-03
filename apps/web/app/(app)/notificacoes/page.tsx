import type { Metadata } from 'next';
import { Bell } from 'lucide-react';
import { getSettings, listNotifications, relativeTimeBR } from '@alphas/shared';
import { requireUser } from '@/lib/auth';
import { PageHeader } from '@/components/ui/page-header';
import { Panel } from '@/components/ui/panel';
import { EmptyState, InfoNote } from '@/components/ui/states';
import { MarkAllButton, NotificationLink } from './notification-controls';

export const metadata: Metadata = { title: 'Notificações' };

export default async function NotificationsPage() {
  const { supabase } = await requireUser();
  const [items, settings] = await Promise.all([listNotifications(supabase, 100), getSettings(supabase)]);
  const unread = items.filter((n) => !n.read_at).length;

  return (
    <>
      <PageHeader title="Notificações" description={unread ? `${unread} não lida(s).` : 'Tudo em dia.'} actions={unread > 0 && <MarkAllButton />} />
      {!settings?.push_enabled && (
        <InfoNote className="mb-4">
          Estes avisos ficam disponíveis aqui no sistema. O envio por push para o celular ainda não está configurado pela liderança, então nenhum push foi enviado.
        </InfoNote>
      )}
      <Panel>
        {items.length === 0 ? (
          <EmptyState icon={<Bell />} title="Nenhuma notificação" description="Avisos de eventos, avaliações, missões e conquistas aparecem aqui." />
        ) : (
          <ul className="divide-y divide-metal/50">
            {items.map((n) => (
              <li key={n.id}>
                <NotificationLink id={n.id} href={n.link} unread={!n.read_at}>
                  <div className="flex items-start gap-3">
                    <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.read_at ? 'bg-transparent' : 'bg-brand-light'}`} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className={n.read_at ? 'text-sm text-ice/80' : 'text-sm font-semibold'}>{n.title}{!n.read_at && <span className="sr-only"> (não lida)</span>}</p>
                      {n.body && <p className="mt-0.5 text-[13px] text-mist">{n.body}</p>}
                    </div>
                    <span className="shrink-0 text-[12px] text-mist">{relativeTimeBR(n.created_at)}</span>
                  </div>
                </NotificationLink>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
