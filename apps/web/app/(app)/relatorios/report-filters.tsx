'use client';

import { useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ChevronDown, Users } from 'lucide-react';
import { REPORT_TYPES } from '@/lib/report-types';
import { Button } from '@/components/ui/button';
import { Checkbox, Input } from '@/components/ui/field';
import { cn } from '@/lib/utils';

function useSetParams() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  return (patch: Record<string, string | null>) => {
    const sp = new URLSearchParams(search.toString());
    for (const [k, v] of Object.entries(patch)) (v === null || v === '' ? sp.delete(k) : sp.set(k, v));
    router.push(`${pathname}?${sp.toString()}`, { scroll: false });
  };
}

export function ReportTypePicker({ current }: { current: string }) {
  const set = useSetParams();
  return (
    <div role="tablist" aria-label="Tipo de relatório" className="flex flex-wrap gap-1.5">
      {REPORT_TYPES.map((r) => (
        <button
          key={r.key}
          role="tab"
          aria-selected={current === r.key}
          onClick={() => set({ tipo: r.key, periodo: null })}
          className={cn(
            'cursor-pointer rounded-[var(--radius-control)] border px-3 py-1.5 text-[13px]',
            current === r.key ? 'border-brand-light bg-brand/20 text-ice' : 'border-metal text-mist hover:border-metal-light hover:text-ice',
          )}
        >
          {r.label}
        </button>
      ))}
    </div>
  );
}

export function MemberPicker({ members, selected, single }: { members: Array<{ id: string; name: string; active: boolean }>; selected: string[]; single?: boolean }) {
  const set = useSetParams();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<Set<string>>(new Set(selected));
  const list = members.filter((m) => m.name.toLowerCase().includes(q.toLowerCase()));
  const label = selected.length === 0 ? (single ? 'Selecione um integrante' : 'Todos os integrantes ativos') : selected.length === 1 ? members.find((m) => m.id === selected[0])?.name : `${selected.length} integrantes`;

  return (
    <div className="relative">
      <Button variant="secondary" onClick={() => setOpen((o) => !o)} aria-expanded={open} className={cn(single && selected.length !== 1 && 'border-warning/60')}>
        <Users />{label}<ChevronDown />
      </Button>
      {open && (
        <div className="absolute left-0 z-30 mt-2 w-[300px] rounded-[var(--radius-panel)] border border-metal bg-graphite p-3 shadow-2xl shadow-black/50">
          <Input placeholder="Buscar integrante" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar integrante" className="mb-2" />
          <ul className="max-h-64 overflow-y-auto">
            {list.map((m) => (
              <li key={m.id}>
                <label className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-graphite-2">
                  {single ? (
                    <input type="radio" name="report-member" className="accent-brand-light" checked={sel.has(m.id)} onChange={() => setSel(new Set([m.id]))} />
                  ) : (
                    <Checkbox checked={sel.has(m.id)} onChange={(e) => setSel((s) => { const n = new Set(s); if (e.target.checked) n.add(m.id); else n.delete(m.id); return n; })} />
                  )}
                  <span className={m.active ? '' : 'text-mist'}>{m.name}{!m.active && ' (inativo)'}</span>
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex justify-between gap-2 border-t border-metal/60 pt-2">
            <Button size="sm" variant="ghost" onClick={() => { setSel(new Set()); set({ m: null }); setOpen(false); }}>Limpar</Button>
            <Button size="sm" onClick={() => { set({ m: [...sel].join(',') }); setOpen(false); }}>Aplicar</Button>
          </div>
        </div>
      )}
    </div>
  );
}
