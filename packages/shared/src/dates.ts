/**
 * Utilitários de data. Datas de calendário trafegam como strings ISO
 * 'YYYY-MM-DD' (sem fuso), interpretadas no fuso America/Sao_Paulo.
 * Toda aritmética é feita em UTC para evitar erros de horário de verão.
 */
import { TIME_ZONE } from './constants';

export type ISODate = string; // 'YYYY-MM-DD'

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isISODate(value: unknown): value is ISODate {
  if (typeof value !== 'string' || !ISO_RE.test(value)) return false;
  const d = parseISODate(value);
  return toISODate(d) === value;
}

export function parseISODate(value: ISODate): Date {
  const [y, m, d] = value.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d));
}

export function toISODate(date: Date): ISODate {
  return date.toISOString().slice(0, 10);
}

/** Data de hoje no fuso de São Paulo. */
export function todayInSaoPaulo(now: Date = new Date()): ISODate {
  // en-CA formata como YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function addDays(value: ISODate, days: number): ISODate {
  const d = parseISODate(value);
  d.setUTCDate(d.getUTCDate() + days);
  return toISODate(d);
}

/** 0 = domingo … 6 = sábado */
export function dayOfWeek(value: ISODate): number {
  return parseISODate(value).getUTCDay();
}

export function isSunday(value: ISODate): boolean {
  return isISODate(value) && dayOfWeek(value) === 0;
}

/** Domingo igual ou anterior à data informada. */
export function sundayOnOrBefore(value: ISODate): ISODate {
  return addDays(value, -dayOfWeek(value));
}

/** Domingo mais recente (hoje, se hoje for domingo) em São Paulo. */
export function currentSunday(now: Date = new Date()): ISODate {
  return sundayOnOrBefore(todayInSaoPaulo(now));
}

/** Lista os domingos entre duas datas (inclusive), em ordem crescente. */
export function sundaysBetween(start: ISODate, end: ISODate): ISODate[] {
  const out: ISODate[] = [];
  let d = dayOfWeek(start) === 0 ? start : addDays(start, 7 - dayOfWeek(start));
  while (d <= end) {
    out.push(d);
    d = addDays(d, 7);
  }
  return out;
}

/** Últimos `count` domingos até `from` (inclusive), do mais recente ao mais antigo. */
export function recentSundays(count: number, from: ISODate = todayInSaoPaulo()): ISODate[] {
  const last = sundayOnOrBefore(from);
  return Array.from({ length: count }, (_, i) => addDays(last, -7 * i));
}

export function monthRange(year: number, month1to12: number): { start: ISODate; end: ISODate } {
  const start = toISODate(new Date(Date.UTC(year, month1to12 - 1, 1)));
  const end = toISODate(new Date(Date.UTC(year, month1to12, 0)));
  return { start, end };
}

export function monthKey(value: ISODate): string {
  return value.slice(0, 7);
}

/** Dias (domingo→sábado) da semana que contém a data. */
export function weekDays(anchor: ISODate): ISODate[] {
  const start = sundayOnOrBefore(anchor);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** Grade do calendário mensal (semanas completas, domingo→sábado). */
export function monthGrid(year: number, month1to12: number): ISODate[][] {
  const { start, end } = monthRange(year, month1to12);
  const first = sundayOnOrBefore(start);
  const weeks: ISODate[][] = [];
  let cursor = first;
  while (cursor <= end) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(cursor, i)));
    cursor = addDays(cursor, 7);
  }
  return weeks;
}

/** Idade completa em anos na data de referência. */
export function calculateAge(birthDate: ISODate, reference: ISODate = todayInSaoPaulo()): number {
  const [by, bm, bd] = birthDate.split('-').map(Number) as [number, number, number];
  const [ry, rm, rd] = reference.split('-').map(Number) as [number, number, number];
  let age = ry - by;
  if (rm < bm || (rm === bm && rd < bd)) age -= 1;
  return Math.max(age, 0);
}

const MONTHS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];
const WEEKDAYS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
export const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function formatDateBR(value: ISODate | null | undefined): string {
  if (!value) return '—';
  const [y, m, d] = value.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

export function formatShortDate(value: ISODate): string {
  const [, m, d] = value.split('-');
  return `${d}/${m}`;
}

export function formatLongDate(value: ISODate): string {
  const d = parseISODate(value);
  return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} de ${MONTHS[d.getUTCMonth()]} de ${d.getUTCFullYear()}`;
}

export function monthLabel(year: number, month1to12: number): string {
  const name = MONTHS[month1to12 - 1] ?? '';
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} de ${year}`;
}

export function monthKeyLabel(key: string): string {
  const [y, m] = key.split('-').map(Number) as [number, number];
  return `${(MONTHS[m - 1] ?? '').slice(0, 3)}/${String(y).slice(2)}`;
}

/** Formata 'HH:MM:SS' como 'HH:MM'. */
export function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 5) : '';
}

/** Data e hora de um instante, no fuso de São Paulo. */
export function formatDateTimeBR(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: TIME_ZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function relativeTimeBR(iso: string, now: Date = new Date()): string {
  const diff = (now.getTime() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'agora';
  if (diff < 3600) return `há ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `há ${Math.floor(diff / 3600)} h`;
  if (diff < 86400 * 7) return `há ${Math.floor(diff / 86400)} d`;
  return formatDateTimeBR(iso).slice(0, 10);
}

/** Períodos padronizados para ranking, dashboards e relatórios. */
export type PeriodKind = 'week' | 'month' | 'all' | 'custom';
export interface Period {
  kind: PeriodKind;
  start: ISODate;
  end: ISODate;
  label: string;
}

export const ALL_TIME_START: ISODate = '2000-01-01';

export function weekPeriod(sunday: ISODate): Period {
  return { kind: 'week', start: sunday, end: sunday, label: `Domingo ${formatDateBR(sunday)}` };
}

export function monthPeriod(year: number, month1to12: number): Period {
  const { start, end } = monthRange(year, month1to12);
  return { kind: 'month', start, end, label: monthLabel(year, month1to12) };
}

export function allTimePeriod(today: ISODate = todayInSaoPaulo()): Period {
  return { kind: 'all', start: ALL_TIME_START, end: today, label: 'Geral (todo o histórico)' };
}

export function customPeriod(start: ISODate, end: ISODate): Period {
  return { kind: 'custom', start, end, label: `${formatDateBR(start)} a ${formatDateBR(end)}` };
}
