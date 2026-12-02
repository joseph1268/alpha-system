import type { Metadata } from 'next';
import { listEventCategories } from '@alphas/shared';
import { requireLeader } from '@/lib/auth';
import { PageHeader } from '@/components/ui/page-header';
import { EventForm } from '@/components/event-form';

export const metadata: Metadata = { title: 'Novo evento' };

export default async function NewEventPage() {
  const { supabase, profile } = await requireLeader();
  const categories = await listEventCategories(supabase);
  return (
    <>
      <PageHeader title="Novo evento" description="Todos os integrantes recebem um aviso interno ao criar o evento." back={{ href: '/agenda', label: 'Agenda' }} />
      <EventForm categories={categories} defaultResponsible={profile.full_name} />
    </>
  );
}
