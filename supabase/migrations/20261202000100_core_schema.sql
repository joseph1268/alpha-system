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

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Tipos enumerados
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('leader', 'member');
create type public.member_status as enum ('active', 'inactive');
create type public.evaluation_status as enum ('draft', 'finalized');
create type public.correction_status as enum ('pending', 'approved', 'rejected', 'cancelled');
create type public.event_status as enum ('scheduled', 'completed', 'cancelled');
create type public.mission_type as enum ('individual', 'collective');
create type public.mission_status as enum ('active', 'completed', 'cancelled');
create type public.assignment_status as enum ('pending', 'completed', 'not_completed');
create type public.announcement_category as enum
  ('aviso', 'comunicado', 'foto', 'reuniao', 'lembrete', 'motivacional', 'atividade');
create type public.achievement_rule as enum
  ('manual', 'perfect_week', 'category_streak', 'weekly_top', 'improvement_streak', 'mission_completion');
create type public.push_status as enum ('not_configured', 'pending', 'sent', 'failed');
create type public.ranking_visibility as enum ('full', 'podium', 'self');

-- ---------------------------------------------------------------------------
-- Utilitários de data (fuso de São Paulo)
-- ---------------------------------------------------------------------------
create or replace function public.sp_today()
returns date
language sql stable
set search_path = ''
as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

comment on function public.sp_today() is 'Data atual no fuso America/Sao_Paulo.';

-- ---------------------------------------------------------------------------
-- Configurações da unidade (linha única)
-- ---------------------------------------------------------------------------
create table public.unit_settings (
  id smallint primary key default 1 check (id = 1),
  club_name text not null default 'Clube de Desbravadores Esperança',
  unit_name text not null default 'Alphas',
  motto text not null default 'UMA ALCATEIA. UM PROPÓSITO. UMA SÓ UNIDADE.',
  member_ranking_visibility public.ranking_visibility not null default 'full',
  correction_requires_second_leader boolean not null default false,
  push_enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
comment on table public.unit_settings is 'Configurações gerais da unidade (linha única, id = 1).';

-- ---------------------------------------------------------------------------
-- Integrantes
-- ---------------------------------------------------------------------------
create table public.members (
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
  status public.member_status not null default 'active',
  inactivated_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint members_entry_after_birth check (entry_date >= birth_date)
);
create index members_status_idx on public.members (status);
create index members_name_idx on public.members (lower(full_name));
comment on table public.members is
  'Cadastro básico dos integrantes. Dados de contato/responsáveis ficam em members_private.';

-- Dados pessoais sensíveis (LGPD): acessíveis apenas a líderes.
create table public.members_private (
  member_id uuid primary key references public.members (id) on delete cascade,
  phone text check (phone is null or char_length(phone) <= 30),
  guardian_name text check (guardian_name is null or char_length(guardian_name) <= 120),
  guardian_phone text check (guardian_phone is null or char_length(guardian_phone) <= 30),
  address text check (address is null or char_length(address) <= 300),
  additional_info text check (additional_info is null or char_length(additional_info) <= 2000),
  updated_at timestamptz not null default now()
);
comment on table public.members_private is
  'Telefones, responsáveis, endereço e observações. Restrito aos líderes (RLS).';

-- ---------------------------------------------------------------------------
-- Perfis de usuário (1:1 com auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'member',
  full_name text not null,
  username text unique check (username is null or username ~ '^[a-z0-9._-]{3,40}$'),
  member_id uuid unique references public.members (id) on delete set null,
  active boolean not null default true,
  must_change_password boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_role_idx on public.profiles (role) where active;
comment on table public.profiles is 'Papel (líder/membro) e vínculo com o cadastro do integrante.';

-- ---------------------------------------------------------------------------
-- Avaliações semanais
-- ---------------------------------------------------------------------------
create table public.evaluation_categories (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z_]+$'),
  name text not null check (char_length(name) between 2 and 60),
  description text not null default '',
  position smallint not null unique,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.score_levels (
  points smallint primary key check (points in (0, 20, 40)),
  label text not null check (char_length(label) between 2 and 60),
  description text not null default '',
  updated_at timestamptz not null default now()
);
comment on table public.score_levels is 'Descrições editáveis das notas 0, 20 e 40.';

create table public.evaluations (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  sunday_date date not null check (extract(isodow from sunday_date) = 7),
  status public.evaluation_status not null default 'draft',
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
create index evaluations_sunday_idx on public.evaluations (sunday_date, status);
create index evaluations_member_idx on public.evaluations (member_id, sunday_date desc);
comment on column public.evaluations.sunday_date is 'Domingo (data local de São Paulo) ao qual a avaliação se refere.';

create table public.evaluation_items (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid not null references public.evaluations (id) on delete cascade,
  category_id uuid not null references public.evaluation_categories (id) on delete restrict,
  score smallint check (score is null or score in (0, 20, 40)),
  updated_at timestamptz not null default now(),
  constraint evaluation_items_unique unique (evaluation_id, category_id)
);
create index evaluation_items_category_idx on public.evaluation_items (category_id);

create table public.evaluation_comments (
  id uuid primary key default gen_random_uuid(),
  evaluation_item_id uuid not null unique references public.evaluation_items (id) on delete cascade,
  comment text not null check (char_length(comment) <= 1000),
  author_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.evaluation_corrections (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid not null references public.evaluations (id) on delete cascade,
  requested_by uuid references auth.users (id) on delete set null,
  reason text not null check (char_length(btrim(reason)) >= 10),
  proposed_items jsonb not null,
  previous_items jsonb,
  status public.correction_status not null default 'pending',
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now()
);
create unique index evaluation_corrections_one_pending
  on public.evaluation_corrections (evaluation_id) where status = 'pending';

-- ---------------------------------------------------------------------------
-- Agenda
-- ---------------------------------------------------------------------------
create table public.event_categories (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  name text not null,
  color text not null default '#2475B8' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  position smallint not null default 0
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 3 and 120),
  description text not null default '' check (char_length(description) <= 4000),
  event_date date not null,
  start_time time not null,
  end_time time not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  location text not null check (char_length(btrim(location)) between 2 and 200),
  category_id uuid not null references public.event_categories (id) on delete restrict,
  responsible text not null check (char_length(btrim(responsible)) between 2 and 120),
  objective text not null default '' check (char_length(objective) <= 2000),
  materials text not null default '' check (char_length(materials) <= 2000),
  notes text not null default '' check (char_length(notes) <= 2000),
  status public.event_status not null default 'scheduled',
  cancel_reason text,
  reminder_sent_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint events_time_order check (end_time > start_time),
  constraint events_cancel_reason check (status <> 'cancelled' or cancel_reason is not null)
);
create index events_date_idx on public.events (event_date, start_time);
create index events_status_idx on public.events (status, starts_at);

create table public.event_attendance (
  event_id uuid not null references public.events (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  present boolean not null,
  note text check (note is null or char_length(note) <= 300),
  recorded_by uuid references auth.users (id) on delete set null,
  recorded_at timestamptz not null default now(),
  primary key (event_id, member_id)
);
create index event_attendance_member_idx on public.event_attendance (member_id);

-- ---------------------------------------------------------------------------
-- Conquistas (antes de missões, pois missões podem referenciar conquistas)
-- ---------------------------------------------------------------------------
create table public.achievements (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z0-9_]+$'),
  name text not null check (char_length(name) between 3 and 60),
  description text not null check (char_length(description) between 3 and 500),
  criteria text not null check (char_length(criteria) between 3 and 500),
  icon text not null default 'award',
  color text not null default '#60A5FA' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  image_path text,
  rule public.achievement_rule not null default 'manual',
  rule_params jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.member_achievements (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  achievement_id uuid not null references public.achievements (id) on delete restrict,
  awarded_at timestamptz not null default now(),
  awarded_by uuid references auth.users (id) on delete set null,
  is_automatic boolean not null default false,
  reference_key text not null default gen_random_uuid()::text,
  reference_date date,
  note text check (note is null or char_length(note) <= 500),
  constraint member_achievements_unique unique (member_id, achievement_id, reference_key)
);
create index member_achievements_member_idx on public.member_achievements (member_id, awarded_at desc);

-- ---------------------------------------------------------------------------
-- Missões
-- ---------------------------------------------------------------------------
create table public.missions (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 3 and 120),
  description text not null check (char_length(description) between 3 and 4000),
  start_date date not null,
  due_date date not null,
  responsible text not null check (char_length(btrim(responsible)) between 2 and 120),
  mission_type public.mission_type not null,
  completion_criteria text not null check (char_length(completion_criteria) between 3 and 1000),
  status public.mission_status not null default 'active',
  achievement_id uuid references public.achievements (id) on delete set null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint missions_dates check (due_date >= start_date)
);
create index missions_status_idx on public.missions (status, due_date);

create table public.mission_assignments (
  id uuid primary key default gen_random_uuid(),
  mission_id uuid not null references public.missions (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  status public.assignment_status not null default 'pending',
  verified_by uuid references auth.users (id) on delete set null,
  verified_at timestamptz,
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now(),
  constraint mission_assignments_unique unique (mission_id, member_id)
);
create index mission_assignments_member_idx on public.mission_assignments (member_id, status);

-- ---------------------------------------------------------------------------
-- Mural
-- ---------------------------------------------------------------------------
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 3 and 140),
  body text not null check (char_length(body) between 3 and 6000),
  image_path text,
  category public.announcement_category not null default 'aviso',
  pinned boolean not null default false,
  author_id uuid references auth.users (id) on delete set null,
  author_name text not null,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index announcements_published_idx on public.announcements (pinned desc, published_at desc);

-- ---------------------------------------------------------------------------
-- Notificações
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  type text not null,
  title text not null,
  body text not null default '',
  link text,
  read_at timestamptz,
  push_status public.push_status not null default 'not_configured',
  push_error text,
  created_at timestamptz not null default now()
);
create index notifications_recipient_idx on public.notifications (recipient_id, created_at desc);
create index notifications_unread_idx on public.notifications (recipient_id) where read_at is null;
create index notifications_push_pending_idx on public.notifications (created_at) where push_status = 'pending';

create table public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  token text not null unique,
  platform text not null check (platform in ('ios', 'android', 'web')),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Auditoria (somente inserção por gatilhos/funções; nunca alterada)
-- ---------------------------------------------------------------------------
create table public.audit_logs (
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
create index audit_logs_record_idx on public.audit_logs (table_name, record_id);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
