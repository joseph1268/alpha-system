'use client';

/**
 * Gráficos (Recharts) — série única no acento da unidade sobre superfície carvão.
 * Referências (média da unidade) usam cinza tracejado + legenda.
 * Grade e eixos recessivos; tooltip em todas as marcas.
 */
import {
  Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { unit } from '@/lib/unit';

const C = unit.palette;
const SKY = C.brandLight;
const REF = '#8f877a';
const GRID = C.metal;
const AXIS = C.mist;
/** Realce translúcido do cursor, a partir do acento da unidade. */
const CURSOR_FILL = `${C.brandLight}12`;

const tooltipStyle = {
  contentStyle: { background: C.graphite, border: `1px solid ${C.metal}`, borderRadius: 8, fontSize: 13, color: C.ice },
  labelStyle: { color: C.mist, marginBottom: 2 },
  itemStyle: { color: C.ice },
  cursor: { stroke: C.metalLight, strokeWidth: 1 },
};

export interface EvolutionPoint {
  label: string;
  value: number | null;
  reference?: number | null;
}

/** Evolução da pontuação (linha). `max` define o topo do eixo (320 por semana). */
export function EvolutionChart({
  data,
  max = 320,
  valueName = 'Pontuação',
  referenceName,
  height = 240,
}: {
  data: EvolutionPoint[];
  max?: number;
  valueName?: string;
  referenceName?: string;
  height?: number;
}) {
  const hasRef = !!referenceName && data.some((d) => d.reference != null);
  return (
    <div style={{ height }} role="img" aria-label={`Gráfico de linha: ${valueName}`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
          <CartesianGrid stroke={GRID} strokeOpacity={0.6} vertical={false} />
          <XAxis dataKey="label" tick={{ fill: AXIS, fontSize: 12 }} tickLine={false} axisLine={{ stroke: GRID }} minTickGap={12} />
          <YAxis domain={[0, max]} tick={{ fill: AXIS, fontSize: 12 }} tickLine={false} axisLine={false} width={48} />
          <Tooltip {...tooltipStyle} formatter={(v) => (v == null ? '—' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 }))} />
          {hasRef && <Legend verticalAlign="top" height={28} iconType="plainline" wrapperStyle={{ fontSize: 12, color: AXIS }} />}
          {hasRef && (
            <Line type="monotone" dataKey="reference" name={referenceName} stroke={REF} strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls isAnimationActive={false} />
          )}
          <Line
            type="monotone"
            dataKey="value"
            name={valueName}
            stroke={SKY}
            strokeWidth={2}
            connectNulls
            dot={{ r: 4, fill: SKY, stroke: '#151B24', strokeWidth: 2 }}
            activeDot={{ r: 6, fill: SKY, stroke: '#151B24', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export interface CategoryBarDatum {
  name: string;
  value: number | null;
}

/** Média por categoria (barras horizontais, 0–40, rótulo no fim da barra). */
export function CategoryBars({ data, max = 40, height, labelWidth = 124 }: { data: CategoryBarDatum[]; max?: number; height?: number; labelWidth?: number }) {
  const rows = data.map((d) => ({ ...d, plot: d.value ?? 0 }));
  return (
    <div style={{ height: height ?? Math.max(rows.length * 34 + 16, 120) }} role="img" aria-label="Gráfico de barras horizontais">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 40, left: 0, bottom: 4 }} barCategoryGap={8}>
          <CartesianGrid stroke={GRID} strokeOpacity={0.5} horizontal={false} />
          <XAxis type="number" domain={[0, max]} ticks={max <= 40 ? [0, 10, 20, 30, 40] : [0, max / 4, max / 2, (max * 3) / 4, max]} tick={{ fill: AXIS, fontSize: 11 }} tickLine={false} axisLine={false} />
          <YAxis type="category" dataKey="name" width={labelWidth} tick={{ fill: '#F1F5F9', fontSize: 12.5 }} tickLine={false} axisLine={false} />
          <Tooltip
            {...tooltipStyle}
            cursor={{ fill: CURSOR_FILL }}
            formatter={(_v, _n, item) => {
              const v = (item?.payload as { value: number | null })?.value;
              return [v == null ? 'sem dados' : `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} de ${max}`, 'Média'];
            }}
          />
          <Bar dataKey="plot" radius={[0, 4, 4, 0]} isAnimationActive={false} maxBarSize={18}>
            {rows.map((r, i) => (
              <Cell key={i} fill={r.value == null ? GRID : SKY} fillOpacity={r.value != null && r.value < max * 0.5 ? 0.55 : 1} />
            ))}
            <LabelList
              dataKey="value"
              position="right"
              formatter={(v: unknown) => (v == null ? '—' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 }))}
              style={{ fill: '#F1F5F9', fontSize: 12 }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Barras verticais simples (ex.: média mensal). */
export function ColumnChart({ data, max = 320, valueName = 'Média', height = 220 }: { data: Array<{ label: string; value: number | null }>; max?: number; valueName?: string; height?: number }) {
  return (
    <div style={{ height }} role="img" aria-label={`Gráfico de colunas: ${valueName}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 16, right: 8, left: -18, bottom: 0 }} barCategoryGap="28%">
          <CartesianGrid stroke={GRID} strokeOpacity={0.6} vertical={false} />
          <XAxis dataKey="label" tick={{ fill: AXIS, fontSize: 12 }} tickLine={false} axisLine={{ stroke: GRID }} />
          <YAxis domain={[0, max]} tick={{ fill: AXIS, fontSize: 12 }} tickLine={false} axisLine={false} width={48} />
          <Tooltip {...tooltipStyle} cursor={{ fill: CURSOR_FILL }} formatter={(v) => [Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 }), valueName]} />
          <Bar dataKey="value" name={valueName} fill={SKY} radius={[4, 4, 0, 0]} isAnimationActive={false} maxBarSize={44} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
