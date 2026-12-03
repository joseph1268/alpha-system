'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { formatDateBR, recentSundays, todayInSaoPaulo } from '@alphas/shared';
import { Input, Select, Checkbox } from '@/components/ui/field';
import { cn } from '@/lib/utils';

const TABS = [
  { key: 'semana', label: 'Semanal' },
  { key: 'mes', label: 'Mensal' },
  { key: 'geral', label: 'Geral' },
  { key: 'personalizado', label: 'Período' },
] as const;

/** Filtros em uma linha: modalidade + período + "somente concluídas". */
export function PeriodFilter({
  param,
  start,
  end,
  showComplete = false,
  onlyComplete = false,
  tabs,
}: {
  param: string;
  start: string;
  end: string;
  showComplete?: boolean;
  onlyComplete?: boolean;
  /** Restringe as modalidades exibidas (ex.: relatório mensal só aceita "mes"). */
  tabs?: readonly string[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();

  function set(patch: Record<string, string | null>) {
    const sp = new URLSearchParams(search.toString());
    for (const [k, v] of Object.entries(patch)) (v === null ? sp.delete(k) : sp.set(k, v));
    router.push(`${pathname}?${sp.toString()}`, { scroll: false });
  }

  const today = todayInSaoPaulo();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex rounded-[var(--radius-control)] border border-metal p-0.5" role="group" aria-label="Modalidade">
        {TABS.filter((t) => !tabs || tabs.includes(t.key)).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => set({ periodo: t.key, ...(t.key === 'personalizado' ? { inicio: start, fim: end } : {}) })}
            aria-pressed={param === t.key}
            className={cn('rounded px-3 py-1.5 text-[13px] cursor-pointer', param === t.key ? 'bg-brand text-abyss font-semibold' : 'text-mist hover:text-ice')}
          >
            {t.label}
          </button>
        ))}
      </div>

      {param === 'semana' && (
        <Select aria-label="Domingo" value={start} onChange={(e) => set({ domingo: e.target.value })} className="w-auto">
          {[...new Set([start, ...recentSundays(20)])].sort().reverse().map((d) => <option key={d} value={d}>Domingo {formatDateBR(d)}</option>)}
        </Select>
      )}
      {param === 'mes' && (
        <Input type="month" aria-label="Mês" value={start.slice(0, 7)} max={today.slice(0, 7)} onChange={(e) => e.target.value && set({ mes: e.target.value })} className="w-auto" />
      )}
      {param === 'personalizado' && (
        <div className="flex items-center gap-2">
          <Input type="date" aria-label="Início" value={start} max={today} onChange={(e) => e.target.value && set({ inicio: e.target.value })} className="w-auto" />
          <span className="text-mist">a</span>
          <Input type="date" aria-label="Fim" value={end} max={today} onChange={(e) => e.target.value && set({ fim: e.target.value })} className="w-auto" />
        </div>
      )}
      {showComplete && (
        <label className="flex items-center gap-2 text-[13px] text-mist">
          <Checkbox checked={onlyComplete} onChange={(e) => set({ completos: e.target.checked ? '1' : null })} />
          Somente com avaliações concluídas em todos os domingos
        </label>
      )}
    </div>
  );
}
