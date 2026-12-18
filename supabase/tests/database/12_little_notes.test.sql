-- Little notes: only the two of you, and a note for later stays hidden until then.
begin;
create extension if not exists pgtap with schema extensions;

select plan(20);

insert into auth.users (id, email, aud, role) values
  ('a3a3a3a3-0000-4000-8000-00000000000a', 'ln-a@test.local', 'authenticated', 'authenticated'),
  ('b3b3b3b3-0000-4000-8000-00000000000b', 'ln-b@test.local', 'authenticated', 'authenticated'),
  ('c3c3c3c3-0000-4000-8000-00000000000c', 'ln-c@test.local', 'authenticated', 'authenticated');

create temp table t (k text primary key, v text);
grant all on t to authenticated;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a3a3a3a3-0000-4000-8000-00000000000a","role":"authenticated"}';
insert into t values ('couple', public.create_workspace('Us', 'UTC')::text);
insert into t select 'token', token from public.create_invitation();
set local request.jwt.claims to '{"sub":"b3b3b3b3-0000-4000-8000-00000000000b","role":"authenticated"}';
select public.accept_invitation((select v from t where k = 'token'));
set local request.jwt.claims to '{"sub":"c3c3c3c3-0000-4000-8000-00000000000c","role":"authenticated"}';
insert into t values ('other', public.create_workspace('Them', 'UTC')::text);

-- ---------------------------------------------------------------- A sends two notes
set local request.jwt.claims to '{"sub":"a3a3a3a3-0000-4000-8000-00000000000a","role":"authenticated"}';
with x as (
  insert into public.little_notes (couple_id, recipient_id, body)
  values ((select v::uuid from t where k = 'couple'), 'b3b3b3b3-0000-4000-8000-00000000000b', '  Miss you 🥺  ')
  returning id, body
)
insert into t select 'now', id::text from x;
with x as (
  insert into public.little_notes (couple_id, recipient_id, body, deliver_at)
  values ((select v::uuid from t where k = 'couple'), 'b3b3b3b3-0000-4000-8000-00000000000b', 'Surprise!',
          now() + interval '3 hours')
  returning id
)
insert into t select 'later', id::text from x;

select is((select body from public.little_notes where id = (select v::uuid from t where k = 'now')),
  'Miss you 🥺', 'spaces around a note are trimmed');
select is((select count(*)::int from public.little_notes), 2, 'the sender sees both notes, including the one for later');

select throws_ok(
  $$ insert into public.little_notes (couple_id, recipient_id, body)
     values ((select v::uuid from t where k = 'couple'), 'b3b3b3b3-0000-4000-8000-00000000000b', '   ') $$,
  '23514', null, 'a note can''t be empty'
);
select throws_ok(
  $$ insert into public.little_notes (couple_id, recipient_id, body)
     values ((select v::uuid from t where k = 'couple'), 'b3b3b3b3-0000-4000-8000-00000000000b', repeat('x', 201)) $$,
  '23514', null, 'or longer than 200 characters'
);
select throws_ok(
  $$ insert into public.little_notes (couple_id, recipient_id, body, deliver_at)
     values ((select v::uuid from t where k = 'couple'), 'b3b3b3b3-0000-4000-8000-00000000000b', 'Next week',
             now() + interval '2 days') $$,
  '22023', null, 'a note can''t be held for more than a day'
);
select throws_ok(
  $$ insert into public.little_notes (couple_id, recipient_id, body)
     values ((select v::uuid from t where k = 'couple'), 'c3c3c3c3-0000-4000-8000-00000000000c', 'Hi stranger') $$,
  '42501', null, 'notes only go to your partner'
);
select throws_ok(
  $$ insert into public.little_notes (couple_id, sender_id, recipient_id, body)
     values ((select v::uuid from t where k = 'couple'), 'b3b3b3b3-0000-4000-8000-00000000000b',
             'a3a3a3a3-0000-4000-8000-00000000000a', 'From B, honest') $$,
  '42501', null, 'and can''t be sent in your partner''s name'
);

-- ---------------------------------------------------------------- B receives
set local request.jwt.claims to '{"sub":"b3b3b3b3-0000-4000-8000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.little_notes), 1, 'the recipient sees only the note that has arrived');
select is((select count(*)::int from public.notifications where kind = 'note'), 1,
  'and only its notification; the one for later waits');
select lives_ok(
  $$ update public.little_notes set read_at = now() where id = (select v::uuid from t where k = 'now') $$,
  'the recipient can mark a note read'
);
select throws_ok(
  $$ update public.little_notes set body = 'Changed' where id = (select v::uuid from t where k = 'now') $$,
  '42501', null, 'but can''t change what it says'
);
select lives_ok(
  $$ update public.little_notes set reaction = '🥹' where id = (select v::uuid from t where k = 'now') $$,
  'and react to it'
);
select throws_ok(
  $$ update public.little_notes set reaction = 'meh' where id = (select v::uuid from t where k = 'now') $$,
  '23514', null, 'with one of the reactions on offer'
);
update public.little_notes set read_at = null where id = (select v::uuid from t where k = 'now');
select isnt((select read_at from public.little_notes where id = (select v::uuid from t where k = 'now')), null,
  'and a read note stays read');
delete from public.little_notes where id = (select v::uuid from t where k = 'later');

-- ---------------------------------------------------------------- the outsider
set local request.jwt.claims to '{"sub":"c3c3c3c3-0000-4000-8000-00000000000c","role":"authenticated"}';
select is((select count(*)::int from public.little_notes), 0, 'an outsider sees no notes');
select throws_ok(
  $$ insert into public.little_notes (couple_id, recipient_id, body)
     values ((select v::uuid from t where k = 'couple'), 'a3a3a3a3-0000-4000-8000-00000000000a', 'Hello') $$,
  '42501', null, 'and can''t drop one into your workspace'
);

-- ---------------------------------------------------------------- unsending
set local request.jwt.claims to '{"sub":"a3a3a3a3-0000-4000-8000-00000000000a","role":"authenticated"}';
select is((select count(*)::int from public.little_notes where id = (select v::uuid from t where k = 'later')), 1,
  'the recipient couldn''t delete a note before it arrived');
delete from public.little_notes where id = (select v::uuid from t where k = 'later');
select is((select count(*)::int from public.little_notes), 1, 'the sender can take a note back');
reset role;
select is((select count(*)::int from public.notifications where source_id = (select v::uuid from t where k = 'later')), 0,
  'and its waiting notification goes with it');

-- ---------------------------------------------------------------- a daily limit
insert into public.little_notes (couple_id, sender_id, recipient_id, body)
select (select v::uuid from t where k = 'couple'), 'a3a3a3a3-0000-4000-8000-00000000000a',
       'b3b3b3b3-0000-4000-8000-00000000000b', 'Note ' || g
from generate_series(1, 99) g;
select throws_ok(
  $$ insert into public.little_notes (couple_id, sender_id, recipient_id, body)
     values ((select v::uuid from t where k = 'couple'), 'a3a3a3a3-0000-4000-8000-00000000000a',
             'b3b3b3b3-0000-4000-8000-00000000000b', 'One too many') $$,
  '54000', null, 'at most 100 notes a day'
);

select * from finish();
rollback;
