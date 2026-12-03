import { WolfLogo } from '@/components/brand/wolf-logo';
import { unit } from '@/lib/unit';
import type { ReportData } from '@/lib/report-types';
import { cn } from '@/lib/utils';

/** Pré-visualização do relatório; também é a área impressa (window.print). */
export function ReportView({ data }: { data: ReportData }) {
  return (
    <article className="print-area rounded-[var(--radius-panel)] border border-metal/70 bg-graphite">
      <header className="flex items-center gap-4 border-b border-metal/60 px-5 py-4">
        <WolfLogo className="size-12 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-sm font-semibold tracking-wide text-brand-light">{`${unit.appName} · Unidade ${unit.unitName}`}</p>
          <h2 className="font-display text-2xl font-bold leading-tight">{data.title}</h2>
          <p className="text-[13px] text-mist">{data.periodLabel} · {data.scopeLabel}</p>
        </div>
        <p className="hidden text-right text-[12px] text-mist sm:block">Gerado em<br />{data.generatedAt}</p>
      </header>
      {data.summary.length > 0 && (
        <dl className="flex flex-wrap gap-x-8 gap-y-3 border-b border-metal/60 px-5 py-4">
          {data.summary.map((s) => (
            <div key={s.label}>
              <dt className="text-[12px] text-mist">{s.label}</dt>
              <dd className="font-display text-lg font-semibold tabular">{s.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {data.rows.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-mist">{data.emptyMessage}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-metal/60 text-left text-[12px] text-mist">
                {data.columns.map((c) => (
                  <th key={c.key} scope="col" className={cn('whitespace-nowrap px-3 py-2.5 font-medium first:pl-5 last:pr-5', c.align === 'right' && 'text-right', c.align === 'center' && 'text-center')}>{c.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r, i) => (
                <tr key={i} className="border-b border-metal/40 last:border-0">
                  {data.columns.map((c) => (
                    <td key={c.key} className={cn('px-3 py-2 tabular first:pl-5 first:font-medium last:pr-5', c.align === 'right' && 'text-right', c.align === 'center' && 'text-center')}>
                      {r[c.key] == null || r[c.key] === '' ? '—' : String(r[c.key])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data.notes.length > 0 && (
        <footer className="border-t border-metal/60 px-5 py-3 text-[12px] text-mist">
          {data.notes.map((n) => <p key={n}>{n}</p>)}
        </footer>
      )}
      <p className="hidden px-5 pb-4 text-[11px] print:block">{unit.motto} · Clube de Desbravadores Esperança</p>
    </article>
  );
}
