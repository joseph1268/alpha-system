-- =============================================================================
-- Unidade Leoas: GERADO por scripts/gen-unit-schema.mjs a partir das
-- migrations das Alphas. Não edite à mão; regere com:
--   node scripts/gen-unit-schema.mjs leoas
-- =============================================================================

create schema if not exists leoas;
grant usage on schema leoas to anon, authenticated, service_role;
alter default privileges in schema leoas grant all on tables to anon, authenticated, service_role;
alter default privileges in schema leoas grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema leoas grant all on functions to anon, authenticated, service_role;

-- ---- origem: 20261202000100_core_schema.sql ----
-- =============================================================================
-- ALPHAS SYSTEM — Esquema principal
-- Clube de Desbravadores Esperança · Unidade Alphas
--
-- Convenções:
--   * Todas as chaves primárias são UUID (exceto tabelas de configuração única).
--   * Datas "de calendário" (domingo da avaliação, data do evento) são `date`
--     interpretadas no fuso America/Sao_Paulo. Instantes são `timestamptz`.
--   * Funções internas ficam no schema `private` (não exposto pela API REST).
-- =============================================================================

create schema if not exists leoas_private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Tipos enumerados
-- ---------------------------------------------------------------------------
create type leoas.user_role as enum ('leader', 'member');
create type leoas.member_status as enum ('active', 'inactive');
create type leoas.evaluation_status as enum ('draft', 'finalized');
create type leoas.correction_status as enum ('pending', 'approved', 'rejected', 'cancelled');
create type leoas.event_status as enum ('scheduled', 'completed', 'cancelled');
create type leoas.mission_type as enum ('individual', 'collective');
create type leoas.mission_status as enum ('active', 'completed', 'cancelled');
create type leoas.assignment_status as enum ('pending', 'completed', 'not_completed');
create type leoas.announcement_category as enum
  ('aviso', 'comunicado', 'foto', 'reuniao', 'lembrete', 'motivacional', 'atividade');
create type leoas.achievement_rule as enum
  ('manual', 'perfect_week', 'category_streak', 'weekly_top', 'improvement_streak', 'mission_completion');
create type leoas.push_status as enum ('not_configured', 'pending', 'sent', 'failed');
create type leoas.ranking_visibility as enum ('full', 'podium', 'self');

-- ---------------------------------------------------------------------------
-- Utilitários de data (fuso de São Paulo)
-- ---------------------------------------------------------------------------
create or replace function leoas.sp_today()
returns date
language sql stable
set search_path = ''
as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

comment on function leoas.sp_today() is 'Data atual no fuso America/Sao_Paulo.';

-- ---------------------------------------------------------------------------
-- Configurações da unidade (linha única)
-- ---------------------------------------------------------------------------
create table leoas.unit_settings (
  id smallint primary key default 1 check (id = 1),
  club_name text not null default 'Clube de Desbravadores Esperança',
  unit_name text not null default 'Leoas',
  motto text not null default 'CORAGEM • FÉ • UNIÃO • SERVIÇO',
  member_ranking_visibility leoas.ranking_visibility not null default 'full',
  correction_requires_second_leader boolean not null default false,
  push_enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
comment on table leoas.unit_settings is 'Configurações gerais da unidade (linha única, id = 1).';

-- ---------------------------------------------------------------------------
-- Integrantes
-- ---------------------------------------------------------------------------
create table leoas.members (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(btrim(full_name)) between 3 and 120),
  photo_path text,
  birth_date date not null check (birth_date >= date '1950-01-01'),
  entry_date date not null check (entry_date >= date '1950-01-01'),
  current_class text not null check (current_class in (
    'Amigo', 'Companheiro', 'Pesquisador', 'Pioneiro', 'Excursionista', 'Guia',
    'Amigo da Natureza', 'Companheiro de Excursionismo', 'Pesquisador de Campo e Bosque',
    'Pioneiro de Novas Fronteiras', 'Excursionista na Mata', 'Guia de Exploração',
    'Não definida')),
  status leoas.member_status not null default 'active',
  inactivated_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint members_entry_after_birth check (entry_date >= birth_date)
);
create index members_status_idx on leoas.members (status);
create index members_name_idx on leoas.members (lower(full_name));
comment on table leoas.members is
  'Cadastro básico dos integrantes. Dados de contato/responsáveis ficam em members_private.';

-- Dados pessoais sensíveis (LGPD): acessíveis apenas a líderes.
create table leoas.members_private (
  member_id uuid primary key references leoas.members (id) on delete cascade,
  phone text check (phone is null or char_length(phone) <= 30),
  guardian_name text check (guardian_name is null or char_length(guardian_name) <= 120),
  guardian_phone text check (guardian_phone is null or char_length(guardian_phone) <= 30),
  address text check (address is null or char_length(address) <= 300),
  additional_info text check (additional_info is null or char_length(additional_info) <= 2000),
  updated_at timestamptz not null default now()
);
comment on table leoas.members_private is
  'Telefones, responsáveis, endereço e observações. Restrito aos líderes (RLS).';

-- ---------------------------------------------------------------------------
-- Perfis de usuário (1:1 com auth.users)
-- ---------------------------------------------------------------------------
create table leoas.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role leoas.user_role not null default 'member',
  full_name text not null,
  username text unique check (username is null or username ~ '^[a-z0-9._-]{3,40}$'),
  member_id uuid unique references leoas.members (id) on delete set null,
  active boolean not null default true,
  must_change_password boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_role_idx on leoas.profiles (role) where active;
comment on table leoas.profiles is 'Papel (líder/membro) e vínculo com o cadastro do integrante.';

-- ---------------------------------------------------------------------------
-- Avaliações semanais
-- ---------------------------------------------------------------------------
create table leoas.evaluation_categories (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z_]+$'),
  name text not null check (char_length(name) between 2 and 60),
  description text not null default '',
  position smallint not null unique,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table leoas.score_levels (
  points smallint primary key check (points in (0, 20, 40)),
  label text not null check (char_length(label) between 2 and 60),
  description text not null default '',
  updated_at timestamptz not null default now()
);
comment on table leoas.score_levels is 'Descrições editáveis das notas 0, 20 e 40.';

create table leoas.evaluations (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references leoas.members (id) on delete cascade,
  sunday_date date not null check (extract(isodow from sunday_date) = 7),
  status leoas.evaluation_status not null default 'draft',
  total_score smallint not null default 0 check (total_score between 0 and 320),
  version integer not null default 1,
  evaluator_id uuid references auth.users (id) on delete set null,
  finalized_at timestamptz,
  finalized_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint evaluations_member_sunday_unique unique (member_id, sunday_date),
  constraint evaluations_finalized_consistency
    check ((status = 'finalized') = (finalized_at is not null))
);
create index evaluations_sunday_idx on leoas.evaluations (sunday_date, status);
create index evaluations_member_idx on leoas.evaluations (member_id, sunday_date desc);
comment on column leoas.evaluations.sunday_date is 'Domingo (data local de São Paulo) ao qual a avaliação se refere.';

create table leoas.evaluation_items (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid not null references leoas.evaluations (id) on delete cascade,
  category_id uuid not null references leoas.evaluation_categories (id) on delete restrict,
  score smallint check (score is null or score in (0, 20, 40)),
  updated_at timestamptz not null default now(),
  constraint evaluation_items_unique unique (evaluation_id, category_id)
);
create index evaluation_items_category_idx on leoas.evaluation_items (category_id);

create table leoas.evaluation_comments (
  id uuid primary key default gen_random_uuid(),
  evaluation_item_id uuid not null unique references leoas.evaluation_items (id) on delete cascade,
  comment text not null check (char_length(comment) <= 1000),
  author_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table leoas.evaluation_corrections (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid not null references leoas.evaluations (id) on delete cascade,
  requested_by uuid references auth.users (id) on delete set null,
  reason text not null check (char_length(btrim(reason)) >= 10),
  proposed_items jsonb not null,
  previous_items jsonb,
  status leoas.correction_status not null default 'pending',
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now()
);
create unique index evaluation_corrections_one_pending
  on leoas.evaluation_corrections (evaluation_id) where status = 'pending';

-- ---------------------------------------------------------------------------
-- Agenda
-- ---------------------------------------------------------------------------
create table leoas.event_categories (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  name text not null,
  color text not null default '#2475B8' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  position smallint not null default 0
);

create table leoas.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 3 and 120),
  description text not null default '' check (char_length(description) <= 4000),
  event_date date not null,
  start_time time not null,
  end_time time not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  location text not null check (char_length(btrim(location)) between 2 and 200),
  category_id uuid not null references leoas.event_categories (id) on delete restrict,
  responsible text not null check (char_length(btrim(responsible)) between 2 and 120),
  objective text not null default '' check (char_length(objective) <= 2000),
  materials text not null default '' check (char_length(materials) <= 2000),
  notes text not null default '' check (char_length(notes) <= 2000),
  status leoas.event_status not null default 'scheduled',
  cancel_reason text,
  reminder_sent_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint events_time_order check (end_time > start_time),
  constraint events_cancel_reason check (status <> 'cancelled' or cancel_reason is not null)
);
create index events_date_idx on leoas.events (event_date, start_time);
create index events_status_idx on leoas.events (status, starts_at);

create table leoas.event_attendance (
  event_id uuid not null references leoas.events (id) on delete cascade,
  member_id uuid not null references leoas.members (id) on delete cascade,
  present boolean not null,
  note text check (note is null or char_length(note) <= 300),
  recorded_by uuid references auth.users (id) on delete set null,
  recorded_at timestamptz not null default now(),
  primary key (event_id, member_id)
);
create index event_attendance_member_idx on leoas.event_attendance (member_id);

-- ---------------------------------------------------------------------------
-- Conquistas (antes de missões, pois missões podem referenciar conquistas)
-- ---------------------------------------------------------------------------
create table leoas.achievements (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z0-9_]+$'),
  name text not null check (char_length(name) between 3 and 60),
  description text not null check (char_length(description) between 3 and 500),
  criteria text not null check (char_length(criteria) between 3 and 500),
  icon text not null default 'award',
  color text not null default '#60A5FA' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  image_path text,
  rule leoas.achievement_rule not null default 'manual',
  rule_params jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table leoas.member_achievements (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references leoas.members (id) on delete cascade,
  achievement_id uuid not null references leoas.achievements (id) on delete restrict,
  awarded_at timestamptz not null default now(),
  awarded_by uuid references auth.users (id) on delete set null,
  is_automatic boolean not null default false,
  reference_key text not null default gen_random_uuid()::text,
  reference_date date,
  note text check (note is null or char_length(note) <= 500),
  constraint member_achievements_unique unique (member_id, achievement_id, reference_key)
);
create index member_achievements_member_idx on leoas.member_achievements (member_id, awarded_at desc);

-- ---------------------------------------------------------------------------
-- Missões
-- ---------------------------------------------------------------------------
create table leoas.missions (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 3 and 120),
  description text not null check (char_length(description) between 3 and 4000),
  start_date date not null,
  due_date date not null,
  responsible text not null check (char_length(btrim(responsible)) between 2 and 120),
  mission_type leoas.mission_type not null,
  completion_criteria text not null check (char_length(completion_criteria) between 3 and 1000),
  status leoas.mission_status not null default 'active',
  achievement_id uuid references leoas.achievements (id) on delete set null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint missions_dates check (due_date >= start_date)
);
create index missions_status_idx on leoas.missions (status, due_date);

create table leoas.mission_assignments (
  id uuid primary key default gen_random_uuid(),
  mission_id uuid not null references leoas.missions (id) on delete cascade,
  member_id uuid not null references leoas.members (id) on delete cascade,
  status leoas.assignment_status not null default 'pending',
  verified_by uuid references auth.users (id) on delete set null,
  verified_at timestamptz,
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now(),
  constraint mission_assignments_unique unique (mission_id, member_id)
);
create index mission_assignments_member_idx on leoas.mission_assignments (member_id, status);

-- ---------------------------------------------------------------------------
-- Mural
-- ---------------------------------------------------------------------------
create table leoas.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 3 and 140),
  body text not null check (char_length(body) between 3 and 6000),
  image_path text,
  category leoas.announcement_category not null default 'aviso',
  pinned boolean not null default false,
  author_id uuid references auth.users (id) on delete set null,
  author_name text not null,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index announcements_published_idx on leoas.announcements (pinned desc, published_at desc);

-- ---------------------------------------------------------------------------
-- Notificações
-- ---------------------------------------------------------------------------
create table leoas.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references leoas.profiles (id) on delete cascade,
  type text not null,
  title text not null,
  body text not null default '',
  link text,
  read_at timestamptz,
  push_status leoas.push_status not null default 'not_configured',
  push_error text,
  created_at timestamptz not null default now()
);
create index notifications_recipient_idx on leoas.notifications (recipient_id, created_at desc);
create index notifications_unread_idx on leoas.notifications (recipient_id) where read_at is null;
create index notifications_push_pending_idx on leoas.notifications (created_at) where push_status = 'pending';

create table leoas.push_tokens (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references leoas.profiles (id) on delete cascade,
  token text not null unique,
  platform text not null check (platform in ('ios', 'android', 'web')),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Auditoria (somente inserção por gatilhos/funções; nunca alterada)
-- ---------------------------------------------------------------------------
create table leoas.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  table_name text not null,
  record_id text,
  old_data jsonb,
  new_data jsonb,
  reason text,
  created_at timestamptz not null default now()
);
create index audit_logs_record_idx on leoas.audit_logs (table_name, record_id);
create index audit_logs_created_idx on leoas.audit_logs (created_at desc);


-- ---- origem: 20261202000200_functions_triggers.sql ----
-- =============================================================================
-- ALPHAS SYSTEM — Funções auxiliares e gatilhos
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Identidade do usuário atual
-- ---------------------------------------------------------------------------
create or replace function leoas.is_leader()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from leoas.profiles p
    where p.id = auth.uid() and p.role = 'leader' and p.active
  );
$$;

create or replace function leoas.is_active_user()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from leoas.profiles p where p.id = auth.uid() and p.active);
$$;

create or replace function leoas.current_member_id()
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select p.member_id from leoas.profiles p where p.id = auth.uid() and p.active;
$$;

create or replace function leoas_private.require_leader()
returns void
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not leoas.is_leader() then
    raise exception 'Acesso negado: operação exclusiva de líderes.' using errcode = '42501';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- updated_at automático
-- ---------------------------------------------------------------------------
create or replace function leoas_private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'unit_settings','members','members_private','profiles','evaluation_categories','score_levels',
    'evaluations','evaluation_items','evaluation_comments','events','achievements','missions','announcements'
  ] loop
    execute format(
      'create trigger %I before update on leoas.%I for each row execute function leoas_private.touch_updated_at()',
      t || '_touch_updated_at', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Novo usuário em auth.users => perfil.
-- O papel vem de raw_app_meta_data, que só pode ser definido com a chave
-- service_role (servidor). Usuários não conseguem se autopromover.
-- ---------------------------------------------------------------------------
create or replace function leoas_private.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_role leoas.user_role := coalesce(nullif(new.raw_app_meta_data ->> 'role', ''), 'member')::leoas.user_role;
begin
  insert into leoas.profiles (id, role, full_name, username, member_id, must_change_password)
  values (
    new.id,
    v_role,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(coalesce(new.email, 'usuario'), '@', 1)),
    nullif(new.raw_app_meta_data ->> 'username', ''),
    nullif(new.raw_app_meta_data ->> 'member_id', '')::uuid,
    coalesce((new.raw_app_meta_data ->> 'must_change_password')::boolean, false)
  );
  return new;
end;
$$;

create trigger leoas_on_auth_user_created
  after insert on auth.users
  for each row execute function leoas_private.handle_new_user();

-- O GoTrue grava app_metadata em um UPDATE posterior à criação do usuário.
-- Este gatilho mantém o perfil sincronizado com as chaves presentes em
-- app_metadata (role, member_id, username, must_change_password).
create or replace function leoas_private.sync_profile_from_app_metadata()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  m jsonb := coalesce(new.raw_app_meta_data, '{}'::jsonb);
begin
  update leoas.profiles p set
    role = case when m ? 'role' and nullif(m ->> 'role', '') is not null
                then (m ->> 'role')::leoas.user_role else p.role end,
    member_id = case when m ? 'member_id' then nullif(m ->> 'member_id', '')::uuid else p.member_id end,
    username = case when m ? 'username' then nullif(m ->> 'username', '') else p.username end,
    must_change_password = case when m ? 'must_change_password'
                                then coalesce((m ->> 'must_change_password')::boolean, false)
                                else p.must_change_password end,
    full_name = coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), p.full_name)
  where p.id = new.id;
  return new;
end;
$$;

create trigger leoas_on_auth_user_metadata_updated
  after update of raw_app_meta_data, raw_user_meta_data on auth.users
  for each row
  when (old.raw_app_meta_data is distinct from new.raw_app_meta_data
        or old.raw_user_meta_data is distinct from new.raw_user_meta_data)
  execute function leoas_private.sync_profile_from_app_metadata();

-- Perfil: impedir que alterações via API mudem papel/vínculo sem ser líder.
create or replace function leoas_private.guard_profile_update()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  -- service_role / postgres (sem auth.uid()) podem tudo.
  if auth.uid() is null then
    return new;
  end if;
  if not leoas.is_leader() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  if new.id = auth.uid() and (new.role <> old.role or new.active <> old.active) then
    raise exception 'Um líder não pode alterar o próprio papel ou desativar a própria conta.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger profiles_guard_update
  before update on leoas.profiles
  for each row execute function leoas_private.guard_profile_update();

-- ---------------------------------------------------------------------------
-- Eventos: calcula instantes (timestamptz) a partir de data+hora de São Paulo
-- ---------------------------------------------------------------------------
create or replace function leoas_private.compute_event_instants()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.starts_at := (new.event_date + new.start_time) at time zone 'America/Sao_Paulo';
  new.ends_at := (new.event_date + new.end_time) at time zone 'America/Sao_Paulo';
  if tg_op = 'UPDATE' and (new.starts_at is distinct from old.starts_at) then
    new.reminder_sent_at := null;
  end if;
  return new;
end;
$$;

create trigger events_compute_instants
  before insert or update of event_date, start_time, end_time on leoas.events
  for each row execute function leoas_private.compute_event_instants();

-- Integrante inativado: marca data.
create or replace function leoas_private.track_member_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'inactive' and (tg_op = 'INSERT' or old.status <> 'inactive') then
    new.inactivated_at := now();
  elsif new.status = 'active' then
    new.inactivated_at := null;
  end if;
  return new;
end;
$$;

create trigger members_track_status
  before insert or update of status on leoas.members
  for each row execute function leoas_private.track_member_status();

-- ---------------------------------------------------------------------------
-- Proteção de avaliações finalizadas (defesa em profundidade).
-- Somente funções de correção (que ativam alphas.allow_correction) podem
-- alterar itens/comentários de avaliações finalizadas.
-- ---------------------------------------------------------------------------
create or replace function leoas_private.correction_allowed()
returns boolean
language sql stable
set search_path = ''
as $$ select coalesce(current_setting('leoas.allow_correction', true), '') = 'on' $$;

create or replace function leoas_private.guard_finalized_evaluation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') and old.status = 'finalized' and not leoas_private.correction_allowed() then
    if tg_op = 'DELETE' then
      -- exclusão em cascata de integrante (direito de exclusão LGPD) usa allow_erasure
      if coalesce(current_setting('leoas.allow_erasure', true), '') = 'on' then
        return old;
      end if;
      raise exception 'Avaliações finalizadas não podem ser excluídas.' using errcode = '42501';
    end if;
    raise exception 'Avaliação finalizada: alterações exigem fluxo de correção autorizado.' using errcode = '42501';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger evaluations_guard_finalized
  before update or delete on leoas.evaluations
  for each row execute function leoas_private.guard_finalized_evaluation();

create or replace function leoas_private.guard_finalized_children()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_eval_id uuid;
  v_status leoas.evaluation_status;
begin
  if tg_table_name = 'evaluation_items' then
    v_eval_id := coalesce(new.evaluation_id, old.evaluation_id);
  else
    select i.evaluation_id into v_eval_id from leoas.evaluation_items i
    where i.id = coalesce(new.evaluation_item_id, old.evaluation_item_id);
  end if;
  select e.status into v_status from leoas.evaluations e where e.id = v_eval_id;
  if v_status = 'finalized'
     and not leoas_private.correction_allowed()
     and coalesce(current_setting('leoas.allow_erasure', true), '') <> 'on' then
    raise exception 'Avaliação finalizada: alterações exigem fluxo de correção autorizado.' using errcode = '42501';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger evaluation_items_guard_finalized
  before insert or update or delete on leoas.evaluation_items
  for each row execute function leoas_private.guard_finalized_children();
create trigger evaluation_comments_guard_finalized
  before insert or update or delete on leoas.evaluation_comments
  for each row execute function leoas_private.guard_finalized_children();

-- ---------------------------------------------------------------------------
-- Auditoria genérica
-- Para members_private registramos apenas QUAIS campos mudaram (sem valores),
-- seguindo o princípio de minimização da LGPD.
-- ---------------------------------------------------------------------------
create or replace function leoas_private.audit_trigger()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_record text;
  v_changed text[];
begin
  v_record := coalesce(v_new ->> 'id', v_old ->> 'id', v_new ->> 'member_id', v_old ->> 'member_id');

  if tg_op = 'UPDATE' then
    select array_agg(k order by k) into v_changed
    from jsonb_object_keys(v_new) k
    where k not in ('updated_at') and (v_new -> k) is distinct from (v_old -> k);
    if v_changed is null then
      return new; -- nada relevante mudou
    end if;
  end if;

  if tg_table_name = 'members_private' then
    v_old := null;
    v_new := jsonb_build_object('changed_fields', to_jsonb(coalesce(v_changed, array['*'])));
  end if;

  insert into leoas.audit_logs (actor_id, action, table_name, record_id, old_data, new_data, reason)
  values (
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    v_record,
    v_old,
    v_new,
    nullif(current_setting('leoas.audit_reason', true), '')
  );
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'unit_settings','members','members_private','profiles','evaluation_categories','score_levels',
    'events','achievements','member_achievements','missions','mission_assignments','announcements'
  ] loop
    execute format(
      'create trigger %I after insert or update or delete on leoas.%I for each row execute function leoas_private.audit_trigger()',
      t || '_audit', t);
  end loop;
end $$;

-- Avaliações: auditar criação, finalização e qualquer mudança em avaliações finalizadas.
create trigger evaluations_audit_insert_delete
  after insert or delete on leoas.evaluations
  for each row execute function leoas_private.audit_trigger();
create trigger evaluations_audit_update
  after update on leoas.evaluations
  for each row
  when (old.status = 'finalized' or new.status = 'finalized')
  execute function leoas_private.audit_trigger();

-- ---------------------------------------------------------------------------
-- Notificações internas
-- push_status = 'not_configured' quando o envio push não está habilitado,
-- para nunca apresentar uma notificação como "enviada" sem serviço externo.
-- ---------------------------------------------------------------------------
create or replace function leoas_private.push_initial_status()
returns leoas.push_status
language sql stable security definer
set search_path = ''
as $$
  select case when coalesce((select s.push_enabled from leoas.unit_settings s where s.id = 1), false)
              then 'pending'::leoas.push_status
              else 'not_configured'::leoas.push_status end;
$$;

create or replace function leoas_private.notify_profiles(
  p_profile_ids uuid[], p_type text, p_title text, p_body text, p_link text
) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into leoas.notifications (recipient_id, type, title, body, link, push_status)
  select pid, p_type, p_title, coalesce(p_body, ''), p_link, leoas_private.push_initial_status()
  from unnest(p_profile_ids) as pid
  where pid is not null;
end;
$$;

create or replace function leoas_private.notify_all(p_type text, p_title text, p_body text, p_link text)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  perform leoas_private.notify_profiles(
    array(select p.id from leoas.profiles p where p.active), p_type, p_title, p_body, p_link);
end;
$$;

create or replace function leoas_private.notify_member(
  p_member_id uuid, p_type text, p_title text, p_body text, p_link text
) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  perform leoas_private.notify_profiles(
    array(select p.id from leoas.profiles p where p.member_id = p_member_id and p.active),
    p_type, p_title, p_body, p_link);
end;
$$;

create or replace function leoas_private.fmt_date(d date)
returns text language sql immutable set search_path = ''
as $$ select to_char(d, 'DD/MM/YYYY') $$;

-- Eventos: novo, alterado, cancelado, concluído
create or replace function leoas_private.notify_event_change()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_when text := leoas_private.fmt_date(new.event_date) || ' às ' || to_char(new.start_time, 'HH24:MI');
begin
  if tg_op = 'INSERT' then
    perform leoas_private.notify_all('event_created', 'Novo evento: ' || new.title,
      v_when || ' · ' || new.location, '/agenda/' || new.id);
  elsif new.status = 'cancelled' and old.status <> 'cancelled' then
    perform leoas_private.notify_all('event_cancelled', 'Evento cancelado: ' || new.title,
      coalesce(new.cancel_reason, ''), '/agenda/' || new.id);
  elsif new.status = 'scheduled' and (
      new.event_date is distinct from old.event_date or new.start_time is distinct from old.start_time
      or new.end_time is distinct from old.end_time or new.location is distinct from old.location
      or new.materials is distinct from old.materials or new.title is distinct from old.title) then
    perform leoas_private.notify_all('event_updated', 'Evento alterado: ' || new.title,
      'Confira: ' || v_when || ' · ' || new.location, '/agenda/' || new.id);
  end if;
  return new;
end;
$$;

create trigger events_notify
  after insert or update on leoas.events
  for each row execute function leoas_private.notify_event_change();

create or replace function leoas_private.notify_announcement()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  perform leoas_private.notify_all('announcement', 'Mural: ' || new.title, left(new.body, 140), '/mural#' || new.id);
  return new;
end;
$$;

create trigger announcements_notify
  after insert on leoas.announcements
  for each row execute function leoas_private.notify_announcement();

create or replace function leoas_private.notify_mission_assignment()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare v_title text; v_due date;
begin
  select m.title, m.due_date into v_title, v_due from leoas.missions m where m.id = new.mission_id;
  if tg_op = 'INSERT' then
    perform leoas_private.notify_member(new.member_id, 'mission_assigned', 'Nova missão: ' || v_title,
      'Prazo: ' || leoas_private.fmt_date(v_due), '/missoes/' || new.mission_id);
  elsif new.status = 'completed' and old.status <> 'completed' then
    perform leoas_private.notify_member(new.member_id, 'mission_completed', 'Missão cumprida: ' || v_title,
      'Parabéns! Sua missão foi validada pelos líderes.', '/missoes/' || new.mission_id);
  end if;
  return new;
end;
$$;

create trigger mission_assignments_notify
  after insert or update of status on leoas.mission_assignments
  for each row execute function leoas_private.notify_mission_assignment();

create or replace function leoas_private.notify_achievement()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare v_name text;
begin
  select a.name into v_name from leoas.achievements a where a.id = new.achievement_id;
  perform leoas_private.notify_member(new.member_id, 'achievement', 'Nova conquista: ' || v_name,
    'Você recebeu uma nova conquista. Continue assim!', '/conquistas');
  return new;
end;
$$;

create trigger member_achievements_notify
  after insert on leoas.member_achievements
  for each row execute function leoas_private.notify_achievement();

-- Lembretes de eventos nas próximas 24 horas (executado por pg_cron ou manualmente).
create or replace function leoas.generate_event_reminders()
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  r record;
  n integer := 0;
begin
  -- permitido para cron (sem usuário) ou líderes
  if auth.uid() is not null and not leoas.is_leader() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  for r in
    select e.* from leoas.events e
    where e.status = 'scheduled'
      and e.reminder_sent_at is null
      and e.starts_at > now()
      and e.starts_at <= now() + interval '24 hours'
    for update skip locked
  loop
    perform leoas_private.notify_all('event_reminder', 'Lembrete: ' || r.title,
      'Começa ' || leoas_private.fmt_date(r.event_date) || ' às ' || to_char(r.start_time, 'HH24:MI')
        || ' · ' || r.location
        || case when r.materials <> '' then ' · Levar: ' || left(r.materials, 80) else '' end,
      '/agenda/' || r.id);
    update leoas.events set reminder_sent_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- Agenda os lembretes a cada 15 minutos quando pg_cron estiver disponível.
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('leoas-event-reminders', '*/15 * * * *', 'select leoas.generate_event_reminders()');
exception when others then
  raise notice 'pg_cron indisponível: lembretes devem ser gerados externamente (%).', sqlerrm;
end $$;


-- ---- origem: 20261202000300_evaluations_rpc.sql ----
-- =============================================================================
-- ALPHAS SYSTEM — Regras de negócio das avaliações semanais
--
-- Todas as escritas em evaluations / evaluation_items / evaluation_comments
-- passam por estas funções (SECURITY DEFINER), que verificam o papel de líder
-- no servidor. Não existem políticas RLS de escrita direta nessas tabelas.
-- =============================================================================

-- Retorna os itens (categoria, nota, comentário) de uma avaliação em JSON.
create or replace function leoas_private.evaluation_items_json(p_evaluation_id uuid)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'category_id', i.category_id,
      'category_key', c.key,
      'score', i.score,
      'comment', cm.comment) order by c.position), '[]'::jsonb)
  from leoas.evaluation_items i
  join leoas.evaluation_categories c on c.id = i.category_id
  left join leoas.evaluation_comments cm on cm.evaluation_item_id = i.id
  where i.evaluation_id = p_evaluation_id;
$$;

-- Valida e grava os itens de uma avaliação (usado no salvamento e na correção).
create or replace function leoas_private.write_evaluation_items(
  p_evaluation_id uuid, p_items jsonb, p_require_complete boolean
) returns smallint
language plpgsql security definer
set search_path = ''
as $$
declare
  v_item jsonb;
  v_category uuid;
  v_score smallint;
  v_comment text;
  v_item_id uuid;
  v_missing text[];
  v_total integer;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Itens da avaliação inválidos.' using errcode = '22023';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_category := nullif(v_item ->> 'category_id', '')::uuid;
    if v_category is null or not exists (
      select 1 from leoas.evaluation_categories c where c.id = v_category and c.active) then
      raise exception 'Categoria de avaliação inválida.' using errcode = '22023';
    end if;

    v_score := nullif(v_item ->> 'score', '')::smallint;
    if v_score is not null and v_score not in (0, 20, 40) then
      raise exception 'Pontuação inválida: use 0, 20 ou 40.' using errcode = '22023';
    end if;

    v_comment := nullif(btrim(coalesce(v_item ->> 'comment', '')), '');
    if v_comment is not null and char_length(v_comment) > 1000 then
      raise exception 'Comentário muito longo (máximo de 1000 caracteres).' using errcode = '22023';
    end if;

    insert into leoas.evaluation_items (evaluation_id, category_id, score)
    values (p_evaluation_id, v_category, v_score)
    on conflict (evaluation_id, category_id) do update set score = excluded.score
    returning id into v_item_id;

    if v_comment is null then
      delete from leoas.evaluation_comments where evaluation_item_id = v_item_id;
    else
      insert into leoas.evaluation_comments (evaluation_item_id, comment, author_id)
      values (v_item_id, v_comment, auth.uid())
      on conflict (evaluation_item_id) do update
        set comment = excluded.comment, author_id = excluded.author_id
        where leoas.evaluation_comments.comment is distinct from excluded.comment;
    end if;
  end loop;

  if p_require_complete then
    select array_agg(c.name order by c.position) into v_missing
    from leoas.evaluation_categories c
    left join leoas.evaluation_items i on i.category_id = c.id and i.evaluation_id = p_evaluation_id
    left join leoas.evaluation_comments cm on cm.evaluation_item_id = i.id
    where c.active
      and (i.id is null or i.score is null or cm.id is null or char_length(btrim(cm.comment)) < 5);
    if v_missing is not null then
      raise exception 'Não é possível finalizar: preencha pontuação e comentário (mín. 5 caracteres) em: %',
        array_to_string(v_missing, ', ') using errcode = '23514';
    end if;
  end if;

  select coalesce(sum(i.score), 0) into v_total
  from leoas.evaluation_items i
  join leoas.evaluation_categories c on c.id = i.category_id and c.active
  where i.evaluation_id = p_evaluation_id;
  return v_total::smallint;
end;
$$;

-- ---------------------------------------------------------------------------
-- Salvar rascunho / finalizar
-- ---------------------------------------------------------------------------
create or replace function leoas.save_evaluation(
  p_member_id uuid,
  p_sunday date,
  p_items jsonb,
  p_finalize boolean default false
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_member leoas.members%rowtype;
  v_eval leoas.evaluations%rowtype;
  v_total smallint;
begin
  perform leoas_private.require_leader();

  if p_sunday is null or extract(isodow from p_sunday) <> 7 then
    raise exception 'As avaliações são registradas aos domingos. Selecione um domingo.' using errcode = '22023';
  end if;
  if p_sunday > leoas.sp_today() then
    raise exception 'Não é possível avaliar um domingo futuro.' using errcode = '22023';
  end if;

  select * into v_member from leoas.members where id = p_member_id;
  if not found then
    raise exception 'Integrante não encontrado.' using errcode = 'P0002';
  end if;
  if v_member.status <> 'active' then
    raise exception 'Integrantes inativos não podem receber novas avaliações.' using errcode = '22023';
  end if;
  if p_sunday < v_member.entry_date - 6 then
    raise exception 'O domingo selecionado é anterior à entrada do integrante no clube.' using errcode = '22023';
  end if;

  select * into v_eval from leoas.evaluations
  where member_id = p_member_id and sunday_date = p_sunday
  for update;

  if found and v_eval.status = 'finalized' then
    raise exception 'Já existe avaliação finalizada para este integrante neste domingo. Utilize o fluxo de correção.'
      using errcode = '23505';
  end if;

  if not found then
    insert into leoas.evaluations (member_id, sunday_date, evaluator_id)
    values (p_member_id, p_sunday, auth.uid())
    returning * into v_eval;
  end if;

  v_total := leoas_private.write_evaluation_items(v_eval.id, p_items, coalesce(p_finalize, false));

  if coalesce(p_finalize, false) then
    update leoas.evaluations
       set total_score = v_total, status = 'finalized', finalized_at = now(),
           finalized_by = auth.uid(), evaluator_id = coalesce(evaluator_id, auth.uid())
     where id = v_eval.id;

    perform leoas_private.notify_member(p_member_id, 'evaluation_finalized',
      'Avaliação de ' || leoas_private.fmt_date(p_sunday) || ' disponível',
      'Você fez ' || v_total || ' de 320 pontos. Veja os comentários dos líderes.',
      '/avaliacoes/minhas/' || v_eval.id);

    perform leoas_private.refresh_member_achievements(p_member_id);
    perform leoas_private.refresh_weekly_top(p_sunday);
  else
    update leoas.evaluations set total_score = v_total where id = v_eval.id;
  end if;

  return v_eval.id;
end;
$$;

create or replace function leoas.delete_evaluation_draft(p_evaluation_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare v_status leoas.evaluation_status;
begin
  perform leoas_private.require_leader();
  select status into v_status from leoas.evaluations where id = p_evaluation_id for update;
  if not found then
    raise exception 'Avaliação não encontrada.' using errcode = 'P0002';
  end if;
  if v_status <> 'draft' then
    raise exception 'Somente rascunhos podem ser descartados.' using errcode = '42501';
  end if;
  delete from leoas.evaluations where id = p_evaluation_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Correções de avaliações finalizadas (autorização + auditoria)
-- ---------------------------------------------------------------------------
create or replace function leoas_private.apply_evaluation_correction(p_correction_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_corr leoas.evaluation_corrections%rowtype;
  v_eval leoas.evaluations%rowtype;
  v_before jsonb;
  v_after jsonb;
  v_total smallint;
begin
  select * into v_corr from leoas.evaluation_corrections where id = p_correction_id for update;
  select * into v_eval from leoas.evaluations where id = v_corr.evaluation_id for update;

  v_before := leoas_private.evaluation_items_json(v_eval.id);

  perform set_config('leoas.allow_correction', 'on', true);
  perform set_config('leoas.audit_reason', v_corr.reason, true);

  v_total := leoas_private.write_evaluation_items(v_eval.id, v_corr.proposed_items, true);
  update leoas.evaluations
     set total_score = v_total, version = version + 1
   where id = v_eval.id;

  v_after := leoas_private.evaluation_items_json(v_eval.id);

  update leoas.evaluation_corrections
     set previous_items = v_before
   where id = p_correction_id;

  insert into leoas.audit_logs (actor_id, action, table_name, record_id, old_data, new_data, reason)
  values (auth.uid(), 'evaluation_correction', 'evaluations', v_eval.id::text,
          jsonb_build_object('total_score', v_eval.total_score, 'items', v_before, 'version', v_eval.version),
          jsonb_build_object('total_score', v_total, 'items', v_after, 'version', v_eval.version + 1,
                             'requested_by', v_corr.requested_by, 'correction_id', v_corr.id),
          v_corr.reason);

  perform set_config('leoas.allow_correction', 'off', true);
  perform set_config('leoas.audit_reason', '', true);

  perform leoas_private.notify_member(v_eval.member_id, 'evaluation_corrected',
    'Avaliação de ' || leoas_private.fmt_date(v_eval.sunday_date) || ' foi corrigida',
    'Nova pontuação: ' || v_total || ' de 320.', '/avaliacoes/minhas/' || v_eval.id);

  perform leoas_private.refresh_member_achievements(v_eval.member_id);
  perform leoas_private.refresh_weekly_top(v_eval.sunday_date);
end;
$$;

create or replace function leoas.request_evaluation_correction(
  p_evaluation_id uuid, p_items jsonb, p_reason text
) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_status leoas.evaluation_status;
  v_requires_second boolean;
  v_id uuid;
begin
  perform leoas_private.require_leader();
  if p_reason is null or char_length(btrim(p_reason)) < 10 then
    raise exception 'Informe o motivo da correção (mínimo de 10 caracteres).' using errcode = '22023';
  end if;

  select status into v_status from leoas.evaluations where id = p_evaluation_id for update;
  if not found then
    raise exception 'Avaliação não encontrada.' using errcode = 'P0002';
  end if;
  if v_status <> 'finalized' then
    raise exception 'Somente avaliações finalizadas passam pelo fluxo de correção.' using errcode = '22023';
  end if;
  if exists (select 1 from leoas.evaluation_corrections
             where evaluation_id = p_evaluation_id and status = 'pending') then
    raise exception 'Já existe uma solicitação de correção pendente para esta avaliação.' using errcode = '23505';
  end if;

  insert into leoas.evaluation_corrections (evaluation_id, requested_by, reason, proposed_items)
  values (p_evaluation_id, auth.uid(), btrim(p_reason), p_items)
  returning id into v_id;

  select s.correction_requires_second_leader into v_requires_second from leoas.unit_settings s where s.id = 1;

  if coalesce(v_requires_second, false) then
    perform leoas_private.notify_profiles(
      array(select p.id from leoas.profiles p where p.role = 'leader' and p.active and p.id <> auth.uid()),
      'correction_requested', 'Correção de avaliação aguardando aprovação', btrim(p_reason), '/avaliacoes/correcoes');
    return jsonb_build_object('id', v_id, 'status', 'pending');
  end if;

  -- Sem exigência de segundo líder: o próprio líder solicitante autoriza.
  update leoas.evaluation_corrections
     set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now(),
         review_note = 'Autorizada pelo líder solicitante'
   where id = v_id;
  perform leoas_private.apply_evaluation_correction(v_id);
  return jsonb_build_object('id', v_id, 'status', 'approved');
end;
$$;

create or replace function leoas.review_evaluation_correction(
  p_correction_id uuid, p_approve boolean, p_note text default null
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_corr leoas.evaluation_corrections%rowtype;
  v_requires_second boolean;
begin
  perform leoas_private.require_leader();
  select * into v_corr from leoas.evaluation_corrections where id = p_correction_id for update;
  if not found then
    raise exception 'Solicitação não encontrada.' using errcode = 'P0002';
  end if;
  if v_corr.status <> 'pending' then
    raise exception 'Esta solicitação já foi analisada.' using errcode = '22023';
  end if;
  select s.correction_requires_second_leader into v_requires_second from leoas.unit_settings s where s.id = 1;
  if coalesce(v_requires_second, false) and v_corr.requested_by = auth.uid() then
    raise exception 'A correção precisa ser aprovada por outro líder.' using errcode = '42501';
  end if;

  update leoas.evaluation_corrections
     set status = case when p_approve then 'approved'::leoas.correction_status else 'rejected'::leoas.correction_status end,
         reviewed_by = auth.uid(), reviewed_at = now(), review_note = nullif(btrim(coalesce(p_note, '')), '')
   where id = p_correction_id;

  if p_approve then
    perform leoas_private.apply_evaluation_correction(p_correction_id);
  else
    insert into leoas.audit_logs (actor_id, action, table_name, record_id, reason, new_data)
    values (auth.uid(), 'evaluation_correction_rejected', 'evaluations', v_corr.evaluation_id::text,
            v_corr.reason, jsonb_build_object('correction_id', v_corr.id, 'note', p_note));
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Conquistas automáticas
-- Regras objetivas configuráveis (achievements.rule / rule_params):
--   perfect_week        : semana com 320 pontos.
--   category_streak     : {"category_key": "...", "streak": N} — N avaliações
--                         finalizadas consecutivas com 40 na categoria.
--   improvement_streak  : {"streak": N} — N aumentos consecutivos de pontuação.
--   weekly_top          : maior pontuação do domingo (empates premiados).
--   mission_completion  : concedida ao concluir missão vinculada à conquista.
-- Concessões automáticas são recalculadas: se uma correção invalidar o
-- critério, a concessão automática correspondente é removida.
-- ---------------------------------------------------------------------------
create or replace function leoas_private.refresh_member_achievements(p_member_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  create temporary table if not exists _qualifying (
    achievement_id uuid, reference_key text, reference_date date
  ) on commit drop;
  delete from _qualifying where true;

  -- Semana perfeita
  insert into _qualifying
  select a.id, e.sunday_date::text, e.sunday_date
  from leoas.achievements a
  join leoas.evaluations e on e.member_id = p_member_id and e.status = 'finalized' and e.total_score = 320
  where a.rule = 'perfect_week' and a.active;

  -- Sequência de nota máxima em uma categoria
  insert into _qualifying
  select x.achievement_id, x.sunday_date::text, x.sunday_date
  from (
    select a.id as achievement_id, s.sunday_date, s.ok,
           greatest((a.rule_params ->> 'streak')::int, 1) as streak,
           row_number() over (partition by a.id, s.grp, s.ok order by s.sunday_date) as pos_in_run
    from leoas.achievements a
    cross join lateral (
      select t.sunday_date, t.ok,
             row_number() over (order by t.sunday_date)
               - row_number() over (partition by t.ok order by t.sunday_date) as grp
      from (
        select e.sunday_date, coalesce(i.score = 40, false) as ok
        from leoas.evaluations e
        left join leoas.evaluation_categories c on c.key = a.rule_params ->> 'category_key'
        left join leoas.evaluation_items i on i.evaluation_id = e.id and i.category_id = c.id
        where e.member_id = p_member_id and e.status = 'finalized'
      ) t
    ) s
    where a.rule = 'category_streak' and a.active
  ) x
  where x.ok and x.pos_in_run % x.streak = 0;

  -- Evolução constante: N aumentos consecutivos
  insert into _qualifying
  select x.achievement_id, x.sunday_date::text, x.sunday_date
  from (
    select a.id as achievement_id, s.sunday_date, s.up,
           greatest((a.rule_params ->> 'streak')::int, 1) as streak,
           row_number() over (partition by a.id, s.grp, s.up order by s.sunday_date) as pos_in_run
    from leoas.achievements a
    cross join lateral (
      select t.sunday_date, t.up,
             row_number() over (order by t.sunday_date)
               - row_number() over (partition by t.up order by t.sunday_date) as grp
      from (
        select e.sunday_date,
               coalesce(e.total_score > lag(e.total_score) over (order by e.sunday_date), false) as up
        from leoas.evaluations e
        where e.member_id = p_member_id and e.status = 'finalized'
      ) t
    ) s
    where a.rule = 'improvement_streak' and a.active
  ) x
  where x.up and x.pos_in_run % x.streak = 0;

  insert into leoas.member_achievements
    (member_id, achievement_id, is_automatic, reference_key, reference_date, awarded_at)
  select p_member_id, q.achievement_id, true, q.reference_key, q.reference_date, now()
  from _qualifying q
  on conflict (member_id, achievement_id, reference_key) do nothing;

  delete from leoas.member_achievements ma
  using leoas.achievements a
  where ma.achievement_id = a.id
    and ma.member_id = p_member_id
    and ma.is_automatic
    and a.rule in ('perfect_week', 'category_streak', 'improvement_streak')
    and not exists (select 1 from _qualifying q
                    where q.achievement_id = ma.achievement_id and q.reference_key = ma.reference_key);
end;
$$;

create or replace function leoas_private.refresh_weekly_top(p_sunday date)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_max smallint;
begin
  select max(e.total_score) into v_max
  from leoas.evaluations e
  join leoas.members m on m.id = e.member_id
  where e.sunday_date = p_sunday and e.status = 'finalized';

  delete from leoas.member_achievements ma
  using leoas.achievements a
  where ma.achievement_id = a.id and a.rule = 'weekly_top' and ma.is_automatic
    and ma.reference_key = p_sunday::text
    and not exists (select 1 from leoas.evaluations e
                    where e.member_id = ma.member_id and e.sunday_date = p_sunday
                      and e.status = 'finalized' and e.total_score = v_max and v_max > 0);

  if v_max is null or v_max = 0 then
    return;
  end if;

  insert into leoas.member_achievements
    (member_id, achievement_id, is_automatic, reference_key, reference_date)
  select e.member_id, a.id, true, p_sunday::text, p_sunday
  from leoas.evaluations e
  cross join leoas.achievements a
  where a.rule = 'weekly_top' and a.active
    and e.sunday_date = p_sunday and e.status = 'finalized' and e.total_score = v_max
  on conflict (member_id, achievement_id, reference_key) do nothing;
end;
$$;

-- Missões: líder valida o cumprimento => concede conquista vinculada (se houver).
create or replace function leoas.set_mission_assignment_status(
  p_assignment_id uuid, p_status leoas.assignment_status, p_note text default null
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_assignment leoas.mission_assignments%rowtype;
  v_achievement uuid;
begin
  perform leoas_private.require_leader();
  select * into v_assignment from leoas.mission_assignments where id = p_assignment_id for update;
  if not found then
    raise exception 'Atribuição não encontrada.' using errcode = 'P0002';
  end if;

  update leoas.mission_assignments
     set status = p_status,
         note = nullif(btrim(coalesce(p_note, '')), ''),
         verified_by = case when p_status = 'pending' then null else auth.uid() end,
         verified_at = case when p_status = 'pending' then null else now() end
   where id = p_assignment_id;

  select m.achievement_id into v_achievement from leoas.missions m where m.id = v_assignment.mission_id;
  if v_achievement is not null then
    if p_status = 'completed' then
      insert into leoas.member_achievements
        (member_id, achievement_id, awarded_by, is_automatic, reference_key, reference_date, note)
      values (v_assignment.member_id, v_achievement, auth.uid(), true,
              'mission:' || v_assignment.mission_id, leoas.sp_today(), 'Missão concluída')
      on conflict (member_id, achievement_id, reference_key) do nothing;
    else
      delete from leoas.member_achievements
       where member_id = v_assignment.member_id and achievement_id = v_achievement
         and reference_key = 'mission:' || v_assignment.mission_id;
    end if;
  end if;
end;
$$;

-- Missões coletivas: atribui a todos os integrantes ativos.
create or replace function leoas.assign_mission(p_mission_id uuid, p_member_ids uuid[] default null)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_type leoas.mission_type;
  v_count integer;
begin
  perform leoas_private.require_leader();
  select mission_type into v_type from leoas.missions where id = p_mission_id;
  if not found then
    raise exception 'Missão não encontrada.' using errcode = 'P0002';
  end if;

  if v_type = 'collective' then
    insert into leoas.mission_assignments (mission_id, member_id)
    select p_mission_id, m.id from leoas.members m where m.status = 'active'
    on conflict do nothing;
  else
    if p_member_ids is null or cardinality(p_member_ids) = 0 then
      raise exception 'Selecione ao menos um integrante para a missão individual.' using errcode = '22023';
    end if;
    insert into leoas.mission_assignments (mission_id, member_id)
    select p_mission_id, m.id from leoas.members m
    where m.id = any (p_member_ids) and m.status = 'active'
    on conflict do nothing;
  end if;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;


-- ---- origem: 20261202000400_ranking_stats_lgpd.sql ----
-- =============================================================================
-- ALPHAS SYSTEM — Ranking, estatísticas agregadas e direitos do titular (LGPD)
-- =============================================================================

-- ---------------------------------------------------------------------------
-- RANKING ALPHAS
--
-- Critérios (transparentes, exibidos na interface):
--   1. Considera SOMENTE avaliações finalizadas no período. Rascunhos e
--      domingos sem avaliação NÃO contam como zero.
--   2. Classificação pela MÉDIA semanal (pontos ÷ avaliações finalizadas).
--   3. Desempate: maior pontuação acumulada; depois maior número de avaliações.
--   4. p_only_complete = true: apenas integrantes avaliados em TODOS os
--      domingos de reunião do período (domingos em que houve ao menos uma
--      avaliação finalizada na unidade), a partir da data de entrada.
--   5. Evolução = média do período − média do período anterior de mesma duração.
--   6. Apenas integrantes ativos. Nenhum dado pessoal sensível é retornado.
-- Visibilidade para membros controlada por unit_settings.member_ranking_visibility.
-- ---------------------------------------------------------------------------
create or replace function leoas.get_ranking(
  p_start date, p_end date, p_only_complete boolean default false
) returns table (
  "position" integer,
  member_id uuid,
  full_name text,
  photo_path text,
  current_class text,
  total_points integer,
  evaluations_count integer,
  average numeric,
  percent numeric,
  previous_average numeric,
  evolution numeric,
  is_self boolean
)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_leader boolean := leoas.is_leader();
  v_me uuid := leoas.current_member_id();
  v_visibility leoas.ranking_visibility;
  v_len integer;
begin
  if not leoas.is_active_user() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  if p_start is null or p_end is null or p_end < p_start then
    raise exception 'Período inválido.' using errcode = '22023';
  end if;
  -- período anterior com a mesma duração (mínimo de 7 dias, para que o
  -- ranking semanal compare com o domingo anterior)
  v_len := greatest(p_end - p_start + 1, 7);
  select s.member_ranking_visibility into v_visibility from leoas.unit_settings s where s.id = 1;

  return query
  with meeting_sundays as (
    select distinct e.sunday_date
    from leoas.evaluations e
    where e.status = 'finalized' and e.sunday_date between p_start and p_end
  ),
  cur as (
    select e.member_id, sum(e.total_score)::int as pts, count(*)::int as n
    from leoas.evaluations e
    where e.status = 'finalized' and e.sunday_date between p_start and p_end
    group by e.member_id
  ),
  prev as (
    select e.member_id, avg(e.total_score) as avg_prev
    from leoas.evaluations e
    where e.status = 'finalized' and e.sunday_date between p_start - v_len and p_start - 1
    group by e.member_id
  ),
  base as (
    select m.id, m.full_name, m.photo_path, m.current_class, cur.pts, cur.n,
           round(cur.pts::numeric / cur.n, 1) as avg_cur,
           round(prev.avg_prev, 1) as avg_prev,
           (select count(*) from meeting_sundays ms where ms.sunday_date >= m.entry_date - 6)::int as expected
    from cur
    join leoas.members m on m.id = cur.member_id and m.status = 'active'
    left join prev on prev.member_id = cur.member_id
  ),
  ranked as (
    select rank() over (order by b.avg_cur desc, b.pts desc, b.n desc)::int as pos, b.*
    from base b
    where not coalesce(p_only_complete, false) or b.n >= b.expected
  )
  select r.pos, r.id, r.full_name, r.photo_path, r.current_class, r.pts, r.n, r.avg_cur,
         round(r.avg_cur / 320 * 100, 1),
         r.avg_prev,
         case when r.avg_prev is null then null else round(r.avg_cur - r.avg_prev, 1) end,
         (r.id = v_me)
  from ranked r
  where v_leader
     or v_visibility = 'full'
     or (v_visibility = 'podium' and (r.pos <= 3 or r.id = v_me))
     or (v_visibility = 'self' and r.id = v_me)
  order by r.pos, r.full_name;
end;
$$;

-- Resumo semanal agregado da unidade (sem dados individuais).
create or replace function leoas.get_unit_weekly_summary(p_start date, p_end date)
returns table (sunday_date date, evaluated_count integer, average_score numeric, total_points integer)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not leoas.is_active_user() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  return query
  select e.sunday_date, count(*)::int, round(avg(e.total_score), 1), sum(e.total_score)::int
  from leoas.evaluations e
  join leoas.members m on m.id = e.member_id
  where e.status = 'finalized' and e.sunday_date between p_start and p_end
  group by e.sunday_date
  order by e.sunday_date;
end;
$$;

-- Média por categoria da unidade (agregado, sem dados individuais).
create or replace function leoas.get_unit_category_averages(p_start date, p_end date)
returns table (category_id uuid, category_key text, category_name text, "position" smallint,
               average_score numeric, items_count integer)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not leoas.is_active_user() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  return query
  select c.id, c.key, c.name, c.position, round(avg(i.score), 1), count(i.score)::int
  from leoas.evaluation_categories c
  left join leoas.evaluation_items i on i.category_id = c.id
    and exists (select 1 from leoas.evaluations e
                where e.id = i.evaluation_id and e.status = 'finalized'
                  and e.sunday_date between p_start and p_end)
  where c.active
  group by c.id
  order by c.position;
end;
$$;

-- ---------------------------------------------------------------------------
-- LGPD: exportação dos dados de um integrante (direito de acesso/portabilidade)
-- ---------------------------------------------------------------------------
create or replace function leoas.export_member_data(p_member_id uuid)
returns jsonb
language plpgsql volatile security definer
set search_path = ''
as $$
declare v jsonb;
begin
  perform leoas_private.require_leader();
  select jsonb_build_object(
    'exported_at', now(),
    'member', to_jsonb(m),
    'private', (select to_jsonb(mp) - 'member_id' from leoas.members_private mp where mp.member_id = m.id),
    'evaluations', (select coalesce(jsonb_agg(jsonb_build_object(
        'sunday_date', e.sunday_date, 'status', e.status, 'total_score', e.total_score,
        'items', leoas_private.evaluation_items_json(e.id)) order by e.sunday_date), '[]'::jsonb)
      from leoas.evaluations e where e.member_id = m.id),
    'achievements', (select coalesce(jsonb_agg(jsonb_build_object(
        'name', a.name, 'awarded_at', ma.awarded_at, 'note', ma.note) order by ma.awarded_at), '[]'::jsonb)
      from leoas.member_achievements ma join leoas.achievements a on a.id = ma.achievement_id
      where ma.member_id = m.id),
    'missions', (select coalesce(jsonb_agg(jsonb_build_object(
        'title', mi.title, 'status', ma.status, 'verified_at', ma.verified_at)), '[]'::jsonb)
      from leoas.mission_assignments ma join leoas.missions mi on mi.id = ma.mission_id
      where ma.member_id = m.id),
    'attendance', (select coalesce(jsonb_agg(jsonb_build_object(
        'event', ev.title, 'date', ev.event_date, 'present', ea.present)), '[]'::jsonb)
      from leoas.event_attendance ea join leoas.events ev on ev.id = ea.event_id
      where ea.member_id = m.id)
  ) into v
  from leoas.members m where m.id = p_member_id;
  if v is null then
    raise exception 'Integrante não encontrado.' using errcode = 'P0002';
  end if;
  insert into leoas.audit_logs (actor_id, action, table_name, record_id, reason)
  values (auth.uid(), 'member_data_exported', 'members', p_member_id::text, 'Solicitação de acesso aos dados (LGPD)');
  return v;
end;
$$;

-- ---------------------------------------------------------------------------
-- LGPD: eliminação definitiva dos dados de um integrante, quando aplicável.
-- Remove cadastro, dados privados, avaliações, conquistas, missões e presenças
-- (em cascata) e apaga os valores pessoais dos registros de auditoria,
-- mantendo apenas o registro de que a eliminação ocorreu.
-- Retorna os ids de perfis (auth.users) e o caminho da foto para que o
-- servidor remova a conta e o arquivo com a chave administrativa.
-- ---------------------------------------------------------------------------
create or replace function leoas.erase_member(p_member_id uuid, p_reason text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_photo text;
  v_profiles uuid[];
begin
  perform leoas_private.require_leader();
  if p_reason is null or char_length(btrim(p_reason)) < 10 then
    raise exception 'Informe o motivo/base legal da eliminação (mínimo de 10 caracteres).' using errcode = '22023';
  end if;
  select m.photo_path into v_photo from leoas.members m where m.id = p_member_id for update;
  if not found then
    raise exception 'Integrante não encontrado.' using errcode = 'P0002';
  end if;
  select array_agg(p.id) into v_profiles from leoas.profiles p where p.member_id = p_member_id;

  perform set_config('leoas.allow_erasure', 'on', true);
  delete from leoas.members where id = p_member_id;
  perform set_config('leoas.allow_erasure', 'off', true);

  -- Anonimiza o histórico de auditoria relacionado.
  update leoas.audit_logs
     set old_data = null, new_data = jsonb_build_object('erased', true)
   where record_id = p_member_id::text
      or old_data ->> 'member_id' = p_member_id::text
      or new_data ->> 'member_id' = p_member_id::text;

  insert into leoas.audit_logs (actor_id, action, table_name, record_id, reason)
  values (auth.uid(), 'member_erased', 'members', p_member_id::text, btrim(p_reason));

  return jsonb_build_object('profile_ids', coalesce(to_jsonb(v_profiles), '[]'::jsonb), 'photo_path', v_photo);
end;
$$;


-- ---- origem: 20261202000500_rls_policies.sql ----
-- =============================================================================
-- ALPHAS SYSTEM — Row Level Security, privilégios e Storage
--
-- Princípios:
--   * RLS habilitado em TODAS as tabelas do schema leoas.
--   * Papel "anon" não tem acesso a nenhuma tabela nem função de negócio.
--   * Líderes: administração da unidade. Membros: apenas seus próprios dados
--     e conteúdos coletivos (agenda, mural, catálogo de conquistas).
--   * Escritas em avaliações somente via funções com verificação de líder.
-- =============================================================================

-- Habilita RLS em todas as tabelas públicas
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'leoas' loop
    execute format('alter table leoas.%I enable row level security', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Privilégios base
-- ---------------------------------------------------------------------------
revoke all on all tables in schema leoas from anon;
revoke all on all sequences in schema leoas from anon;
revoke execute on all functions in schema leoas from public, anon;
grant execute on all functions in schema leoas to authenticated, service_role;
alter default privileges in schema leoas revoke execute on functions from public, anon;
alter default privileges in schema leoas revoke all on tables from anon;

-- Tabelas sem escrita direta pelo cliente (apenas via funções)
revoke insert, update, delete on leoas.evaluations, leoas.evaluation_items,
  leoas.evaluation_comments, leoas.evaluation_corrections, leoas.audit_logs
  from authenticated;

-- Notificações: o usuário só pode marcar como lida (coluna read_at)
revoke insert, update on leoas.notifications from authenticated;
grant update (read_at) on leoas.notifications to authenticated;

-- ---------------------------------------------------------------------------
-- unit_settings / catálogos
-- ---------------------------------------------------------------------------
create policy unit_settings_select on leoas.unit_settings
  for select to authenticated using (leoas.is_active_user());
create policy unit_settings_update on leoas.unit_settings
  for update to authenticated using (leoas.is_leader()) with check (leoas.is_leader());

create policy evaluation_categories_select on leoas.evaluation_categories
  for select to authenticated using (leoas.is_active_user());
create policy evaluation_categories_update on leoas.evaluation_categories
  for update to authenticated using (leoas.is_leader()) with check (leoas.is_leader());
-- Categorias são fixas (8). Sem insert/delete via API.
revoke insert, delete on leoas.evaluation_categories from authenticated;

create policy score_levels_select on leoas.score_levels
  for select to authenticated using (leoas.is_active_user());
create policy score_levels_update on leoas.score_levels
  for update to authenticated using (leoas.is_leader()) with check (leoas.is_leader());
revoke insert, delete on leoas.score_levels from authenticated;

create policy event_categories_select on leoas.event_categories
  for select to authenticated using (leoas.is_active_user());
create policy event_categories_write on leoas.event_categories
  for all to authenticated using (leoas.is_leader()) with check (leoas.is_leader());

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create policy profiles_select_self on leoas.profiles
  for select to authenticated using (id = auth.uid());
create policy profiles_select_leader on leoas.profiles
  for select to authenticated using (leoas.is_leader());
create policy profiles_update_leader on leoas.profiles
  for update to authenticated using (leoas.is_leader()) with check (leoas.is_leader());
revoke insert, delete on leoas.profiles from authenticated;
-- Papel e vínculo só mudam pelo servidor (service_role); líderes alteram nome/ativo.
revoke update on leoas.profiles from authenticated;
grant update (full_name, active) on leoas.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- members / members_private
-- ---------------------------------------------------------------------------
create policy members_select_leader on leoas.members
  for select to authenticated using (leoas.is_leader());
create policy members_select_self on leoas.members
  for select to authenticated using (id = leoas.current_member_id());
create policy members_insert_leader on leoas.members
  for insert to authenticated with check (leoas.is_leader());
create policy members_update_leader on leoas.members
  for update to authenticated using (leoas.is_leader()) with check (leoas.is_leader());
-- Exclusão somente via erase_member (LGPD).
revoke delete on leoas.members from authenticated;

create policy members_private_leader on leoas.members_private
  for all to authenticated using (leoas.is_leader()) with check (leoas.is_leader());
revoke delete on leoas.members_private from authenticated;

-- ---------------------------------------------------------------------------
-- Avaliações (leitura)
-- ---------------------------------------------------------------------------
create policy evaluations_select_leader on leoas.evaluations
  for select to authenticated using (leoas.is_leader());
create policy evaluations_select_own on leoas.evaluations
  for select to authenticated
  using (status = 'finalized' and member_id = leoas.current_member_id());

create policy evaluation_items_select on leoas.evaluation_items
  for select to authenticated
  using (
    leoas.is_leader() or exists (
      select 1 from leoas.evaluations e
      where e.id = evaluation_items.evaluation_id and e.status = 'finalized'
        and e.member_id = leoas.current_member_id()));

create policy evaluation_comments_select on leoas.evaluation_comments
  for select to authenticated
  using (
    leoas.is_leader() or exists (
      select 1 from leoas.evaluation_items i
      join leoas.evaluations e on e.id = i.evaluation_id
      where i.id = evaluation_comments.evaluation_item_id and e.status = 'finalized'
        and e.member_id = leoas.current_member_id()));

create policy evaluation_corrections_select on leoas.evaluation_corrections
  for select to authenticated using (leoas.is_leader());

-- ---------------------------------------------------------------------------
-- Agenda
-- ---------------------------------------------------------------------------
create policy events_select on leoas.events
  for select to authenticated using (leoas.is_active_user());
create policy events_insert on leoas.events
  for insert to authenticated with check (leoas.is_leader());
create policy events_update on leoas.events
  for update to authenticated using (leoas.is_leader()) with check (leoas.is_leader());
-- Eventos não são excluídos: são cancelados (histórico preservado).
revoke delete on leoas.events from authenticated;

create policy event_attendance_leader on leoas.event_attendance
  for all to authenticated using (leoas.is_leader()) with check (leoas.is_leader());
create policy event_attendance_own on leoas.event_attendance
  for select to authenticated using (member_id = leoas.current_member_id());

-- ---------------------------------------------------------------------------
-- Missões
-- ---------------------------------------------------------------------------
create policy missions_select_leader on leoas.missions
  for select to authenticated using (leoas.is_leader());
create policy missions_select_assigned on leoas.missions
  for select to authenticated
  using (exists (select 1 from leoas.mission_assignments a
                 where a.mission_id = missions.id and a.member_id = leoas.current_member_id()));
create policy missions_insert on leoas.missions
  for insert to authenticated with check (leoas.is_leader());
create policy missions_update on leoas.missions
  for update to authenticated using (leoas.is_leader()) with check (leoas.is_leader());
revoke delete on leoas.missions from authenticated;

create policy mission_assignments_leader_select on leoas.mission_assignments
  for select to authenticated using (leoas.is_leader());
create policy mission_assignments_own on leoas.mission_assignments
  for select to authenticated using (member_id = leoas.current_member_id());
create policy mission_assignments_leader_delete on leoas.mission_assignments
  for delete to authenticated using (leoas.is_leader() and status = 'pending');
-- Inserção/alteração de status apenas via assign_mission / set_mission_assignment_status.
revoke insert, update on leoas.mission_assignments from authenticated;

-- ---------------------------------------------------------------------------
-- Mural
-- ---------------------------------------------------------------------------
create policy announcements_select on leoas.announcements
  for select to authenticated using (leoas.is_active_user());
create policy announcements_insert on leoas.announcements
  for insert to authenticated with check (leoas.is_leader() and author_id = auth.uid());
create policy announcements_update on leoas.announcements
  for update to authenticated using (leoas.is_leader()) with check (leoas.is_leader());
create policy announcements_delete on leoas.announcements
  for delete to authenticated using (leoas.is_leader());

-- ---------------------------------------------------------------------------
-- Conquistas
-- ---------------------------------------------------------------------------
create policy achievements_select on leoas.achievements
  for select to authenticated using (leoas.is_active_user());
create policy achievements_insert on leoas.achievements
  for insert to authenticated with check (leoas.is_leader());
create policy achievements_update on leoas.achievements
  for update to authenticated using (leoas.is_leader()) with check (leoas.is_leader());
revoke delete on leoas.achievements from authenticated;

create policy member_achievements_leader_select on leoas.member_achievements
  for select to authenticated using (leoas.is_leader());
create policy member_achievements_own on leoas.member_achievements
  for select to authenticated using (member_id = leoas.current_member_id());
create policy member_achievements_manual_insert on leoas.member_achievements
  for insert to authenticated
  with check (leoas.is_leader() and not is_automatic and awarded_by = auth.uid());
create policy member_achievements_manual_delete on leoas.member_achievements
  for delete to authenticated using (leoas.is_leader() and not is_automatic);
revoke update on leoas.member_achievements from authenticated;

-- ---------------------------------------------------------------------------
-- Notificações e push
-- ---------------------------------------------------------------------------
create policy notifications_own_select on leoas.notifications
  for select to authenticated using (recipient_id = auth.uid());
create policy notifications_own_update on leoas.notifications
  for update to authenticated using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());
create policy notifications_own_delete on leoas.notifications
  for delete to authenticated using (recipient_id = auth.uid());

create policy push_tokens_own on leoas.push_tokens
  for all to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Auditoria: leitura apenas para líderes; nunca alterável via API.
-- ---------------------------------------------------------------------------
create policy audit_logs_leader_select on leoas.audit_logs
  for select to authenticated using (leoas.is_leader());

-- ---------------------------------------------------------------------------
-- Storage: buckets privados (acesso por URL assinada)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('leoas-member-photos', 'leoas-member-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('leoas-announcement-images', 'leoas-announcement-images', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('leoas-achievement-images', 'leoas-achievement-images', false, 2097152, array['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'])
on conflict (id) do nothing;

create policy leoas_storage_read on storage.objects
  for select to authenticated
  using (bucket_id in ('leoas-member-photos', 'leoas-announcement-images', 'leoas-achievement-images')
         and leoas.is_active_user());
create policy leoas_storage_insert on storage.objects
  for insert to authenticated
  with check (bucket_id in ('leoas-member-photos', 'leoas-announcement-images', 'leoas-achievement-images')
              and leoas.is_leader());
create policy leoas_storage_update on storage.objects
  for update to authenticated
  using (bucket_id in ('leoas-member-photos', 'leoas-announcement-images', 'leoas-achievement-images') and leoas.is_leader())
  with check (bucket_id in ('leoas-member-photos', 'leoas-announcement-images', 'leoas-achievement-images') and leoas.is_leader());
create policy leoas_storage_delete on storage.objects
  for delete to authenticated
  using (bucket_id in ('leoas-member-photos', 'leoas-announcement-images', 'leoas-achievement-images') and leoas.is_leader());


-- ---- origem: 20261202000600_reference_data.sql ----
-- =============================================================================
-- ALPHAS SYSTEM — Dados de referência (configuração, NÃO são dados fictícios)
-- Categorias oficiais, descrições de notas, categorias de eventos e catálogo
-- inicial de conquistas. Nenhum integrante, avaliação ou evento é criado aqui.
-- =============================================================================

insert into leoas.unit_settings (id) values (1) on conflict (id) do nothing;

insert into leoas.evaluation_categories (key, name, description, position) values
  ('pontualidade',       'Pontualidade',       'Chegada no horário combinado para a reunião.', 1),
  ('uniforme',           'Uniforme',           'Uso correto e completo do uniforme.', 2),
  ('espirito_equipe',    'Espírito de equipe', 'Colaboração, união e ajuda aos companheiros.', 3),
  ('devocao_pessoal',    'Devoção pessoal',    'Realização da devoção pessoal durante a semana.', 4),
  ('ano_biblico',        'Ano bíblico',        'Acompanhamento da leitura do Ano Bíblico.', 5),
  ('classe_regular',     'Classe regular',     'Participação e progresso na classe regular.', 6),
  ('disciplina',         'Disciplina',         'Comportamento, respeito e atenção às orientações.', 7),
  ('mensalidade',        'Mensalidade',        'Mensalidade do clube em dia.', 8)
on conflict (key) do nothing;

insert into leoas.score_levels (points, label, description) values
  (0,  'Não cumpriu',            'O requisito não foi cumprido nesta semana.'),
  (20, 'Cumpriu parcialmente',   'O requisito foi cumprido em parte.'),
  (40, 'Cumpriu totalmente',     'O requisito foi cumprido integralmente.')
on conflict (points) do nothing;

insert into leoas.event_categories (key, name, color, position) values
  ('reuniao_unidade',     'Reunião da unidade',    '#2475B8', 1),
  ('reuniao_clube',       'Reunião do clube',      '#60A5FA', 2),
  ('especialidades',      'Especialidades',        '#14B8A6', 3),
  ('classes',             'Classes',               '#22C55E', 4),
  ('acampamentos',        'Acampamentos',          '#84CC16', 5),
  ('atividades_espirituais','Atividades espirituais','#A78BFA', 6),
  ('acoes_comunitarias',  'Ações comunitárias',    '#F59E0B', 7),
  ('competicoes',         'Competições',           '#EF4444', 8),
  ('eventos_especiais',   'Eventos especiais',     '#EC4899', 9),
  ('outros',              'Outros',                '#94A3B8', 10)
on conflict (key) do nothing;

insert into leoas.achievements (key, name, description, criteria, icon, color, rule, rule_params) values
  ('leoa_pontual', 'Leoa Pontual',
   'Pontualidade exemplar: sempre presente na hora certa.',
   '4 avaliações finalizadas consecutivas com 40 pontos em Pontualidade.',
   'clock', '#60A5FA', 'category_streak', '{"category_key":"pontualidade","streak":4}'),
  ('espirito_equipe', 'Espírito de Equipe',
   'Colabora com a unidade e fortalece a união da unidade.',
   '4 avaliações finalizadas consecutivas com 40 pontos em Espírito de equipe.',
   'users', '#22C55E', 'category_streak', '{"category_key":"espirito_equipe","streak":4}'),
  ('compromisso_total', 'Compromisso Total',
   'Cumpriu todos os requisitos da semana.',
   'Semana com pontuação máxima: 320 de 320 pontos.',
   'shield-check', '#F59E0B', 'perfect_week', '{}'),
  ('destaque_semana', 'Destaque da Semana',
   'Maior pontuação da unidade no domingo.',
   'Maior pontuação entre as avaliações finalizadas do domingo (empates também recebem).',
   'star', '#FACC15', 'weekly_top', '{}'),
  ('evolucao_constante', 'Evolução Constante',
   'Melhora contínua semana após semana.',
   '3 aumentos consecutivos de pontuação entre avaliações finalizadas.',
   'trending-up', '#14B8A6', 'improvement_streak', '{"streak":3}'),
  ('companheiro_exemplar', 'Companheiro Exemplar',
   'Reconhecimento dos líderes por atitude exemplar com os companheiros.',
   'Concedida manualmente pelos líderes.',
   'heart-handshake', '#EC4899', 'manual', '{}'),
  ('dedicacao_espiritual', 'Dedicação Espiritual',
   'Constância na devoção pessoal.',
   '4 avaliações finalizadas consecutivas com 40 pontos em Devoção pessoal.',
   'book-open', '#A78BFA', 'category_streak', '{"category_key":"devocao_pessoal","streak":4}'),
  ('disciplina_leoas', 'Disciplina Leoas',
   'Postura, respeito e disciplina dignos de um Alpha.',
   '4 avaliações finalizadas consecutivas com 40 pontos em Disciplina.',
   'medal', '#2475B8', 'category_streak', '{"category_key":"disciplina","streak":4}')
on conflict (key) do nothing;


-- ---- origem: 20261202000700_password_change.sql ----
-- ---------------------------------------------------------------------------
-- Troca da própria senha pelo app (sem chave administrativa no cliente).
--
-- Usada principalmente pelo app mobile no primeiro acesso: o integrante define
-- uma nova senha e o sinalizador must_change_password é limpo na mesma
-- transação, garantindo que a senha temporária deixe de valer.
-- A senha é gravada com bcrypt (pgcrypto), o mesmo formato usado pelo Supabase Auth.
-- ---------------------------------------------------------------------------

-- Permite que a sincronização de metadados (gatilho) atualize o perfil quando
-- disparada por esta função, mesmo com um usuário comum autenticado.
create or replace function leoas_private.guard_profile_update()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or current_setting('leoas.allow_profile_sync', true) = 'on' then
    return new;
  end if;
  if not leoas.is_leader() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  if new.id = auth.uid() and (new.role <> old.role or new.active <> old.active) then
    raise exception 'Um líder não pode alterar o próprio papel ou desativar a própria conta.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create or replace function leoas.change_own_password(p_new_password text)
returns void
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Sessão expirada. Entre novamente.' using errcode = '42501';
  end if;
  if not leoas.is_active_user() then
    raise exception 'Conta desativada.' using errcode = '42501';
  end if;
  if p_new_password is null or char_length(p_new_password) < 8 or char_length(p_new_password) > 72
     or p_new_password !~ '[A-Za-z]' or p_new_password !~ '[0-9]' then
    raise exception 'A senha deve ter de 8 a 72 caracteres, com letras e números.' using errcode = '22023';
  end if;
  if exists (select 1 from auth.users u where u.id = v_uid
             and u.encrypted_password = extensions.crypt(p_new_password, u.encrypted_password)) then
    raise exception 'A nova senha deve ser diferente da atual.' using errcode = '22023';
  end if;

  perform set_config('leoas.allow_profile_sync', 'on', true);
  update auth.users
     set encrypted_password = extensions.crypt(p_new_password, extensions.gen_salt('bf', 10)),
         raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"must_change_password": false}'::jsonb,
         updated_at = now()
   where id = v_uid;
  perform set_config('leoas.allow_profile_sync', 'off', true);
end;
$$;

revoke all on function leoas.change_own_password(text) from public, anon;
grant execute on function leoas.change_own_password(text) to authenticated;


-- ---- origem: 20261203000100_optional_evaluation_comments.sql ----
-- Comentário da avaliação passa a ser OPCIONAL.
-- Para finalizar, basta nota (0, 20 ou 40) em todas as categorias ativas.
-- Comentários continuam aceitos (até 1000 caracteres); vazio remove o comentário.

create or replace function leoas_private.write_evaluation_items(
  p_evaluation_id uuid, p_items jsonb, p_require_complete boolean
) returns smallint
language plpgsql security definer
set search_path = ''
as $$
declare
  v_item jsonb;
  v_category uuid;
  v_score smallint;
  v_comment text;
  v_item_id uuid;
  v_missing text[];
  v_total integer;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Itens da avaliação inválidos.' using errcode = '22023';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_category := nullif(v_item ->> 'category_id', '')::uuid;
    if v_category is null or not exists (
      select 1 from leoas.evaluation_categories c where c.id = v_category and c.active) then
      raise exception 'Categoria de avaliação inválida.' using errcode = '22023';
    end if;

    v_score := nullif(v_item ->> 'score', '')::smallint;
    if v_score is not null and v_score not in (0, 20, 40) then
      raise exception 'Pontuação inválida: use 0, 20 ou 40.' using errcode = '22023';
    end if;

    v_comment := nullif(btrim(coalesce(v_item ->> 'comment', '')), '');
    if v_comment is not null and char_length(v_comment) > 1000 then
      raise exception 'Comentário muito longo (máximo de 1000 caracteres).' using errcode = '22023';
    end if;

    insert into leoas.evaluation_items (evaluation_id, category_id, score)
    values (p_evaluation_id, v_category, v_score)
    on conflict (evaluation_id, category_id) do update set score = excluded.score
    returning id into v_item_id;

    if v_comment is null then
      delete from leoas.evaluation_comments where evaluation_item_id = v_item_id;
    else
      insert into leoas.evaluation_comments (evaluation_item_id, comment, author_id)
      values (v_item_id, v_comment, auth.uid())
      on conflict (evaluation_item_id) do update
        set comment = excluded.comment, author_id = excluded.author_id
        where leoas.evaluation_comments.comment is distinct from excluded.comment;
    end if;
  end loop;

  if p_require_complete then
    select array_agg(c.name order by c.position) into v_missing
    from leoas.evaluation_categories c
    left join leoas.evaluation_items i on i.category_id = c.id and i.evaluation_id = p_evaluation_id
    where c.active
      and (i.id is null or i.score is null);
    if v_missing is not null then
      raise exception 'Não é possível finalizar: escolha a pontuação em: %',
        array_to_string(v_missing, ', ') using errcode = '23514';
    end if;
  end if;

  select coalesce(sum(i.score), 0) into v_total
  from leoas.evaluation_items i
  join leoas.evaluation_categories c on c.id = i.category_id and c.active
  where i.evaluation_id = p_evaluation_id;
  return v_total::smallint;
end;
$$;


-- ---- origem: 20261203000150_route_new_users_by_unit.sql ----
-- Unidades no mesmo projeto: cada conta nova recebe perfil apenas no schema
-- da própria unidade, indicada em user_metadata.unit na criação da conta.
-- Ausente ou 'alphas' = Unidade Alphas (comportamento anterior, inalterado).
-- A decisão acontece só na criação: alterar user_metadata depois não muda
-- a unidade (o gatilho de sincronização só atualiza perfis existentes).

create or replace function leoas_private.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_role leoas.user_role := coalesce(nullif(new.raw_app_meta_data ->> 'role', ''), 'member')::leoas.user_role;
begin
  if coalesce(nullif(new.raw_user_meta_data ->> 'unit', ''), '') <> 'leoas' then
    return new;
  end if;
  insert into leoas.profiles (id, role, full_name, username, member_id, must_change_password)
  values (
    new.id,
    v_role,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(coalesce(new.email, 'usuario'), '@', 1)),
    nullif(new.raw_app_meta_data ->> 'username', ''),
    nullif(new.raw_app_meta_data ->> 'member_id', '')::uuid,
    coalesce((new.raw_app_meta_data ->> 'must_change_password')::boolean, false)
  );
  return new;
end;
$$;

