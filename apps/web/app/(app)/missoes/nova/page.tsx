import type { Metadata } from 'next';
import { listAchievements, listMembers } from '@alphas/shared';
import { requireLeader } from '@/lib/auth';
import { PageHeader } from '@/components/ui/page-header';
import { MissionForm } from '@/components/mission-form';

export const metadata: Metadata = { title: 'Nova missão' };

export default async function NewMissionPage() {
  const { supabase, profile } = await requireLeader();
  const [members, achievements] = await Promise.all([listMembers(supabase, { status: 'active' }), listAchievements(supabase, true)]);
  return (
    <>
      <PageHeader title="Nova missão" back={{ href: '/missoes', label: 'Missões' }} />
      <MissionForm
        members={members.map((m) => ({ id: m.id, name: m.full_name }))}
        achievements={achievements.map((a) => ({ id: a.id, name: a.name }))}
        defaultResponsible={profile.full_name}
      />
    </>
  );
}
