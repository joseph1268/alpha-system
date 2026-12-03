import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo .mjs sem tipos
import { generateUnitSql, listAlphasMigrations } from '../../scripts/gen-unit-schema.mjs';

const dir = join(__dirname, '../../supabase/migrations');
const sources = readdirSync(dir)
  .filter((f) => f.endsWith('.sql') && f < '20261203000200')
  .sort()
  .map((name) => ({ name, sql: readFileSync(join(dir, name), 'utf8') }));
const out: string = generateUnitSql(sources, 'leoas');
const code = out.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n');

describe('gerador do schema da unidade Leoas', () => {
  it('não referencia os schemas das Alphas', () => {
    expect(code).not.toMatch(/\bpublic\./);
    expect(code).not.toMatch(/\bprivate\./);
    expect(code).not.toMatch(/schema public\b/);
    expect(code).not.toMatch(/schemaname = 'public'/);
  });

  it('cria o schema e concede acesso como o Supabase faz em public', () => {
    expect(code).toContain('create schema if not exists leoas;');
    expect(code).toContain('create schema if not exists leoas_private;');
    expect(code).toContain('grant usage on schema leoas to anon, authenticated, service_role;');
  });

  it('gatilhos em auth.users têm nomes próprios', () => {
    expect(code).toContain('create trigger leoas_on_auth_user_created');
    expect(code).toContain('create trigger leoas_on_auth_user_metadata_updated');
    expect(code).not.toMatch(/create trigger on_auth_user/);
  });

  it('perfil só nasce para contas da unidade Leoas', () => {
    expect(code).toContain("if coalesce(nullif(new.raw_user_meta_data ->> 'unit', ''), '') <> 'leoas' then");
    expect(code).not.toContain("'alphas') <> 'alphas'");
  });

  it('storage, cron e configurações de sessão são da unidade', () => {
    expect(code).toMatch(/create policy leoas_storage_read on storage\.objects/);
    expect(code).not.toMatch(/alphas_storage_/);
    expect(code).not.toMatch(/'member-photos'|'announcement-images'|'achievement-images'/);
    expect(code).toContain("'leoas-member-photos'");
    expect(code).toContain("cron.schedule('leoas-event-reminders'");
    expect(code).not.toMatch(/'alphas\./);
  });

  it('textos das Alphas não vazam para as Leoas', () => {
    expect(code).not.toMatch(/alcateia|Lobo Pontual|lobo_pontual|Disciplina Alphas|'Alphas'/i);
    expect(code).toContain("'Leoas'");
  });

  it('usa todas as migrations das Alphas como origem, sem as geradas', () => {
    const list: string[] = listAlphasMigrations(readdirSync(dir), '20261203000200_leoas_schema.sql');
    expect(list).toContain('20261202000100_core_schema.sql');
    expect(list).toContain('20261203000150_route_new_users_by_unit.sql');
    expect(list.some((f) => f.includes('_leoas_'))).toBe(false);
    expect(list).toHaveLength(9);
  });
});
