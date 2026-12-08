-- Letters (open-when, scheduled, appreciation), the gratitude exchange and the
-- jar of little notes.
--
-- Pattern for anything locked: the metadata row is visible to both partners
-- (so "a letter is waiting" can be shown), the words live in a separate table
-- whose RLS hides them until they may be read. RLS is per row, so a separate
-- table is what makes the lock real. Locks use the database's clock, never
-- the phone's.

create type public.letter_kind_t as enum ('letter', 'open_when', 'scheduled', 'appreciation');

-- ===========================================================================
-- letters
-- ===========================================================================
create table public.letters (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  sender_id uuid references public.profiles (id) on delete set null default auth.uid(),
  recipient_id uuid references public.profiles (id) on delete set null,
  kind public.letter_kind_t not null default 'letter',
  open_when text check (open_when in
    ('miss_me', 'sad', 'encouragement', 'celebrating', 'appreciation', 'cant_sleep', 'custom')),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  unlock_at timestamptz,
  envelope text not null default 'classic' check (envelope in ('classic', 'floral', 'starry', 'kraft')),
  opened_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, couple_id),
  check (sender_id is distinct from recipient_id),
  check ((kind = 'open_when') = (open_when is not null)),
  check (kind <> 'scheduled' or unlock_at is not null),
  check (kind = 'scheduled' or unlock_at is null)
);

create index letters_recipient_idx on public.letters (recipient_id, unlock_at);
create index letters_sender_idx on public.letters (sender_id, created_at desc);
create index letters_couple_idx on public.letters (couple_id, created_at desc);

create trigger letters_set_updated_at
before update on public.letters
for each row execute function private.set_updated_at();

-- Who a letter is from and to can't change; once it has been opened it can't
-- change at all; opened_at is written only by mark_letter_opened().
create function private.letter_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.recipient_id is distinct from private.partner_id() then
      raise exception 'letters go to your partner' using errcode = '23514';
    end if;
    if new.kind = 'scheduled' and new.unlock_at <= now() then
      raise exception 'pick a time in the future' using errcode = '23514';
    end if;
    new.opened_at := null;
    return new;
  end if;
  -- The one change the recipient may make, through mark_letter_opened():
  -- stamping opened_at once the letter is unlocked, and nothing else.
  if old.opened_at is null and new.opened_at is not null
     and old.recipient_id = (select auth.uid())
     and (old.unlock_at is null or old.unlock_at <= now())
     and (to_jsonb(new) - 'opened_at' - 'updated_at') = (to_jsonb(old) - 'opened_at' - 'updated_at') then
    new.opened_at := now();
    return new;
  end if;
  if old.opened_at is not null then
    raise exception 'an opened letter can''t be changed' using errcode = '42501';
  end if;
  if new.sender_id is distinct from old.sender_id or new.recipient_id is distinct from old.recipient_id
     or new.couple_id is distinct from old.couple_id or new.opened_at is distinct from old.opened_at then
    raise exception 'that can''t be changed' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger letters_guard
before insert or update on public.letters
for each row execute function private.letter_guard();

-- ===========================================================================
-- letter_contents: the words, locked until unlock_at
-- ===========================================================================
create table public.letter_contents (
  letter_id uuid primary key references public.letters (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 10000),
  updated_at timestamptz not null default now()
);

create trigger letter_contents_set_updated_at
before update on public.letter_contents
for each row execute function private.set_updated_at();

-- Can the caller read this letter's words right now? security definer so it
-- reads the letter row directly; it answers only for the caller.
create function private.can_read_letter(p_letter uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.letters l
    where l.id = p_letter
      and private.is_member(l.couple_id)
      and (
        l.sender_id = (select auth.uid())
        or (l.recipient_id = (select auth.uid()) and (l.unlock_at is null or l.unlock_at <= now()))
      )
  );
$$;

create function private.is_letter_sender(p_letter uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.letters l
    where l.id = p_letter and l.sender_id = (select auth.uid()) and l.opened_at is null
      and private.is_member(l.couple_id)
  );
$$;

grant execute on function private.can_read_letter(uuid), private.is_letter_sender(uuid)
  to authenticated;

-- The recipient marks a letter opened; this re-checks the lock.
create function public.mark_letter_opened(p_letter uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_at timestamptz;
begin
  select l.opened_at into v_at
  from public.letters l
  where l.id = p_letter
    and l.recipient_id = (select auth.uid())
    and private.is_member(l.couple_id)
    and (l.unlock_at is null or l.unlock_at <= now());
  if not found then
    raise exception 'this letter can''t be opened yet' using errcode = '42501';
  end if;
  if v_at is null then
    update public.letters l set opened_at = now() where l.id = p_letter
    returning l.opened_at into v_at;
  end if;
  return v_at;
end;
$$;

revoke all on function public.mark_letter_opened(uuid) from public, anon;
grant execute on function public.mark_letter_opened(uuid) to authenticated;

-- ===========================================================================
-- gratitude exchange
-- ===========================================================================
create table public.gratitude_rounds (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  reveal_mode text not null default 'both_submitted' check (reveal_mode in ('both_submitted', 'scheduled')),
  reveal_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, couple_id),
  check ((reveal_mode = 'scheduled') = (reveal_at is not null))
);

create index gratitude_rounds_couple_idx on public.gratitude_rounds (couple_id, created_at desc);
create index gratitude_rounds_created_by_idx on public.gratitude_rounds (created_by);

create trigger gratitude_rounds_set_updated_at
before update on public.gratitude_rounds
for each row execute function private.set_updated_at();

create trigger gratitude_rounds_guard
before update on public.gratitude_rounds
for each row execute function private.guard_owner_fields();

create table public.gratitude_entries (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null,
  couple_id uuid not null,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (round_id, author_id),
  foreign key (round_id, couple_id) references public.gratitude_rounds (id, couple_id) on delete cascade
);

create index gratitude_entries_couple_idx on public.gratitude_entries (couple_id);
create index gratitude_entries_author_idx on public.gratitude_entries (author_id);

create trigger gratitude_entries_set_updated_at
before update on public.gratitude_entries
for each row execute function private.set_updated_at();

-- Revealed when both have written (or at the chosen time, for scheduled rounds).
create function private.gratitude_revealed(p_round uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.gratitude_rounds r
    where r.id = p_round
      and private.is_member(r.couple_id)
      and (
        (r.reveal_mode = 'both_submitted'
          and (select count(*) from public.gratitude_entries e where e.round_id = r.id) >= 2)
        or (r.reveal_mode = 'scheduled' and r.reveal_at <= now())
      )
  );
$$;

-- How many people have written, without showing what they wrote.
create function public.gratitude_progress(p_round uuid)
returns table (entries integer, revealed boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select (select count(*)::integer from public.gratitude_entries e where e.round_id = r.id),
         private.gratitude_revealed(r.id)
  from public.gratitude_rounds r
  where r.id = p_round and private.is_member(r.couple_id);
$$;

grant execute on function private.gratitude_revealed(uuid) to authenticated;
revoke all on function public.gratitude_progress(uuid) from public, anon;
grant execute on function public.gratitude_progress(uuid) to authenticated;

-- An entry can't be changed once the round is revealed.
create function private.gratitude_entry_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and (new.author_id <> old.author_id or new.round_id <> old.round_id
                           or new.couple_id <> old.couple_id) then
    raise exception 'that can''t be changed' using errcode = '42501';
  end if;
  if private.gratitude_revealed(coalesce(new.round_id, old.round_id)) then
    raise exception 'this round has been revealed' using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger gratitude_entries_guard
before insert or update or delete on public.gratitude_entries
for each row execute function private.gratitude_entry_guard();

-- ===========================================================================
-- jar of little notes: written for your partner, hidden until drawn
-- ===========================================================================
create table public.jar_notes (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  body text not null check (char_length(btrim(body)) between 1 and 500),
  drawn_at timestamptz,
  created_at timestamptz not null default now()
);

create index jar_notes_couple_idx on public.jar_notes (couple_id, drawn_at, created_at);
create index jar_notes_created_by_idx on public.jar_notes (created_by);

-- Draws one of your partner's notes you haven't seen yet, at random.
create function public.draw_jar_note()
returns setof public.jar_notes
language sql
volatile
security definer
set search_path = ''
as $$
  update public.jar_notes j
  set drawn_at = now()
  where j.id = (
    select n.id from public.jar_notes n
    where n.couple_id = private.current_couple_id()
      and n.created_by is distinct from (select auth.uid())
      and n.created_by is not null
      and n.drawn_at is null
    order by random()
    limit 1
  )
  returning j.*;
$$;

-- How many notes from your partner are still waiting in the jar.
create function public.jar_waiting()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.jar_notes n
  where n.couple_id = private.current_couple_id()
    and n.created_by is distinct from (select auth.uid())
    and n.created_by is not null
    and n.drawn_at is null;
$$;

revoke all on function public.draw_jar_note(), public.jar_waiting() from public, anon;
grant execute on function public.draw_jar_note(), public.jar_waiting() to authenticated;

-- ===========================================================================
-- Row level security
-- ===========================================================================
alter table public.letters enable row level security;
alter table public.letter_contents enable row level security;
alter table public.gratitude_rounds enable row level security;
alter table public.gratitude_entries enable row level security;
alter table public.jar_notes enable row level security;

grant select, insert, update, delete on public.letters, public.letter_contents,
  public.gratitude_rounds, public.gratitude_entries to authenticated;
grant select, insert, delete on public.jar_notes to authenticated;

-- Letters: both see the envelope; only the sender changes it.
create policy "letters: read" on public.letters for select to authenticated
  using ((select private.is_member(couple_id))
         and (select auth.uid()) in (sender_id, recipient_id));
create policy "letters: send" on public.letters for insert to authenticated
  with check ((select private.is_member(couple_id)) and sender_id = (select auth.uid()));
create policy "letters: edit" on public.letters for update to authenticated
  using (sender_id = (select auth.uid()) and (select private.is_member(couple_id)))
  with check (sender_id = (select auth.uid()));
create policy "letters: delete" on public.letters for delete to authenticated
  using (sender_id = (select auth.uid()) and (select private.is_member(couple_id)));

-- The words: the sender always; the recipient once unlocked.
create policy "letter_contents: read" on public.letter_contents for select to authenticated
  using ((select private.can_read_letter(letter_id)));
create policy "letter_contents: write" on public.letter_contents for insert to authenticated
  with check ((select private.is_letter_sender(letter_id)));
create policy "letter_contents: edit" on public.letter_contents for update to authenticated
  using ((select private.is_letter_sender(letter_id)))
  with check ((select private.is_letter_sender(letter_id)));

create policy "gratitude_rounds: read" on public.gratitude_rounds for select to authenticated
  using ((select private.is_member(couple_id)));
create policy "gratitude_rounds: start" on public.gratitude_rounds for insert to authenticated
  with check ((select private.is_member(couple_id)) and created_by = (select auth.uid()));
create policy "gratitude_rounds: delete" on public.gratitude_rounds for delete to authenticated
  using ((select private.is_member(couple_id)) and created_by = (select auth.uid()));

create policy "gratitude_entries: read" on public.gratitude_entries for select to authenticated
  using ((select private.is_member(couple_id))
         and (author_id = (select auth.uid()) or (select private.gratitude_revealed(round_id))));
create policy "gratitude_entries: write" on public.gratitude_entries for insert to authenticated
  with check ((select private.is_member(couple_id)) and author_id = (select auth.uid()));
create policy "gratitude_entries: edit" on public.gratitude_entries for update to authenticated
  using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));
create policy "gratitude_entries: delete" on public.gratitude_entries for delete to authenticated
  using (author_id = (select auth.uid()));

-- Jar: your own notes always; your partner's only once drawn.
create policy "jar_notes: read" on public.jar_notes for select to authenticated
  using ((select private.is_member(couple_id))
         and (created_by = (select auth.uid()) or drawn_at is not null));
create policy "jar_notes: add" on public.jar_notes for insert to authenticated
  with check ((select private.is_member(couple_id)) and created_by = (select auth.uid())
              and drawn_at is null);
create policy "jar_notes: delete" on public.jar_notes for delete to authenticated
  using (created_by = (select auth.uid()) and drawn_at is null);
