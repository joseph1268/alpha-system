import type { Metadata } from 'next';
import { requireLeader } from '@/lib/auth';
import { PageHeader } from '@/components/ui/page-header';
import { MemberForm } from '@/components/member-form';

export const metadata: Metadata = { title: 'Cadastrar integrante' };

export default async function NewMemberPage() {
  await requireLeader();
  return (
    <>
      <PageHeader title="Cadastrar integrante" back={{ href: '/integrantes', label: 'Integrantes' }} />
      <MemberForm />
    </>
  );
}
