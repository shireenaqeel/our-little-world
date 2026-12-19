-- Date deck: each of you says yes or no to date ideas on your own. Your
-- answers stay private; the only thing shared is a match, when you both said
-- yes. The ideas themselves ship with the app, so only their ids live here.

alter type public.notification_kind_t add value if not exists 'date_match';

create table public.date_votes (
  couple_id uuid not null references public.couples (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  idea_id text not null check (idea_id ~ '^[a-z0-9-]{1,48}$'),
  yes boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (couple_id, user_id, idea_id)
);

create index date_votes_user_idx on public.date_votes (user_id);

create trigger date_votes_set_updated_at
before update on public.date_votes
for each row execute function private.set_updated_at();

alter table public.date_votes enable row level security;

grant select, insert, delete on public.date_votes to authenticated;
grant update (yes) on public.date_votes to authenticated;

-- Only your own answers, never your partner's.
create policy "date_votes: read own" on public.date_votes for select to authenticated
  using (user_id = (select auth.uid()) and (select private.is_member(couple_id)));
create policy "date_votes: add own" on public.date_votes for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.is_member(couple_id)));
create policy "date_votes: change own" on public.date_votes for update to authenticated
  using (user_id = (select auth.uid()) and (select private.is_member(couple_id)))
  with check (user_id = (select auth.uid()) and (select private.is_member(couple_id)));
create policy "date_votes: remove own" on public.date_votes for delete to authenticated
  using (user_id = (select auth.uid()) and (select private.is_member(couple_id)));

-- The ideas you both said yes to, most recent match first.
create function public.date_matches()
returns table (idea_id text, matched_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select mine.idea_id, greatest(mine.updated_at, theirs.updated_at)
  from public.date_votes mine
  join public.couple_members me
    on me.couple_id = mine.couple_id and me.user_id = mine.user_id and me.left_at is null
  join public.date_votes theirs
    on theirs.couple_id = mine.couple_id and theirs.idea_id = mine.idea_id
   and theirs.user_id <> mine.user_id and theirs.yes
  join public.couple_members them
    on them.couple_id = theirs.couple_id and them.user_id = theirs.user_id and them.left_at is null
  where mine.user_id = (select auth.uid()) and mine.yes
  order by 2 desc;
$$;

revoke all on function public.date_matches() from public, anon;
grant execute on function public.date_matches() to authenticated;

-- A new match tells you both, once per idea.
create function private.notify_date_match()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_partner uuid;
  v_route text := '/dates?match=' || new.idea_id;
  -- One id per couple and idea, so two matches made in the same moment stay separate.
  v_source uuid := md5(new.couple_id::text || ':' || new.idea_id)::uuid;
begin
  if not new.yes or (tg_op = 'UPDATE' and old.yes) then
    return new;
  end if;
  select v.user_id into v_partner
  from public.date_votes v
  join public.couple_members m
    on m.couple_id = v.couple_id and m.user_id = v.user_id and m.left_at is null
  where v.couple_id = new.couple_id and v.idea_id = new.idea_id
    and v.user_id <> new.user_id and v.yes;
  if v_partner is null or exists (
    select 1 from public.notifications n
    where n.couple_id = new.couple_id and n.kind = 'date_match' and n.route = v_route
  ) then
    return new;
  end if;
  perform private.notify(v_partner, new.couple_id, 'date_match', 'It’s a match 💛',
    'You and ' || private.display_name(new.user_id) || ' both said yes to a date idea', v_route,
    v_source);
  perform private.notify(new.user_id, new.couple_id, 'date_match', 'It’s a match 💛',
    'You and ' || private.display_name(v_partner) || ' both said yes to a date idea', v_route,
    v_source);
  return new;
end;
$$;

create trigger date_votes_notify_match
after insert or update of yes on public.date_votes
for each row execute function private.notify_date_match();
