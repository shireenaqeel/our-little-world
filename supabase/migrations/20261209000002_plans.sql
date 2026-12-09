-- Plans: shared lists, the calendar (events, invitations, reminders,
-- reflections) and countdowns. Lists and events can carry a photo in the
-- media bucket, so the storage helpers learn about them here too.

create type public.event_kind_t as enum
  ('general', 'date_night', 'together_time', 'anniversary', 'birthday', 'trip', 'ritual');
create type public.rsvp_t as enum ('pending', 'accepted', 'declined');
create type public.repeat_t as enum ('none', 'daily', 'weekly', 'monthly', 'yearly');
create type public.countdown_kind_t as enum
  ('next_meet', 'date', 'anniversary', 'birthday', 'holiday', 'custom');

-- Is this user an active member of this workspace? For checks on someone
-- other than the caller (owners, invitees).
create function private.is_member_user(p_couple uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.couple_members cm
    where cm.couple_id = p_couple and cm.user_id = p_user and cm.left_at is null
  );
$$;

grant execute on function private.is_member_user(uuid, uuid) to authenticated, service_role;

-- ===========================================================================
-- shared_lists
-- ===========================================================================
create table public.shared_lists (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  title text not null check (char_length(btrim(title)) between 1 and 80),
  category text not null default 'custom' check (category in (
    'bucket_list', 'movies', 'shows', 'restaurants', 'places', 'food', 'to_buy',
    'activities', 'travel', 'goals', 'ideas', 'books', 'games', 'chores', 'custom')),
  is_archived boolean not null default false,
  sort_order integer not null default 0 check (sort_order between 0 and 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, couple_id)
);

create index shared_lists_couple_idx on public.shared_lists (couple_id, is_archived, sort_order);
create index shared_lists_created_by_idx on public.shared_lists (created_by);

create trigger shared_lists_set_updated_at
before update on public.shared_lists
for each row execute function private.set_updated_at();

create trigger shared_lists_guard
before update on public.shared_lists
for each row execute function private.guard_owner_fields();

-- ===========================================================================
-- list_items
-- ===========================================================================
create table public.list_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null,
  couple_id uuid not null,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  notes text not null default '' check (char_length(notes) <= 2000),
  owner_id uuid references public.profiles (id) on delete set null,
  due_on date check (due_on is null or due_on between date '1900-01-01' and date '2200-01-01'),
  priority smallint not null default 0 check (priority between 0 and 3),
  photo_path text check (photo_path is null or char_length(photo_path) <= 300),
  completed_at timestamptz,
  completed_by uuid references public.profiles (id) on delete set null,
  sort_order integer not null default 0 check (sort_order between 0 and 100000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, couple_id),
  foreign key (list_id, couple_id) references public.shared_lists (id, couple_id) on delete cascade,
  check (photo_path is null or photo_path like couple_id::text || '/list_items/' || id::text || '/%')
);

create index list_items_list_idx on public.list_items (list_id, completed_at, sort_order);
create index list_items_couple_idx on public.list_items (couple_id, created_at desc);
create index list_items_owner_idx on public.list_items (owner_id);
create index list_items_created_by_idx on public.list_items (created_by);
create index list_items_completed_by_idx on public.list_items (completed_by);

create trigger list_items_set_updated_at
before update on public.list_items
for each row execute function private.set_updated_at();

create trigger list_items_guard
before update on public.list_items
for each row execute function private.guard_owner_fields();

-- The owner must be one of the two of you, and "completed by" is stamped by
-- the server, never chosen by the client.
create function private.list_item_checks()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.owner_id is not null and not private.is_member_user(new.couple_id, new.owner_id) then
    raise exception 'the owner must be in this workspace' using errcode = '23514';
  end if;
  if tg_op = 'INSERT' then
    new.completed_by := case when new.completed_at is null then null else auth.uid() end;
  elsif new.completed_at is distinct from old.completed_at then
    new.completed_by := case when new.completed_at is null then null else auth.uid() end;
  else
    new.completed_by := old.completed_by;
  end if;
  return new;
end;
$$;

create trigger list_items_checks
before insert or update on public.list_items
for each row execute function private.list_item_checks();

-- ===========================================================================
-- Default lists for every workspace (new ones by trigger, existing ones now)
-- ===========================================================================
create function private.default_lists(p_couple uuid, p_created_by uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.shared_lists (couple_id, created_by, title, category, sort_order)
  select p_couple, p_created_by, d.title, d.category, d.n
  from (values
    (0, 'Bucket list', 'bucket_list'),
    (1, 'Movies to watch', 'movies'),
    (2, 'Shows to watch', 'shows'),
    (3, 'Restaurants to try', 'restaurants'),
    (4, 'Places to visit', 'places'),
    (5, 'Food to try', 'food'),
    (6, 'Things to buy', 'to_buy'),
    (7, 'Things to do together', 'activities'),
    (8, 'Travel plans', 'travel'),
    (9, 'Shared goals', 'goals'),
    (10, 'Random ideas', 'ideas'),
    (11, 'Books to read', 'books'),
    (12, 'Games to play', 'games'),
    (13, 'Chores', 'chores')
  ) as d (n, title, category);
$$;

create function private.create_default_lists()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.default_lists(new.id, new.created_by);
  return new;
end;
$$;

create trigger couples_default_lists
after insert on public.couples
for each row execute function private.create_default_lists();

select private.default_lists(c.id, c.created_by)
from public.couples c
where not exists (select 1 from public.shared_lists l where l.couple_id = c.id);

-- ===========================================================================
-- calendar_events
-- ===========================================================================
create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  kind public.event_kind_t not null default 'general',
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  all_day boolean not null default false,
  -- The zone the times were chosen in; shown when the partners' zones differ.
  timezone text not null check (private.is_valid_timezone(timezone)),
  location_name text check (location_name is null or char_length(location_name) between 1 and 120),
  repeat public.repeat_t not null default 'none',
  repeat_until date,
  cover_path text check (cover_path is null or char_length(cover_path) <= 300),
  visibility public.visibility_t not null default 'shared',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, couple_id),
  check (ends_at >= starts_at),
  check (ends_at - starts_at <= interval '366 days'),
  check (repeat_until is null or repeat <> 'none'),
  check (cover_path is null or cover_path like couple_id::text || '/events/' || id::text || '/%')
);

create index calendar_events_couple_idx on public.calendar_events (couple_id, starts_at);
create index calendar_events_created_by_idx on public.calendar_events (created_by);

create trigger calendar_events_set_updated_at
before update on public.calendar_events
for each row execute function private.set_updated_at();

create trigger calendar_events_guard
before update on public.calendar_events
for each row execute function private.guard_author_fields();

-- ===========================================================================
-- event_participants: the invite and its answer
-- ===========================================================================
create table public.event_participants (
  event_id uuid not null,
  couple_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  rsvp public.rsvp_t not null default 'pending',
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id),
  foreign key (event_id, couple_id) references public.calendar_events (id, couple_id) on delete cascade
);

create index event_participants_user_idx on public.event_participants (user_id, rsvp);
create index event_participants_couple_idx on public.event_participants (couple_id);

-- Only the invited person answers; the answer time is the server's.
create function private.event_participant_checks()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if not private.is_member_user(new.couple_id, new.user_id) then
      raise exception 'only your partner can be invited' using errcode = '23514';
    end if;
    new.rsvp := 'pending';
    new.responded_at := null;
    return new;
  end if;
  if new.event_id <> old.event_id or new.user_id <> old.user_id or new.couple_id <> old.couple_id then
    raise exception 'an invitation can''t be moved' using errcode = '42501';
  end if;
  if new.rsvp is distinct from old.rsvp then
    if old.user_id <> (select auth.uid()) then
      raise exception 'only the invited person can answer' using errcode = '42501';
    end if;
    new.responded_at := now();
  end if;
  return new;
end;
$$;

create trigger event_participants_checks
before insert or update on public.event_participants
for each row execute function private.event_participant_checks();

-- ===========================================================================
-- event_reminders: per person, delivered by the notification job
-- ===========================================================================
create table public.event_reminders (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.calendar_events (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  minutes_before integer not null check (minutes_before between 0 and 40320),
  created_at timestamptz not null default now(),
  unique (event_id, user_id, minutes_before)
);

create index event_reminders_user_idx on public.event_reminders (user_id);

-- ===========================================================================
-- event_reflections: a few words after the event
-- ===========================================================================
create table public.event_reflections (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  couple_id uuid not null,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (event_id, couple_id) references public.calendar_events (id, couple_id) on delete cascade
);

create index event_reflections_event_idx on public.event_reflections (event_id, created_at);
create index event_reflections_couple_idx on public.event_reflections (couple_id);
create index event_reflections_created_by_idx on public.event_reflections (created_by);

create trigger event_reflections_set_updated_at
before update on public.event_reflections
for each row execute function private.set_updated_at();

create trigger event_reflections_guard
before update on public.event_reflections
for each row execute function private.guard_owner_fields();

create function private.reflection_after_event()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.calendar_events e
                 where e.id = new.event_id and e.starts_at <= now()) then
    raise exception 'reflections open once the event has started' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger event_reflections_after_event
before insert on public.event_reflections
for each row execute function private.reflection_after_event();

-- ===========================================================================
-- countdowns
-- ===========================================================================
create table public.countdowns (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  kind public.countdown_kind_t not null default 'custom',
  title text not null check (char_length(btrim(title)) between 1 and 80),
  target_on date not null check (target_on between date '1900-01-01' and date '2200-01-01'),
  repeats_yearly boolean not null default false,
  is_pinned boolean not null default false,
  event_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (event_id, couple_id) references public.calendar_events (id, couple_id)
    on delete set null (event_id)
);

create index countdowns_couple_idx on public.countdowns (couple_id, target_on);
create index countdowns_event_idx on public.countdowns (event_id);
create index countdowns_created_by_idx on public.countdowns (created_by);

create trigger countdowns_set_updated_at
before update on public.countdowns
for each row execute function private.set_updated_at();

create trigger countdowns_guard
before update on public.countdowns
for each row execute function private.guard_owner_fields();

-- ===========================================================================
-- Row level security
-- ===========================================================================
alter table public.shared_lists enable row level security;
alter table public.list_items enable row level security;
alter table public.calendar_events enable row level security;
alter table public.event_participants enable row level security;
alter table public.event_reminders enable row level security;
alter table public.event_reflections enable row level security;
alter table public.countdowns enable row level security;

grant select, insert, update, delete on
  public.shared_lists, public.list_items, public.calendar_events, public.event_reflections,
  public.countdowns
  to authenticated;
grant select, insert, update, delete on public.event_participants to authenticated;
grant select, insert, delete on public.event_reminders to authenticated;

-- Lists, items and countdowns belong to both partners.
create policy "shared_lists: read" on public.shared_lists for select to authenticated
  using ((select private.is_member(couple_id)));
create policy "shared_lists: add" on public.shared_lists for insert to authenticated
  with check ((select private.is_member(couple_id)) and created_by = (select auth.uid()));
create policy "shared_lists: edit" on public.shared_lists for update to authenticated
  using ((select private.is_member(couple_id)))
  with check ((select private.is_member(couple_id)));
create policy "shared_lists: delete" on public.shared_lists for delete to authenticated
  using ((select private.is_member(couple_id)));

create policy "list_items: read" on public.list_items for select to authenticated
  using ((select private.is_member(couple_id)));
create policy "list_items: add" on public.list_items for insert to authenticated
  with check ((select private.is_member(couple_id)) and created_by = (select auth.uid()));
create policy "list_items: edit" on public.list_items for update to authenticated
  using ((select private.is_member(couple_id)))
  with check ((select private.is_member(couple_id)));
create policy "list_items: delete" on public.list_items for delete to authenticated
  using ((select private.is_member(couple_id)));

create policy "countdowns: read" on public.countdowns for select to authenticated
  using ((select private.is_member(couple_id)));
create policy "countdowns: add" on public.countdowns for insert to authenticated
  with check ((select private.is_member(couple_id)) and created_by = (select auth.uid()));
create policy "countdowns: edit" on public.countdowns for update to authenticated
  using ((select private.is_member(couple_id)))
  with check ((select private.is_member(couple_id)));
create policy "countdowns: delete" on public.countdowns for delete to authenticated
  using ((select private.is_member(couple_id)));

-- Events: shared ones belong to both; private ones to their author only.
create policy "calendar_events: read" on public.calendar_events for select to authenticated
  using ((select private.is_member(couple_id))
         and (visibility = 'shared' or created_by = (select auth.uid())));
create policy "calendar_events: add" on public.calendar_events for insert to authenticated
  with check ((select private.is_member(couple_id)) and created_by = (select auth.uid()));
create policy "calendar_events: edit" on public.calendar_events for update to authenticated
  using ((select private.is_member(couple_id))
         and (visibility = 'shared' or created_by = (select auth.uid())))
  with check ((select private.is_member(couple_id))
              and (visibility = 'shared' or created_by = (select auth.uid())));
create policy "calendar_events: delete" on public.calendar_events for delete to authenticated
  using ((select private.is_member(couple_id))
         and (visibility = 'shared' or created_by = (select auth.uid())));

-- Invitations: visible with the event; created and withdrawn by whoever can
-- edit the event; answered (updated) only by the invitee (trigger above).
create policy "event_participants: read" on public.event_participants for select to authenticated
  using (exists (select 1 from public.calendar_events e where e.id = event_id));
create policy "event_participants: invite" on public.event_participants for insert to authenticated
  with check (user_id <> (select auth.uid())
              and exists (select 1 from public.calendar_events e
                          where e.id = event_id and e.visibility = 'shared'));
create policy "event_participants: answer" on public.event_participants for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "event_participants: withdraw" on public.event_participants for delete to authenticated
  using (exists (select 1 from public.calendar_events e where e.id = event_id));

create policy "event_reminders: own" on public.event_reminders for select to authenticated
  using (user_id = (select auth.uid()));
create policy "event_reminders: add" on public.event_reminders for insert to authenticated
  with check (user_id = (select auth.uid())
              and exists (select 1 from public.calendar_events e where e.id = event_id));
create policy "event_reminders: remove" on public.event_reminders for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "event_reflections: read" on public.event_reflections for select to authenticated
  using (exists (select 1 from public.calendar_events e where e.id = event_id));
create policy "event_reflections: add" on public.event_reflections for insert to authenticated
  with check (created_by = (select auth.uid())
              and exists (select 1 from public.calendar_events e where e.id = event_id));
create policy "event_reflections: edit" on public.event_reflections for update to authenticated
  using (created_by = (select auth.uid()))
  with check (created_by = (select auth.uid()));
create policy "event_reflections: delete" on public.event_reflections for delete to authenticated
  using (created_by = (select auth.uid()));

-- ===========================================================================
-- Storage: list item photos and event covers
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
    else
      return false;
  end case;
end;
$$;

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
    -- Both partners edit list items and shared events, so either may change their photo.
    when 'list_items' then
      return exists (select 1 from public.list_items i where i.id = p.row_id and i.couple_id = p.couple_id);
    when 'events' then
      return exists (select 1 from public.calendar_events e where e.id = p.row_id and e.couple_id = p.couple_id);
    else
      return false;
  end case;
end;
$$;
