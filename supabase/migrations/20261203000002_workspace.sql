-- Identity and workspace: profiles, couples, membership, invitations, sign-up allowlist.

-- ===========================================================================
-- profiles
-- ===========================================================================
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 50),
  avatar_path text check (
    avatar_path is null
    or (char_length(avatar_path) <= 300 and avatar_path like id::text || '/%')
  ),
  timezone text not null default 'UTC' check (private.is_valid_timezone(timezone)),
  birthday date check (birthday is null or birthday between date '1900-01-01' and current_date),
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function private.set_updated_at();

-- Create a profile row for every new auth user.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tz text := coalesce(new.raw_user_meta_data ->> 'timezone', 'UTC');
  v_name text := left(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 50);
begin
  if not private.is_valid_timezone(v_tz) then
    v_tz := 'UTC';
  end if;

  insert into public.profiles (id, display_name, timezone)
  values (new.id, v_name, v_tz);

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_user();

-- ===========================================================================
-- couples (the shared workspace)
-- ===========================================================================
create table public.couples (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  home_timezone text not null default 'UTC' check (private.is_valid_timezone(home_timezone)),
  anniversary_date date,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index couples_created_by_idx on public.couples (created_by);

create trigger couples_set_updated_at
before update on public.couples
for each row execute function private.set_updated_at();

-- ===========================================================================
-- couple_members
-- ===========================================================================
create table public.couple_members (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.member_role_t not null default 'member',
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  check (left_at is null or left_at >= joined_at)
);

-- A user belongs to at most one active workspace.
create unique index couple_members_one_active_per_user
  on public.couple_members (user_id) where left_at is null;
create index couple_members_active_by_couple
  on public.couple_members (couple_id) where left_at is null;

-- Hard limit: at most two active members per workspace, whatever the caller.
create function private.enforce_member_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_active integer;
begin
  if new.left_at is not null then
    return new;
  end if;

  -- Serialise concurrent joins to the same workspace.
  perform 1 from public.couples where id = new.couple_id for update;

  select count(*) into v_active
  from public.couple_members
  where couple_id = new.couple_id
    and left_at is null
    and id <> new.id;

  if v_active >= 2 then
    raise exception 'workspace already has two members' using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger couple_members_enforce_limit
before insert or update of left_at, couple_id on public.couple_members
for each row execute function private.enforce_member_limit();

-- ===========================================================================
-- Membership helpers used by RLS policies (security definer avoids recursion).
-- ===========================================================================
create function private.current_couple_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select cm.couple_id
  from public.couple_members cm
  where cm.user_id = (select auth.uid())
    and cm.left_at is null
  limit 1;
$$;

create function private.is_member(p_couple uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.couple_members cm
    where cm.couple_id = p_couple
      and cm.user_id = (select auth.uid())
      and cm.left_at is null
  );
$$;

create function private.partner_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select cm.user_id
  from public.couple_members cm
  where cm.couple_id = private.current_couple_id()
    and cm.user_id <> (select auth.uid())
    and cm.left_at is null
  limit 1;
$$;

grant execute on function private.current_couple_id() to authenticated, service_role;
grant execute on function private.is_member(uuid) to authenticated, service_role;
grant execute on function private.partner_id() to authenticated, service_role;

-- ===========================================================================
-- invitations
-- Only a SHA-256 hash of the token is stored. The plaintext is returned once.
-- ===========================================================================
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null,
  token_hash bytea not null unique,
  expires_at timestamptz not null default now() + interval '72 hours',
  accepted_by uuid references public.profiles (id) on delete set null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (expires_at > created_at)
);

-- One live (unaccepted, unrevoked) invitation per workspace.
create unique index invitations_one_live_per_couple
  on public.invitations (couple_id) where accepted_at is null and revoked_at is null;
create index invitations_created_by_idx on public.invitations (created_by);
create index invitations_accepted_by_idx on public.invitations (accepted_by);

-- ===========================================================================
-- Row Level Security + explicit grants
-- ===========================================================================
alter table public.profiles enable row level security;
alter table public.couples enable row level security;
alter table public.couple_members enable row level security;
alter table public.invitations enable row level security;

revoke all on public.profiles, public.couples, public.couple_members, public.invitations
  from anon, authenticated;

-- profiles: read self + current partner; update self (limited columns).
grant select on public.profiles to authenticated;
grant update (display_name, avatar_path, timezone, birthday, onboarded_at) on public.profiles to authenticated;

create policy "profiles: read self and partner"
on public.profiles for select to authenticated
using (id = (select auth.uid()) or id = (select private.partner_id()));

create policy "profiles: update self"
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

-- couples: members read and edit details. Creation only through create_workspace().
grant select on public.couples to authenticated;
grant update (name, home_timezone, anniversary_date) on public.couples to authenticated;

create policy "couples: members read"
on public.couples for select to authenticated
using ((select private.is_member(id)));

create policy "couples: members update"
on public.couples for update to authenticated
using ((select private.is_member(id)))
with check ((select private.is_member(id)));

-- couple_members: members read their workspace's roster. Changes only via RPCs.
grant select on public.couple_members to authenticated;

create policy "couple_members: members read"
on public.couple_members for select to authenticated
using ((select private.is_member(couple_id)));

-- invitations: members can see status (never the hash). Changes only via RPCs.
grant select (id, couple_id, created_by, expires_at, accepted_by, accepted_at, revoked_at, created_at)
  on public.invitations to authenticated;

create policy "invitations: members read"
on public.invitations for select to authenticated
using ((select private.is_member(couple_id)));

-- ===========================================================================
-- Workspace RPCs
-- ===========================================================================
create function public.create_workspace(p_name text, p_home_timezone text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_couple uuid;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  if exists (select 1 from public.couple_members where user_id = v_uid and left_at is null) then
    raise exception 'already in a workspace' using errcode = 'unique_violation';
  end if;

  insert into public.couples (name, home_timezone, created_by)
  values (btrim(p_name), coalesce(nullif(p_home_timezone, ''), 'UTC'), v_uid)
  returning id into v_couple;

  insert into public.couple_members (couple_id, user_id, role)
  values (v_couple, v_uid, 'owner');

  return v_couple;
end;
$$;

-- Returns a new one-time token (shown once). Revokes any previous live invite.
create function public.create_invitation()
returns table (token text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_couple uuid;
  v_token text;
  v_expires timestamptz;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  v_couple := private.current_couple_id();
  if v_couple is null then
    raise exception 'not in a workspace' using errcode = '42501';
  end if;

  perform 1 from public.couples where id = v_couple for update;

  if (select count(*) from public.couple_members where couple_id = v_couple and left_at is null) >= 2 then
    raise exception 'workspace already has two members' using errcode = 'check_violation';
  end if;

  if not private.rate_limit_ok(v_uid, 'create_invitation', 10, interval '1 hour') then
    raise exception 'too many invitations, try again later' using errcode = '54000';
  end if;

  update public.invitations
  set revoked_at = now()
  where couple_id = v_couple and accepted_at is null and revoked_at is null;

  -- 128 bits of randomness, URL-safe base64 (22 characters).
  v_token := translate(rtrim(encode(extensions.gen_random_bytes(16), 'base64'), '='), '+/', '-_');

  insert into public.invitations (couple_id, created_by, token_hash)
  values (v_couple, v_uid, extensions.digest(v_token, 'sha256'))
  returning invitations.expires_at into v_expires;

  return query select v_token, v_expires;
end;
$$;

create function public.revoke_invitation()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_couple uuid := private.current_couple_id();
begin
  if v_couple is null then
    raise exception 'not in a workspace' using errcode = '42501';
  end if;

  update public.invitations
  set revoked_at = now()
  where couple_id = v_couple and accepted_at is null and revoked_at is null;
end;
$$;

-- Joins the workspace for a valid token. Failures are returned rather than
-- raised so that the attempt counted by the rate limiter is kept.
create function public.accept_invitation(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_invite public.invitations%rowtype;
  v_active integer;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  if not private.rate_limit_ok(v_uid, 'accept_invitation', 10, interval '15 minutes') then
    return jsonb_build_object('error', 'rate_limited');
  end if;

  if exists (select 1 from public.couple_members where user_id = v_uid and left_at is null) then
    return jsonb_build_object('error', 'already_member');
  end if;

  if p_token is null or char_length(p_token) <> 22 then
    return jsonb_build_object('error', 'invalid_or_expired');
  end if;

  select * into v_invite
  from public.invitations
  where token_hash = extensions.digest(p_token, 'sha256')
  for update;

  if not found
     or v_invite.accepted_at is not null
     or v_invite.revoked_at is not null
     or v_invite.expires_at <= now() then
    return jsonb_build_object('error', 'invalid_or_expired');
  end if;

  perform 1 from public.couples where id = v_invite.couple_id for update;

  select count(*) into v_active
  from public.couple_members
  where couple_id = v_invite.couple_id and left_at is null;

  if v_active >= 2 then
    return jsonb_build_object('error', 'workspace_full');
  end if;

  insert into public.couple_members (couple_id, user_id, role)
  values (v_invite.couple_id, v_uid, 'member');

  update public.invitations
  set accepted_at = now(), accepted_by = v_uid
  where id = v_invite.id;

  return jsonb_build_object('couple_id', v_invite.couple_id);
end;
$$;

create function public.leave_workspace()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_couple uuid := private.current_couple_id();
begin
  if v_couple is null then
    raise exception 'not in a workspace' using errcode = '42501';
  end if;

  update public.couple_members
  set left_at = now()
  where couple_id = v_couple and user_id = v_uid and left_at is null;

  update public.invitations
  set revoked_at = now()
  where couple_id = v_couple and accepted_at is null and revoked_at is null;
end;
$$;

revoke all on function public.create_workspace(text, text) from public, anon;
revoke all on function public.create_invitation() from public, anon;
revoke all on function public.revoke_invitation() from public, anon;
revoke all on function public.accept_invitation(text) from public, anon;
revoke all on function public.leave_workspace() from public, anon;
grant execute on function public.create_workspace(text, text) to authenticated;
grant execute on function public.create_invitation() to authenticated;
grant execute on function public.revoke_invitation() to authenticated;
grant execute on function public.accept_invitation(text) to authenticated;
grant execute on function public.leave_workspace() to authenticated;

-- ===========================================================================
-- Sign-up allowlist (Auth "before user created" hook)
-- Addresses are added per environment with SQL, never committed to the repo.
-- ===========================================================================
create table private.allowed_signup_emails (
  email extensions.citext primary key,
  added_at timestamptz not null default now()
);

create function private.before_user_created(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := btrim(coalesce(event -> 'user' ->> 'email', ''));
begin
  if v_email <> ''
     and exists (
       select 1 from private.allowed_signup_emails
       where lower(email::text) = lower(v_email)
     ) then
    return '{}'::jsonb;
  end if;

  return jsonb_build_object(
    'error', jsonb_build_object('http_code', 403, 'message', 'Sign-ups are invite-only.')
  );
end;
$$;

grant usage on schema private to supabase_auth_admin;
revoke all on function private.before_user_created(jsonb) from public, anon, authenticated;
grant execute on function private.before_user_created(jsonb) to supabase_auth_admin;
