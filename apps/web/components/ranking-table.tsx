import Link from 'next/link';
import { Medal, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import type { RankingRow } from '@alphas/types';
import { Avatar } from '@/components/ui/avatar';
import { Table, Td, Th, Tr } from '@/components/ui/table';
import { cn, formatPoints, formatSigned } from '@/lib/utils';

const MEDAL = {
  1: { color: 'text-gold', ring: 'ring-2 ring-gold', label: 'Ouro' },
  2: { color: 'text-silver', ring: 'ring-2 ring-silver', label: 'Prata' },
  3: { color: 'text-bronze', ring: 'ring-2 ring-bronze', label: 'Bronze' },
} as const;

export function Evolution({ value }: { value: number | null }) {
  if (value === null) return <span className="text-[12.5px] text-mist">—</span>;
  const Icon = value > 0 ? TrendingUp : value < 0 ? TrendingDown : Minus;
  return (
    <span className={cn('inline-flex items-center gap-1 text-[13px] tabular', value > 0 ? 'text-success' : value < 0 ? 'text-warning' : 'text-mist')}>
      <Icon className="size-3.5" aria-hidden />
      {formatSigned(value)}
    </span>
  );
}

/** Tabela do ranking (somente nome e foto — sem dados pessoais). */
export function RankingTable({ rows, photos, linkProfiles, compact }: { rows: RankingRow[]; photos: Record<string, string>; linkProfiles: boolean; compact?: boolean }) {
  return (
    <Table>
      <thead>
        <tr>
          <Th className="w-16">Posição</Th>
          <Th>Integrante</Th>
          <Th className="text-right">Pontuação</Th>
          <Th className="text-right">Média</Th>
          {!compact && <Th className="hidden text-right sm:table-cell">Avaliações</Th>}
          <Th className="hidden text-right sm:table-cell">Evolução</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const medal = MEDAL[r.position as 1 | 2 | 3];
          const name = linkProfiles ? (
            <Link href={`/integrantes/${r.member_id}`} className="font-medium hover:text-brand-light">{r.full_name}</Link>
          ) : (
            <span className="font-medium">{r.full_name}</span>
          );
          return (
            <Tr key={r.member_id} className={cn(r.is_self && 'bg-brand/10')}>
              <Td>
                <span className="inline-flex items-center gap-1.5 font-display text-lg font-bold tabular">
                  {medal && <Medal className={cn('size-4', medal.color)} aria-label={`Medalha de ${medal.label}`} />}
                  {r.position}º
                </span>
              </Td>
              <Td>
                <span className="flex items-center gap-3">
                  <Avatar name={r.full_name} src={r.photo_path ? photos[r.photo_path] : null} ring={medal?.ring} />
                  <span>
                    {name}
                    {r.is_self && <span className="ml-2 text-[12px] text-brand-light">você</span>}
                  </span>
                </span>
              </Td>
              <Td className="text-right tabular">{formatPoints(r.total_points)}</Td>
              <Td className="text-right tabular">
                {formatPoints(r.average, 1)}
                <span className="block text-[11.5px] text-mist">{formatPoints(r.percent, 1)}%</span>
              </Td>
              {!compact && <Td className="hidden text-right tabular sm:table-cell">{r.evaluations_count}</Td>}
              <Td className="hidden text-right sm:table-cell"><Evolution value={r.evolution} /></Td>
            </Tr>
          );
        })}
      </tbody>
    </Table>
  );
}
