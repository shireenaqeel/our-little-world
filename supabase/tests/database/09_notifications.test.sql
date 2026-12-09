-- Notifications: what gets queued, who can see it, and the sender's guard rails.
begin;
create extension if not exists pgtap with schema extensions;

select plan(26);

insert into auth.users (id, email, aud, role) values
  ('a9a9a9a9-a9a9-4a9a-8a9a-a9a9a9a9a9a9', 'a9@test.local', 'authenticated', 'authenticated'),
  ('b9b9b9b9-b9b9-4b9b-8b9b-b9b9b9b9b9b9', 'b9@test.local', 'authenticated', 'authenticated'),
  ('c9c9c9c9-c9c9-4c9c-8c9c-c9c9c9c9c9c9', 'c9@test.local', 'authenticated', 'authenticated');
update public.profiles set display_name = 'Sam', timezone = 'UTC' where id = 'a9a9a9a9-a9a9-4a9a-8a9a-a9a9a9a9a9a9';
update public.profiles set display_name = 'Alex', timezone = 'UTC' where id = 'b9b9b9b9-b9b9-4b9b-8b9b-b9b9b9b9b9b9';

create temp table t (k text primary key, v text);
grant all on t to authenticated;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a9a9a9a9-a9a9-4a9a-8a9a-a9a9a9a9a9a9","role":"authenticated"}';
insert into t values ('couple', public.create_workspace('Us', 'UTC')::text);
insert into t select 'token', token from public.create_invitation();
set local request.jwt.claims to '{"sub":"b9b9b9b9-b9b9-4b9b-8b9b-b9b9b9b9b9b9","role":"authenticated"}';
select public.accept_invitation((select v from t where k = 'token'));

-- ---------------------------------------------------------------- A does things
set local request.jwt.claims to '{"sub":"a9a9a9a9-a9a9-4a9a-8a9a-a9a9a9a9a9a9","role":"authenticated"}';
with x as (
  insert into public.letters (couple_id, recipient_id, title)
  values ((select v::uuid from t where k = 'couple'), 'b9b9b9b9-b9b9-4b9b-8b9b-b9b9b9b9b9b9', 'Hello you')
  returning id
)
insert into t select 'letter', id::text from x;
with x as (
  insert into public.letters (couple_id, recipient_id, kind, title, unlock_at)
  values ((select v::uuid from t where k = 'couple'), 'b9b9b9b9-b9b9-4b9b-8b9b-b9b9b9b9b9b9',
          'scheduled', 'Later', now() + interval '3 days')
  returning id
)
insert into t select 'sealed', id::text from x;
with x as (
  insert into public.letters (couple_id, recipient_id, title)
  values ((select v::uuid from t where k = 'couple'), 'b9b9b9b9-b9b9-4b9b-8b9b-b9b9b9b9b9b9', 'Oops')
  returning id
)
insert into t select 'oops', id::text from x;
delete from public.letters where id = (select v::uuid from t where k = 'oops');

with x as (
  insert into public.calendar_events (couple_id, title, starts_at, ends_at, timezone)
  values ((select v::uuid from t where k = 'couple'), 'Pasta night',
          date_trunc('minute', now()) + interval '90 minutes', date_trunc('minute', now()) + interval '3 hours', 'UTC')
  returning id
)
insert into t select 'event', id::text from x;
insert into public.event_participants (event_id, couple_id, user_id)
values ((select v::uuid from t where k = 'event'), (select v::uuid from t where k = 'couple'), 'b9b9b9b9-b9b9-4b9b-8b9b-b9b9b9b9b9b9');
insert into public.event_reminders (event_id, user_id, minutes_before)
values ((select v::uuid from t where k = 'event'), 'a9a9a9a9-a9a9-4a9a-8a9a-a9a9a9a9a9a9', 60);

-- A weekly ritual that started three weeks ago, at the same time.
with x as (
  insert into public.calendar_events (couple_id, title, starts_at, ends_at, timezone, repeat)
  values ((select v::uuid from t where k = 'couple'), 'Call',
          date_trunc('minute', now()) + interval '90 minutes' - interval '21 days',
          date_trunc('minute', now()) + interval '2 hours' - interval '21 days', 'UTC', 'weekly')
  returning id
)
insert into t select 'weekly', id::text from x;
insert into public.event_reminders (event_id, user_id, minutes_before)
values ((select v::uuid from t where k = 'weekly'), 'a9a9a9a9-a9a9-4a9a-8a9a-a9a9a9a9a9a9', 30);

insert into public.memories (couple_id, title, happened_on, visibility)
values ((select v::uuid from t where k = 'couple'), 'Beach day', current_date, 'shared'),
       ((select v::uuid from t where k = 'couple'), 'Secret', current_date, 'private');

insert into public.list_items (list_id, couple_id, title, owner_id)
select id, couple_id, 'Buy milk', 'b9b9b9b9-b9b9-4b9b-8b9b-b9b9b9b9b9b9'
from public.shared_lists where couple_id = (select v::uuid from t where k = 'couple') and category = 'to_buy';
insert into public.list_items (list_id, couple_id, title, owner_id)
select id, couple_id, 'My own job', 'a9a9a9a9-a9a9-4a9a-8a9a-a9a9a9a9a9a9'
from public.shared_lists where couple_id = (select v::uuid from t where k = 'couple') and category = 'to_buy';

-- A countdown whose day's 9 am (UTC) is within the next day.
insert into public.countdowns (couple_id, title, kind, target_on)
values ((select v::uuid from t where k = 'couple'), 'Trip', 'next_meet',
        case when localtime < time '09:00' then current_date else current_date + 1 end);

with x as (
  insert into public.gratitude_rounds (couple_id, title) values ((select v::uuid from t where k = 'couple'), 'This week')
  returning id
)
insert into t select 'round', id::text from x;
insert into public.gratitude_entries (round_id, couple_id, body)
values ((select v::uuid from t where k = 'round'), (select v::uuid from t where k = 'couple'), 'You');

reset role;
select ok(private.schedule_notifications() >= 3, 'the scheduler queues reminders and countdown days');
select is(private.schedule_notifications(), 0, 'running it again adds nothing');
set local role authenticated;

-- ---------------------------------------------------------------- what A sees
set local request.jwt.claims to '{"sub":"a9a9a9a9-a9a9-4a9a-8a9a-a9a9a9a9a9a9","role":"authenticated"}';
select is((select count(*)::int from public.notifications where kind = 'letter'), 0, 'you aren''t notified about your own letters');
reset role;
select is((select count(*)::int from public.notifications
           where user_id = 'a9a9a9a9-a9a9-4a9a-8a9a-a9a9a9a9a9a9' and kind = 'event_reminder'
             and source_id = (select v::uuid from t where k = 'event')
             and scheduled_for = date_trunc('minute', now()) + interval '30 minutes'),
          1, 'a reminder is queued an hour before the event');
select is((select count(*)::int from public.notifications
           where user_id = 'a9a9a9a9-a9a9-4a9a-8a9a-a9a9a9a9a9a9' and kind = 'event_reminder'
             and source_id = (select v::uuid from t where k = 'weekly')
             and scheduled_for = date_trunc('minute', now()) + interval '60 minutes'),
          1, 'repeating events get a reminder for the next occurrence');
select is((select count(*)::int from public.notifications where kind = 'countdown' and couple_id = (select v::uuid from t where k = 'couple')), 2,
          'both partners hear about the countdown day');
select is((select count(*)::int from public.notifications
           where kind = 'letter_unlocked' and scheduled_for > now() + interval '2 days' and couple_id = (select v::uuid from t where k = 'couple')), 1,
          'a sealed letter queues its unlock notification for the unlock time');
select is((select count(*)::int from public.notifications where source_id = (select v::uuid from t where k = 'oops')),
          0, 'taking a letter back removes its notification');
select is((select count(*)::int from public.notifications where kind = 'list_item' and couple_id = (select v::uuid from t where k = 'couple')), 1,
          'giving your partner something to do notifies them, giving yourself something doesn''t');
select is((select count(*)::int from public.notifications where kind = 'memory' and couple_id = (select v::uuid from t where k = 'couple')), 1, 'only shared memories notify');
set local role authenticated;

-- ---------------------------------------------------------------- what B sees
set local request.jwt.claims to '{"sub":"b9b9b9b9-b9b9-4b9b-8b9b-b9b9b9b9b9b9","role":"authenticated"}';
select is((select title from public.notifications where source_id = (select v::uuid from t where k = 'letter')),
          'Sam wrote you a letter', 'the recipient is told who wrote, not what');
select is((select count(*)::int from public.notifications where kind = 'letter_unlocked'), 0,
          'a future notification stays hidden until its time');
select is((select count(*)::int from public.notifications where kind = 'event_invite'), 1, 'invitations notify');
select is((select count(*)::int from public.notifications where kind = 'gratitude'), 1,
          'your partner writing in a gratitude exchange tells you it''s your turn');
select is((select count(*)::int from public.notifications where user_id <> 'b9b9b9b9-b9b9-4b9b-8b9b-b9b9b9b9b9b9'),
          0, 'you only ever see your own notifications');
update public.notifications set read_at = now() where source_id = (select v::uuid from t where k = 'letter');
select isnt((select read_at from public.notifications where source_id = (select v::uuid from t where k = 'letter')),
            null, 'you can mark one read');
select throws_ok(
  $$ update public.notifications set title = 'Changed' where source_id = (select v::uuid from t where k = 'letter') $$,
  '42501', null, 'but not change it'
);
select throws_ok(
  $$ insert into public.notifications (user_id, couple_id, kind, title, route, source_id)
     values ('a9a9a9a9-a9a9-4a9a-8a9a-a9a9a9a9a9a9', (select v::uuid from t where k = 'couple'),
             'letter', 'Fake', '/', gen_random_uuid()) $$,
  '42501', null, 'nobody can write notifications directly'
);
select throws_ok($$ select * from public.claim_notifications(10) $$, '42501', null, 'only the sender can claim the queue');

-- The second entry opens the exchange for both.
insert into public.gratitude_entries (round_id, couple_id, body)
values ((select v::uuid from t where k = 'round'), (select v::uuid from t where k = 'couple'), 'You too');
select is((select count(*)::int from public.notifications where kind = 'gratitude' and title = 'Your gratitude exchange is open'),
          1, 'when both have written, you hear it''s open');

-- ---------------------------------------------------------------- push subscriptions
select throws_ok(
  $$ insert into public.push_subscriptions (platform, endpoint, p256dh, auth_secret)
     values ('web', 'https://10.0.0.1/push', repeat('a', 87), repeat('b', 22)) $$,
  '23514', null, 'only real push services are accepted as endpoints'
);
select throws_ok(
  $$ insert into public.push_subscriptions (platform, endpoint, p256dh, auth_secret)
     values ('web', 'https://fcm.googleapis.com.evil.test/x', repeat('a', 87), repeat('b', 22)) $$,
  '23514', null, 'look-alike hosts are refused'
);
select lives_ok(
  $$ insert into public.push_subscriptions (platform, endpoint, p256dh, auth_secret, label)
     values ('web', 'https://fcm.googleapis.com/fcm/send/abc:def', repeat('a', 87), repeat('b', 22), 'Pixel') $$,
  'a browser subscription is saved'
);
select lives_ok(
  $$ insert into public.push_subscriptions (platform, expo_token) values ('android', 'ExponentPushToken[abcdefghijklmnop]') $$,
  'a phone token is saved'
);
set local request.jwt.claims to '{"sub":"a9a9a9a9-a9a9-4a9a-8a9a-a9a9a9a9a9a9","role":"authenticated"}';
select is((select count(*)::int from public.push_subscriptions), 0, 'your partner can''t see your devices');

set local request.jwt.claims to '{"sub":"c9c9c9c9-c9c9-4c9c-8c9c-c9c9c9c9c9c9","role":"authenticated"}';
select is((select count(*)::int from public.notifications), 0, 'an outsider sees nothing');

select * from finish();
rollback;
