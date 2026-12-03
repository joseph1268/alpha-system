import { describe, expect, it } from 'vitest';
import { getUnit } from '@alphas/shared';

describe('perfis de unidade', () => {
  it('alphas é o padrão e mantém os valores atuais', () => {
    for (const u of [getUnit(), getUnit(''), getUnit(null), getUnit('alphas')]) {
      expect(u.key).toBe('alphas');
      expect(u.schema).toBe('public');
      expect(u.loginDomain).toBe('alphas.local');
      expect(u.copy.loginTitle).toBe('Entrar na alcateia');
      expect(u.appName).toBe('ALPHAS SYSTEM');
      expect(u.buckets.memberPhotos).toBe('member-photos');
      expect(u.motto).toBe('CORAGEM • FÉ • UNIÃO • SERVIÇO');
    }
  });

  it('leoas usa schema, domínio e buckets próprios', () => {
    const u = getUnit('leoas');
    expect(u.schema).toBe('leoas');
    expect(u.loginDomain).toBe('leoas.local');
    expect(u.buckets).toEqual({
      memberPhotos: 'leoas-member-photos',
      announcementImages: 'leoas-announcement-images',
      achievementImages: 'leoas-achievement-images',
    });
    expect(u.appName).toBe('LEOAS SYSTEM');
    expect(u.unitName).toBe('Leoas');
    expect(u.copy.loginTitle).toBe('Entrar na unidade');
    expect(u.copy.dashboardTitle).toBe('Painel das Leoas');
  });

  it('textos das Leoas não herdam vocabulário das Alphas', () => {
    const text = JSON.stringify(getUnit('leoas'));
    expect(text).not.toMatch(/alcateia|lobo|alpha/i);
  });

  it('chave desconhecida é um erro de configuração', () => {
    expect(() => getUnit('x')).toThrow(/Unidade desconhecida/);
  });
});
