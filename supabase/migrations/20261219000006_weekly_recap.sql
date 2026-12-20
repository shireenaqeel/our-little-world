-- Weekly recap: what the two of you got up to this week, in one call, plus a
-- Sunday-evening nudge to look at it. Check-ins now keep a short history so
-- the recap can show your week in weather.

alter type public.notification_kind_t add value if not exists 'weekly_recap';

create table public.check_in_log (
  id bigint generated always as identity primary key,
  couple_id uuid not null references public.couples (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  mood public.mood_weather_t not null,
  energy smallint check (energy between 1 and 5),
  activity text check (activity ~ '^[a-z_]{1,24}$'),
  created_at timestamptz not null default now()
);

create index check_in_log_couple_time_idx on public.check_in_log (couple_id, created_at);
create index check_in_log_user_idx on public.check_in_log (user_id);

alter table public.check_in_log enable row level security;
grant select on public.check_in_log to authenticated;
create policy "check_in_log: read" on public.check_in_log for select to authenticated
  using ((select private.is_member(couple_id)));

-- Same as before, and it now writes to the log.
create or replace function public.check_in(
  p_mood public.mood_weather_t,
  p_energy smallint default null,
  p_activity text default null,
  p_text text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_text text := nullif(btrim(coalesce(p_text, '')), '');
  v_couple uuid;
  v_partner uuid;
begin
  if v_me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if p_energy is not null and p_energy not between 1 and 5 then
    raise exception 'Energy is 1 to 5' using errcode = '22023';
  end if;
  if char_length(v_text) > 80 then
    raise exception 'Keep it under 80 characters' using errcode = '22023';
  end if;

  perform set_config('app.check_in', 'on', true);
  update public.profiles set
    mood = p_mood,
    mood_set_at = case when p_mood is null then null else now() end,
    energy = p_energy,
    energy_set_at = case when p_energy is null then null else now() end,
    activity = p_activity,
    status_text = v_text,
    status_set_at = case when p_activity is null and v_text is null then null else now() end
  where id = v_me;
  perform set_config('app.check_in', 'off', true);

  select m.couple_id into v_couple
  from public.couple_members m where m.user_id = v_me and m.left_at is null;

  if v_couple is not null and p_mood is not null then
    insert into public.check_in_log (couple_id, user_id, mood, energy, activity)
    values (v_couple, v_me, p_mood, p_energy, p_activity);
  end if;

  if p_mood in ('rain', 'storm') then
    select m.user_id into v_partner
    from public.couple_members m
    where m.couple_id = v_couple and m.left_at is null and m.user_id <> v_me;
    if v_partner is not null and not exists (
      select 1 from public.notifications n
      where n.user_id = v_partner and n.kind = 'check_in' and n.source_id = v_me
        and n.created_at > now() - interval '6 hours'
    ) then
      perform private.notify(v_partner, v_couple, 'check_in',
        private.display_name(v_me) || ' is having a ' ||
          case when p_mood = 'storm' then 'stressful' else 'low' end || ' day',
        coalesce(v_text, 'Maybe send a little hug?'), '/check-in', v_me);
    end if;
  end if;
end;
$$;

-- Counts for one week (Monday to Sunday on your home calendar). Only counts
-- and things you could already see: private memories and plans count only
-- for whoever made them, and nobody's answers or date votes are revealed.
create function public.weekly_recap(p_week date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_couple uuid;
  v_partner uuid;
  v_tz text;
  v_from timestamptz;
  v_to timestamptz;
  v_result jsonb;
begin
  select m.couple_id into v_couple
  from public.couple_members m where m.user_id = v_me and m.left_at is null;
  if v_couple is null then
    raise exception 'Not in a couple' using errcode = '42501';
  end if;
  select m.user_id into v_partner
  from public.couple_members m
  where m.couple_id = v_couple and m.left_at is null and m.user_id <> v_me;
  select c.home_timezone into v_tz from public.couples c where c.id = v_couple;
  v_from := p_week::timestamp at time zone v_tz;
  v_to := (p_week + 7)::timestamp at time zone v_tz;

  with
  mem as (
    select m.id from public.memories m
    where m.couple_id = v_couple and m.created_at >= v_from and m.created_at < v_to
      and (m.visibility = 'shared' or m.created_by = v_me)
  ),
  cover as (
    select coalesce(mm.thumb_path, mm.storage_path) as path
    from public.memory_media mm join mem on mem.id = mm.memory_id
    where mm.kind = 'image'
    order by mm.created_at desc limit 1
  ),
  answered as (
    select a.day from public.daily_answers a
    where a.couple_id = v_couple and a.day >= p_week and a.day < p_week + 7
    group by a.day having count(distinct a.user_id) = 2
  ),
  ticks as (
    select c.goal_id, c.day, count(distinct c.user_id) as people
    from public.growth_checks c
    where c.couple_id = v_couple and c.day >= p_week and c.day < p_week + 7
    group by c.goal_id, c.day
  ),
  matches as (
    select a.idea_id from public.date_votes a
    join public.date_votes b
      on b.couple_id = a.couple_id and b.idea_id = a.idea_id and b.user_id = v_partner and b.yes
    where a.couple_id = v_couple and a.user_id = v_me and a.yes
      and greatest(a.updated_at, b.updated_at) >= v_from
      and greatest(a.updated_at, b.updated_at) < v_to
  ),
  days as (
    select generate_series(p_week, p_week + 6, interval '1 day')::date as day
  ),
  daily_mood as (
    select distinct on (l.user_id, (l.created_at at time zone v_tz)::date)
      l.user_id, (l.created_at at time zone v_tz)::date as day, l.mood
    from public.check_in_log l
    where l.couple_id = v_couple and l.created_at >= v_from and l.created_at < v_to
    order by l.user_id, (l.created_at at time zone v_tz)::date, l.created_at desc
  ),
  top_activity as (
    select l.user_id, l.activity, count(*) as n,
      row_number() over (partition by l.user_id order by count(*) desc, max(l.created_at) desc) as r
    from public.check_in_log l
    where l.couple_id = v_couple and l.created_at >= v_from and l.created_at < v_to
      and l.activity is not null
    group by l.user_id, l.activity
  )
  select jsonb_build_object(
    'week', p_week,
    'memories', (select count(*) from mem),
    'photos', (select count(*) from public.memory_media mm join mem on mem.id = mm.memory_id),
    'cover', (select path from cover),
    'notes', jsonb_build_object(
      'me', (select count(*) from public.little_notes n
             where n.couple_id = v_couple and n.sender_id = v_me
               and n.deliver_at >= v_from and n.deliver_at < v_to),
      'partner', (select count(*) from public.little_notes n
             where n.couple_id = v_couple and n.sender_id = v_partner
               and n.deliver_at >= v_from and n.deliver_at < v_to and n.deliver_at <= now())),
    'letters', (select count(*) from public.letters l
                where l.couple_id = v_couple and l.created_at >= v_from and l.created_at < v_to
                  and l.sender_id in (v_me, v_partner)),
    'questions', (select count(*) from answered),
    'goals_together', (select count(*) from ticks where people = 2),
    'goal_ticks', jsonb_build_object(
      'me', (select count(*) from public.growth_checks c
             where c.couple_id = v_couple and c.user_id = v_me and c.day >= p_week and c.day < p_week + 7),
      'partner', (select count(*) from public.growth_checks c
             where c.couple_id = v_couple and c.user_id = v_partner and c.day >= p_week and c.day < p_week + 7)),
    'matches', (select coalesce(jsonb_agg(idea_id), '[]'::jsonb) from matches),
    'plans', (select count(*) from public.calendar_events e
              where e.couple_id = v_couple and e.starts_at >= v_from and e.starts_at < v_to
                and (e.visibility = 'shared' or e.created_by = v_me)),
    'lists_done', (select count(*) from public.list_items i
                   where i.couple_id = v_couple and i.completed_at >= v_from and i.completed_at < v_to),
    'workouts', jsonb_build_object(
      'me', (select count(*) from public.gym_workouts w
             where w.couple_id = v_couple and w.person_id = v_me
               and w.performed_on >= p_week and w.performed_on < p_week + 7),
      'partner', (select count(*) from public.gym_workouts w
             where w.couple_id = v_couple and w.person_id = v_partner
               and w.performed_on >= p_week and w.performed_on < p_week + 7)),
    'moods', jsonb_build_object(
      'me', (select jsonb_agg(dm.mood order by d.day) from days d
             left join daily_mood dm on dm.day = d.day and dm.user_id = v_me),
      'partner', (select jsonb_agg(dm.mood order by d.day) from days d
             left join daily_mood dm on dm.day = d.day and dm.user_id = v_partner)),
    'top_activity', jsonb_build_object(
      'me', (select activity from top_activity where user_id = v_me and r = 1),
      'partner', (select activity from top_activity where user_id = v_partner and r = 1))
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.weekly_recap(date) from public, anon;
grant execute on function public.weekly_recap(date) to authenticated;

-- Sunday at 6pm on each couple's home calendar: "your week together is ready".
create function private.send_weekly_recaps(p_now timestamptz default now())
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sent integer := 0;
  r record;
begin
  for r in
    select c.id as couple_id, m.user_id,
           ((p_now at time zone c.home_timezone)::date
             - ((extract(isodow from (p_now at time zone c.home_timezone))::int - 1))) as week
    from public.couples c
    join public.couple_members m on m.couple_id = c.id and m.left_at is null
    where extract(isodow from (p_now at time zone c.home_timezone)) = 7
      and extract(hour from (p_now at time zone c.home_timezone)) = 18
      and (select count(*) from public.couple_members x
           where x.couple_id = c.id and x.left_at is null) = 2
  loop
    if not exists (
      select 1 from public.notifications n
      where n.user_id = r.user_id and n.kind = 'weekly_recap'
        and n.created_at > p_now - interval '2 days'
    ) then
      perform private.notify(r.user_id, r.couple_id, 'weekly_recap',
        'Your week together 💌', 'See what you two got up to this week',
        '/recap?week=' || r.week::text, r.couple_id, p_now);
      v_sent := v_sent + 1;
    end if;
  end loop;
  return v_sent;
end;
$$;

revoke all on function private.send_weekly_recaps(timestamptz) from public;

select cron.schedule('weekly-recaps', '5 * * * *', 'select private.send_weekly_recaps()');

-- The history only needs to cover recaps; a year is plenty.
select cron.schedule('prune-check-in-log', '23 3 * * *',
  $$delete from public.check_in_log where created_at < now() - interval '400 days'$$);
