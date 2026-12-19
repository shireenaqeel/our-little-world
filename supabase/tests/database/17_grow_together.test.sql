-- Grow together: answers unlock only after you answer; shared goals.
begin;
create extension if not exists pgtap with schema extensions;

select plan(18);

insert into auth.users (id, email, aud, role) values
  ('a8a8a8a8-0000-4000-8000-00000000000a', 'gt-a@test.local', 'authenticated', 'authenticated'),
  ('b8b8b8b8-0000-4000-8000-00000000000b', 'gt-b@test.local', 'authenticated', 'authenticated'),
  ('c8c8c8c8-0000-4000-8000-00000000000c', 'gt-c@test.local', 'authenticated', 'authenticated');

create temp table t (k text primary key, v text);
grant all on t to authenticated;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a8a8a8a8-0000-4000-8000-00000000000a","role":"authenticated"}';
insert into t values ('couple', public.create_workspace('Us', 'UTC')::text);
insert into t select 'token', token from public.create_invitation();
insert into t values ('today', (now() at time zone 'UTC')::date::text);
set local request.jwt.claims to '{"sub":"b8b8b8b8-0000-4000-8000-00000000000b","role":"authenticated"}';
select public.accept_invitation((select v from t where k = 'token'));

-- ---------------------------------------------------------------- A answers first
set local request.jwt.claims to '{"sub":"a8a8a8a8-0000-4000-8000-00000000000a","role":"authenticated"}';
select lives_ok(
  $$ insert into public.daily_answers (couple_id, day, question_id, answer)
     values ((select v::uuid from t where k = 'couple'), (select v::date from t where k = 'today'),
             'best-day', 'The day we got lost in the rain') $$,
  'you can answer today''s question');
select throws_ok(
  $$ insert into public.daily_answers (couple_id, day, question_id, answer)
     values ((select v::uuid from t where k = 'couple'), (select v::date from t where k = 'today') - 5,
             'best-day', 'Backdated') $$,
  '22023', null, 'only today''s question');
select throws_ok(
  $$ insert into public.daily_answers (couple_id, day, question_id, answer)
     values ((select v::uuid from t where k = 'couple'), (select v::date from t where k = 'today') + 1,
             'best-day', '   ') $$,
  '23514', null, 'answers can''t be blank');
select is(public.partner_answered((select v::date from t where k = 'today')), false,
  'your partner hasn''t answered yet');

-- ---------------------------------------------------------------- B, before answering
set local request.jwt.claims to '{"sub":"b8b8b8b8-0000-4000-8000-00000000000b","role":"authenticated"}';
select is(public.partner_answered((select v::date from t where k = 'today')), true,
  'B can see that A answered');
select is((select count(*)::int from public.daily_answers), 0, 'but not what A said');
select is((select count(*)::int from public.notifications where kind = 'daily_question'), 1,
  'and gets a nudge to answer');
insert into public.daily_answers (couple_id, day, question_id, answer)
values ((select v::uuid from t where k = 'couple'), (select v::date from t where k = 'today'),
        'best-day', 'Our first trip to the sea');
select is((select count(*)::int from public.daily_answers), 2, 'answering unlocks both answers');
update public.daily_answers set answer = 'Hijacked' where user_id = 'a8a8a8a8-0000-4000-8000-00000000000a';
select is((select answer from public.daily_answers where user_id = 'a8a8a8a8-0000-4000-8000-00000000000a'),
  'The day we got lost in the rain', 'you can''t edit your partner''s answer');
select throws_ok(
  $$ update public.daily_answers set day = '2000-01-01'
     where user_id = 'b8b8b8b8-0000-4000-8000-00000000000b' $$,
  '42501', null, 'an answer can''t be moved to another day');

-- ---------------------------------------------------------------- A hears back
set local request.jwt.claims to '{"sub":"a8a8a8a8-0000-4000-8000-00000000000a","role":"authenticated"}';
select is((select title from public.notifications where kind = 'daily_question'),
  'Your partner answered too 💬', 'A hears that B answered too');

-- ---------------------------------------------------------------- goals
select lives_ok(
  $$ insert into public.growth_goals (couple_id, emoji, title, per_week)
     values ((select v::uuid from t where k = 'couple'), '📚', 'Read 10 pages', 7) $$,
  'you can add a shared goal');
insert into t select 'goal', id::text from public.growth_goals;
select lives_ok(
  $$ insert into public.growth_checks (goal_id, couple_id, day)
     values ((select v::uuid from t where k = 'goal'), (select v::uuid from t where k = 'couple'),
             (select v::date from t where k = 'today')) $$,
  'and tick it off');
select throws_ok(
  $$ insert into public.growth_checks (goal_id, couple_id, day)
     values ((select v::uuid from t where k = 'goal'), (select v::uuid from t where k = 'couple'),
             (select v::date from t where k = 'today') + 7) $$,
  '22023', null, 'but not for next week');
select throws_ok(
  $$ insert into public.growth_checks (goal_id, couple_id, user_id, day)
     values ((select v::uuid from t where k = 'goal'), (select v::uuid from t where k = 'couple'),
             'b8b8b8b8-0000-4000-8000-00000000000b', (select v::date from t where k = 'today')) $$,
  '42501', null, 'or for your partner');

set local request.jwt.claims to '{"sub":"b8b8b8b8-0000-4000-8000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.growth_checks), 1, 'your partner sees your tick');
delete from public.growth_checks;
select is((select count(*)::int from public.growth_checks), 1, 'but can''t untick it');

-- ---------------------------------------------------------------- the outsider
set local request.jwt.claims to '{"sub":"c8c8c8c8-0000-4000-8000-00000000000c","role":"authenticated"}';
select is(
  (select count(*)::int from public.daily_answers) + (select count(*)::int from public.growth_goals)
    + (select count(*)::int from public.growth_checks),
  0, 'outsiders see nothing');

select * from finish();
rollback;
