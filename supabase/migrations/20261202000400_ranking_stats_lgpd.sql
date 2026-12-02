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
create or replace function public.get_ranking(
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
  v_leader boolean := public.is_leader();
  v_me uuid := public.current_member_id();
  v_visibility public.ranking_visibility;
  v_len integer;
begin
  if not public.is_active_user() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  if p_start is null or p_end is null or p_end < p_start then
    raise exception 'Período inválido.' using errcode = '22023';
  end if;
  -- período anterior com a mesma duração (mínimo de 7 dias, para que o
  -- ranking semanal compare com o domingo anterior)
  v_len := greatest(p_end - p_start + 1, 7);
  select s.member_ranking_visibility into v_visibility from public.unit_settings s where s.id = 1;

  return query
  with meeting_sundays as (
    select distinct e.sunday_date
    from public.evaluations e
    where e.status = 'finalized' and e.sunday_date between p_start and p_end
  ),
  cur as (
    select e.member_id, sum(e.total_score)::int as pts, count(*)::int as n
    from public.evaluations e
    where e.status = 'finalized' and e.sunday_date between p_start and p_end
    group by e.member_id
  ),
  prev as (
    select e.member_id, avg(e.total_score) as avg_prev
    from public.evaluations e
    where e.status = 'finalized' and e.sunday_date between p_start - v_len and p_start - 1
    group by e.member_id
  ),
  base as (
    select m.id, m.full_name, m.photo_path, m.current_class, cur.pts, cur.n,
           round(cur.pts::numeric / cur.n, 1) as avg_cur,
           round(prev.avg_prev, 1) as avg_prev,
           (select count(*) from meeting_sundays ms where ms.sunday_date >= m.entry_date - 6)::int as expected
    from cur
    join public.members m on m.id = cur.member_id and m.status = 'active'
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
create or replace function public.get_unit_weekly_summary(p_start date, p_end date)
returns table (sunday_date date, evaluated_count integer, average_score numeric, total_points integer)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not public.is_active_user() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  return query
  select e.sunday_date, count(*)::int, round(avg(e.total_score), 1), sum(e.total_score)::int
  from public.evaluations e
  join public.members m on m.id = e.member_id
  where e.status = 'finalized' and e.sunday_date between p_start and p_end
  group by e.sunday_date
  order by e.sunday_date;
end;
$$;

-- Média por categoria da unidade (agregado, sem dados individuais).
create or replace function public.get_unit_category_averages(p_start date, p_end date)
returns table (category_id uuid, category_key text, category_name text, "position" smallint,
               average_score numeric, items_count integer)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not public.is_active_user() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  return query
  select c.id, c.key, c.name, c.position, round(avg(i.score), 1), count(i.score)::int
  from public.evaluation_categories c
  left join public.evaluation_items i on i.category_id = c.id
    and exists (select 1 from public.evaluations e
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
create or replace function public.export_member_data(p_member_id uuid)
returns jsonb
language plpgsql volatile security definer
set search_path = ''
as $$
declare v jsonb;
begin
  perform private.require_leader();
  select jsonb_build_object(
    'exported_at', now(),
    'member', to_jsonb(m),
    'private', (select to_jsonb(mp) - 'member_id' from public.members_private mp where mp.member_id = m.id),
    'evaluations', (select coalesce(jsonb_agg(jsonb_build_object(
        'sunday_date', e.sunday_date, 'status', e.status, 'total_score', e.total_score,
        'items', private.evaluation_items_json(e.id)) order by e.sunday_date), '[]'::jsonb)
      from public.evaluations e where e.member_id = m.id),
    'achievements', (select coalesce(jsonb_agg(jsonb_build_object(
        'name', a.name, 'awarded_at', ma.awarded_at, 'note', ma.note) order by ma.awarded_at), '[]'::jsonb)
      from public.member_achievements ma join public.achievements a on a.id = ma.achievement_id
      where ma.member_id = m.id),
    'missions', (select coalesce(jsonb_agg(jsonb_build_object(
        'title', mi.title, 'status', ma.status, 'verified_at', ma.verified_at)), '[]'::jsonb)
      from public.mission_assignments ma join public.missions mi on mi.id = ma.mission_id
      where ma.member_id = m.id),
    'attendance', (select coalesce(jsonb_agg(jsonb_build_object(
        'event', ev.title, 'date', ev.event_date, 'present', ea.present)), '[]'::jsonb)
      from public.event_attendance ea join public.events ev on ev.id = ea.event_id
      where ea.member_id = m.id)
  ) into v
  from public.members m where m.id = p_member_id;
  if v is null then
    raise exception 'Integrante não encontrado.' using errcode = 'P0002';
  end if;
  insert into public.audit_logs (actor_id, action, table_name, record_id, reason)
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
create or replace function public.erase_member(p_member_id uuid, p_reason text)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_photo text;
  v_profiles uuid[];
begin
  perform private.require_leader();
  if p_reason is null or char_length(btrim(p_reason)) < 10 then
    raise exception 'Informe o motivo/base legal da eliminação (mínimo de 10 caracteres).' using errcode = '22023';
  end if;
  select m.photo_path into v_photo from public.members m where m.id = p_member_id for update;
  if not found then
    raise exception 'Integrante não encontrado.' using errcode = 'P0002';
  end if;
  select array_agg(p.id) into v_profiles from public.profiles p where p.member_id = p_member_id;

  perform set_config('alphas.allow_erasure', 'on', true);
  delete from public.members where id = p_member_id;
  perform set_config('alphas.allow_erasure', 'off', true);

  -- Anonimiza o histórico de auditoria relacionado.
  update public.audit_logs
     set old_data = null, new_data = jsonb_build_object('erased', true)
   where record_id = p_member_id::text
      or old_data ->> 'member_id' = p_member_id::text
      or new_data ->> 'member_id' = p_member_id::text;

  insert into public.audit_logs (actor_id, action, table_name, record_id, reason)
  values (auth.uid(), 'member_erased', 'members', p_member_id::text, btrim(p_reason));

  return jsonb_build_object('profile_ids', coalesce(to_jsonb(v_profiles), '[]'::jsonb), 'photo_path', v_photo);
end;
$$;
