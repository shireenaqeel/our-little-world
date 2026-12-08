-- ===========================================================================
-- Recovery codes: a way back in for someone who has forgotten their password
-- and can't get into their email.
--
-- Each user can hold one code. Only a bcrypt hash is stored; the code itself
-- is shown once. Creating a code needs the current password, so a stolen
-- session alone can't set one up. Using a code sets a new password, signs out
-- every device and replaces the code. Five wrong attempts lock the account's
-- code (and password checks here) for an hour.
-- ===========================================================================
create table private.recovery_codes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code_hash text,
  created_at timestamptz,
  failed_attempts int not null default 0,
  locked_until timestamptz
);
alter table private.recovery_codes enable row level security;
revoke all on private.recovery_codes from public, anon, authenticated;

-- 12 characters from a 32-letter alphabet without look-alikes (0/O, 1/I):
-- 60 bits, shown as XXXX-XXXX-XXXX.
create function private.new_recovery_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea := extensions.gen_random_bytes(12);
  v_code text := '';
begin
  for i in 0..11 loop
    -- 256 is a multiple of 32, so this is unbiased.
    v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % 32) + 1, 1);
  end loop;
  return substr(v_code, 1, 4) || '-' || substr(v_code, 5, 4) || '-' || substr(v_code, 9, 4);
end;
$$;

create function private.normalise_recovery_code(p_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
$$;

-- Stores the hash of a fresh code for the user and returns the code.
create function private.store_recovery_code(p_user_id uuid)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_code text := private.new_recovery_code();
begin
  insert into private.recovery_codes as r (user_id, code_hash, created_at, failed_attempts, locked_until)
  values (
    p_user_id,
    extensions.crypt(private.normalise_recovery_code(v_code), extensions.gen_salt('bf', 10)),
    now(), 0, null
  )
  on conflict (user_id) do update
    set code_hash = excluded.code_hash,
        created_at = excluded.created_at,
        failed_attempts = 0,
        locked_until = null;
  return v_code;
end;
$$;

-- Counts a failed attempt; the fifth locks for an hour and resets the count.
create function private.recovery_failed(p_user_id uuid)
returns void
language sql
volatile
set search_path = ''
as $$
  insert into private.recovery_codes as r (user_id, failed_attempts)
  values (p_user_id, 1)
  on conflict (user_id) do update
    set failed_attempts = case when r.failed_attempts + 1 >= 5 then 0 else r.failed_attempts + 1 end,
        locked_until = case when r.failed_attempts + 1 >= 5 then now() + interval '1 hour' else r.locked_until end;
$$;

-- Errors are returned rather than raised, so the failed-attempt count is kept.
-- Result: {"code": "..."} or {"error": "wrong_password" | "locked"}.
create function public.create_recovery_code(p_current_password text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_hash text;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  if exists (select 1 from private.recovery_codes where user_id = v_uid and locked_until > now()) then
    return jsonb_build_object('error', 'locked');
  end if;

  select encrypted_password into v_hash from auth.users where id = v_uid;
  if v_hash is null or v_hash = ''
     or extensions.crypt(coalesce(p_current_password, ''), v_hash) <> v_hash then
    perform private.recovery_failed(v_uid);
    return jsonb_build_object('error', 'wrong_password');
  end if;

  return jsonb_build_object('code', private.store_recovery_code(v_uid));
end;
$$;

-- When the signed-in user's current code was made, or null if they have none.
create function public.recovery_code_created_at()
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select created_at from private.recovery_codes
  where user_id = auth.uid() and code_hash is not null;
$$;

-- Used from the sign-in screens, before anyone is signed in.
-- Result: {"code": "<new code>"} or {"error": "invalid" | "locked" | "weak_password"}.
-- Unknown emails, unconfirmed accounts, accounts without a code and wrong codes
-- all return "invalid", so this can't be used to discover accounts.
create function public.reset_password_with_recovery_code(
  p_email text,
  p_code text,
  p_new_password text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_row private.recovery_codes%rowtype;
  v_code text := private.normalise_recovery_code(p_code);
begin
  -- Same rules as the Auth password policy (config.jsonc), plus bcrypt's 72-byte limit.
  if p_new_password is null
     or length(p_new_password) < 10
     or octet_length(p_new_password) > 72
     or p_new_password !~ '[A-Za-z]'
     or p_new_password !~ '[0-9]' then
    return jsonb_build_object('error', 'weak_password');
  end if;

  select id into v_uid from auth.users
  where lower(email) = lower(btrim(coalesce(p_email, '')))
    and email_confirmed_at is not null
    and deleted_at is null;

  select * into v_row from private.recovery_codes where user_id = v_uid;

  if v_row.locked_until > now() then
    return jsonb_build_object('error', 'locked');
  end if;

  if v_uid is null or v_row.code_hash is null or length(v_code) <> 12 then
    -- Spend the same time as a real check.
    perform extensions.crypt(v_code, '$2a$10$abcdefghijklmnopqrstuu');
    return jsonb_build_object('error', 'invalid');
  end if;

  if extensions.crypt(v_code, v_row.code_hash) <> v_row.code_hash then
    perform private.recovery_failed(v_uid);
    return jsonb_build_object('error', 'invalid');
  end if;

  update auth.users
  set encrypted_password = extensions.crypt(p_new_password, extensions.gen_salt('bf', 10)),
      updated_at = now()
  where id = v_uid;

  -- Sign out everywhere: whoever had the old password shouldn't stay in.
  delete from auth.sessions where user_id = v_uid;
  delete from auth.refresh_tokens where user_id = v_uid::text;

  return jsonb_build_object('code', private.store_recovery_code(v_uid));
end;
$$;

revoke all on function private.new_recovery_code() from public, anon, authenticated;
revoke all on function private.normalise_recovery_code(text) from public, anon, authenticated;
revoke all on function private.store_recovery_code(uuid) from public, anon, authenticated;
revoke all on function private.recovery_failed(uuid) from public, anon, authenticated;
revoke all on function public.create_recovery_code(text) from public, anon;
revoke all on function public.recovery_code_created_at() from public, anon;
revoke all on function public.reset_password_with_recovery_code(text, text, text) from public;
grant execute on function public.create_recovery_code(text) to authenticated;
grant execute on function public.recovery_code_created_at() to authenticated;
grant execute on function public.reset_password_with_recovery_code(text, text, text) to anon, authenticated;
