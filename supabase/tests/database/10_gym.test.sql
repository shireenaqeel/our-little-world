-- Gym tracker: shared between the two of you, invisible to anyone else.
begin;
create extension if not exists pgtap with schema extensions;

select plan(24);

insert into auth.users (id, email, aud, role) values
  ('a1a1a1a1-0000-4000-8000-00000000000a', 'gym-a@test.local', 'authenticated', 'authenticated'),
  ('b1b1b1b1-0000-4000-8000-00000000000b', 'gym-b@test.local', 'authenticated', 'authenticated'),
  ('c1c1c1c1-0000-4000-8000-00000000000c', 'gym-c@test.local', 'authenticated', 'authenticated');

create temp table t (k text primary key, v text);
grant all on t to authenticated;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a1a1a1a1-0000-4000-8000-00000000000a","role":"authenticated"}';
insert into t values ('couple', public.create_workspace('Us', 'UTC')::text);
insert into t select 'token', token from public.create_invitation();
set local request.jwt.claims to '{"sub":"b1b1b1b1-0000-4000-8000-00000000000b","role":"authenticated"}';
select public.accept_invitation((select v from t where k = 'token'));
-- The outsider has a workspace of their own.
set local request.jwt.claims to '{"sub":"c1c1c1c1-0000-4000-8000-00000000000c","role":"authenticated"}';
insert into t values ('other', public.create_workspace('Them', 'UTC')::text);

-- ---------------------------------------------------------------- A sets things up
set local request.jwt.claims to '{"sub":"a1a1a1a1-0000-4000-8000-00000000000a","role":"authenticated"}';
with x as (
  insert into public.gym_exercises (couple_id, name, kind, muscle_group, setting_note)
  values ((select v::uuid from t where k = 'couple'), 'Leg press', 'machine', 'legs', 'Seat 5')
  returning id
)
insert into t select 'press', id::text from x;
with x as (
  insert into public.gym_workouts (couple_id, person_id, performed_on)
  values ((select v::uuid from t where k = 'couple'), 'a1a1a1a1-0000-4000-8000-00000000000a', current_date - 7)
  returning id
)
insert into t select 'w1', id::text from x;
insert into public.gym_sets (workout_id, couple_id, exercise_id, position, weight_kg, reps)
values ((select v::uuid from t where k = 'w1'), (select v::uuid from t where k = 'couple'), (select v::uuid from t where k = 'press'), 0, 80, 10),
       ((select v::uuid from t where k = 'w1'), (select v::uuid from t where k = 'couple'), (select v::uuid from t where k = 'press'), 1, 90, 8);

select throws_ok(
  $$ insert into public.gym_exercises (couple_id, name) values ((select v::uuid from t where k = 'couple'), ' leg PRESS ') $$,
  '23505', null, 'exercise names are unique in a workspace, ignoring case and spaces'
);
select throws_ok(
  $$ insert into public.gym_sets (workout_id, couple_id, exercise_id, weight_kg, reps)
     values ((select v::uuid from t where k = 'w1'), (select v::uuid from t where k = 'couple'), (select v::uuid from t where k = 'press'), -5, 10) $$,
  '23514', null, 'negative weights are refused'
);
select throws_ok(
  $$ insert into public.gym_sets (workout_id, couple_id, exercise_id, weight_kg, reps)
     values ((select v::uuid from t where k = 'w1'), (select v::uuid from t where k = 'couple'), (select v::uuid from t where k = 'press'), 2000, 1) $$,
  '23514', null, 'impossible weights are refused'
);
select throws_ok(
  $$ insert into public.gym_workouts (couple_id, person_id)
     values ((select v::uuid from t where k = 'couple'), 'c1c1c1c1-0000-4000-8000-00000000000c') $$,
  '23514', null, 'a workout can only be for one of the two of you'
);
select throws_ok(
  $$ update public.gym_workouts set created_by = 'b1b1b1b1-0000-4000-8000-00000000000b' where id = (select v::uuid from t where k = 'w1') $$,
  '42501', null, 'who logged a workout can''t be rewritten'
);

-- ---------------------------------------------------------------- B, fully shared
set local request.jwt.claims to '{"sub":"b1b1b1b1-0000-4000-8000-00000000000b","role":"authenticated"}';
select is((select setting_note from public.gym_exercises where id = (select v::uuid from t where k = 'press')),
          'Seat 5', 'your partner sees the shared exercises');
select is((select count(*)::int from public.gym_set_history where person_id = 'a1a1a1a1-0000-4000-8000-00000000000a'),
          2, 'and your sets, through the history view');
select is((select best_weight_kg from public.gym_exercise_bests
           where exercise_id = (select v::uuid from t where k = 'press') and person_id = 'a1a1a1a1-0000-4000-8000-00000000000a'),
          90.00::numeric, 'and your best');
select lives_ok(
  $$ update public.gym_exercises set setting_note = 'Seat 6' where id = (select v::uuid from t where k = 'press') $$,
  'your partner can edit a shared exercise'
);
select lives_ok(
  $$ update public.gym_sets set reps = 9 where workout_id = (select v::uuid from t where k = 'w1') and position = 1 $$,
  'and fix a set in your workout'
);
with x as (
  insert into public.gym_workouts (couple_id, person_id)
  values ((select v::uuid from t where k = 'couple'), 'b1b1b1b1-0000-4000-8000-00000000000b')
  returning id
)
insert into t select 'w2', id::text from x;
select lives_ok(
  $$ insert into public.gym_sets (workout_id, couple_id, exercise_id, weight_kg, reps)
     values ((select v::uuid from t where k = 'w2'), (select v::uuid from t where k = 'couple'), (select v::uuid from t where k = 'press'), 60, 12) $$,
  'and log their own workout on the same machine'
);
select is((select count(*)::int from public.gym_exercise_bests where exercise_id = (select v::uuid from t where k = 'press')),
          2, 'bests are kept per person');
select lives_ok(
  $$ update public.profiles set weight_unit = 'lb' where id = 'b1b1b1b1-0000-4000-8000-00000000000b' $$,
  'you can switch your own weight unit'
);
select throws_ok(
  $$ update public.profiles set weight_unit = 'stone' where id = 'b1b1b1b1-0000-4000-8000-00000000000b' $$,
  '23514', null, 'only kg and lb'
);

-- Rep ranges for the progression coach.
select lives_ok(
  $$ update public.gym_exercises set rep_min = 8, rep_max = 12 where id = (select v::uuid from t where k = 'press') $$,
  'either partner can set an exercise''s rep range'
);
select throws_ok(
  $$ update public.gym_exercises set rep_min = 12, rep_max = 8 where id = (select v::uuid from t where k = 'press') $$,
  '23514', null, 'the bottom of the range can''t be above the top'
);
select throws_ok(
  $$ update public.gym_exercises set rep_min = null where id = (select v::uuid from t where k = 'press') $$,
  '23514', null, 'a range needs both ends (or neither)'
);
select throws_ok(
  $$ update public.gym_exercises set rep_min = 0, rep_max = 5 where id = (select v::uuid from t where k = 'press') $$,
  '23514', null, 'and at least one rep'
);

-- ---------------------------------------------------------------- the outsider
set local request.jwt.claims to '{"sub":"c1c1c1c1-0000-4000-8000-00000000000c","role":"authenticated"}';
select is((select count(*)::int from public.gym_exercises), 0, 'an outsider sees no exercises');
select is((select count(*)::int from public.gym_set_history), 0, 'no sets, even through the view');
select is((select count(*)::int from public.gym_exercise_bests), 0, 'and no bests');
select throws_ok(
  $$ insert into public.gym_workouts (couple_id, person_id)
     values ((select v::uuid from t where k = 'couple'), 'a1a1a1a1-0000-4000-8000-00000000000a') $$,
  '42501', null, 'and can''t add a workout to your workspace'
);
-- A set in their own workspace can't point at your workout.
with x as (
  insert into public.gym_exercises (couple_id, name) values ((select v::uuid from t where k = 'other'), 'Row')
  returning id
)
insert into t select 'row', id::text from x;
select throws_ok(
  $$ insert into public.gym_sets (workout_id, couple_id, exercise_id, weight_kg, reps)
     values ((select v::uuid from t where k = 'w1'), (select v::uuid from t where k = 'other'), (select v::uuid from t where k = 'row'), 10, 10) $$,
  '23503', null, 'or attach sets to it from another workspace'
);
reset role;
select is((select reps from public.gym_sets where workout_id = (select v::uuid from t where k = 'w1') and position = 1),
          9::smallint, 'nothing the outsider tried changed your log');

select * from finish();
rollback;
