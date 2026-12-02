-- =============================================================================
-- ALPHAS SYSTEM — Row Level Security, privilégios e Storage
--
-- Princípios:
--   * RLS habilitado em TODAS as tabelas do schema public.
--   * Papel "anon" não tem acesso a nenhuma tabela nem função de negócio.
--   * Líderes: administração da unidade. Membros: apenas seus próprios dados
--     e conteúdos coletivos (agenda, mural, catálogo de conquistas).
--   * Escritas em avaliações somente via funções com verificação de líder.
-- =============================================================================

-- Habilita RLS em todas as tabelas públicas
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Privilégios base
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;
alter default privileges in schema public revoke execute on functions from public, anon;
alter default privileges in schema public revoke all on tables from anon;

-- Tabelas sem escrita direta pelo cliente (apenas via funções)
revoke insert, update, delete on public.evaluations, public.evaluation_items,
  public.evaluation_comments, public.evaluation_corrections, public.audit_logs
  from authenticated;

-- Notificações: o usuário só pode marcar como lida (coluna read_at)
revoke insert, update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

-- ---------------------------------------------------------------------------
-- unit_settings / catálogos
-- ---------------------------------------------------------------------------
create policy unit_settings_select on public.unit_settings
  for select to authenticated using (public.is_active_user());
create policy unit_settings_update on public.unit_settings
  for update to authenticated using (public.is_leader()) with check (public.is_leader());

create policy evaluation_categories_select on public.evaluation_categories
  for select to authenticated using (public.is_active_user());
create policy evaluation_categories_update on public.evaluation_categories
  for update to authenticated using (public.is_leader()) with check (public.is_leader());
-- Categorias são fixas (8). Sem insert/delete via API.
revoke insert, delete on public.evaluation_categories from authenticated;

create policy score_levels_select on public.score_levels
  for select to authenticated using (public.is_active_user());
create policy score_levels_update on public.score_levels
  for update to authenticated using (public.is_leader()) with check (public.is_leader());
revoke insert, delete on public.score_levels from authenticated;

create policy event_categories_select on public.event_categories
  for select to authenticated using (public.is_active_user());
create policy event_categories_write on public.event_categories
  for all to authenticated using (public.is_leader()) with check (public.is_leader());

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create policy profiles_select_self on public.profiles
  for select to authenticated using (id = auth.uid());
create policy profiles_select_leader on public.profiles
  for select to authenticated using (public.is_leader());
create policy profiles_update_leader on public.profiles
  for update to authenticated using (public.is_leader()) with check (public.is_leader());
revoke insert, delete on public.profiles from authenticated;
-- Papel e vínculo só mudam pelo servidor (service_role); líderes alteram nome/ativo.
revoke update on public.profiles from authenticated;
grant update (full_name, active) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- members / members_private
-- ---------------------------------------------------------------------------
create policy members_select_leader on public.members
  for select to authenticated using (public.is_leader());
create policy members_select_self on public.members
  for select to authenticated using (id = public.current_member_id());
create policy members_insert_leader on public.members
  for insert to authenticated with check (public.is_leader());
create policy members_update_leader on public.members
  for update to authenticated using (public.is_leader()) with check (public.is_leader());
-- Exclusão somente via erase_member (LGPD).
revoke delete on public.members from authenticated;

create policy members_private_leader on public.members_private
  for all to authenticated using (public.is_leader()) with check (public.is_leader());
revoke delete on public.members_private from authenticated;

-- ---------------------------------------------------------------------------
-- Avaliações (leitura)
-- ---------------------------------------------------------------------------
create policy evaluations_select_leader on public.evaluations
  for select to authenticated using (public.is_leader());
create policy evaluations_select_own on public.evaluations
  for select to authenticated
  using (status = 'finalized' and member_id = public.current_member_id());

create policy evaluation_items_select on public.evaluation_items
  for select to authenticated
  using (
    public.is_leader() or exists (
      select 1 from public.evaluations e
      where e.id = evaluation_items.evaluation_id and e.status = 'finalized'
        and e.member_id = public.current_member_id()));

create policy evaluation_comments_select on public.evaluation_comments
  for select to authenticated
  using (
    public.is_leader() or exists (
      select 1 from public.evaluation_items i
      join public.evaluations e on e.id = i.evaluation_id
      where i.id = evaluation_comments.evaluation_item_id and e.status = 'finalized'
        and e.member_id = public.current_member_id()));

create policy evaluation_corrections_select on public.evaluation_corrections
  for select to authenticated using (public.is_leader());

-- ---------------------------------------------------------------------------
-- Agenda
-- ---------------------------------------------------------------------------
create policy events_select on public.events
  for select to authenticated using (public.is_active_user());
create policy events_insert on public.events
  for insert to authenticated with check (public.is_leader());
create policy events_update on public.events
  for update to authenticated using (public.is_leader()) with check (public.is_leader());
-- Eventos não são excluídos: são cancelados (histórico preservado).
revoke delete on public.events from authenticated;

create policy event_attendance_leader on public.event_attendance
  for all to authenticated using (public.is_leader()) with check (public.is_leader());
create policy event_attendance_own on public.event_attendance
  for select to authenticated using (member_id = public.current_member_id());

-- ---------------------------------------------------------------------------
-- Missões
-- ---------------------------------------------------------------------------
create policy missions_select_leader on public.missions
  for select to authenticated using (public.is_leader());
create policy missions_select_assigned on public.missions
  for select to authenticated
  using (exists (select 1 from public.mission_assignments a
                 where a.mission_id = missions.id and a.member_id = public.current_member_id()));
create policy missions_insert on public.missions
  for insert to authenticated with check (public.is_leader());
create policy missions_update on public.missions
  for update to authenticated using (public.is_leader()) with check (public.is_leader());
revoke delete on public.missions from authenticated;

create policy mission_assignments_leader_select on public.mission_assignments
  for select to authenticated using (public.is_leader());
create policy mission_assignments_own on public.mission_assignments
  for select to authenticated using (member_id = public.current_member_id());
create policy mission_assignments_leader_delete on public.mission_assignments
  for delete to authenticated using (public.is_leader() and status = 'pending');
-- Inserção/alteração de status apenas via assign_mission / set_mission_assignment_status.
revoke insert, update on public.mission_assignments from authenticated;

-- ---------------------------------------------------------------------------
-- Mural
-- ---------------------------------------------------------------------------
create policy announcements_select on public.announcements
  for select to authenticated using (public.is_active_user());
create policy announcements_insert on public.announcements
  for insert to authenticated with check (public.is_leader() and author_id = auth.uid());
create policy announcements_update on public.announcements
  for update to authenticated using (public.is_leader()) with check (public.is_leader());
create policy announcements_delete on public.announcements
  for delete to authenticated using (public.is_leader());

-- ---------------------------------------------------------------------------
-- Conquistas
-- ---------------------------------------------------------------------------
create policy achievements_select on public.achievements
  for select to authenticated using (public.is_active_user());
create policy achievements_insert on public.achievements
  for insert to authenticated with check (public.is_leader());
create policy achievements_update on public.achievements
  for update to authenticated using (public.is_leader()) with check (public.is_leader());
revoke delete on public.achievements from authenticated;

create policy member_achievements_leader_select on public.member_achievements
  for select to authenticated using (public.is_leader());
create policy member_achievements_own on public.member_achievements
  for select to authenticated using (member_id = public.current_member_id());
create policy member_achievements_manual_insert on public.member_achievements
  for insert to authenticated
  with check (public.is_leader() and not is_automatic and awarded_by = auth.uid());
create policy member_achievements_manual_delete on public.member_achievements
  for delete to authenticated using (public.is_leader() and not is_automatic);
revoke update on public.member_achievements from authenticated;

-- ---------------------------------------------------------------------------
-- Notificações e push
-- ---------------------------------------------------------------------------
create policy notifications_own_select on public.notifications
  for select to authenticated using (recipient_id = auth.uid());
create policy notifications_own_update on public.notifications
  for update to authenticated using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());
create policy notifications_own_delete on public.notifications
  for delete to authenticated using (recipient_id = auth.uid());

create policy push_tokens_own on public.push_tokens
  for all to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Auditoria: leitura apenas para líderes; nunca alterável via API.
-- ---------------------------------------------------------------------------
create policy audit_logs_leader_select on public.audit_logs
  for select to authenticated using (public.is_leader());

-- ---------------------------------------------------------------------------
-- Storage: buckets privados (acesso por URL assinada)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('member-photos', 'member-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('announcement-images', 'announcement-images', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('achievement-images', 'achievement-images', false, 2097152, array['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'])
on conflict (id) do nothing;

create policy alphas_storage_read on storage.objects
  for select to authenticated
  using (bucket_id in ('member-photos', 'announcement-images', 'achievement-images')
         and public.is_active_user());
create policy alphas_storage_insert on storage.objects
  for insert to authenticated
  with check (bucket_id in ('member-photos', 'announcement-images', 'achievement-images')
              and public.is_leader());
create policy alphas_storage_update on storage.objects
  for update to authenticated
  using (bucket_id in ('member-photos', 'announcement-images', 'achievement-images') and public.is_leader())
  with check (bucket_id in ('member-photos', 'announcement-images', 'achievement-images') and public.is_leader());
create policy alphas_storage_delete on storage.objects
  for delete to authenticated
  using (bucket_id in ('member-photos', 'announcement-images', 'achievement-images') and public.is_leader());
