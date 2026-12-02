import type { Metadata } from 'next';
import { requireLeader } from '@/lib/auth';
import { parsePeriod, type PeriodParam, type PeriodSearch } from '@/lib/period';
import { REPORT_TYPES, type ReportType } from '@/lib/report-types';
import { buildReport, loadReportMembers } from '@/lib/reports';
import { PageHeader } from '@/components/ui/page-header';
import { Panel, PanelBody } from '@/components/ui/panel';
import { EmptyState } from '@/components/ui/states';
import { PeriodFilter } from '@/components/period-filter';
import { ReportTypePicker, MemberPicker } from './report-filters';
import { ReportExport } from './report-export';
import { ReportView } from './report-view';

export const metadata: Metadata = { title: 'Relatórios' };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<PeriodSearch & { tipo?: string; m?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireLeader();
  const def = REPORT_TYPES.find((r) => r.key === sp.tipo) ?? REPORT_TYPES[0];
  const allowed = def.period as readonly PeriodParam[];
  const requested = allowed.includes(sp.periodo as PeriodParam) ? sp : { ...sp, periodo: allowed[0] };
  const { param, period } = parsePeriod(requested, allowed[0]);
  const members = await loadReportMembers(supabase);
  const memberIds = (sp.m ?? '').split(',').filter((id) => members.some((m) => m.id === id));
  const data = await buildReport(def.key as ReportType, { supabase, period, memberIds, members });

  return (
    <>
      <div className="no-print">
        <PageHeader title="Relatórios" description="Escolha o relatório, o período e os integrantes. Exporte em PDF ou Excel, ou imprima." />
        <Panel className="mb-5">
          <PanelBody className="flex flex-col gap-4">
            <ReportTypePicker current={def.key} />
            <div className="flex flex-wrap items-center gap-3">
              <PeriodFilter param={param} start={period.start} end={period.end} tabs={allowed} />
              {def.key !== 'evolucao-unidade' && (
                <MemberPicker
                  members={members.map((m) => ({ id: m.id, name: m.full_name, active: m.status === 'active' }))}
                  selected={memberIds}
                  single={def.key === 'historico-individual'}
                />
              )}
            </div>
          </PanelBody>
        </Panel>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-mist">{data.rows.length} linha(s)</p>
          <ReportExport data={data} />
        </div>
      </div>
      {data.columns.length === 0 ? (
        <Panel><EmptyState title={data.emptyMessage} /></Panel>
      ) : (
        <ReportView data={data} />
      )}
    </>
  );
}
