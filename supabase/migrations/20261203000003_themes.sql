-- Theme catalogue and theme preferences (workspace-wide and personal).

create table public.themes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  name text not null check (char_length(name) between 1 and 60),
  description text not null default '' check (char_length(description) <= 300),
  version integer not null default 1 check (version > 0),
  is_premium boolean not null default false,
  is_bundled boolean not null default true,
  min_app_version text,
  -- Only for non-bundled themes. Bundled themes ship their tokens in the app.
  tokens jsonb check (tokens is null or jsonb_typeof(tokens) = 'object'),
  preview_path text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger themes_set_updated_at
before update on public.themes
for each row execute function private.set_updated_at();

insert into public.themes (slug, name, description, sort_order) values
  ('classic-scrapbook', 'Classic Scrapbook', 'Polaroids, tape and paper textures on warm cream.', 0);

-- ---------------------------------------------------------------------------
create table public.workspace_theme_preferences (
  couple_id uuid primary key references public.couples (id) on delete cascade,
  theme_id uuid not null references public.themes (id),
  mode public.theme_mode_t not null default 'system',
  variant text check (variant is null or variant ~ '^[a-z0-9-]{1,40}$'),
  custom_tokens jsonb check (custom_tokens is null or jsonb_typeof(custom_tokens) = 'object'),
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

create index workspace_theme_preferences_theme_idx on public.workspace_theme_preferences (theme_id);
create index workspace_theme_preferences_updated_by_idx on public.workspace_theme_preferences (updated_by);

create function private.stamp_theme_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;

create trigger workspace_theme_preferences_stamp
before update on public.workspace_theme_preferences
for each row execute function private.stamp_theme_update();

-- Every new workspace starts on the default theme.
create function private.create_default_workspace_theme()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.workspace_theme_preferences (couple_id, theme_id, updated_by)
  select new.id, t.id, new.created_by
  from public.themes t
  where t.slug = 'classic-scrapbook';
  return new;
end;
$$;

create trigger couples_default_theme
after insert on public.couples
for each row execute function private.create_default_workspace_theme();

-- ---------------------------------------------------------------------------
create table public.personal_theme_preferences (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  override_theme_id uuid references public.themes (id),
  mode public.theme_mode_t,
  text_scale numeric(3, 2) not null default 1.00 check (text_scale between 0.80 and 1.60),
  reduce_motion boolean not null default false,
  haptics_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

create index personal_theme_preferences_override_idx on public.personal_theme_preferences (override_theme_id);

create trigger personal_theme_preferences_set_updated_at
before update on public.personal_theme_preferences
for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
create table public.theme_favourites (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  theme_id uuid not null references public.themes (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, theme_id)
);

create index theme_favourites_theme_idx on public.theme_favourites (theme_id);

-- ===========================================================================
-- RLS + grants
-- ===========================================================================
alter table public.themes enable row level security;
alter table public.workspace_theme_preferences enable row level security;
alter table public.personal_theme_preferences enable row level security;
alter table public.theme_favourites enable row level security;

revoke all on public.themes, public.workspace_theme_preferences,
  public.personal_theme_preferences, public.theme_favourites from anon, authenticated;

grant select on public.themes to authenticated;
create policy "themes: catalogue readable"
on public.themes for select to authenticated
using (true);

grant select on public.workspace_theme_preferences to authenticated;
grant update (theme_id, mode, variant) on public.workspace_theme_preferences to authenticated;

create policy "workspace theme: members read"
on public.workspace_theme_preferences for select to authenticated
using ((select private.is_member(couple_id)));

create policy "workspace theme: members update"
on public.workspace_theme_preferences for update to authenticated
using ((select private.is_member(couple_id)))
with check ((select private.is_member(couple_id)));

grant select, insert, delete on public.personal_theme_preferences to authenticated;
grant update (override_theme_id, mode, text_scale, reduce_motion, haptics_enabled)
  on public.personal_theme_preferences to authenticated;

create policy "personal theme: own read"
on public.personal_theme_preferences for select to authenticated
using (user_id = (select auth.uid()));

create policy "personal theme: own insert"
on public.personal_theme_preferences for insert to authenticated
with check (user_id = (select auth.uid()));

create policy "personal theme: own update"
on public.personal_theme_preferences for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "personal theme: own delete"
on public.personal_theme_preferences for delete to authenticated
using (user_id = (select auth.uid()));

grant select, insert, delete on public.theme_favourites to authenticated;

create policy "theme favourites: own read"
on public.theme_favourites for select to authenticated
using (user_id = (select auth.uid()));

create policy "theme favourites: own insert"
on public.theme_favourites for insert to authenticated
with check (user_id = (select auth.uid()));

create policy "theme favourites: own delete"
on public.theme_favourites for delete to authenticated
using (user_id = (select auth.uid()));
