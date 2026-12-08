-- Inspiration board: saved links and ideas, grouped into collections, with
-- link previews fetched server-side by the link-preview Edge Function.
--
-- Previews are written only by that function (service role). Thumbnails are
-- copied into the private media bucket, so the app never loads images from
-- third-party hosts and never renders their HTML.

create type public.inspiration_status_t as enum
  ('saved', 'want_to_try', 'planned', 'in_progress', 'completed');
create type public.link_provider_t as enum ('instagram', 'pinterest', 'youtube', 'spotify', 'web');

-- ===========================================================================
-- link_previews
-- ===========================================================================
create table public.link_previews (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  url_hash text not null check (url_hash ~ '^[0-9a-f]{64}$'),
  url text not null check (char_length(url) <= 2048),
  provider public.link_provider_t not null default 'web',
  title text check (char_length(title) <= 300),
  description text check (char_length(description) <= 1000),
  author_name text check (char_length(author_name) <= 200),
  site_name text check (char_length(site_name) <= 200),
  thumbnail_path text,
  status text not null default 'ok' check (status in ('ok', 'unavailable')),
  fetched_at timestamptz not null default now(),
  unique (couple_id, url_hash),
  unique (id, couple_id),
  check (thumbnail_path is null
         or thumbnail_path like couple_id::text || '/link_previews/' || id::text || '/%')
);

create index link_previews_fetched_idx on public.link_previews (couple_id, fetched_at desc);

-- ===========================================================================
-- inspiration_collections
-- ===========================================================================
create table public.inspiration_collections (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  title text not null check (char_length(btrim(title)) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, couple_id)
);

create index inspiration_collections_couple_idx on public.inspiration_collections (couple_id, created_at);
create index inspiration_collections_created_by_idx on public.inspiration_collections (created_by);

create trigger inspiration_collections_set_updated_at
before update on public.inspiration_collections
for each row execute function private.set_updated_at();

create trigger inspiration_collections_guard
before update on public.inspiration_collections
for each row execute function private.guard_owner_fields();

-- ===========================================================================
-- inspiration_items
-- ===========================================================================
create function private.valid_tags(p_tags text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(array_length(p_tags, 1), 0) <= 20
     and not exists (select 1 from unnest(p_tags) t where char_length(btrim(t)) not between 1 and 30);
$$;

-- Used by a check constraint, so whoever writes the row must be able to run it.
grant execute on function private.valid_tags(text[]) to authenticated;

create table public.inspiration_items (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  collection_id uuid,
  url text check (url ~* '^https?://[^\s]+$' and char_length(url) <= 2048),
  provider public.link_provider_t not null default 'web',
  title text not null check (char_length(btrim(title)) between 1 and 200),
  description text not null default '' check (char_length(description) <= 2000),
  personal_note text not null default '' check (char_length(personal_note) <= 2000),
  category text check (char_length(category) <= 40),
  tags text[] not null default '{}' check (private.valid_tags(tags)),
  status public.inspiration_status_t not null default 'saved',
  preview_id uuid,
  photo_path text,
  converted_event_id uuid,
  converted_list_item_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, couple_id),
  foreign key (collection_id, couple_id)
    references public.inspiration_collections (id, couple_id) on delete set null (collection_id),
  foreign key (preview_id, couple_id)
    references public.link_previews (id, couple_id) on delete set null (preview_id),
  foreign key (converted_event_id, couple_id)
    references public.calendar_events (id, couple_id) on delete set null (converted_event_id),
  foreign key (converted_list_item_id, couple_id)
    references public.list_items (id, couple_id) on delete set null (converted_list_item_id),
  check (photo_path is null
         or photo_path like couple_id::text || '/inspiration/' || id::text || '/%')
);

create index inspiration_items_couple_idx on public.inspiration_items (couple_id, created_at desc);
create index inspiration_items_collection_idx on public.inspiration_items (collection_id);
create index inspiration_items_created_by_idx on public.inspiration_items (created_by);
create index inspiration_items_preview_idx on public.inspiration_items (preview_id);
create index inspiration_items_event_idx on public.inspiration_items (converted_event_id);
create index inspiration_items_list_item_idx on public.inspiration_items (converted_list_item_id);
create index inspiration_items_tags_idx on public.inspiration_items using gin (tags);

create trigger inspiration_items_set_updated_at
before update on public.inspiration_items
for each row execute function private.set_updated_at();

create trigger inspiration_items_guard
before update on public.inspiration_items
for each row execute function private.guard_owner_fields();

-- ===========================================================================
-- Row level security
-- ===========================================================================
alter table public.link_previews enable row level security;
alter table public.inspiration_collections enable row level security;
alter table public.inspiration_items enable row level security;

grant select on public.link_previews to authenticated;
grant select, insert, update, delete on public.inspiration_collections, public.inspiration_items
  to authenticated;

create policy "link_previews: read" on public.link_previews for select to authenticated
  using ((select private.is_member(couple_id)));

-- The board is shared: both partners add, edit and tidy it.
create policy "inspiration_collections: read" on public.inspiration_collections
  for select to authenticated using ((select private.is_member(couple_id)));
create policy "inspiration_collections: add" on public.inspiration_collections
  for insert to authenticated
  with check ((select private.is_member(couple_id)) and created_by = (select auth.uid()));
create policy "inspiration_collections: edit" on public.inspiration_collections
  for update to authenticated
  using ((select private.is_member(couple_id))) with check ((select private.is_member(couple_id)));
create policy "inspiration_collections: delete" on public.inspiration_collections
  for delete to authenticated using ((select private.is_member(couple_id)));

create policy "inspiration_items: read" on public.inspiration_items
  for select to authenticated using ((select private.is_member(couple_id)));
create policy "inspiration_items: add" on public.inspiration_items
  for insert to authenticated
  with check ((select private.is_member(couple_id)) and created_by = (select auth.uid()));
create policy "inspiration_items: edit" on public.inspiration_items
  for update to authenticated
  using ((select private.is_member(couple_id))) with check ((select private.is_member(couple_id)));
create policy "inspiration_items: delete" on public.inspiration_items
  for delete to authenticated using ((select private.is_member(couple_id)));

-- ===========================================================================
-- Storage: reference photos and preview thumbnails
-- ===========================================================================
create or replace function private.can_read_object(p_bucket text, p_name text)
returns boolean
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  p record;
begin
  if p_bucket <> 'media' then
    return false;
  end if;
  select * into p from private.media_path_parts(p_name);
  if p.couple_id is null or not private.is_member(p.couple_id) then
    return false;
  end if;
  case p.feature
    when 'memories' then
      return exists (select 1 from public.memories m where m.id = p.row_id and m.couple_id = p.couple_id);
    when 'list_items' then
      return exists (select 1 from public.list_items i where i.id = p.row_id and i.couple_id = p.couple_id);
    when 'events' then
      return exists (select 1 from public.calendar_events e where e.id = p.row_id and e.couple_id = p.couple_id);
    when 'inspiration' then
      return exists (select 1 from public.inspiration_items i where i.id = p.row_id and i.couple_id = p.couple_id);
    when 'link_previews' then
      return exists (select 1 from public.link_previews l where l.id = p.row_id and l.couple_id = p.couple_id);
    else
      return false;
  end case;
end;
$$;

-- Preview thumbnails are written by the Edge Function only, so there's no
-- 'link_previews' case here.
create or replace function private.can_write_object(p_bucket text, p_name text)
returns boolean
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  p record;
begin
  if p_bucket <> 'media' then
    return false;
  end if;
  select * into p from private.media_path_parts(p_name);
  if p.couple_id is null or not private.is_member(p.couple_id) then
    return false;
  end if;
  case p.feature
    when 'memories' then
      return exists (select 1 from public.memories m
                     where m.id = p.row_id and m.couple_id = p.couple_id
                       and m.created_by = (select auth.uid()));
    -- Both partners edit list items, shared events and the board, so either may change photos.
    when 'list_items' then
      return exists (select 1 from public.list_items i where i.id = p.row_id and i.couple_id = p.couple_id);
    when 'events' then
      return exists (select 1 from public.calendar_events e where e.id = p.row_id and e.couple_id = p.couple_id);
    when 'inspiration' then
      return exists (select 1 from public.inspiration_items i where i.id = p.row_id and i.couple_id = p.couple_id);
    else
      return false;
  end case;
end;
$$;
