-- Notifications: a per-person queue, preferences with quiet hours, and push
-- subscriptions (web push and Expo push).
--
-- Triggers and a scheduled job add rows to public.notifications. The
-- send-notifications Edge Function, called every minute by pg_cron, claims
-- due rows, applies preferences and quiet hours, and delivers them. Every
-- notification also shows in the in-app history, with or without push.
--
-- Notification text never includes private content (a letter's words, a
-- gratitude entry): only who did what, since it can show on a lock screen.

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

create type public.notification_kind_t as enum
  ('letter', 'letter_unlocked', 'event_invite', 'event_reminder', 'countdown',
   'memory', 'list_item', 'gratitude');

-- ===========================================================================
-- push_subscriptions: one row per installed app
-- ===========================================================================
-- Only real push services are accepted, so the sender can't be pointed at an
-- arbitrary address.
create function private.is_push_endpoint(p_endpoint text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select char_length(p_endpoint) <= 2000
     and p_endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/[^\s]+$';
$$;
grant execute on function private.is_push_endpoint(text) to authenticated, service_role;

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  platform text not null check (platform in ('web', 'ios', 'android')),
  -- Web push: the browser's endpoint and keys. Native: the Expo push token.
  endpoint text,
  p256dh text check (p256dh ~ '^[A-Za-z0-9_-]{40,200}$'),
  auth_secret text check (auth_secret ~ '^[A-Za-z0-9_-]{10,60}$'),
  expo_token text check (expo_token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,100}\]$'),
  label text check (char_length(label) <= 80),
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  unique (user_id, endpoint),
  unique (user_id, expo_token),
  check (
    (platform = 'web' and private.is_push_endpoint(endpoint) and p256dh is not null
       and auth_secret is not null and expo_token is null)
    or (platform <> 'web' and expo_token is not null and endpoint is null)
  )
);

create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- ===========================================================================
-- notification_preferences
-- ===========================================================================
create table public.notification_preferences (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  enabled boolean not null default true,
  muted_kinds public.notification_kind_t[] not null default '{}',
  quiet_start time,
  quiet_end time,
  updated_at timestamptz not null default now(),
  check ((quiet_start is null) = (quiet_end is null))
);

create trigger notification_preferences_set_updated_at
before update on public.notification_preferences
for each row execute function private.set_updated_at();

-- ===========================================================================
-- notifications: the queue and the history
-- ===========================================================================
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  couple_id uuid not null references public.couples (id) on delete cascade,
  kind public.notification_kind_t not null,
  title text not null check (char_length(title) between 1 and 120),
  body text not null default '' check (char_length(body) <= 240),
  route text not null check (route ~ '^/[A-Za-z0-9/_?=&.-]{0,200}$'),
  source_id uuid not null,
  scheduled_for timestamptz not null default now(),
  status text not null default 'pending'
    check (status in ('pending', 'sending', 'sent', 'skipped', 'failed')),
  attempts integer not null default 0,
  last_error text check (char_length(last_error) <= 300),
  sent_at timestamptz,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, kind, source_id, scheduled_for)
);

create index notifications_due_idx on public.notifications (status, scheduled_for);
create index notifications_user_idx on public.notifications (user_id, scheduled_for desc);
create index notifications_couple_idx on public.notifications (couple_id);
create index notifications_source_idx on public.notifications (source_id);

-- Adds one notification; repeats are ignored.
create function private.notify(
  p_user uuid, p_couple uuid, p_kind public.notification_kind_t,
  p_title text, p_body text, p_route text, p_source uuid,
  p_at timestamptz default now()
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, couple_id, kind, title, body, route, source_id, scheduled_for)
  select p_user, p_couple, p_kind, left(p_title, 120), left(coalesce(p_body, ''), 240), p_route, p_source, p_at
  where p_user is not null
  on conflict (user_id, kind, source_id, scheduled_for) do nothing;
$$;

create function private.display_name(p_user uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(nullif(btrim(display_name), ''), 'Your partner') from public.profiles where id = p_user;
$$;

-- ---------------------------------------------------------------- letters
create function private.notify_letter()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_from text := private.display_name(new.sender_id);
begin
  if new.kind = 'scheduled' then
    perform private.notify(new.recipient_id, new.couple_id, 'letter', v_from || ' sealed a letter for you',
      'It opens ' || to_char(new.unlock_at at time zone 'UTC', 'DD Mon') || '.', '/letters/' || new.id, new.id);
    perform private.notify(new.recipient_id, new.couple_id, 'letter_unlocked', 'A letter just unlocked',
      'From ' || v_from || ': ' || new.title, '/letters/' || new.id, new.id, new.unlock_at);
  elsif new.kind = 'open_when' then
    perform private.notify(new.recipient_id, new.couple_id, 'letter', v_from || ' left you an open-when letter',
      new.title, '/letters/' || new.id, new.id);
  else
    perform private.notify(new.recipient_id, new.couple_id, 'letter', v_from || ' wrote you a letter',
      new.title, '/letters/' || new.id, new.id);
  end if;
  return new;
end;
$$;

create trigger letters_notify
after insert on public.letters
for each row execute function private.notify_letter();

-- A letter taken back takes its unsent notifications with it; a moved unlock
-- time moves the unlock notification.
create function private.unnotify_letter()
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
  if new.unlock_at is distinct from old.unlock_at and new.kind = 'scheduled' then
    delete from public.notifications
    where source_id = new.id and kind = 'letter_unlocked' and status = 'pending';
    perform private.notify(new.recipient_id, new.couple_id, 'letter_unlocked', 'A letter just unlocked',
      'From ' || private.display_name(new.sender_id) || ': ' || new.title, '/letters/' || new.id, new.id,
      new.unlock_at);
  end if;
  return new;
end;
$$;

create trigger letters_unnotify
after update of unlock_at or delete on public.letters
for each row execute function private.unnotify_letter();

-- ---------------------------------------------------------------- invitations
create function private.notify_invite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  e record;
begin
  select id, couple_id, title, created_by into e from public.calendar_events where id = new.event_id;
  perform private.notify(new.user_id, e.couple_id, 'event_invite',
    private.display_name(e.created_by) || ' invited you', e.title, '/plan/event/' || e.id, e.id);
  return new;
end;
$$;

create trigger event_participants_notify
after insert on public.event_participants
for each row execute function private.notify_invite();

-- ---------------------------------------------------------------- memories
create function private.notify_memory()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.visibility = 'shared' then
    perform private.notify(m.user_id, new.couple_id, 'memory',
      private.display_name(new.created_by) || ' added a memory',
      coalesce(nullif(btrim(new.title), ''), 'Take a look'), '/memory/' || new.id, new.id)
    from public.couple_members m
    where m.couple_id = new.couple_id and m.user_id is distinct from new.created_by;
  end if;
  return new;
end;
$$;

create trigger memories_notify
after insert on public.memories
for each row execute function private.notify_memory();

-- ---------------------------------------------------------------- list items
-- Someone gave you something to do.
create function private.notify_list_item()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.owner_id is not null
     and new.owner_id is distinct from (select auth.uid())
     and (tg_op = 'INSERT' or new.owner_id is distinct from old.owner_id)
     and new.completed_at is null then
    perform private.notify(new.owner_id, new.couple_id, 'list_item',
      private.display_name((select auth.uid())) || ' added something for you', new.title,
      '/plan/list/' || new.list_id, new.id, date_trunc('second', now()));
  end if;
  return new;
end;
$$;

create trigger list_items_notify
after insert or update of owner_id on public.list_items
for each row execute function private.notify_list_item();

-- ---------------------------------------------------------------- gratitude
create function private.notify_gratitude()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_count integer;
begin
  select id, couple_id, title, reveal_mode into r from public.gratitude_rounds where id = new.round_id;
  select count(*) into v_count from public.gratitude_entries where round_id = new.round_id;
  if r.reveal_mode = 'both_submitted' and v_count >= 2 then
    perform private.notify(m.user_id, r.couple_id, 'gratitude', 'Your gratitude exchange is open',
      r.title, '/letters/gratitude/' || r.id, r.id)
    from public.couple_members m where m.couple_id = r.couple_id;
  elsif v_count = 1 then
    perform private.notify(m.user_id, r.couple_id, 'gratitude',
      private.display_name(new.author_id) || ' wrote in your gratitude exchange', 'Your turn: ' || r.title,
      '/letters/gratitude/' || r.id, r.id, date_trunc('second', now()))
    from public.couple_members m where m.couple_id = r.couple_id and m.user_id <> new.author_id;
  end if;
  return new;
end;
$$;

create trigger gratitude_entries_notify
after insert on public.gratitude_entries
for each row execute function private.notify_gratitude();

-- ===========================================================================
-- Scheduled: event reminders and countdown days (run every few minutes)
-- ===========================================================================
-- Repeats are stepped in the event's own time zone, so a 7 pm weekly date
-- stays at 7 pm across daylight-saving changes. (A monthly event on the 31st
-- falls back to the month's last day here, where the calendar skips it.)
create function private.schedule_notifications()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_added integer := 0;
  v_rows integer;
begin
  with occurrences as (
    select e.id as event_id, e.couple_id, e.title, r.user_id, r.minutes_before,
           (o.local_start at time zone e.timezone) as starts_at
    from public.event_reminders r
    join public.calendar_events e on e.id = r.event_id
    cross join lateral (
      select gs as local_start
      from generate_series(
        e.starts_at at time zone e.timezone,
        least(coalesce((e.repeat_until + 1)::timestamp, 'infinity'),
              (now() + interval '2 days') at time zone e.timezone),
        case e.repeat
          when 'daily' then interval '1 day'
          when 'weekly' then interval '1 week'
          when 'monthly' then interval '1 month'
          when 'yearly' then interval '1 year'
          else interval '1000 years'
        end
      ) gs
    ) o
    where e.starts_at <= now() + interval '2 days'
  )
  insert into public.notifications (user_id, couple_id, kind, title, body, route, source_id, scheduled_for)
  select user_id, couple_id, 'event_reminder', left(title, 120),
         case when minutes_before = 0 then 'Starting now'
              when minutes_before < 60 then 'In ' || minutes_before || ' minutes'
              when minutes_before < 1440 then 'In ' || (minutes_before / 60) || ' hour' || case when minutes_before >= 120 then 's' else '' end
              else 'In ' || (minutes_before / 1440) || ' day' || case when minutes_before >= 2880 then 's' else '' end
         end,
         '/plan/event/' || event_id, event_id, starts_at - make_interval(mins => minutes_before)
  from occurrences
  where starts_at - make_interval(mins => minutes_before) between now() - interval '10 minutes' and now() + interval '1 day'
  on conflict (user_id, kind, source_id, scheduled_for) do nothing;
  get diagnostics v_rows = row_count;
  v_added := v_added + v_rows;

  -- Countdown days: 9 am in each partner's own time zone.
  with due as (
    select c.id, c.couple_id, c.title, m.user_id, p.timezone,
           case
             when not c.repeats_yearly then c.target_on
             else (
               select d from (
                 select make_date(y, extract(month from c.target_on)::int,
                                  least(extract(day from c.target_on)::int,
                                        extract(day from (make_date(y, extract(month from c.target_on)::int, 1)
                                                          + interval '1 month - 1 day'))::int)) as d
                 from generate_series(extract(year from now())::int - 1, extract(year from now())::int + 1) y
               ) ds where d >= (now() at time zone p.timezone)::date order by d limit 1
             )
           end as day
    from public.countdowns c
    join public.couple_members m on m.couple_id = c.couple_id
    join public.profiles p on p.id = m.user_id
  )
  insert into public.notifications (user_id, couple_id, kind, title, body, route, source_id, scheduled_for)
  select user_id, couple_id, 'countdown', left(title, 120), 'It’s today!', '/plans?view=countdowns', id,
         (day + time '09:00') at time zone timezone
  from due
  where day is not null
    and (day + time '09:00') at time zone timezone between now() - interval '10 minutes' and now() + interval '1 day'
  on conflict (user_id, kind, source_id, scheduled_for) do nothing;
  get diagnostics v_rows = row_count;
  return v_added + v_rows;
end;
$$;

-- A reminder or event removed before it fires takes its pending rows with it.
create function private.unnotify_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.notifications
  where source_id = old.event_id and user_id = old.user_id
    and status = 'pending' and kind = 'event_reminder';
  return old;
end;
$$;

create function private.unnotify_event_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.notifications
  where source_id = old.id and status = 'pending' and kind = 'event_reminder';
  return new;
end;
$$;

create trigger event_reminders_unnotify
after delete on public.event_reminders
for each row execute function private.unnotify_event();

create trigger calendar_events_unnotify
after update of starts_at, timezone, repeat, repeat_until or delete on public.calendar_events
for each row execute function private.unnotify_event_change();

create function private.unnotify_countdown()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.notifications where source_id = old.id and status = 'pending' and kind = 'countdown';
  return coalesce(new, old);
end;
$$;

create trigger countdowns_unnotify
after update of target_on, repeats_yearly or delete on public.countdowns
for each row execute function private.unnotify_countdown();

-- ===========================================================================
-- For the sender (service role only)
-- ===========================================================================
-- Claims due notifications so two runs never send the same one. Rows stuck
-- in 'sending' for 10 minutes are retried, up to 5 attempts.
create function public.claim_notifications(p_limit integer default 100)
returns setof public.notifications
language sql
security definer
set search_path = ''
as $$
  update public.notifications n
  set status = 'sending', attempts = n.attempts + 1
  where n.id in (
    select id from public.notifications
    where scheduled_for <= now()
      and attempts < 5
      and (status = 'pending'
           or (status = 'sending' and scheduled_for < now() - interval '10 minutes'))
    order by scheduled_for
    limit least(greatest(p_limit, 1), 500)
    for update skip locked
  )
  returning n.*;
$$;

revoke all on function public.claim_notifications(integer) from public, anon, authenticated;
grant execute on function public.claim_notifications(integer) to service_role;
revoke all on function private.schedule_notifications() from public, anon, authenticated;

-- ===========================================================================
-- Row level security
-- ===========================================================================
alter table public.push_subscriptions enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.notifications enable row level security;

grant select, insert, delete on public.push_subscriptions to authenticated;
grant update (label, last_used_at) on public.push_subscriptions to authenticated;
create policy "push_subscriptions: own" on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert on public.notification_preferences to authenticated;
grant update (enabled, muted_kinds, quiet_start, quiet_end) on public.notification_preferences to authenticated;
create policy "notification_preferences: own" on public.notification_preferences for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy "notifications: own read" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()) and scheduled_for <= now());
create policy "notifications: mark read" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ===========================================================================
-- Jobs
-- ===========================================================================
-- The sender is called with a shared secret kept in Vault. Until both secrets
-- exist (see docs/RELEASE.md), the job does nothing.
create function private.run_notification_sender()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  perform private.schedule_notifications();
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'notifications_function_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'notifications_cron_secret';
  if v_url is null or v_secret is null then
    return;
  end if;
  if not exists (select 1 from public.notifications where status = 'pending' and scheduled_for <= now()) then
    return;
  end if;
  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
end;
$$;

revoke all on function private.run_notification_sender() from public, anon, authenticated;

select cron.schedule('send-notifications', '* * * * *', 'select private.run_notification_sender()');
-- Old history doesn't need to live forever.
select cron.schedule('prune-notifications', '17 3 * * *',
  $$delete from public.notifications where created_at < now() - interval '180 days'$$);
