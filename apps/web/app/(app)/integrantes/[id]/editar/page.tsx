import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getMember, getMemberPrivate } from '@alphas/shared';
import { requireLeader } from '@/lib/auth';
import { memberPhotoUrls } from '@/lib/photos';
import { PageHeader } from '@/components/ui/page-header';
import { MemberForm } from '@/components/member-form';

export const metadata: Metadata = { title: 'Editar integrante' };

export default async function EditMemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireLeader();
  const member = await getMember(supabase, id).catch(() => null);
  if (!member) notFound();
  const priv = await getMemberPrivate(supabase, id);
  const photos = await memberPhotoUrls(supabase, [member.photo_path]);
  return (
    <>
      <PageHeader title={`Editar ${member.full_name}`} back={{ href: `/integrantes/${id}`, label: 'Perfil' }} />
      <MemberForm member={member} priv={priv} photoUrl={member.photo_path ? photos[member.photo_path] : null} />
    </>
  );
}
