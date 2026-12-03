-- Comentário da avaliação passa a ser OPCIONAL.
-- Para finalizar, basta nota (0, 20 ou 40) em todas as categorias ativas.
-- Comentários continuam aceitos (até 1000 caracteres); vazio remove o comentário.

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
    where c.active
      and (i.id is null or i.score is null);
    if v_missing is not null then
      raise exception 'Não é possível finalizar: escolha a pontuação em: %',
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
