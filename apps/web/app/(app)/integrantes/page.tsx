import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Plus, Search, Users } from 'lucide-react';
import { calculateAge, formatDateBR, listMembers } from '@alphas/shared';
import { requireUser } from '@/lib/auth';
import { memberPhotoUrls } from '@/lib/photos';
import { PageHeader } from '@/components/ui/page-header';
import { Panel } from '@/components/ui/panel';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/states';
import { Table, Td, Th, Tr } from '@/components/ui/table';
import { cn, formatPoints } from '@/lib/utils';
import { unit } from '@/lib/unit';

export const metadata: Metadata = { title: 'Integrantes' };

const FILTERS = [
  { key: 'active', label: 'Ativos' },
  { key: 'inactive', label: 'Inativos' },
  { key: 'all', label: 'Todos' },
] as const;

export default async function MembersPage({ searchParams }: { searchParams: Promise<{ q?: string; situacao?: string }> }) {
  const session = await requireUser();
  if (!session.isLeader) {
    if (session.profile.member_id) redirect(`/integrantes/${session.profile.member_id}`);
    redirect('/dashboard');
  }
  const { q = '', situacao = 'active' } = await searchParams;
  const status = (FILTERS.find((f) => f.key === situacao)?.key ?? 'active') as 'active' | 'inactive' | 'all';
  const members = await listMembers(session.supabase, { search: q, status });
  const photos = await memberPhotoUrls(session.supabase, members.map((m) => m.photo_path));

  const { data: evals } = await session.supabase.from('evaluations').select('member_id, total_score, sunday_date').eq('status', 'finalized');
  const stats = new Map<string, { sum: number; n: number; last: { d: string; s: number } | null }>();
  for (const e of evals ?? []) {
    const s = stats.get(e.member_id) ?? { sum: 0, n: 0, last: null };
    s.sum += e.total_score;
    s.n += 1;
    if (!s.last || e.sunday_date > s.last.d) s.last = { d: e.sunday_date, s: e.total_score };
    stats.set(e.member_id, s);
  }

  return (
    <>
      <PageHeader
        title="Integrantes"
        description="Cadastro da unidade. Telefones, endereço e responsáveis ficam visíveis apenas para líderes."
        actions={<Button asChild><Link href="/integrantes/novo"><Plus />Cadastrar integrante</Link></Button>}
      />
      <Panel>
        <div className="flex flex-wrap items-center gap-3 border-b border-metal/60 p-4">
          <form className="relative min-w-[220px] flex-1" role="search">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mist" aria-hidden />
            <Input name="q" defaultValue={q} placeholder="Pesquisar por nome" className="pl-9" aria-label="Pesquisar por nome" />
            <input type="hidden" name="situacao" value={status} />
          </form>
          <div className="flex rounded-[var(--radius-control)] border border-metal p-0.5" role="group" aria-label="Filtrar por situação">
            {FILTERS.map((f) => (
              <Link
                key={f.key}
                href={`/integrantes?situacao=${f.key}${q ? `&q=${encodeURIComponent(q)}` : ''}`}
                aria-current={status === f.key ? 'true' : undefined}
                className={cn('rounded px-3 py-1.5 text-[13px]', status === f.key ? 'bg-brand text-abyss font-semibold' : 'text-mist hover:text-ice')}
              >
                {f.label}
              </Link>
            ))}
          </div>
        </div>
        {members.length === 0 ? (
          <EmptyState
            icon={<Users />}
            title={q ? 'Nenhum integrante encontrado' : 'Nenhum integrante cadastrado'}
            description={q ? 'Tente outro nome ou altere o filtro de situação.' : `Cadastre o primeiro integrante ${unit.copy.groupOf}.`}
            action={!q && <Button asChild><Link href="/integrantes/novo"><Plus />Cadastrar integrante</Link></Button>}
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Integrante</Th>
                <Th className="hidden sm:table-cell">Idade</Th>
                <Th className="hidden md:table-cell">Classe</Th>
                <Th className="hidden lg:table-cell">Entrada</Th>
                <Th className="text-right">Última</Th>
                <Th className="hidden text-right sm:table-cell">Média</Th>
                <Th className="hidden sm:table-cell">Situação</Th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const s = stats.get(m.id);
                return (
                  <Tr key={m.id}>
                    <Td>
                      <Link href={`/integrantes/${m.id}`} className="flex items-center gap-3 hover:text-brand-light">
                        <Avatar name={m.full_name} src={m.photo_path ? photos[m.photo_path] : null} />
                        <span className="font-medium">{m.full_name}</span>
                      </Link>
                    </Td>
                    <Td className="hidden tabular sm:table-cell">{calculateAge(m.birth_date)} anos</Td>
                    <Td className="hidden md:table-cell">{m.current_class}</Td>
                    <Td className="hidden tabular lg:table-cell">{formatDateBR(m.entry_date)}</Td>
                    <Td className="text-right tabular">{s?.last ? formatPoints(s.last.s) : '—'}</Td>
                    <Td className="hidden text-right tabular sm:table-cell">{s ? formatPoints(s.sum / s.n, 1) : '—'}</Td>
                    <Td className="hidden sm:table-cell">
                      <Badge tone={m.status === 'active' ? 'success' : 'neutral'}>{m.status === 'active' ? 'Ativo' : 'Inativo'}</Badge>
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Panel>
      <p className="mt-3 text-[12.5px] text-mist">{members.length} integrante(s). Pontuação: avaliações finalizadas, de 0 a 320.</p>
    </>
  );
}
