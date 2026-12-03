'use client';

import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { CalendarDays } from 'lucide-react';
import { formatDateBR, recentSundays, sundayOnOrBefore, todayInSaoPaulo } from '@alphas/shared';
import { Select, Input } from '@/components/ui/field';

/** Seleção do domingo de avaliação (somente domingos, sem datas futuras). */
export function SundayPicker({ value, param = 'domingo' }: { value: string; param?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const options = recentSundays(16);
  if (!options.includes(value)) options.push(value);

  function go(d: string) {
    const sp = new URLSearchParams(search.toString());
    sp.set(param, d);
    router.push(`${pathname}?${sp.toString()}`);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <CalendarDays className="size-4 text-brand-light" aria-hidden />
      <label htmlFor="sunday-select" className="sr-only">Domingo</label>
      <Select id="sunday-select" value={value} onChange={(e) => go(e.target.value)} className="w-auto min-w-[190px]">
        {options.map((d, i) => (
          <option key={d} value={d}>
            {formatDateBR(d)}{i === 0 ? ' (mais recente)' : ''}
          </option>
        ))}
      </Select>
      <label htmlFor="sunday-other" className="sr-only">Outro domingo</label>
      <Input
        id="sunday-other"
        type="date"
        max={todayInSaoPaulo()}
        className="w-auto"
        title="Escolher outra data (ajustada para o domingo da semana)"
        onChange={(e) => e.target.value && go(sundayOnOrBefore(e.target.value))}
      />
    </div>
  );
}
