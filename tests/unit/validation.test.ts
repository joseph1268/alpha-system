import { describe, expect, it } from 'vitest';
import {
  changePasswordSchema, createAccountSchema, evaluationFinalSchema, eventSchema, fieldErrors, memberSchema, missionSchema,
} from '@alphas/validation';
import { loginIdentifierToEmail, normalizeUsername, suggestUsername, generateTemporaryPassword, passwordIssues } from '@alphas/shared';

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

describe('validação de integrantes', () => {
  it('aceita cadastro válido e normaliza campos opcionais', () => {
    const r = memberSchema.safeParse({
      full_name: 'João da Silva', birth_date: '2014-03-10', entry_date: '2023-02-05',
      current_class: 'Amigo', phone: '', guardian_name: 'Maria', guardian_phone: '(11) 99999-0000', address: '',
    });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.phone).toBeNull();
      expect(r.data.status).toBe('active');
    }
  });

  it('rejeita datas inconsistentes', () => {
    const r = memberSchema.safeParse({
      full_name: 'João', birth_date: '2014-03-10', entry_date: '2010-01-01', current_class: 'Amigo',
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(fieldErrors(r.error).entry_date).toBeDefined();
  });
});

describe('validação de avaliações', () => {
  const items = Array.from({ length: 8 }, (_, i) => ({ category_id: uuid(i + 1), score: 40, comment: 'Muito bem, parabéns!' }));
  it('exige domingo, 8 categorias e notas válidas; comentário opcional', () => {
    expect(evaluationFinalSchema.safeParse({ member_id: uuid(99), sunday_date: '2026-11-29', items }).success).toBe(true);
    expect(evaluationFinalSchema.safeParse({ member_id: uuid(99), sunday_date: '2026-11-30', items }).success).toBe(false);
    expect(evaluationFinalSchema.safeParse({ member_id: uuid(99), sunday_date: '2026-11-29', items: items.slice(1) }).success).toBe(false);
    const bad = items.map((i, k) => (k === 0 ? { ...i, score: 30 } : i));
    expect(evaluationFinalSchema.safeParse({ member_id: uuid(99), sunday_date: '2026-11-29', items: bad }).success).toBe(false);
    const noComment = items.map((i, k) => (k === 0 ? { ...i, comment: '' } : k === 1 ? { ...i, comment: null } : i));
    expect(evaluationFinalSchema.safeParse({ member_id: uuid(99), sunday_date: '2026-11-29', items: noComment }).success).toBe(true);
    const tooLong = items.map((i, k) => (k === 0 ? { ...i, comment: 'x'.repeat(1001) } : i));
    expect(evaluationFinalSchema.safeParse({ member_id: uuid(99), sunday_date: '2026-11-29', items: tooLong }).success).toBe(false);
  });
});

describe('validação de agenda e missões', () => {
  it('término deve ser após início', () => {
    const base = { title: 'Reunião', event_date: '2026-12-13', start_time: '09:00', end_time: '08:00', location: 'Igreja', category_id: uuid(1), responsible: 'Líder' };
    expect(eventSchema.safeParse(base).success).toBe(false);
    expect(eventSchema.safeParse({ ...base, end_time: '11:30' }).success).toBe(true);
  });

  it('missão individual exige integrantes', () => {
    const base = { title: 'Devoção', description: 'Fazer devoção', start_date: '2026-12-01', due_date: '2026-12-07', responsible: 'Líder', mission_type: 'individual', completion_criteria: 'Relato no domingo' };
    expect(missionSchema.safeParse(base).success).toBe(false);
    expect(missionSchema.safeParse({ ...base, mission_type: 'collective' }).success).toBe(true);
  });
});

describe('autenticação', () => {
  it('converte usuário em e-mail interno', () => {
    expect(loginIdentifierToEmail('Joao.Silva')).toBe('joao.silva@alphas.local');
    expect(loginIdentifierToEmail('lider@clube.org')).toBe('lider@clube.org');
    expect(normalizeUsername(' João Silva ')).toBe('joao.silva');
    expect(suggestUsername('Pedro Henrique de Souza')).toBe('pedro.souza');
  });

  it('regras de senha', () => {
    expect(passwordIssues('abc')).toHaveLength(2);
    expect(passwordIssues('alphas2026')).toHaveLength(0);
    expect(passwordIssues(generateTemporaryPassword())).toHaveLength(0);
    expect(changePasswordSchema.safeParse({ password: 'alphas2026', confirm: 'alphas2027' }).success).toBe(false);
  });

  it('líder precisa de e-mail; membro precisa de vínculo', () => {
    expect(createAccountSchema.safeParse({ role: 'leader', full_name: 'Líder Teste', username: 'lider' }).success).toBe(false);
    expect(createAccountSchema.safeParse({ role: 'member', full_name: 'Membro', username: 'membro.um' }).success).toBe(false);
    expect(createAccountSchema.safeParse({ role: 'member', full_name: 'Membro', username: 'membro.um', member_id: uuid(1) }).success).toBe(true);
  });
});
