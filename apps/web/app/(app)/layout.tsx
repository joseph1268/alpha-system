import { requireUser } from '@/lib/auth';
import { AppShell } from '@/components/layout/app-shell';
import { countUnreadNotifications } from '@alphas/shared';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireUser();
  const unread = await countUnreadNotifications(session.supabase).catch(() => 0);
  return (
    <AppShell
      isLeader={session.isLeader}
      memberId={session.profile.member_id}
      userName={session.profile.full_name}
      unread={unread}
    >
      {children}
    </AppShell>
  );
}
