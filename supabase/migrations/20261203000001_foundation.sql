-- Foundation: extensions, private schema, default privileges, shared helpers.

create extension if not exists pgcrypto with schema extensions;
create extension if not exists citext with schema extensions;

-- ---------------------------------------------------------------------------
-- Default privileges
-- Nothing created by later migrations is reachable by API roles unless a
-- migration grants it explicitly. RLS is the second layer on top of this.
-- ---------------------------------------------------------------------------
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;
alter default privileges for role postgres revoke execute on functions from public;

-- ---------------------------------------------------------------------------
-- Private schema: helpers and internal tables. Not exposed through the API
-- (only `public` and `graphql_public` are). Authenticated users may execute
-- the specific helpers that RLS policies call; they get no table access here.
-- ---------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Shared enums
-- ---------------------------------------------------------------------------
create type public.visibility_t as enum ('private', 'shared');
create type public.member_role_t as enum ('owner', 'member');
create type public.theme_mode_t as enum ('light', 'dark', 'system');

-- ---------------------------------------------------------------------------
-- Shared trigger and validation helpers
-- ---------------------------------------------------------------------------
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create function private.is_valid_timezone(tz text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from pg_catalog.pg_timezone_names where name = tz);
$$;

grant execute on function private.is_valid_timezone(text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Rate limiting (sliding window), used by security-definer RPCs.
-- ---------------------------------------------------------------------------
create table private.rate_limit_events (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  action text not null,
  created_at timestamptz not null default now()
);

create index rate_limit_events_lookup on private.rate_limit_events (user_id, action, created_at desc);

-- Records an attempt and returns true if the caller is still within the limit.
create function private.rate_limit_ok(p_user uuid, p_action text, p_max integer, p_window interval)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  select count(*) into v_count
  from private.rate_limit_events
  where user_id = p_user
    and action = p_action
    and created_at > now() - p_window;

  insert into private.rate_limit_events (user_id, action) values (p_user, p_action);

  return v_count < p_max;
end;
$$;
