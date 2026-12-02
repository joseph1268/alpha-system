import {
  allTimePeriod, currentSunday, customPeriod, isISODate, isSunday, monthPeriod, todayInSaoPaulo, weekPeriod, type Period,
} from '@alphas/shared';

export type PeriodParam = 'semana' | 'mes' | 'geral' | 'personalizado';

export interface PeriodSearch {
  periodo?: string;
  domingo?: string;
  mes?: string;
  inicio?: string;
  fim?: string;
  completos?: string;
}

/** Converte parâmetros da URL em período (semana, mês, geral ou personalizado). */
export function parsePeriod(sp: PeriodSearch, fallback: PeriodParam = 'semana'): { param: PeriodParam; period: Period } {
  const today = todayInSaoPaulo();
  const param = (['semana', 'mes', 'geral', 'personalizado'].includes(sp.periodo ?? '') ? sp.periodo : fallback) as PeriodParam;
  if (param === 'mes') {
    const m = /^(\d{4})-(\d{2})$/.exec(sp.mes ?? '');
    const [y, mm] = m ? [Number(m[1]), Number(m[2])] : [Number(today.slice(0, 4)), Number(today.slice(5, 7))];
    return { param, period: monthPeriod(y, Math.min(Math.max(mm, 1), 12)) };
  }
  if (param === 'geral') return { param, period: allTimePeriod(today) };
  if (param === 'personalizado' && isISODate(sp.inicio) && isISODate(sp.fim) && sp.inicio! <= sp.fim!) {
    return { param, period: customPeriod(sp.inicio!, sp.fim!) };
  }
  const sunday = sp.domingo && isSunday(sp.domingo) && sp.domingo <= today ? sp.domingo : currentSunday();
  return { param: 'semana', period: weekPeriod(sunday) };
}
