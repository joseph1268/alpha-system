/** Estrutura de dados de relatório (serializável servidor → cliente). */
export const REPORT_TYPES = [
  { key: 'avaliacao-semanal', label: 'Avaliação semanal', period: ['semana'] },
  { key: 'avaliacao-mensal', label: 'Avaliação mensal', period: ['mes'] },
  { key: 'historico-individual', label: 'Histórico individual', period: ['mes', 'geral', 'personalizado'] },
  { key: 'ranking', label: 'Ranking', period: ['semana', 'mes', 'geral', 'personalizado'] },
  { key: 'evolucao-unidade', label: 'Evolução da unidade', period: ['mes', 'geral', 'personalizado'] },
  { key: 'desempenho-categoria', label: 'Desempenho por categoria', period: ['semana', 'mes', 'geral', 'personalizado'] },
  { key: 'participacao', label: 'Participação nas atividades', period: ['semana', 'mes', 'geral', 'personalizado'] },
  { key: 'conquistas', label: 'Histórico de conquistas', period: ['mes', 'geral', 'personalizado'] },
] as const;

export type ReportType = (typeof REPORT_TYPES)[number]['key'];

export type Cell = string | number | null;

export interface ReportColumn {
  key: string;
  label: string;
  align?: 'left' | 'right' | 'center';
}

export interface ReportData {
  type: ReportType;
  title: string;
  periodLabel: string;
  scopeLabel: string;
  generatedAt: string;
  columns: ReportColumn[];
  rows: Array<Record<string, Cell>>;
  summary: Array<{ label: string; value: string }>;
  notes: string[];
  emptyMessage: string;
}
