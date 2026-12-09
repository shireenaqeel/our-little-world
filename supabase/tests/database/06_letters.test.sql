-- Letters, the gratitude exchange and the jar.
-- A and B pair up; C is an outsider.
begin;
create extension if not exists pgtap with schema extensions;

select plan(36);

insert into auth.users (id, email, aud, role) values
  ('a4a4a4a4-a4a4-4a4a-8a4a-a4a4a4a4a4a4', 'a4@test.local', 'authenticated', 'authenticated'),
  ('b4b4b4b4-b4b4-4b4b-8b4b-b4b4b4b4b4b4', 'b4@test.local', 'authenticated', 'authenticated'),
  ('c4c4c4c4-c4c4-4c4c-8c4c-c4c4c4c4c4c4', 'c4@test.local', 'authenticated', 'authenticated');

create temp table t (k text primary key, v text);
grant all on t to authenticated;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a4a4a4a4-a4a4-4a4a-8a4a-a4a4a4a4a4a4","role":"authenticated"}';
insert into t values ('couple', public.create_workspace('Us', 'UTC')::text);
insert into t select 'token', token from public.create_invitation();
set local request.jwt.claims to '{"sub":"b4b4b4b4-b4b4-4b4b-8b4b-b4b4b4b4b4b4","role":"authenticated"}';
select public.accept_invitation((select v from t where k = 'token'));
set local request.jwt.claims to '{"sub":"c4c4c4c4-c4c4-4c4c-8c4c-c4c4c4c4c4c4","role":"authenticated"}';
select public.create_workspace('Them', 'UTC');

-- ---------------------------------------------------------------- A writes
set local request.jwt.claims to '{"sub":"a4a4a4a4-a4a4-4a4a-8a4a-a4a4a4a4a4a4","role":"authenticated"}';
with x as (
  insert into public.letters (couple_id, recipient_id, kind, title, unlock_at)
  values ((select v::uuid from t where k = 'couple'), 'b4b4b4b4-b4b4-4b4b-8b4b-b4b4b4b4b4b4',
          'scheduled', 'For our anniversary', now() + interval '1 day')
  returning id
)
insert into t select 'scheduled', id::text from x;
insert into public.letter_contents (letter_id, body)
values ((select v::uuid from t where k = 'scheduled'), 'Happy anniversary, you.');

with x as (
  insert into public.letters (couple_id, recipient_id, kind, open_when, title)
  values ((select v::uuid from t where k = 'couple'), 'b4b4b4b4-b4b4-4b4b-8b4b-b4b4b4b4b4b4',
          'open_when', 'sad', 'Open when you''re sad')
  returning id
)
insert into t select 'open_when', id::text from x;
insert into public.letter_contents (letter_id, body)
values ((select v::uuid from t where k = 'open_when'), 'It''s going to be okay.');

select throws_ok(
  $$ insert into public.letters (couple_id, recipient_id, title)
     values ((select v::uuid from t where k = 'couple'), 'c4c4c4c4-c4c4-4c4c-8c4c-c4c4c4c4c4c4', 'Hi') $$,
  '23514', null, 'letters can only go to your partner'
);
select throws_ok(
  $$ insert into public.letters (couple_id, recipient_id, title)
     values ((select v::uuid from t where k = 'couple'), 'a4a4a4a4-a4a4-4a4a-8a4a-a4a4a4a4a4a4', 'Me') $$,
  '23514', null, 'you cannot send a letter to yourself'
);
select throws_ok(
  $$ insert into public.letters (couple_id, recipient_id, kind, title, unlock_at)
     values ((select v::uuid from t where k = 'couple'), 'b4b4b4b4-b4b4-4b4b-8b4b-b4b4b4b4b4b4',
             'scheduled', 'Late', now() - interval '1 hour') $$,
  '23514', null, 'a scheduled letter must unlock in the future'
);
select throws_ok(
  $$ insert into public.letters (couple_id, recipient_id, kind, title)
     values ((select v::uuid from t where k = 'couple'), 'b4b4b4b4-b4b4-4b4b-8b4b-b4b4b4b4b4b4',
             'open_when', 'No category') $$,
  '23514', null, 'an open-when letter needs its occasion'
);
select is((select body from public.letter_contents where letter_id = (select v::uuid from t where k = 'scheduled')),
          'Happy anniversary, you.', 'the sender can always read their letter');

-- ---------------------------------------------------------------- B before unlock
set local request.jwt.claims to '{"sub":"b4b4b4b4-b4b4-4b4b-8b4b-b4b4b4b4b4b4","role":"authenticated"}';
select is((select count(*)::int from public.letters), 2, 'the recipient sees both envelopes');
select is((select count(*)::int from public.letter_contents where letter_id = (select v::uuid from t where k = 'scheduled')),
          0, 'the recipient cannot read a scheduled letter early');
select throws_ok(
  $$ select public.mark_letter_opened((select v::uuid from t where k = 'scheduled')) $$,
  '42501', null, 'the recipient cannot open it early'
);
update public.letters set unlock_at = now() - interval '1 minute' where id = (select v::uuid from t where k = 'scheduled');
select is((select count(*)::int from public.letter_contents where letter_id = (select v::uuid from t where k = 'scheduled')),
          0, 'the recipient cannot move the unlock time');
update public.letter_contents set body = 'Edited' where letter_id = (select v::uuid from t where k = 'open_when');
select throws_ok(
  $$ insert into public.letter_contents (letter_id, body) values ((select v::uuid from t where k = 'scheduled'), 'x') $$,
  '42501', null, 'the recipient cannot write into the letter'
);
select is((select body from public.letter_contents where letter_id = (select v::uuid from t where k = 'open_when')),
          'It''s going to be okay.', 'open-when letters can be read whenever, and the recipient cannot edit them');
select isnt(public.mark_letter_opened((select v::uuid from t where k = 'open_when')), null,
            'the recipient opens an open-when letter');
select is((select opened_at is not null from public.letters where id = (select v::uuid from t where k = 'open_when')),
          true, 'it is marked opened');
select lives_ok($$ select public.mark_letter_opened((select v::uuid from t where k = 'open_when')) $$,
                'opening it again is fine');

-- ---------------------------------------------------------------- time passes
reset role;
update public.letters set unlock_at = now() - interval '1 minute' where id = (select v::uuid from t where k = 'scheduled');
set local role authenticated;
set local request.jwt.claims to '{"sub":"b4b4b4b4-b4b4-4b4b-8b4b-b4b4b4b4b4b4","role":"authenticated"}';
select is((select body from public.letter_contents where letter_id = (select v::uuid from t where k = 'scheduled')),
          'Happy anniversary, you.', 'after the unlock time the recipient can read it');

set local request.jwt.claims to '{"sub":"a4a4a4a4-a4a4-4a4a-8a4a-a4a4a4a4a4a4","role":"authenticated"}';
select throws_ok(
  $$ update public.letters set title = 'Changed' where id = (select v::uuid from t where k = 'open_when') $$,
  '42501', null, 'an opened letter cannot be changed'
);
update public.letter_contents set body = 'Changed' where letter_id = (select v::uuid from t where k = 'open_when');
select is((select body from public.letter_contents where letter_id = (select v::uuid from t where k = 'open_when')),
          'It''s going to be okay.', 'nor its words');

set local request.jwt.claims to '{"sub":"c4c4c4c4-c4c4-4c4c-8c4c-c4c4c4c4c4c4","role":"authenticated"}';
select is((select count(*)::int from public.letters), 0, 'an outsider sees no letters');
select is((select count(*)::int from public.letter_contents), 0, 'an outsider reads nothing');
select throws_ok(
  $$ select public.mark_letter_opened((select v::uuid from t where k = 'open_when')) $$,
  '42501', null, 'an outsider cannot open a letter'
);

-- ---------------------------------------------------------------- gratitude
set local request.jwt.claims to '{"sub":"a4a4a4a4-a4a4-4a4a-8a4a-a4a4a4a4a4a4","role":"authenticated"}';
with x as (
  insert into public.gratitude_rounds (couple_id, title)
  values ((select v::uuid from t where k = 'couple'), 'Three things this week') returning id
)
insert into t select 'round', id::text from x;
insert into public.gratitude_entries (round_id, couple_id, body)
values ((select v::uuid from t where k = 'round'), (select v::uuid from t where k = 'couple'), 'Your soup.');

set local request.jwt.claims to '{"sub":"b4b4b4b4-b4b4-4b4b-8b4b-b4b4b4b4b4b4","role":"authenticated"}';
select is((select count(*)::int from public.gratitude_entries), 0, 'the partner cannot read an entry before writing their own');
select is((select entries from public.gratitude_progress((select v::uuid from t where k = 'round'))), 1,
          'but can see that one person has written');
select throws_ok(
  $$ insert into public.gratitude_entries (round_id, couple_id, body, author_id)
     values ((select v::uuid from t where k = 'round'), (select v::uuid from t where k = 'couple'), 'x',
             'a4a4a4a4-a4a4-4a4a-8a4a-a4a4a4a4a4a4') $$,
  '42501', null, 'nobody can write as their partner'
);
insert into public.gratitude_entries (round_id, couple_id, body)
values ((select v::uuid from t where k = 'round'), (select v::uuid from t where k = 'couple'), 'Your laugh.');
select is((select count(*)::int from public.gratitude_entries), 2, 'once both have written, both entries show');
select throws_ok(
  $$ update public.gratitude_entries set body = 'Changed my mind' where author_id = 'b4b4b4b4-b4b4-4b4b-8b4b-b4b4b4b4b4b4' $$,
  '42501', null, 'entries are fixed once revealed'
);

with x as (
  insert into public.gratitude_rounds (couple_id, title, reveal_mode, reveal_at)
  values ((select v::uuid from t where k = 'couple'), 'On New Year', 'scheduled', now() + interval '3 days') returning id
)
insert into t select 'later', id::text from x;
insert into public.gratitude_entries (round_id, couple_id, body)
values ((select v::uuid from t where k = 'later'), (select v::uuid from t where k = 'couple'), 'Early note');
set local request.jwt.claims to '{"sub":"a4a4a4a4-a4a4-4a4a-8a4a-a4a4a4a4a4a4","role":"authenticated"}';
insert into public.gratitude_entries (round_id, couple_id, body)
values ((select v::uuid from t where k = 'later'), (select v::uuid from t where k = 'couple'), 'Mine too');
select is((select count(*)::int from public.gratitude_entries where round_id = (select v::uuid from t where k = 'later')),
          1, 'a scheduled round stays hidden until its date, even when both have written');

set local request.jwt.claims to '{"sub":"c4c4c4c4-c4c4-4c4c-8c4c-c4c4c4c4c4c4","role":"authenticated"}';
select is((select count(*)::int from public.gratitude_rounds), 0, 'an outsider sees no gratitude rounds');

-- ---------------------------------------------------------------- jar
set local request.jwt.claims to '{"sub":"a4a4a4a4-a4a4-4a4a-8a4a-a4a4a4a4a4a4","role":"authenticated"}';
insert into public.jar_notes (couple_id, body) values
  ((select v::uuid from t where k = 'couple'), 'You make the best tea.'),
  ((select v::uuid from t where k = 'couple'), 'I like your hands.');
select is((select count(*)::int from public.jar_notes), 2, 'you see the notes you wrote');
select is(public.jar_waiting(), 0, 'your own notes are not waiting for you');
select is((select count(*)::int from public.draw_jar_note()), 0, 'you cannot draw your own notes');

set local request.jwt.claims to '{"sub":"b4b4b4b4-b4b4-4b4b-8b4b-b4b4b4b4b4b4","role":"authenticated"}';
select is((select count(*)::int from public.jar_notes), 0, 'the partner cannot peek into the jar');
select is(public.jar_waiting(), 2, 'but knows two notes are waiting');
select is((select count(*)::int from public.draw_jar_note()), 1, 'drawing gives one note');
select is((select count(*)::int from public.jar_notes), 1, 'and only that one becomes readable');
select is(public.jar_waiting(), 1, 'one note left');

reset role;
set local role anon;
select throws_ok($$ select * from public.letters $$, '42501', null, 'anonymous users cannot read letters');

select * from finish();
rollback;
