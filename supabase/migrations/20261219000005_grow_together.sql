-- Grow together: a question of the day you both answer, and shared goals you
-- tick off day by day. Your partner's answer only opens once you've answered.

alter type public.notification_kind_t add value if not exists 'daily_question';

-- Today on the couple's home calendar.
create function private.couple_today(p_couple uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select (now() at time zone c.home_timezone)::date from public.couples c where c.id = p_couple;
$$;

revoke all on function private.couple_today(uuid) from public;
grant execute on function private.couple_today(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------- daily question

create table public.daily_answers (
  couple_id uuid not null references public.couples (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  day date not null,
  question_id text not null check (question_id ~ '^[a-z0-9-]{1,48}$'),
  answer text not null check (char_length(btrim(answer)) between 1 and 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (couple_id, user_id, day)
);

create index daily_answers_user_idx on public.daily_answers (user_id);

-- Answers are for today only (a day either side, for travel across time zones).
create function private.check_daily_answer()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.day not between private.couple_today(new.couple_id) - 1
                     and private.couple_today(new.couple_id) + 1 then
    raise exception 'You can only answer today''s question' using errcode = '22023';
  end if;
  if tg_op = 'UPDATE' then
    new.couple_id := old.couple_id;
    new.user_id := old.user_id;
    new.day := old.day;
    new.question_id := old.question_id;
  end if;
  return new;
end;
$$;

create trigger daily_answers_check
before insert or update on public.daily_answers
for each row execute function private.check_daily_answer();

create trigger daily_answers_set_updated_at
before update on public.daily_answers
for each row execute function private.set_updated_at();

-- Whether you've answered that day; used to unlock your partner's answer.
create function private.answered_on(p_couple uuid, p_day date)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.daily_answers a
    where a.couple_id = p_couple and a.day = p_day and a.user_id = (select auth.uid())
  );
$$;

revoke all on function private.answered_on(uuid, date) from public;
grant execute on function private.answered_on(uuid, date) to authenticated, service_role;

alter table public.daily_answers enable row level security;

grant select, insert on public.daily_answers to authenticated;
grant update (answer) on public.daily_answers to authenticated;

create policy "daily_answers: read own, and theirs once you've answered"
  on public.daily_answers for select to authenticated
  using (
    (select private.is_member(couple_id))
    and (user_id = (select auth.uid()) or private.answered_on(couple_id, day))
  );
create policy "daily_answers: answer" on public.daily_answers for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.is_member(couple_id)));
create policy "daily_answers: edit own" on public.daily_answers for update to authenticated
  using (user_id = (select auth.uid()) and (select private.is_member(couple_id)))
  with check (user_id = (select auth.uid()) and (select private.is_member(couple_id)));

-- Whether your partner has answered today, without showing what they said.
create function public.partner_answered(p_day date)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.couple_members me
    join public.daily_answers a on a.couple_id = me.couple_id and a.day = p_day
    join public.couple_members them
      on them.couple_id = a.couple_id and them.user_id = a.user_id and them.left_at is null
    where me.user_id = (select auth.uid()) and me.left_at is null and a.user_id <> me.user_id
  );
$$;

revoke all on function public.partner_answered(date) from public, anon;
grant execute on function public.partner_answered(date) to authenticated;

create function private.notify_daily_answer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_partner uuid;
  v_both boolean;
begin
  select m.user_id into v_partner
  from public.couple_members m
  where m.couple_id = new.couple_id and m.left_at is null and m.user_id <> new.user_id;
  select exists (
    select 1 from public.daily_answers a
    where a.couple_id = new.couple_id and a.day = new.day and a.user_id = v_partner
  ) into v_both;
  perform private.notify(v_partner, new.couple_id, 'daily_question',
    case when v_both then private.display_name(new.user_id) || ' answered too 💬'
         else private.display_name(new.user_id) || ' answered today’s question' end,
    case when v_both then 'See what they said'
         else 'Answer it to see what they said' end,
    '/grow', new.user_id);
  return new;
end;
$$;

create trigger daily_answers_notify
after insert on public.daily_answers
for each row execute function private.notify_daily_answer();

-- ---------------------------------------------------------------- shared goals

create table public.growth_goals (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  emoji text not null default '🌱' check (char_length(emoji) between 1 and 8),
  title text not null check (char_length(btrim(title)) between 1 and 60),
  -- Times a week you each aim for; 7 means every day.
  per_week smallint not null default 7 check (per_week between 1 and 7),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, couple_id)
);

create index growth_goals_couple_idx on public.growth_goals (couple_id);
create index growth_goals_created_by_idx on public.growth_goals (created_by);

create trigger growth_goals_set_updated_at
before update on public.growth_goals
for each row execute function private.set_updated_at();

create trigger growth_goals_guard
before update on public.growth_goals
for each row execute function private.guard_owner_fields();

-- Twenty active goals is plenty.
create function private.check_goal_count()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.growth_goals g
      where g.couple_id = new.couple_id and g.archived_at is null) >= 20 then
    raise exception 'You already have 20 goals going' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger growth_goals_limit
before insert on public.growth_goals
for each row execute function private.check_goal_count();

alter table public.growth_goals enable row level security;

grant select, insert, delete on public.growth_goals to authenticated;
grant update (emoji, title, per_week, archived_at) on public.growth_goals to authenticated;

create policy "growth_goals: read" on public.growth_goals for select to authenticated
  using ((select private.is_member(couple_id)));
create policy "growth_goals: add" on public.growth_goals for insert to authenticated
  with check ((select private.is_member(couple_id)) and created_by = (select auth.uid()));
create policy "growth_goals: edit" on public.growth_goals for update to authenticated
  using ((select private.is_member(couple_id)))
  with check ((select private.is_member(couple_id)));
create policy "growth_goals: delete" on public.growth_goals for delete to authenticated
  using ((select private.is_member(couple_id)));

create table public.growth_checks (
  goal_id uuid not null,
  couple_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  day date not null,
  created_at timestamptz not null default now(),
  primary key (goal_id, user_id, day),
  foreign key (goal_id, couple_id) references public.growth_goals (id, couple_id) on delete cascade
);

create index growth_checks_couple_day_idx on public.growth_checks (couple_id, day);
create index growth_checks_user_idx on public.growth_checks (user_id);

-- Tick off today or the last few days, never the future.
create function private.check_growth_check()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.day not between private.couple_today(new.couple_id) - 3
                     and private.couple_today(new.couple_id) + 1 then
    raise exception 'You can tick off today or the last few days' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger growth_checks_check
before insert on public.growth_checks
for each row execute function private.check_growth_check();

alter table public.growth_checks enable row level security;

grant select, insert, delete on public.growth_checks to authenticated;

create policy "growth_checks: read" on public.growth_checks for select to authenticated
  using ((select private.is_member(couple_id)));
create policy "growth_checks: tick" on public.growth_checks for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.is_member(couple_id)));
create policy "growth_checks: untick" on public.growth_checks for delete to authenticated
  using (user_id = (select auth.uid()) and (select private.is_member(couple_id)));
