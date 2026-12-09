-- Memories: albums, memories, their photos and videos, tags, favourites and
-- relationship milestones. Plus the private `media` bucket, whose access
-- follows the row each file belongs to.

create type public.memory_kind_t as enum ('moment', 'keepsake');
create type public.media_kind_t as enum ('image', 'video');
create type public.milestone_kind_t as enum ('first', 'anniversary', 'achievement', 'other');

-- ---------------------------------------------------------------------------
-- Shared guard: only the author may change who wrote a row or who can see it.
-- ---------------------------------------------------------------------------
create function private.guard_author_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.created_by is distinct from old.created_by then
    raise exception 'the author of a row can''t be changed' using errcode = '42501';
  end if;
  if new.couple_id is distinct from old.couple_id then
    raise exception 'a row can''t move to another workspace' using errcode = '42501';
  end if;
  if new.visibility is distinct from old.visibility
     and old.created_by is distinct from (select auth.uid()) then
    raise exception 'only the author can change who sees this' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Same, for tables without a visibility column.
create function private.guard_owner_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.created_by is distinct from old.created_by then
    raise exception 'the author of a row can''t be changed' using errcode = '42501';
  end if;
  if new.couple_id is distinct from old.couple_id then
    raise exception 'a row can''t move to another workspace' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- ===========================================================================
-- memory_albums
-- ===========================================================================
create table public.memory_albums (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, couple_id)
);

create index memory_albums_couple_idx on public.memory_albums (couple_id, created_at desc);
create index memory_albums_created_by_idx on public.memory_albums (created_by);

create trigger memory_albums_set_updated_at
before update on public.memory_albums
for each row execute function private.set_updated_at();

create trigger memory_albums_guard
before update on public.memory_albums
for each row execute function private.guard_owner_fields();

-- ===========================================================================
-- memories
-- ===========================================================================
create table public.memories (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  album_id uuid,
  kind public.memory_kind_t not null default 'moment',
  title text not null default '' check (char_length(title) <= 120),
  caption text not null default '' check (char_length(caption) <= 2000),
  happened_on date not null default current_date
    check (happened_on between date '1900-01-01' and current_date + 1),
  location_name text check (location_name is null or char_length(location_name) between 1 and 120),
  visibility public.visibility_t not null default 'shared',
  search tsvector generated always as (
    to_tsvector('simple',
      coalesce(title, '') || ' ' || coalesce(caption, '') || ' ' || coalesce(location_name, ''))
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, couple_id),
  -- An album from another workspace can't be used. Deleting the album only
  -- clears album_id.
  foreign key (album_id, couple_id) references public.memory_albums (id, couple_id)
    on delete set null (album_id)
);

create index memories_couple_happened_idx on public.memories (couple_id, happened_on desc, created_at desc);
create index memories_album_idx on public.memories (album_id);
create index memories_created_by_idx on public.memories (created_by);
create index memories_search_idx on public.memories using gin (search);
create index memories_month_day_idx on public.memories
  (couple_id, (extract(month from happened_on)), (extract(day from happened_on)));

create trigger memories_set_updated_at
before update on public.memories
for each row execute function private.set_updated_at();

create trigger memories_guard
before update on public.memories
for each row execute function private.guard_author_fields();

-- ===========================================================================
-- memory_media: one row per uploaded file
-- ===========================================================================
create table public.memory_media (
  id uuid primary key default gen_random_uuid(),
  memory_id uuid not null,
  couple_id uuid not null,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  kind public.media_kind_t not null,
  storage_path text not null unique check (char_length(storage_path) <= 300),
  thumb_path text unique check (thumb_path is null or char_length(thumb_path) <= 300),
  width integer check (width is null or width between 1 and 20000),
  height integer check (height is null or height between 1 and 20000),
  duration_ms integer check (duration_ms is null or duration_ms between 0 and 600000),
  byte_size bigint check (byte_size is null or byte_size between 0 and 52428800),
  sort_order smallint not null default 0 check (sort_order between 0 and 99),
  created_at timestamptz not null default now(),
  foreign key (memory_id, couple_id) references public.memories (id, couple_id) on delete cascade,
  -- Files must sit in this memory's folder.
  check (storage_path like couple_id::text || '/memories/' || memory_id::text || '/%'),
  check (thumb_path is null or thumb_path like couple_id::text || '/memories/' || memory_id::text || '/%')
);

create index memory_media_memory_idx on public.memory_media (memory_id, sort_order);
create index memory_media_couple_idx on public.memory_media (couple_id, created_at desc);
create index memory_media_created_by_idx on public.memory_media (created_by);

-- ===========================================================================
-- tags
-- ===========================================================================
create table public.memory_tags (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  name extensions.citext not null check (char_length(btrim(name::text)) between 1 and 40),
  created_at timestamptz not null default now(),
  unique (couple_id, name),
  unique (id, couple_id)
);

create table public.memory_tag_links (
  memory_id uuid not null,
  tag_id uuid not null,
  couple_id uuid not null,
  primary key (memory_id, tag_id),
  foreign key (memory_id, couple_id) references public.memories (id, couple_id) on delete cascade,
  foreign key (tag_id, couple_id) references public.memory_tags (id, couple_id) on delete cascade
);

create index memory_tag_links_tag_idx on public.memory_tag_links (tag_id);
create index memory_tag_links_couple_idx on public.memory_tag_links (couple_id);

-- ===========================================================================
-- favourites (per person)
-- ===========================================================================
create table public.memory_favourites (
  memory_id uuid not null references public.memories (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (memory_id, user_id)
);

create index memory_favourites_user_idx on public.memory_favourites (user_id, created_at desc);

-- ===========================================================================
-- milestones (the relationship timeline)
-- ===========================================================================
create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  kind public.milestone_kind_t not null default 'other',
  occurred_on date not null check (occurred_on between date '1900-01-01' and date '2200-01-01'),
  memory_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (memory_id, couple_id) references public.memories (id, couple_id)
    on delete set null (memory_id)
);

create index milestones_couple_idx on public.milestones (couple_id, occurred_on desc);
create index milestones_memory_idx on public.milestones (memory_id);
create index milestones_created_by_idx on public.milestones (created_by);

create trigger milestones_set_updated_at
before update on public.milestones
for each row execute function private.set_updated_at();

create trigger milestones_guard
before update on public.milestones
for each row execute function private.guard_owner_fields();

-- ===========================================================================
-- Row level security
-- ===========================================================================
alter table public.memory_albums enable row level security;
alter table public.memories enable row level security;
alter table public.memory_media enable row level security;
alter table public.memory_tags enable row level security;
alter table public.memory_tag_links enable row level security;
alter table public.memory_favourites enable row level security;
alter table public.milestones enable row level security;

grant select, insert, update, delete on
  public.memory_albums, public.memories, public.memory_tags, public.milestones
  to authenticated;
grant select, insert, delete on
  public.memory_media, public.memory_tag_links, public.memory_favourites
  to authenticated;

-- Albums, tags and milestones belong to both partners.
create policy "memory_albums: read" on public.memory_albums for select to authenticated
  using ((select private.is_member(couple_id)));
create policy "memory_albums: add" on public.memory_albums for insert to authenticated
  with check ((select private.is_member(couple_id)) and created_by = (select auth.uid()));
create policy "memory_albums: edit" on public.memory_albums for update to authenticated
  using ((select private.is_member(couple_id)))
  with check ((select private.is_member(couple_id)));
create policy "memory_albums: delete" on public.memory_albums for delete to authenticated
  using ((select private.is_member(couple_id)));

-- Memories: shared ones belong to both; private ones only to their author.
create policy "memories: read" on public.memories for select to authenticated
  using ((select private.is_member(couple_id))
         and (visibility = 'shared' or created_by = (select auth.uid())));
create policy "memories: add" on public.memories for insert to authenticated
  with check ((select private.is_member(couple_id)) and created_by = (select auth.uid()));
create policy "memories: edit" on public.memories for update to authenticated
  using ((select private.is_member(couple_id))
         and (visibility = 'shared' or created_by = (select auth.uid())))
  with check ((select private.is_member(couple_id))
              and (visibility = 'shared' or created_by = (select auth.uid())));
create policy "memories: delete" on public.memories for delete to authenticated
  using ((select private.is_member(couple_id)) and created_by = (select auth.uid()));

-- Media: visible when the memory is. Only the memory's author adds or
-- removes files.
create policy "memory_media: read" on public.memory_media for select to authenticated
  using (exists (select 1 from public.memories m where m.id = memory_id));
create policy "memory_media: add" on public.memory_media for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and exists (select 1 from public.memories m
                where m.id = memory_id and m.created_by = (select auth.uid()))
  );
create policy "memory_media: delete" on public.memory_media for delete to authenticated
  using (exists (select 1 from public.memories m
                 where m.id = memory_id and m.created_by = (select auth.uid())));

create policy "memory_tags: read" on public.memory_tags for select to authenticated
  using ((select private.is_member(couple_id)));
create policy "memory_tags: add" on public.memory_tags for insert to authenticated
  with check ((select private.is_member(couple_id)));
create policy "memory_tags: edit" on public.memory_tags for update to authenticated
  using ((select private.is_member(couple_id)))
  with check ((select private.is_member(couple_id)));
create policy "memory_tags: delete" on public.memory_tags for delete to authenticated
  using ((select private.is_member(couple_id)));

-- Tag links follow the memory: whoever can edit it can tag it.
create policy "memory_tag_links: read" on public.memory_tag_links for select to authenticated
  using (exists (select 1 from public.memories m where m.id = memory_id));
create policy "memory_tag_links: add" on public.memory_tag_links for insert to authenticated
  with check (exists (select 1 from public.memories m where m.id = memory_id));
create policy "memory_tag_links: delete" on public.memory_tag_links for delete to authenticated
  using (exists (select 1 from public.memories m where m.id = memory_id));

create policy "memory_favourites: own" on public.memory_favourites for select to authenticated
  using (user_id = (select auth.uid()));
create policy "memory_favourites: add" on public.memory_favourites for insert to authenticated
  with check (user_id = (select auth.uid())
              and exists (select 1 from public.memories m where m.id = memory_id));
create policy "memory_favourites: remove" on public.memory_favourites for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "milestones: read" on public.milestones for select to authenticated
  using ((select private.is_member(couple_id)));
create policy "milestones: add" on public.milestones for insert to authenticated
  with check ((select private.is_member(couple_id)) and created_by = (select auth.uid()));
create policy "milestones: edit" on public.milestones for update to authenticated
  using ((select private.is_member(couple_id)))
  with check ((select private.is_member(couple_id)));
create policy "milestones: delete" on public.milestones for delete to authenticated
  using ((select private.is_member(couple_id)));

-- ===========================================================================
-- Read-only helpers. security invoker: every row still goes through RLS.
-- "Today" is the workspace's home timezone, so both partners see the same.
-- ===========================================================================
create function public.memory_of_the_day()
returns setof public.memories
language sql
stable
security invoker
set search_path = ''
as $$
  with today as (
    select (now() at time zone c.home_timezone)::date as d, c.id as couple_id
    from public.couples c
    where c.id = private.current_couple_id()
  )
  select m.*
  from public.memories m, today
  where m.couple_id = today.couple_id
    and m.visibility = 'shared'
    and m.happened_on <= today.d - 30
  order by md5(m.id::text || today.d::text)
  limit 1;
$$;

create function public.on_this_day()
returns setof public.memories
language sql
stable
security invoker
set search_path = ''
as $$
  with today as (
    select (now() at time zone c.home_timezone)::date as d, c.id as couple_id
    from public.couples c
    where c.id = private.current_couple_id()
  )
  select m.*
  from public.memories m, today
  where m.couple_id = today.couple_id
    and extract(month from m.happened_on) = extract(month from today.d)
    and extract(day from m.happened_on) = extract(day from today.d)
    and m.happened_on < today.d
  order by m.happened_on desc
  limit 20;
$$;

create function public.random_memory()
returns setof public.memories
language sql
volatile
security invoker
set search_path = ''
as $$
  select m.*
  from public.memories m
  where m.couple_id = private.current_couple_id()
  order by random()
  limit 1;
$$;

-- Years that have at least one visible memory, newest first (for the filter).
create function public.memory_years()
returns setof integer
language sql
stable
security invoker
set search_path = ''
as $$
  select distinct extract(year from m.happened_on)::integer as y
  from public.memories m
  where m.couple_id = private.current_couple_id()
  order by y desc;
$$;

revoke all on function public.memory_of_the_day(), public.on_this_day(), public.random_memory(),
  public.memory_years() from public, anon;
grant execute on function public.memory_of_the_day(), public.on_this_day(), public.random_memory(),
  public.memory_years() to authenticated;

-- ===========================================================================
-- Storage: private `media` bucket.
-- Path: <couple_id>/<feature>/<row_id>/<file>. Access follows the owning row,
-- so a private memory's photos are as private as the memory.
-- ===========================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', false, 52428800,
        array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime']);

-- Splits a media path into its parts, or returns nulls if it isn't one.
create function private.media_path_parts(p_name text, out couple_id uuid, out feature text, out row_id uuid)
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_parts text[] := string_to_array(p_name, '/');
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if array_length(v_parts, 1) = 4
     and v_parts[1] ~ v_uuid and v_parts[3] ~ v_uuid
     and v_parts[2] ~ '^[a-z_]{1,30}$'
     and v_parts[4] ~ '^[A-Za-z0-9_-]{1,80}\.[a-z0-9]{2,5}$' then
    couple_id := v_parts[1]::uuid;
    feature := v_parts[2];
    row_id := v_parts[3]::uuid;
  end if;
end;
$$;

-- security invoker: the lookups below go through the tables' own RLS.
create function private.can_read_object(p_bucket text, p_name text)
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
  if p.feature = 'memories' then
    return exists (select 1 from public.memories m where m.id = p.row_id and m.couple_id = p.couple_id);
  end if;
  return false;
end;
$$;

create function private.can_write_object(p_bucket text, p_name text)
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
  if p.feature = 'memories' then
    return exists (select 1 from public.memories m
                   where m.id = p.row_id and m.couple_id = p.couple_id
                     and m.created_by = (select auth.uid()));
  end if;
  return false;
end;
$$;

grant execute on function private.media_path_parts(text) to authenticated;
grant execute on function private.can_read_object(text, text) to authenticated;
grant execute on function private.can_write_object(text, text) to authenticated;

create policy "media: read" on storage.objects for select to authenticated
  using (bucket_id = 'media' and private.can_read_object(bucket_id, name));
create policy "media: upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and private.can_write_object(bucket_id, name));
create policy "media: delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and private.can_write_object(bucket_id, name));
-- No update policy: files are immutable.
