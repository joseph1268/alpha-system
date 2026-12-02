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
create or replace function private.guard_profile_update()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or current_setting('alphas.allow_profile_sync', true) = 'on' then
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

create or replace function public.change_own_password(p_new_password text)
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
  if not public.is_active_user() then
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

  perform set_config('alphas.allow_profile_sync', 'on', true);
  update auth.users
     set encrypted_password = extensions.crypt(p_new_password, extensions.gen_salt('bf', 10)),
         raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"must_change_password": false}'::jsonb,
         updated_at = now()
   where id = v_uid;
  perform set_config('alphas.allow_profile_sync', 'off', true);
end;
$$;

revoke all on function public.change_own_password(text) from public, anon;
grant execute on function public.change_own_password(text) to authenticated;
