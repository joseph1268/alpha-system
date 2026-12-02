-- =============================================================================
-- ALPHAS SYSTEM — Regras de negócio das avaliações semanais
--
-- Todas as escritas em evaluations / evaluation_items / evaluation_comments
-- passam por estas funções (SECURITY DEFINER), que verificam o papel de líder
-- no servidor. Não existem políticas RLS de escrita direta nessas tabelas.
-- =============================================================================

-- Retorna os itens (categoria, nota, comentário) de uma avaliação em JSON.
create or replace function private.evaluation_items_json(p_evaluation_id uuid)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'category_id', i.category_id,
      'category_key', c.key,
      'score', i.score,
      'comment', cm.comment) order by c.position), '[]'::jsonb)
  from public.evaluation_items i
  join public.evaluation_categories c on c.id = i.category_id
  left join public.evaluation_comments cm on cm.evaluation_item_id = i.id
  where i.evaluation_id = p_evaluation_id;
$$;

-- Valida e grava os itens de uma avaliação (usado no salvamento e na correção).
create or replace function private.write_evaluation_items(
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
      select 1 from public.evaluation_categories c where c.id = v_category and c.active) then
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

    insert into public.evaluation_items (evaluation_id, category_id, score)
    values (p_evaluation_id, v_category, v_score)
    on conflict (evaluation_id, category_id) do update set score = excluded.score
    returning id into v_item_id;

    if v_comment is null then
      delete from public.evaluation_comments where evaluation_item_id = v_item_id;
    else
      insert into public.evaluation_comments (evaluation_item_id, comment, author_id)
      values (v_item_id, v_comment, auth.uid())
      on conflict (evaluation_item_id) do update
        set comment = excluded.comment, author_id = excluded.author_id
        where public.evaluation_comments.comment is distinct from excluded.comment;
    end if;
  end loop;

  if p_require_complete then
    select array_agg(c.name order by c.position) into v_missing
    from public.evaluation_categories c
    left join public.evaluation_items i on i.category_id = c.id and i.evaluation_id = p_evaluation_id
    left join public.evaluation_comments cm on cm.evaluation_item_id = i.id
    where c.active
      and (i.id is null or i.score is null or cm.id is null or char_length(btrim(cm.comment)) < 5);
    if v_missing is not null then
      raise exception 'Não é possível finalizar: preencha pontuação e comentário (mín. 5 caracteres) em: %',
        array_to_string(v_missing, ', ') using errcode = '23514';
    end if;
  end if;

  select coalesce(sum(i.score), 0) into v_total
  from public.evaluation_items i
  join public.evaluation_categories c on c.id = i.category_id and c.active
  where i.evaluation_id = p_evaluation_id;
  return v_total::smallint;
end;
$$;

-- ---------------------------------------------------------------------------
-- Salvar rascunho / finalizar
-- ---------------------------------------------------------------------------
create or replace function public.save_evaluation(
  p_member_id uuid,
  p_sunday date,
  p_items jsonb,
  p_finalize boolean default false
) returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_member public.members%rowtype;
  v_eval public.evaluations%rowtype;
  v_total smallint;
begin
  perform private.require_leader();

  if p_sunday is null or extract(isodow from p_sunday) <> 7 then
    raise exception 'As avaliações são registradas aos domingos. Selecione um domingo.' using errcode = '22023';
  end if;
  if p_sunday > public.sp_today() then
    raise exception 'Não é possível avaliar um domingo futuro.' using errcode = '22023';
  end if;

  select * into v_member from public.members where id = p_member_id;
  if not found then
    raise exception 'Integrante não encontrado.' using errcode = 'P0002';
  end if;
  if v_member.status <> 'active' then
    raise exception 'Integrantes inativos não podem receber novas avaliações.' using errcode = '22023';
  end if;
  if p_sunday < v_member.entry_date - 6 then
    raise exception 'O domingo selecionado é anterior à entrada do integrante no clube.' using errcode = '22023';
  end if;

  select * into v_eval from public.evaluations
  where member_id = p_member_id and sunday_date = p_sunday
  for update;

  if found and v_eval.status = 'finalized' then
    raise exception 'Já existe avaliação finalizada para este integrante neste domingo. Utilize o fluxo de correção.'
      using errcode = '23505';
  end if;

  if not found then
    insert into public.evaluations (member_id, sunday_date, evaluator_id)
    values (p_member_id, p_sunday, auth.uid())
    returning * into v_eval;
  end if;

  v_total := private.write_evaluation_items(v_eval.id, p_items, coalesce(p_finalize, false));

  if coalesce(p_finalize, false) then
    update public.evaluations
       set total_score = v_total, status = 'finalized', finalized_at = now(),
           finalized_by = auth.uid(), evaluator_id = coalesce(evaluator_id, auth.uid())
     where id = v_eval.id;

    perform private.notify_member(p_member_id, 'evaluation_finalized',
      'Avaliação de ' || private.fmt_date(p_sunday) || ' disponível',
      'Você fez ' || v_total || ' de 320 pontos. Veja os comentários dos líderes.',
      '/avaliacoes/minhas/' || v_eval.id);

    perform private.refresh_member_achievements(p_member_id);
    perform private.refresh_weekly_top(p_sunday);
  else
    update public.evaluations set total_score = v_total where id = v_eval.id;
  end if;

  return v_eval.id;
end;
$$;

create or replace function public.delete_evaluation_draft(p_evaluation_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare v_status public.evaluation_status;
begin
  perform private.require_leader();
  select status into v_status from public.evaluations where id = p_evaluation_id for update;
  if not found then
    raise exception 'Avaliação não encontrada.' using errcode = 'P0002';
  end if;
  if v_status <> 'draft' then
    raise exception 'Somente rascunhos podem ser descartados.' using errcode = '42501';
  end if;
  delete from public.evaluations where id = p_evaluation_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Correções de avaliações finalizadas (autorização + auditoria)
-- ---------------------------------------------------------------------------
create or replace function private.apply_evaluation_correction(p_correction_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_corr public.evaluation_corrections%rowtype;
  v_eval public.evaluations%rowtype;
  v_before jsonb;
  v_after jsonb;
  v_total smallint;
begin
  select * into v_corr from public.evaluation_corrections where id = p_correction_id for update;
  select * into v_eval from public.evaluations where id = v_corr.evaluation_id for update;

  v_before := private.evaluation_items_json(v_eval.id);

  perform set_config('alphas.allow_correction', 'on', true);
  perform set_config('alphas.audit_reason', v_corr.reason, true);

  v_total := private.write_evaluation_items(v_eval.id, v_corr.proposed_items, true);
  update public.evaluations
     set total_score = v_total, version = version + 1
   where id = v_eval.id;

  v_after := private.evaluation_items_json(v_eval.id);

  update public.evaluation_corrections
     set previous_items = v_before
   where id = p_correction_id;

  insert into public.audit_logs (actor_id, action, table_name, record_id, old_data, new_data, reason)
  values (auth.uid(), 'evaluation_correction', 'evaluations', v_eval.id::text,
          jsonb_build_object('total_score', v_eval.total_score, 'items', v_before, 'version', v_eval.version),
          jsonb_build_object('total_score', v_total, 'items', v_after, 'version', v_eval.version + 1,
                             'requested_by', v_corr.requested_by, 'correction_id', v_corr.id),
          v_corr.reason);

  perform set_config('alphas.allow_correction', 'off', true);
  perform set_config('alphas.audit_reason', '', true);

  perform private.notify_member(v_eval.member_id, 'evaluation_corrected',
    'Avaliação de ' || private.fmt_date(v_eval.sunday_date) || ' foi corrigida',
    'Nova pontuação: ' || v_total || ' de 320.', '/avaliacoes/minhas/' || v_eval.id);

  perform private.refresh_member_achievements(v_eval.member_id);
  perform private.refresh_weekly_top(v_eval.sunday_date);
end;
$$;

create or replace function public.request_evaluation_correction(
  p_evaluation_id uuid, p_items jsonb, p_reason text
) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_status public.evaluation_status;
  v_requires_second boolean;
  v_id uuid;
begin
  perform private.require_leader();
  if p_reason is null or char_length(btrim(p_reason)) < 10 then
    raise exception 'Informe o motivo da correção (mínimo de 10 caracteres).' using errcode = '22023';
  end if;

  select status into v_status from public.evaluations where id = p_evaluation_id for update;
  if not found then
    raise exception 'Avaliação não encontrada.' using errcode = 'P0002';
  end if;
  if v_status <> 'finalized' then
    raise exception 'Somente avaliações finalizadas passam pelo fluxo de correção.' using errcode = '22023';
  end if;
  if exists (select 1 from public.evaluation_corrections
             where evaluation_id = p_evaluation_id and status = 'pending') then
    raise exception 'Já existe uma solicitação de correção pendente para esta avaliação.' using errcode = '23505';
  end if;

  insert into public.evaluation_corrections (evaluation_id, requested_by, reason, proposed_items)
  values (p_evaluation_id, auth.uid(), btrim(p_reason), p_items)
  returning id into v_id;

  select s.correction_requires_second_leader into v_requires_second from public.unit_settings s where s.id = 1;

  if coalesce(v_requires_second, false) then
    perform private.notify_profiles(
      array(select p.id from public.profiles p where p.role = 'leader' and p.active and p.id <> auth.uid()),
      'correction_requested', 'Correção de avaliação aguardando aprovação', btrim(p_reason), '/avaliacoes/correcoes');
    return jsonb_build_object('id', v_id, 'status', 'pending');
  end if;

  -- Sem exigência de segundo líder: o próprio líder solicitante autoriza.
  update public.evaluation_corrections
     set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now(),
         review_note = 'Autorizada pelo líder solicitante'
   where id = v_id;
  perform private.apply_evaluation_correction(v_id);
  return jsonb_build_object('id', v_id, 'status', 'approved');
end;
$$;

create or replace function public.review_evaluation_correction(
  p_correction_id uuid, p_approve boolean, p_note text default null
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_corr public.evaluation_corrections%rowtype;
  v_requires_second boolean;
begin
  perform private.require_leader();
  select * into v_corr from public.evaluation_corrections where id = p_correction_id for update;
  if not found then
    raise exception 'Solicitação não encontrada.' using errcode = 'P0002';
  end if;
  if v_corr.status <> 'pending' then
    raise exception 'Esta solicitação já foi analisada.' using errcode = '22023';
  end if;
  select s.correction_requires_second_leader into v_requires_second from public.unit_settings s where s.id = 1;
  if coalesce(v_requires_second, false) and v_corr.requested_by = auth.uid() then
    raise exception 'A correção precisa ser aprovada por outro líder.' using errcode = '42501';
  end if;

  update public.evaluation_corrections
     set status = case when p_approve then 'approved'::public.correction_status else 'rejected'::public.correction_status end,
         reviewed_by = auth.uid(), reviewed_at = now(), review_note = nullif(btrim(coalesce(p_note, '')), '')
   where id = p_correction_id;

  if p_approve then
    perform private.apply_evaluation_correction(p_correction_id);
  else
    insert into public.audit_logs (actor_id, action, table_name, record_id, reason, new_data)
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
create or replace function private.refresh_member_achievements(p_member_id uuid)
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
  from public.achievements a
  join public.evaluations e on e.member_id = p_member_id and e.status = 'finalized' and e.total_score = 320
  where a.rule = 'perfect_week' and a.active;

  -- Sequência de nota máxima em uma categoria
  insert into _qualifying
  select x.achievement_id, x.sunday_date::text, x.sunday_date
  from (
    select a.id as achievement_id, s.sunday_date, s.ok,
           greatest((a.rule_params ->> 'streak')::int, 1) as streak,
           row_number() over (partition by a.id, s.grp, s.ok order by s.sunday_date) as pos_in_run
    from public.achievements a
    cross join lateral (
      select t.sunday_date, t.ok,
             row_number() over (order by t.sunday_date)
               - row_number() over (partition by t.ok order by t.sunday_date) as grp
      from (
        select e.sunday_date, coalesce(i.score = 40, false) as ok
        from public.evaluations e
        left join public.evaluation_categories c on c.key = a.rule_params ->> 'category_key'
        left join public.evaluation_items i on i.evaluation_id = e.id and i.category_id = c.id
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
    from public.achievements a
    cross join lateral (
      select t.sunday_date, t.up,
             row_number() over (order by t.sunday_date)
               - row_number() over (partition by t.up order by t.sunday_date) as grp
      from (
        select e.sunday_date,
               coalesce(e.total_score > lag(e.total_score) over (order by e.sunday_date), false) as up
        from public.evaluations e
        where e.member_id = p_member_id and e.status = 'finalized'
      ) t
    ) s
    where a.rule = 'improvement_streak' and a.active
  ) x
  where x.up and x.pos_in_run % x.streak = 0;

  insert into public.member_achievements
    (member_id, achievement_id, is_automatic, reference_key, reference_date, awarded_at)
  select p_member_id, q.achievement_id, true, q.reference_key, q.reference_date, now()
  from _qualifying q
  on conflict (member_id, achievement_id, reference_key) do nothing;

  delete from public.member_achievements ma
  using public.achievements a
  where ma.achievement_id = a.id
    and ma.member_id = p_member_id
    and ma.is_automatic
    and a.rule in ('perfect_week', 'category_streak', 'improvement_streak')
    and not exists (select 1 from _qualifying q
                    where q.achievement_id = ma.achievement_id and q.reference_key = ma.reference_key);
end;
$$;

create or replace function private.refresh_weekly_top(p_sunday date)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_max smallint;
begin
  select max(e.total_score) into v_max
  from public.evaluations e
  join public.members m on m.id = e.member_id
  where e.sunday_date = p_sunday and e.status = 'finalized';

  delete from public.member_achievements ma
  using public.achievements a
  where ma.achievement_id = a.id and a.rule = 'weekly_top' and ma.is_automatic
    and ma.reference_key = p_sunday::text
    and not exists (select 1 from public.evaluations e
                    where e.member_id = ma.member_id and e.sunday_date = p_sunday
                      and e.status = 'finalized' and e.total_score = v_max and v_max > 0);

  if v_max is null or v_max = 0 then
    return;
  end if;

  insert into public.member_achievements
    (member_id, achievement_id, is_automatic, reference_key, reference_date)
  select e.member_id, a.id, true, p_sunday::text, p_sunday
  from public.evaluations e
  cross join public.achievements a
  where a.rule = 'weekly_top' and a.active
    and e.sunday_date = p_sunday and e.status = 'finalized' and e.total_score = v_max
  on conflict (member_id, achievement_id, reference_key) do nothing;
end;
$$;

-- Missões: líder valida o cumprimento => concede conquista vinculada (se houver).
create or replace function public.set_mission_assignment_status(
  p_assignment_id uuid, p_status public.assignment_status, p_note text default null
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_assignment public.mission_assignments%rowtype;
  v_achievement uuid;
begin
  perform private.require_leader();
  select * into v_assignment from public.mission_assignments where id = p_assignment_id for update;
  if not found then
    raise exception 'Atribuição não encontrada.' using errcode = 'P0002';
  end if;

  update public.mission_assignments
     set status = p_status,
         note = nullif(btrim(coalesce(p_note, '')), ''),
         verified_by = case when p_status = 'pending' then null else auth.uid() end,
         verified_at = case when p_status = 'pending' then null else now() end
   where id = p_assignment_id;

  select m.achievement_id into v_achievement from public.missions m where m.id = v_assignment.mission_id;
  if v_achievement is not null then
    if p_status = 'completed' then
      insert into public.member_achievements
        (member_id, achievement_id, awarded_by, is_automatic, reference_key, reference_date, note)
      values (v_assignment.member_id, v_achievement, auth.uid(), true,
              'mission:' || v_assignment.mission_id, public.sp_today(), 'Missão concluída')
      on conflict (member_id, achievement_id, reference_key) do nothing;
    else
      delete from public.member_achievements
       where member_id = v_assignment.member_id and achievement_id = v_achievement
         and reference_key = 'mission:' || v_assignment.mission_id;
    end if;
  end if;
end;
$$;

-- Missões coletivas: atribui a todos os integrantes ativos.
create or replace function public.assign_mission(p_mission_id uuid, p_member_ids uuid[] default null)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_type public.mission_type;
  v_count integer;
begin
  perform private.require_leader();
  select mission_type into v_type from public.missions where id = p_mission_id;
  if not found then
    raise exception 'Missão não encontrada.' using errcode = 'P0002';
  end if;

  if v_type = 'collective' then
    insert into public.mission_assignments (mission_id, member_id)
    select p_mission_id, m.id from public.members m where m.status = 'active'
    on conflict do nothing;
  else
    if p_member_ids is null or cardinality(p_member_ids) = 0 then
      raise exception 'Selecione ao menos um integrante para a missão individual.' using errcode = '22023';
    end if;
    insert into public.mission_assignments (mission_id, member_id)
    select p_mission_id, m.id from public.members m
    where m.id = any (p_member_ids) and m.status = 'active'
    on conflict do nothing;
  end if;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
