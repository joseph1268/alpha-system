import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getEvent, listEventCategories } from '@alphas/shared';
import { requireLeader } from '@/lib/auth';
import { PageHeader } from '@/components/ui/page-header';
import { EventForm } from '@/components/event-form';

export const metadata: Metadata = { title: 'Editar evento' };

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireLeader();
  const [event, categories] = await Promise.all([getEvent(supabase, id), listEventCategories(supabase)]);
  if (!event) notFound();
  return (
    <>
      <PageHeader title="Editar evento" back={{ href: `/agenda/${id}`, label: event.title }} />
      <EventForm event={event} categories={categories} defaultResponsible={profile.full_name} />
    </>
  );
}
