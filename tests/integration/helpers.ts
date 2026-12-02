/**
 * Utilitários dos testes de integração (executam contra o Supabase LOCAL).
 * Credenciais: variáveis de ambiente ou `supabase status` — nunca fixas no código.
 * ATENÇÃO: limpa as tabelas de negócio. Nunca aponte para produção.
 */
import { execSync } from 'node:child_process';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import pg from 'pg';
import type { Database } from '@alphas/types';
import { addDays, currentSunday } from '@alphas/shared';

interface LocalEnv { url: string; anonKey: string; serviceKey: string; dbUrl: string }

function loadEnv(): LocalEnv {
  if (process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.SUPABASE_DB_URL) {
    return {
      url: process.env.SUPABASE_URL,
      anonKey: process.env.SUPABASE_ANON_KEY,
      serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
      dbUrl: process.env.SUPABASE_DB_URL,
    };
  }
  const status = JSON.parse(execSync('supabase status --output json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
  return { url: status.API_URL, anonKey: status.ANON_KEY, serviceKey: status.SERVICE_ROLE_KEY, dbUrl: status.DB_URL };
}

export const env = loadEnv();
if (!/127\.0\.0\.1|localhost/.test(env.url)) {
  throw new Error('Os testes de integração só podem rodar contra o Supabase local.');
}

export type Client = SupabaseClient<Database>;

export const admin: Client = createClient<Database>(env.url, env.serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export function anonClient(): Client {
  return createClient<Database>(env.url, env.anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function sql<T extends pg.QueryResultRow = pg.QueryResultRow>(text: string, params: unknown[] = []) {
  const client = new pg.Client({ connectionString: env.dbUrl });
  await client.connect();
  try {
    return (await client.query<T>(text, params)).rows;
  } finally {
    await client.end();
  }
}

/** Limpa dados de negócio (mantém dados de referência/configuração). */
export async function resetDatabase() {
  await sql(`
    truncate public.members, public.events, public.missions, public.announcements,
             public.notifications, public.audit_logs, public.push_tokens cascade;
    delete from public.achievements where key not in (
      'lobo_pontual','espirito_equipe','compromisso_total','destaque_semana',
      'evolucao_constante','companheiro_exemplar','dedicacao_espiritual','disciplina_alphas');
    update public.unit_settings set member_ranking_visibility = 'full',
      correction_requires_second_leader = false, push_enabled = false where id = 1;
    delete from auth.users;
  `);
}

export const PASSWORD = 'Senha1234';
let seq = 0;

export async function createUser(
  role: 'leader' | 'member',
  opts: { memberId?: string; name?: string } = {},
) {
  seq += 1;
  const email = `${role}${seq}-${Date.now()}@teste.local`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    app_metadata: { role, member_id: opts.memberId ?? '' },
    user_metadata: { full_name: opts.name ?? `${role} ${seq}` },
  });
  if (error) throw error;
  return { id: data.user!.id, email };
}

export async function signIn(email: string, password = PASSWORD): Promise<Client> {
  const client = anonClient();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return client;
}

export async function createLeader(name = 'Líder Teste') {
  const u = await createUser('leader', { name });
  return { ...u, client: await signIn(u.email) };
}

/** Cria integrante (via service role) e, opcionalmente, sua conta de acesso. */
export async function createMember(
  name: string,
  opts: { withAccount?: boolean; entryDate?: string; status?: 'active' | 'inactive' } = {},
) {
  const { data, error } = await admin
    .from('members')
    .insert({
      full_name: name,
      birth_date: '2013-05-10',
      entry_date: opts.entryDate ?? '2024-01-07',
      current_class: 'Amigo',
      status: opts.status ?? 'active',
    })
    .select()
    .single();
  if (error) throw error;
  await admin.from('members_private').insert({
    member_id: data.id,
    phone: '(11) 90000-0000',
    guardian_name: `Responsável de ${name}`,
    guardian_phone: '(11) 98888-0000',
    address: 'Rua Exemplo, 100',
  });
  if (!opts.withAccount) return { member: data, client: null as Client | null, userId: null as string | null };
  const u = await createUser('member', { memberId: data.id, name });
  return { member: data, client: await signIn(u.email), userId: u.id };
}

export async function categories() {
  const { data } = await admin.from('evaluation_categories').select('*').eq('active', true).order('position');
  return data!;
}

export function fullItems(cats: Awaited<ReturnType<typeof categories>>, score: 0 | 20 | 40 | ((i: number) => 0 | 20 | 40) = 40) {
  return cats.map((c, i) => ({
    category_id: c.id,
    score: typeof score === 'function' ? score(i) : score,
    comment: `Comentário construtivo sobre ${c.name}.`,
  }));
}

/** Domingos passados (o mais recente primeiro). */
export function pastSundays(n: number): string[] {
  const last = currentSunday();
  return Array.from({ length: n }, (_, i) => addDays(last, -7 * (i + 1)));
}
