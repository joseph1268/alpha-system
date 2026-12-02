-- =============================================================================
-- ALPHAS SYSTEM — Funções auxiliares e gatilhos
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Identidade do usuário atual
-- ---------------------------------------------------------------------------
create or replace function public.is_leader()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'leader' and p.active
  );
$$;

create or replace function public.is_active_user()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.active);
$$;

create or replace function public.current_member_id()
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select p.member_id from public.profiles p where p.id = auth.uid() and p.active;
$$;

create or replace function private.require_leader()
returns void
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not public.is_leader() then
    raise exception 'Acesso negado: operação exclusiva de líderes.' using errcode = '42501';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- updated_at automático
-- ---------------------------------------------------------------------------
create or replace function private.touch_updated_at()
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
      'create trigger %I before update on public.%I for each row execute function private.touch_updated_at()',
      t || '_touch_updated_at', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Novo usuário em auth.users => perfil.
-- O papel vem de raw_app_meta_data, que só pode ser definido com a chave
-- service_role (servidor). Usuários não conseguem se autopromover.
-- ---------------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_role public.user_role := coalesce(nullif(new.raw_app_meta_data ->> 'role', ''), 'member')::public.user_role;
begin
  insert into public.profiles (id, role, full_name, username, member_id, must_change_password)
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

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- O GoTrue grava app_metadata em um UPDATE posterior à criação do usuário.
-- Este gatilho mantém o perfil sincronizado com as chaves presentes em
-- app_metadata (role, member_id, username, must_change_password).
create or replace function private.sync_profile_from_app_metadata()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  m jsonb := coalesce(new.raw_app_meta_data, '{}'::jsonb);
begin
  update public.profiles p set
    role = case when m ? 'role' and nullif(m ->> 'role', '') is not null
                then (m ->> 'role')::public.user_role else p.role end,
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

create trigger on_auth_user_metadata_updated
  after update of raw_app_meta_data, raw_user_meta_data on auth.users
  for each row
  when (old.raw_app_meta_data is distinct from new.raw_app_meta_data
        or old.raw_user_meta_data is distinct from new.raw_user_meta_data)
  execute function private.sync_profile_from_app_metadata();

-- Perfil: impedir que alterações via API mudem papel/vínculo sem ser líder.
create or replace function private.guard_profile_update()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  -- service_role / postgres (sem auth.uid()) podem tudo.
  if auth.uid() is null then
    return new;
  end if;
  if not public.is_leader() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  if new.id = auth.uid() and (new.role <> old.role or new.active <> old.active) then
    raise exception 'Um líder não pode alterar o próprio papel ou desativar a própria conta.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger profiles_guard_update
  before update on public.profiles
  for each row execute function private.guard_profile_update();

-- ---------------------------------------------------------------------------
-- Eventos: calcula instantes (timestamptz) a partir de data+hora de São Paulo
-- ---------------------------------------------------------------------------
create or replace function private.compute_event_instants()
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
  before insert or update of event_date, start_time, end_time on public.events
  for each row execute function private.compute_event_instants();

-- Integrante inativado: marca data.
create or replace function private.track_member_status()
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
  before insert or update of status on public.members
  for each row execute function private.track_member_status();

-- ---------------------------------------------------------------------------
-- Proteção de avaliações finalizadas (defesa em profundidade).
-- Somente funções de correção (que ativam alphas.allow_correction) podem
-- alterar itens/comentários de avaliações finalizadas.
-- ---------------------------------------------------------------------------
create or replace function private.correction_allowed()
returns boolean
language sql stable
set search_path = ''
as $$ select coalesce(current_setting('alphas.allow_correction', true), '') = 'on' $$;

create or replace function private.guard_finalized_evaluation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') and old.status = 'finalized' and not private.correction_allowed() then
    if tg_op = 'DELETE' then
      -- exclusão em cascata de integrante (direito de exclusão LGPD) usa allow_erasure
      if coalesce(current_setting('alphas.allow_erasure', true), '') = 'on' then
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
  before update or delete on public.evaluations
  for each row execute function private.guard_finalized_evaluation();

create or replace function private.guard_finalized_children()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_eval_id uuid;
  v_status public.evaluation_status;
begin
  if tg_table_name = 'evaluation_items' then
    v_eval_id := coalesce(new.evaluation_id, old.evaluation_id);
  else
    select i.evaluation_id into v_eval_id from public.evaluation_items i
    where i.id = coalesce(new.evaluation_item_id, old.evaluation_item_id);
  end if;
  select e.status into v_status from public.evaluations e where e.id = v_eval_id;
  if v_status = 'finalized'
     and not private.correction_allowed()
     and coalesce(current_setting('alphas.allow_erasure', true), '') <> 'on' then
    raise exception 'Avaliação finalizada: alterações exigem fluxo de correção autorizado.' using errcode = '42501';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger evaluation_items_guard_finalized
  before insert or update or delete on public.evaluation_items
  for each row execute function private.guard_finalized_children();
create trigger evaluation_comments_guard_finalized
  before insert or update or delete on public.evaluation_comments
  for each row execute function private.guard_finalized_children();

-- ---------------------------------------------------------------------------
-- Auditoria genérica
-- Para members_private registramos apenas QUAIS campos mudaram (sem valores),
-- seguindo o princípio de minimização da LGPD.
-- ---------------------------------------------------------------------------
create or replace function private.audit_trigger()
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

  insert into public.audit_logs (actor_id, action, table_name, record_id, old_data, new_data, reason)
  values (
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    v_record,
    v_old,
    v_new,
    nullif(current_setting('alphas.audit_reason', true), '')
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
      'create trigger %I after insert or update or delete on public.%I for each row execute function private.audit_trigger()',
      t || '_audit', t);
  end loop;
end $$;

-- Avaliações: auditar criação, finalização e qualquer mudança em avaliações finalizadas.
create trigger evaluations_audit_insert_delete
  after insert or delete on public.evaluations
  for each row execute function private.audit_trigger();
create trigger evaluations_audit_update
  after update on public.evaluations
  for each row
  when (old.status = 'finalized' or new.status = 'finalized')
  execute function private.audit_trigger();

-- ---------------------------------------------------------------------------
-- Notificações internas
-- push_status = 'not_configured' quando o envio push não está habilitado,
-- para nunca apresentar uma notificação como "enviada" sem serviço externo.
-- ---------------------------------------------------------------------------
create or replace function private.push_initial_status()
returns public.push_status
language sql stable security definer
set search_path = ''
as $$
  select case when coalesce((select s.push_enabled from public.unit_settings s where s.id = 1), false)
              then 'pending'::public.push_status
              else 'not_configured'::public.push_status end;
$$;

create or replace function private.notify_profiles(
  p_profile_ids uuid[], p_type text, p_title text, p_body text, p_link text
) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.notifications (recipient_id, type, title, body, link, push_status)
  select pid, p_type, p_title, coalesce(p_body, ''), p_link, private.push_initial_status()
  from unnest(p_profile_ids) as pid
  where pid is not null;
end;
$$;

create or replace function private.notify_all(p_type text, p_title text, p_body text, p_link text)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  perform private.notify_profiles(
    array(select p.id from public.profiles p where p.active), p_type, p_title, p_body, p_link);
end;
$$;

create or replace function private.notify_member(
  p_member_id uuid, p_type text, p_title text, p_body text, p_link text
) returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  perform private.notify_profiles(
    array(select p.id from public.profiles p where p.member_id = p_member_id and p.active),
    p_type, p_title, p_body, p_link);
end;
$$;

create or replace function private.fmt_date(d date)
returns text language sql immutable set search_path = ''
as $$ select to_char(d, 'DD/MM/YYYY') $$;

-- Eventos: novo, alterado, cancelado, concluído
create or replace function private.notify_event_change()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_when text := private.fmt_date(new.event_date) || ' às ' || to_char(new.start_time, 'HH24:MI');
begin
  if tg_op = 'INSERT' then
    perform private.notify_all('event_created', 'Novo evento: ' || new.title,
      v_when || ' · ' || new.location, '/agenda/' || new.id);
  elsif new.status = 'cancelled' and old.status <> 'cancelled' then
    perform private.notify_all('event_cancelled', 'Evento cancelado: ' || new.title,
      coalesce(new.cancel_reason, ''), '/agenda/' || new.id);
  elsif new.status = 'scheduled' and (
      new.event_date is distinct from old.event_date or new.start_time is distinct from old.start_time
      or new.end_time is distinct from old.end_time or new.location is distinct from old.location
      or new.materials is distinct from old.materials or new.title is distinct from old.title) then
    perform private.notify_all('event_updated', 'Evento alterado: ' || new.title,
      'Confira: ' || v_when || ' · ' || new.location, '/agenda/' || new.id);
  end if;
  return new;
end;
$$;

create trigger events_notify
  after insert or update on public.events
  for each row execute function private.notify_event_change();

create or replace function private.notify_announcement()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  perform private.notify_all('announcement', 'Mural: ' || new.title, left(new.body, 140), '/mural#' || new.id);
  return new;
end;
$$;

create trigger announcements_notify
  after insert on public.announcements
  for each row execute function private.notify_announcement();

create or replace function private.notify_mission_assignment()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare v_title text; v_due date;
begin
  select m.title, m.due_date into v_title, v_due from public.missions m where m.id = new.mission_id;
  if tg_op = 'INSERT' then
    perform private.notify_member(new.member_id, 'mission_assigned', 'Nova missão: ' || v_title,
      'Prazo: ' || private.fmt_date(v_due), '/missoes/' || new.mission_id);
  elsif new.status = 'completed' and old.status <> 'completed' then
    perform private.notify_member(new.member_id, 'mission_completed', 'Missão cumprida: ' || v_title,
      'Parabéns! Sua missão foi validada pelos líderes.', '/missoes/' || new.mission_id);
  end if;
  return new;
end;
$$;

create trigger mission_assignments_notify
  after insert or update of status on public.mission_assignments
  for each row execute function private.notify_mission_assignment();

create or replace function private.notify_achievement()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare v_name text;
begin
  select a.name into v_name from public.achievements a where a.id = new.achievement_id;
  perform private.notify_member(new.member_id, 'achievement', 'Nova conquista: ' || v_name,
    'Você recebeu uma nova conquista. Continue assim!', '/conquistas');
  return new;
end;
$$;

create trigger member_achievements_notify
  after insert on public.member_achievements
  for each row execute function private.notify_achievement();

-- Lembretes de eventos nas próximas 24 horas (executado por pg_cron ou manualmente).
create or replace function public.generate_event_reminders()
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  r record;
  n integer := 0;
begin
  -- permitido para cron (sem usuário) ou líderes
  if auth.uid() is not null and not public.is_leader() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  for r in
    select e.* from public.events e
    where e.status = 'scheduled'
      and e.reminder_sent_at is null
      and e.starts_at > now()
      and e.starts_at <= now() + interval '24 hours'
    for update skip locked
  loop
    perform private.notify_all('event_reminder', 'Lembrete: ' || r.title,
      'Começa ' || private.fmt_date(r.event_date) || ' às ' || to_char(r.start_time, 'HH24:MI')
        || ' · ' || r.location
        || case when r.materials <> '' then ' · Levar: ' || left(r.materials, 80) else '' end,
      '/agenda/' || r.id);
    update public.events set reminder_sent_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- Agenda os lembretes a cada 15 minutos quando pg_cron estiver disponível.
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('alphas-event-reminders', '*/15 * * * *', 'select public.generate_event_reminders()');
exception when others then
  raise notice 'pg_cron indisponível: lembretes devem ser gerados externamente (%).', sqlerrm;
end $$;
