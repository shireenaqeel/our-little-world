-- Lists, the calendar and countdowns.
-- A and B pair up; C is an outsider with a workspace of their own.
begin;
create extension if not exists pgtap with schema extensions;

select plan(31);

insert into auth.users (id, email, aud, role) values
  ('a3a3a3a3-a3a3-4a3a-8a3a-a3a3a3a3a3a3', 'a3@test.local', 'authenticated', 'authenticated'),
  ('b3b3b3b3-b3b3-4b3b-8b3b-b3b3b3b3b3b3', 'b3@test.local', 'authenticated', 'authenticated'),
  ('c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3', 'c3@test.local', 'authenticated', 'authenticated');

create temp table t (k text primary key, v text);
grant all on t to authenticated;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a3a3a3a3-a3a3-4a3a-8a3a-a3a3a3a3a3a3","role":"authenticated"}';
insert into t values ('couple', public.create_workspace('Us', 'UTC')::text);
insert into t select 'token', token from public.create_invitation();

set local request.jwt.claims to '{"sub":"b3b3b3b3-b3b3-4b3b-8b3b-b3b3b3b3b3b3","role":"authenticated"}';
select public.accept_invitation((select v from t where k = 'token'));

set local request.jwt.claims to '{"sub":"c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3","role":"authenticated"}';
insert into t values ('c_couple', public.create_workspace('Them', 'UTC')::text);

-- ---------------------------------------------------------------- lists
set local request.jwt.claims to '{"sub":"a3a3a3a3-a3a3-4a3a-8a3a-a3a3a3a3a3a3","role":"authenticated"}';
select is((select count(*)::int from public.shared_lists), 14, 'a new workspace starts with the default lists');
insert into t select 'list', id::text from public.shared_lists where category = 'bucket_list';

with x as (
  insert into public.list_items (list_id, couple_id, title)
  values ((select v::uuid from t where k = 'list'), (select v::uuid from t where k = 'couple'), 'See the northern lights')
  returning id
)
insert into t select 'item', id::text from x;

select throws_ok(
  $$ insert into public.list_items (list_id, couple_id, title, owner_id)
     values ((select v::uuid from t where k = 'list'), (select v::uuid from t where k = 'couple'),
             'Sneaky', 'c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3') $$,
  '23514', null, 'an outsider cannot be made the owner of an item'
);
select lives_ok(
  $$ update public.list_items set owner_id = 'b3b3b3b3-b3b3-4b3b-8b3b-b3b3b3b3b3b3'
     where id = (select v::uuid from t where k = 'item') $$,
  'the partner can be made the owner'
);

set local request.jwt.claims to '{"sub":"b3b3b3b3-b3b3-4b3b-8b3b-b3b3b3b3b3b3","role":"authenticated"}';
update public.list_items set completed_at = now(), completed_by = 'a3a3a3a3-a3a3-4a3a-8a3a-a3a3a3a3a3a3'
where id = (select v::uuid from t where k = 'item');
select is((select completed_by::text from public.list_items where id = (select v::uuid from t where k = 'item')),
          'b3b3b3b3-b3b3-4b3b-8b3b-b3b3b3b3b3b3', 'completed_by is whoever ticked it, not what the client says');

select throws_ok(
  $$ insert into public.list_items (list_id, couple_id, title)
     values ((select v::uuid from t where k = 'list'), (select v::uuid from t where k = 'c_couple'), 'Mixed') $$,
  '42501', null, 'an item cannot be filed under another workspace'
);

set local request.jwt.claims to '{"sub":"c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3","role":"authenticated"}';
select is((select count(*)::int from public.shared_lists
           where couple_id = (select v::uuid from t where k = 'couple')), 0, 'an outsider sees none of the lists');
select is((select count(*)::int from public.list_items), 0, 'an outsider sees no items');
update public.list_items set title = 'Hacked' where id = (select v::uuid from t where k = 'item');
select throws_ok(
  $$ insert into public.list_items (list_id, couple_id, title)
     values ((select v::uuid from t where k = 'list'), (select v::uuid from t where k = 'couple'), 'Sneaky') $$,
  '42501', null, 'an outsider cannot add items'
);

-- ---------------------------------------------------------------- events
set local request.jwt.claims to '{"sub":"a3a3a3a3-a3a3-4a3a-8a3a-a3a3a3a3a3a3","role":"authenticated"}';
select is((select title from public.list_items where id = (select v::uuid from t where k = 'item')),
          'See the northern lights', 'the outsider''s edit did nothing');

with x as (
  insert into public.calendar_events (couple_id, title, kind, starts_at, ends_at, timezone)
  values ((select v::uuid from t where k = 'couple'), 'Pasta night', 'date_night',
          now() + interval '2 days', now() + interval '2 days 3 hours', 'Asia/Kolkata')
  returning id
)
insert into t select 'event', id::text from x;
with x as (
  insert into public.calendar_events (couple_id, title, starts_at, ends_at, timezone, visibility)
  values ((select v::uuid from t where k = 'couple'), 'Plan the surprise', now() + interval '1 day',
          now() + interval '1 day 1 hour', 'UTC', 'private')
  returning id
)
insert into t select 'private_event', id::text from x;
with x as (
  insert into public.calendar_events (couple_id, title, starts_at, ends_at, timezone)
  values ((select v::uuid from t where k = 'couple'), 'Picnic', now() - interval '2 days',
          now() - interval '2 days' + interval '2 hours', 'UTC')
  returning id
)
insert into t select 'past_event', id::text from x;

select throws_ok(
  $$ insert into public.calendar_events (couple_id, title, starts_at, ends_at, timezone)
     values ((select v::uuid from t where k = 'couple'), 'Backwards', now(), now() - interval '1 hour', 'UTC') $$,
  '23514', null, 'an event cannot end before it starts'
);
select throws_ok(
  $$ insert into public.calendar_events (couple_id, title, starts_at, ends_at, timezone)
     values ((select v::uuid from t where k = 'couple'), 'Nowhere', now(), now(), 'Mars/Olympus') $$,
  '23514', null, 'the timezone must be a real one'
);

insert into public.event_participants (event_id, couple_id, user_id, rsvp, responded_at)
values ((select v::uuid from t where k = 'event'), (select v::uuid from t where k = 'couple'),
        'b3b3b3b3-b3b3-4b3b-8b3b-b3b3b3b3b3b3', 'accepted', now());
select is((select rsvp::text from public.event_participants), 'pending',
          'a new invitation always starts unanswered');
update public.event_participants set rsvp = 'accepted'
where event_id = (select v::uuid from t where k = 'event');
select is((select rsvp::text from public.event_participants), 'pending',
          'the inviter cannot answer for the partner');
select throws_ok(
  $$ insert into public.event_participants (event_id, couple_id, user_id)
     values ((select v::uuid from t where k = 'past_event'), (select v::uuid from t where k = 'couple'),
             'c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3') $$,
  '23514', null, 'only the partner can be invited'
);
select throws_ok(
  $$ insert into public.event_participants (event_id, couple_id, user_id)
     values ((select v::uuid from t where k = 'private_event'), (select v::uuid from t where k = 'couple'),
             'b3b3b3b3-b3b3-4b3b-8b3b-b3b3b3b3b3b3') $$,
  '42501', null, 'a private event cannot have invitations'
);
insert into public.event_reminders (event_id, minutes_before) values ((select v::uuid from t where k = 'event'), 60);

set local request.jwt.claims to '{"sub":"b3b3b3b3-b3b3-4b3b-8b3b-b3b3b3b3b3b3","role":"authenticated"}';
select is((select count(*)::int from public.calendar_events), 2, 'the partner sees shared events but not private ones');
select lives_ok(
  $$ update public.event_participants set rsvp = 'accepted'
     where event_id = (select v::uuid from t where k = 'event') $$,
  'the invited partner can accept'
);
select isnt((select responded_at from public.event_participants), null, 'the answer time is recorded');
select is((select count(*)::int from public.event_reminders), 0, 'reminders are personal');
select throws_ok(
  $$ update public.calendar_events set visibility = 'private' where id = (select v::uuid from t where k = 'event') $$,
  '42501', null, 'only the author can make an event private'
);
select throws_ok(
  $$ insert into public.event_reflections (event_id, couple_id, body)
     values ((select v::uuid from t where k = 'event'), (select v::uuid from t where k = 'couple'), 'Too early') $$,
  '23514', null, 'reflections wait until the event has started'
);
select lives_ok(
  $$ insert into public.event_reflections (event_id, couple_id, body)
     values ((select v::uuid from t where k = 'past_event'), (select v::uuid from t where k = 'couple'),
             'Best sandwiches ever') $$,
  'reflections are allowed after the event'
);

set local request.jwt.claims to '{"sub":"c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3","role":"authenticated"}';
select is((select count(*)::int from public.calendar_events
           where couple_id = (select v::uuid from t where k = 'couple')), 0, 'an outsider sees no events');
select is((select count(*)::int from public.event_reflections), 0, 'an outsider sees no reflections');
select is((select count(*)::int from public.event_participants), 0, 'an outsider sees no invitations');

-- ---------------------------------------------------------------- countdowns
set local request.jwt.claims to '{"sub":"a3a3a3a3-a3a3-4a3a-8a3a-a3a3a3a3a3a3","role":"authenticated"}';
insert into public.countdowns (couple_id, title, kind, target_on, is_pinned)
values ((select v::uuid from t where k = 'couple'), 'See you soon', 'next_meet', current_date + 10, true);
set local request.jwt.claims to '{"sub":"c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3","role":"authenticated"}';
select is((select count(*)::int from public.countdowns), 0, 'an outsider sees no countdowns');

-- ---------------------------------------------------------------- storage
set local request.jwt.claims to '{"sub":"b3b3b3b3-b3b3-4b3b-8b3b-b3b3b3b3b3b3","role":"authenticated"}';
select ok(
  private.can_write_object('media',
    (select v from t where k = 'couple') || '/list_items/' || (select v from t where k = 'item') || '/p.jpg'),
  'either partner can add a photo to a list item'
);
select ok(
  not private.can_read_object('media',
    (select v from t where k = 'couple') || '/events/' || (select v from t where k = 'private_event') || '/c.jpg'),
  'the partner cannot read a private event''s cover'
);
set local request.jwt.claims to '{"sub":"c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3","role":"authenticated"}';
select ok(
  not private.can_read_object('media',
    (select v from t where k = 'couple') || '/list_items/' || (select v from t where k = 'item') || '/p.jpg'),
  'an outsider cannot read a list item photo'
);

reset role;
select is((select count(*)::int from public.shared_lists
           where couple_id = (select v::uuid from t where k = 'c_couple')), 14,
          'every workspace gets its own default lists');

set local role anon;
select throws_ok($$ select * from public.calendar_events $$, '42501', null,
                 'anonymous users cannot read events');

select * from finish();
rollback;
