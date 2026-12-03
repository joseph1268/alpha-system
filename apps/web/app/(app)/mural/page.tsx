import type { Metadata } from 'next';
import { Megaphone, Pin } from 'lucide-react';
import { ANNOUNCEMENT_CATEGORY_LABELS, formatDateTimeBR, listAnnouncements } from '@alphas/shared';
import { requireUser } from '@/lib/auth';
import { announcementImageUrls } from '@/lib/photos';
import { PageHeader } from '@/components/ui/page-header';
import { Panel } from '@/components/ui/panel';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/states';
import { AnnouncementEditor, AnnouncementItemActions } from './announcement-editor';
import { unit } from '@/lib/unit';

export const metadata: Metadata = { title: 'Mural' };

export default async function MuralPage() {
  const { supabase, isLeader } = await requireUser();
  const posts = await listAnnouncements(supabase, 100);
  const urls = await announcementImageUrls(supabase, posts.map((p) => p.image_path));

  return (
    <>
      <PageHeader
        title={unit.copy.muralTitle}
        description="Avisos, comunicados, fotos e lembretes da liderança."
        actions={isLeader && <AnnouncementEditor />}
      />
      {posts.length === 0 ? (
        <Panel><EmptyState icon={<Megaphone />} title="Nada publicado ainda" description={isLeader ? 'Use “Nova publicação” para falar com toda a unidade.' : 'Os avisos dos líderes aparecem aqui.'} /></Panel>
      ) : (
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          {posts.map((p) => (
            <Panel key={p.id} className={p.pinned ? 'border-brand-light/40' : undefined}>
              <article id={p.id} className="scroll-mt-24 p-5">
                <header className="mb-2 flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {p.pinned && <Badge tone="info"><Pin />Fixado</Badge>}
                    <Badge>{ANNOUNCEMENT_CATEGORY_LABELS[p.category]}</Badge>
                  </div>
                  {isLeader && <AnnouncementItemActions post={p} />}
                </header>
                <h2 className="font-display text-2xl font-semibold leading-tight">{p.title}</h2>
                <p className="mt-1 text-[12.5px] text-mist">{p.author_name} · {formatDateTimeBR(p.published_at)}</p>
                <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-ice/90">{p.body}</p>
                {p.image_path && urls[p.image_path] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={urls[p.image_path]} alt={`Imagem da publicação: ${p.title}`} className="mt-4 max-h-[480px] w-full rounded-[var(--radius-control)] object-cover" loading="lazy" />
                )}
              </article>
            </Panel>
          ))}
        </div>
      )}
    </>
  );
}
