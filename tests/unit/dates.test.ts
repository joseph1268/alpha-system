import { describe, expect, it } from 'vitest';
import {
  addDays, calculateAge, currentSunday, formatDateBR, formatLongDate, isISODate, isSunday,
  monthGrid, monthRange, recentSundays, sundayOnOrBefore, sundaysBetween, todayInSaoPaulo,
} from '@alphas/shared';

describe('datas (fuso America/Sao_Paulo)', () => {
  it('valida datas ISO reais', () => {
    expect(isISODate('2026-12-06')).toBe(true);
    expect(isISODate('2026-02-30')).toBe(false);
    expect(isISODate('06/12/2026')).toBe(false);
  });

  it('identifica domingos', () => {
    expect(isSunday('2026-12-06')).toBe(true);
    expect(isSunday('2026-12-07')).toBe(false);
  });

  it('calcula o domingo igual ou anterior', () => {
    expect(sundayOnOrBefore('2026-12-06')).toBe('2026-12-06');
    expect(sundayOnOrBefore('2026-12-12')).toBe('2026-12-06');
    expect(sundayOnOrBefore('2026-12-05')).toBe('2026-11-29');
  });

  it('usa a data de São Paulo e não a UTC', () => {
    // 02:30 UTC de 7/12 = 23:30 de 6/12 em São Paulo (domingo)
    const now = new Date('2026-12-07T02:30:00Z');
    expect(todayInSaoPaulo(now)).toBe('2026-12-06');
    expect(currentSunday(now)).toBe('2026-12-06');
  });

  it('lista domingos de um período', () => {
    expect(sundaysBetween('2026-11-01', '2026-11-30')).toEqual([
      '2026-11-01', '2026-11-08', '2026-11-15', '2026-11-22', '2026-11-29',
    ]);
    expect(recentSundays(3, '2026-12-09')).toEqual(['2026-12-06', '2026-11-29', '2026-11-22']);
  });

  it('calcula intervalo e grade mensal', () => {
    expect(monthRange(2028, 2)).toEqual({ start: '2028-02-01', end: '2028-02-29' });
    const grid = monthGrid(2026, 12);
    expect(grid[0]![0]).toBe('2026-11-29');
    expect(grid.every((w) => w.length === 7)).toBe(true);
  });

  it('calcula idade automaticamente', () => {
    expect(calculateAge('2014-12-06', '2026-12-05')).toBe(11);
    expect(calculateAge('2014-12-06', '2026-12-06')).toBe(12);
    expect(calculateAge('2012-02-29', '2026-02-28')).toBe(13);
  });

  it('formata datas em pt-BR', () => {
    expect(formatDateBR('2026-12-06')).toBe('06/12/2026');
    expect(formatLongDate('2026-12-06')).toBe('domingo, 6 de dezembro de 2026');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});
