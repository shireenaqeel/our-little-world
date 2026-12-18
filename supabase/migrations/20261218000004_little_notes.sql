-- Little notes: short "thinking of you" messages dropped through the day.
--
-- A note can go now or later today at a time the sender picks (the app picks
-- a random one for "surprise me"). Until then the recipient can't see it at
-- all; RLS hides the row, and its notification is scheduled for the same time.

alter type public.notification_kind_t add value if not exists 'note';

create table public.little_notes (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 200),
  deliver_at timestamptz not null default now(),
  read_at timestamptz,
  -- The recipient's one-tap reaction.
  reaction text check (reaction in ('❤️', '🥹', '😂', '🤗', '🔥')),
  created_at timestamptz not null default now(),
  check (sender_id is distinct from recipient_id)
);

create index little_notes_recipient_idx on public.little_notes (recipient_id, deliver_at desc);
create index little_notes_sender_idx on public.little_notes (sender_id, created_at desc);
create index little_notes_couple_idx on public.little_notes (couple_id, deliver_at desc);

-- Checks a new note: both people in the workspace, a delivery time within the
-- next day, and no more than 100 notes a day from one person.
create function private.little_note_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_member_user(new.couple_id, new.sender_id)
     or not private.is_member_user(new.couple_id, new.recipient_id) then
    raise exception 'Notes go to your partner' using errcode = '42501';
  end if;
  if new.deliver_at < now() - interval '5 minutes' or new.deliver_at > now() + interval '24 hours' then
    raise exception 'A note can be sent now or within the next day' using errcode = '22023';
  end if;
  new.body := btrim(new.body);
  new.read_at := null;
  new.reaction := null;
  new.created_at := now();
  if (select count(*) from public.little_notes
      where sender_id = new.sender_id and created_at > now() - interval '1 day') >= 100 then
    raise exception 'That''s a lot of notes for one day. Try again tomorrow' using errcode = '54000';
  end if;
  return new;
end;
$$;

create trigger little_notes_check
before insert on public.little_notes
for each row execute function private.little_note_check();

-- The recipient can only mark a note read and react to it.
create function private.little_note_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.read_at is null and old.read_at is not null then
    new.read_at := old.read_at;
  end if;
  return new;
end;
$$;

create trigger little_notes_guard
before update on public.little_notes
for each row execute function private.little_note_guard();

-- ---------------------------------------------------------------- notifications
create function private.notify_little_note()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.notifications where source_id = old.id and status = 'pending';
    return old;
  end if;
  perform private.notify(new.recipient_id, new.couple_id, 'note',
    private.display_name(new.sender_id) || ' left you a little note', new.body, '/notes', new.id,
    greatest(new.deliver_at, now()));
  return new;
end;
$$;

create trigger little_notes_notify
after insert or delete on public.little_notes
for each row execute function private.notify_little_note();

-- ---------------------------------------------------------------- RLS
alter table public.little_notes enable row level security;

grant select, insert, delete on public.little_notes to authenticated;
grant update (read_at, reaction) on public.little_notes to authenticated;

-- The sender always sees their notes; the recipient once delivered.
create policy "little_notes: read" on public.little_notes for select to authenticated
  using ((select private.is_member(couple_id))
         and (sender_id = (select auth.uid())
              or (recipient_id = (select auth.uid()) and deliver_at <= now())));
create policy "little_notes: send" on public.little_notes for insert to authenticated
  with check ((select private.is_member(couple_id)) and sender_id = (select auth.uid()));
create policy "little_notes: read and react" on public.little_notes for update to authenticated
  using (recipient_id = (select auth.uid()) and deliver_at <= now())
  with check (recipient_id = (select auth.uid()));
-- Unsend your own, or clear one you've received.
create policy "little_notes: delete" on public.little_notes for delete to authenticated
  using ((select private.is_member(couple_id))
         and (sender_id = (select auth.uid())
              or (recipient_id = (select auth.uid()) and deliver_at <= now())));
