#!/usr/bin/env node
/**
 * ALPHAS SYSTEM — Cadastro seguro do PRIMEIRO líder administrador.
 *
 * Uso:
 *   pnpm bootstrap:leader --email lider@exemplo.com --name "Nome do Líder" [--unit leoas]
 *
 * --unit escolhe a unidade (padrão: alphas). Use o SITE_URL do site daquela
 * unidade, para o link de definição de senha abrir no lugar certo.
 *
 * Requer (em .env ou no ambiente, NUNCA no frontend):
 *   SUPABASE_URL (ou NEXT_PUBLIC_SUPABASE_URL)
 *   SUPABASE_SERVICE_ROLE_KEY
 *   SITE_URL (ou NEXT_PUBLIC_SITE_URL) — para o link de definição de senha
 *
 * Segurança:
 *   - Não existe senha fixa: o script gera um LINK DE USO ÚNICO (expira em 1 h)
 *     para que o próprio líder defina sua senha.
 *   - Recusa executar se já existir algum líder ativo. Líderes adicionais são
 *     criados pelos líderes existentes em Configurações › Usuários.
 */
import { createClient } from '@supabase/supabase-js';

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

// Mesmo mapeamento de packages/shared/src/units.ts (schema de cada unidade).
const UNIT_SCHEMAS = { alphas: 'public', leoas: 'leoas' };

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const siteUrl = (process.env.SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const email = arg('email')?.trim().toLowerCase();
const name = arg('name')?.trim();

function fail(msg) {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
}

const unit = (arg('unit') ?? 'alphas').trim().toLowerCase();
if (!(unit in UNIT_SCHEMAS)) fail(`Unidade desconhecida: "${unit}". Use: ${Object.keys(UNIT_SCHEMAS).join(', ')}.`);

if (!url || !serviceKey) fail('Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY (veja .env.example).');
if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail('Informe um e-mail válido: --email lider@exemplo.com');
if (!name || name.length < 3) fail('Informe o nome: --name "Nome do Líder"');

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
  db: { schema: UNIT_SCHEMAS[unit] },
});

const { count, error: countError } = await admin
  .from('profiles')
  .select('id', { count: 'exact', head: true })
  .eq('role', 'leader')
  .eq('active', true);
if (countError) fail(`Não foi possível consultar o banco: ${countError.message}. As migrations foram aplicadas?`);
if ((count ?? 0) > 0) {
  fail('Já existe líder cadastrado. Novos líderes devem ser criados no sistema (Configurações › Usuários).');
}

const { data: created, error: createError } = await admin.auth.admin.createUser({
  email,
  email_confirm: true,
  app_metadata: { role: 'leader' },
  user_metadata: { full_name: name, unit },
});
if (createError) fail(`Erro ao criar usuário: ${createError.message}`);

const { data: link, error: linkError } = await admin.auth.admin.generateLink({
  type: 'recovery',
  email,
  options: { redirectTo: `${siteUrl}/auth/callback?next=/redefinir-senha` },
});
if (linkError) fail(`Usuário criado (${created.user.id}), mas o link falhou: ${linkError.message}`);

const { data: profile } = await admin.from('profiles').select('role').eq('id', created.user.id).single();
if (profile?.role !== 'leader') fail('O perfil não recebeu o papel de líder. Verifique as migrations.');

console.log(`
✔ Primeira liderança da unidade ${unit} criada: ${name} <${email}>

  Envie o link abaixo SOMENTE ao próprio líder (uso único, expira em 1 hora).
  Ao abrir, ele definirá a própria senha:

  ${siteUrl}/auth/callback?token_hash=${link.properties.hashed_token}&type=recovery&next=/redefinir-senha

  Se o link expirar, use "Esqueci minha senha" na tela de login (requer SMTP
  configurado no Supabase) ou execute novamente após remover o usuário.
`);
