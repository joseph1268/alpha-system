import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getMission, listAchievements, listMembers } from '@alphas/shared';
import { requireLeader } from '@/lib/auth';
import { PageHeader } from '@/components/ui/page-header';
import { MissionForm } from '@/components/mission-form';

export const metadata: Metadata = { title: 'Editar missão' };

export default async function EditMissionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireLeader();
  const [mission, members, achievements] = await Promise.all([getMission(supabase, id), listMembers(supabase, { status: 'active' }), listAchievements(supabase, true)]);
  if (!mission) notFound();
  const { mission_assignments, achievements: _a, ...row } = mission;
  return (
    <>
      <PageHeader title="Editar missão" back={{ href: `/missoes/${id}`, label: mission.title }} />
      <MissionForm
        mission={row}
        assigned={mission_assignments.map((a) => a.member_id)}
        members={members.map((m) => ({ id: m.id, name: m.full_name }))}
        achievements={achievements.map((a) => ({ id: a.id, name: a.name }))}
        defaultResponsible={profile.full_name}
      />
    </>
  );
}
