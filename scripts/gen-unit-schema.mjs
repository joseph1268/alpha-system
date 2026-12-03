#!/usr/bin/env node
/**
 * Gera o SQL de uma unidade adicional (ex.: Leoas) a partir das migrations das
 * Alphas. As Alphas usam os schemas public/private; a unidade gerada usa
 * <unidade>/<unidade>_private, com buckets, gatilhos, políticas e textos próprios.
 *
 * Uso:
 *   node scripts/gen-unit-schema.mjs leoas
 *     gera o schema completo (20261203000200_leoas_schema.sql), uma única vez;
 *   node scripts/gen-unit-schema.mjs leoas <origem.sql> <destino.sql>
 *     traduz UMA migration nova das Alphas para a unidade (use um número de
 *     versão maior que o da origem no nome do destino).
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const UNIT_TEXT = {
  leoas: {
    name: 'Leoas',
    replacements: [
      ["'UMA ALCATEIA. UM PROPÓSITO. UMA SÓ UNIDADE.'", "'CORAGEM • FÉ • UNIÃO • SERVIÇO'"],
      ["'Alphas'", "'Leoas'"],
      ["'lobo_pontual', 'Lobo Pontual'", "'leoa_pontual', 'Leoa Pontual'"],
      ["'disciplina_alphas', 'Disciplina Alphas'", "'disciplina_leoas', 'Disciplina Leoas'"],
      ['a alcateia', 'a unidade'],
      ['alcateia', 'unidade'],
    ],
  },
};

/** Migrations das Alphas anteriores a `target`, sem as já geradas para unidades. */
export function listAlphasMigrations(files, target) {
  const generated = new RegExp(`_(${Object.keys(UNIT_TEXT).join('|')})_`);
  return files.filter((f) => f.endsWith('.sql') && f < target && !generated.test(f)).sort();
}

const BUCKETS = ['member-photos', 'announcement-images', 'achievement-images'];

export function generateUnitSql(sources, unit) {
  const cfg = UNIT_TEXT[unit];
  if (!cfg) throw new Error(`Unidade desconhecida: ${unit}`);
  const priv = `${unit}_private`;

  const transform = (sql) => {
    let s = sql;
    s = s.replace(/create schema if not exists private\b/g, `create schema if not exists ${priv}`);
    s = s.replace(/\bpublic\./g, `${unit}.`);
    s = s.replace(/\bprivate\./g, `${priv}.`);
    s = s.replace(/\bin schema public\b/g, `in schema ${unit}`);
    s = s.replace(/schemaname = 'public'/g, `schemaname = '${unit}'`);
    s = s.replace(/\bcreate trigger on_auth_user_/g, `create trigger ${unit}_on_auth_user_`);
    s = s.replace(/\balphas_storage_/g, `${unit}_storage_`);
    s = s.replace(/'alphas\./g, `'${unit}.`);
    s = s.replace(/'alphas-event-reminders'/g, `'${unit}-event-reminders'`);
    for (const b of BUCKETS) s = s.replaceAll(`'${b}'`, `'${unit}-${b}'`);
    s = s.replaceAll(
      "if coalesce(nullif(new.raw_user_meta_data ->> 'unit', ''), 'alphas') <> 'alphas' then",
      `if coalesce(nullif(new.raw_user_meta_data ->> 'unit', ''), '') <> '${unit}' then`,
    );
    for (const [from, to] of cfg.replacements) s = s.replaceAll(from, to);
    return s;
  };

  const header = `-- =============================================================================
-- Unidade ${cfg.name}: GERADO por scripts/gen-unit-schema.mjs a partir das
-- migrations das Alphas. Não edite à mão; regere com:
--   node scripts/gen-unit-schema.mjs ${unit}
-- =============================================================================

create schema if not exists ${unit};
grant usage on schema ${unit} to anon, authenticated, service_role;
alter default privileges in schema ${unit} grant all on tables to anon, authenticated, service_role;
alter default privileges in schema ${unit} grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema ${unit} grant all on functions to anon, authenticated, service_role;
`;
  const body = sources.map(({ name, sql }) => `\n-- ---- origem: ${name} ----\n${transform(sql)}`).join('\n');
  return `${header}${body}\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [unit, from, to] = process.argv.slice(2);
  if (!unit) {
    console.error('Uso: node scripts/gen-unit-schema.mjs <unidade> [origem.sql destino.sql]');
    process.exit(1);
  }
  const dir = join(dirname(fileURLToPath(import.meta.url)), '../supabase/migrations');
  if (from) {
    if (!to) throw new Error('Informe também o arquivo de destino.');
    const full = generateUnitSql([{ name: from, sql: readFileSync(join(dir, from), 'utf8') }], unit);
    // migrations avulsas não repetem o preâmbulo de criação do schema
    const body = full.slice(full.indexOf('\n-- ---- origem:'));
    writeFileSync(join(dir, to), `-- Unidade ${unit}: GERADO por scripts/gen-unit-schema.mjs a partir de ${from}.\n${body}`);
    console.log(`Gerado: supabase/migrations/${to}`);
    process.exit(0);
  }
  const target = `20261203000200_${unit}_schema.sql`;
  const sources = listAlphasMigrations(readdirSync(dir), target)
    .map((name) => ({ name, sql: readFileSync(join(dir, name), 'utf8') }));
  writeFileSync(join(dir, target), generateUnitSql(sources, unit));
  console.log(`Gerado: supabase/migrations/${target} (${sources.length} migrations de origem)`);
}
