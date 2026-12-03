-- Unidades no mesmo projeto: cada conta nova recebe perfil apenas no schema
-- da própria unidade, indicada em user_metadata.unit na criação da conta.
-- Ausente ou 'alphas' = Unidade Alphas (comportamento anterior, inalterado).
-- A decisão acontece só na criação: alterar user_metadata depois não muda
-- a unidade (o gatilho de sincronização só atualiza perfis existentes).

create or replace function private.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_role public.user_role := coalesce(nullif(new.raw_app_meta_data ->> 'role', ''), 'member')::public.user_role;
begin
  if coalesce(nullif(new.raw_user_meta_data ->> 'unit', ''), 'alphas') <> 'alphas' then
    return new;
  end if;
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
