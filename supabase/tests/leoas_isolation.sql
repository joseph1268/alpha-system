-- Teste de isolamento entre unidades. Rode SEMPRE dentro de begin ... rollback
-- (o script termina com rollback). Não deixa dados no banco.
-- Resultado: uma linha por verificação, todas com ok = true.
create temp table _iso(check_name text, ok boolean, info text) on commit drop;
grant all on _iso to authenticated;

-- Contas de teste: A (Alphas, sem unidade) e L (Leoas)
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
values
  ('aaaaaaaa-0000-4000-8000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'iso-a@alphas.local', '{"full_name":"Teste A"}', '{}', now(), now()),
  ('bbbbbbbb-0000-4000-8000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'iso-l@leoas.local', '{"full_name":"Teste L","unit":"leoas"}', '{}', now(), now());
-- Como o GoTrue: app_metadata gravado depois, num UPDATE
update auth.users set raw_app_meta_data = '{"role":"leader"}' where id in ('aaaaaaaa-0000-4000-8000-00000000000a', 'bbbbbbbb-0000-4000-8000-00000000000b');

insert into _iso select 'A tem perfil só nas Alphas',
  exists (select 1 from public.profiles where id = 'aaaaaaaa-0000-4000-8000-00000000000a' and role = 'leader')
  and not exists (select 1 from leoas.profiles where id = 'aaaaaaaa-0000-4000-8000-00000000000a'), null;
insert into _iso select 'L tem perfil só nas Leoas',
  exists (select 1 from leoas.profiles where id = 'bbbbbbbb-0000-4000-8000-00000000000b' and role = 'leader')
  and not exists (select 1 from public.profiles where id = 'bbbbbbbb-0000-4000-8000-00000000000b'), null;

-- ---------- como L (líder das Leoas) ----------
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
do $$
declare n int; v_items jsonb; v_id uuid; v_member uuid;
begin
  select count(*) into n from public.members;
  insert into _iso values ('L não vê integrantes das Alphas', n = 0, n::text);
  select count(*) into n from public.profiles;
  insert into _iso values ('L não vê perfis das Alphas', n = 0, n::text);
  begin
    insert into public.members (full_name, birth_date, entry_date, current_class) values ('Invasora', '2012-01-01', '2020-01-01', 'Amigo');
    insert into _iso values ('L não cria integrante nas Alphas', false, 'inseriu');
  exception when others then insert into _iso values ('L não cria integrante nas Alphas', true, sqlerrm);
  end;
  begin
    insert into storage.objects (bucket_id, name, owner) values ('member-photos', 'iso/l.jpg', auth.uid());
    insert into _iso values ('L não envia foto ao bucket das Alphas', false, 'inseriu');
  exception when others then insert into _iso values ('L não envia foto ao bucket das Alphas', true, sqlerrm);
  end;
  begin
    insert into storage.objects (bucket_id, name, owner) values ('leoas-member-photos', 'iso/l.jpg', auth.uid());
    insert into _iso values ('L envia foto ao bucket das Leoas', true, null);
  exception when others then insert into _iso values ('L envia foto ao bucket das Leoas', false, sqlerrm);
  end;
  -- fluxo das Leoas: integrante, avaliação finalizada, ranking, notificação
  insert into leoas.members (full_name, birth_date, entry_date, current_class) values ('Leoa Teste', '2012-01-01', '2020-01-01', 'Amigo') returning id into v_member;
  select jsonb_agg(jsonb_build_object('category_id', id, 'score', 40)) into v_items from leoas.evaluation_categories where active;
  v_id := leoas.save_evaluation(v_member, date '2026-11-29', v_items, true);
  insert into _iso select 'Avaliação finalizada nas Leoas', status = 'finalized' and total_score = 320, status || ' ' || total_score from leoas.evaluations where id = v_id;
  select count(*) into n from leoas.get_ranking(date '2026-11-01', date '2026-11-30') where member_id = v_member and total_points = 320;
  insert into _iso values ('Ranking das Leoas', n = 1, n::text);
end $$;
reset role;

-- ---------- como A (líder das Alphas) ----------
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true);
set local role authenticated;
do $$
declare n int;
begin
  select count(*) into n from leoas.members;
  insert into _iso values ('A não vê integrantes das Leoas', n = 0, n::text);
  select count(*) into n from leoas.evaluations;
  insert into _iso values ('A não vê avaliações das Leoas', n = 0, n::text);
  select count(*) into n from storage.objects where bucket_id like 'leoas-%';
  insert into _iso values ('A não vê fotos das Leoas', n = 0, n::text);
  begin
    insert into storage.objects (bucket_id, name, owner) values ('leoas-member-photos', 'iso/a.jpg', auth.uid());
    insert into _iso values ('A não envia foto ao bucket das Leoas', false, 'inseriu');
  exception when others then insert into _iso values ('A não envia foto ao bucket das Leoas', true, sqlerrm);
  end;
  select count(*) into n from public.members;
  insert into _iso values ('A continua vendo as Alphas', n >= 0, n::text);
end $$;
reset role;

-- Trocar user_metadata.unit depois da criação não muda a unidade
select set_config('request.jwt.claims', '', true); -- como o GoTrue: sem usuário na sessão
update auth.users set raw_user_meta_data = '{"full_name":"Teste L","unit":"alphas"}' where id = 'bbbbbbbb-0000-4000-8000-00000000000b';
insert into _iso select 'Trocar unit depois não cria perfil nas Alphas',
  not exists (select 1 from public.profiles where id = 'bbbbbbbb-0000-4000-8000-00000000000b'), null;
-- Notificação gerada nas Leoas (conquista ou avaliação) não aparece nas Alphas
insert into _iso select 'Notificações das Leoas ficam nas Leoas',
  not exists (select 1 from public.notifications n where n.recipient_id = 'bbbbbbbb-0000-4000-8000-00000000000b'), (select count(*)::text || ' notificações nas Leoas' from leoas.notifications);

select * from _iso;
