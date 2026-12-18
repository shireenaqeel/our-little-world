-- Gym routines: shared by the two of you, invisible to anyone else.
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

insert into auth.users (id, email, aud, role) values
  ('a2a2a2a2-0000-4000-8000-00000000000a', 'rt-a@test.local', 'authenticated', 'authenticated'),
  ('b2b2b2b2-0000-4000-8000-00000000000b', 'rt-b@test.local', 'authenticated', 'authenticated'),
  ('c2c2c2c2-0000-4000-8000-00000000000c', 'rt-c@test.local', 'authenticated', 'authenticated');

create temp table t (k text primary key, v text);
grant all on t to authenticated;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a2a2a2a2-0000-4000-8000-00000000000a","role":"authenticated"}';
insert into t values ('couple', public.create_workspace('Us', 'UTC')::text);
insert into t select 'token', token from public.create_invitation();
set local request.jwt.claims to '{"sub":"b2b2b2b2-0000-4000-8000-00000000000b","role":"authenticated"}';
select public.accept_invitation((select v from t where k = 'token'));
set local request.jwt.claims to '{"sub":"c2c2c2c2-0000-4000-8000-00000000000c","role":"authenticated"}';
insert into t values ('other', public.create_workspace('Them', 'UTC')::text);
with x as (
  insert into public.gym_exercises (couple_id, name) values ((select v::uuid from t where k = 'other'), 'Their row')
  returning id
)
insert into t select 'their_ex', id::text from x;

-- ---------------------------------------------------------------- A builds "Push day"
set local request.jwt.claims to '{"sub":"a2a2a2a2-0000-4000-8000-00000000000a","role":"authenticated"}';
with x as (
  insert into public.gym_exercises (couple_id, name) values ((select v::uuid from t where k = 'couple'), 'Bench')
  returning id
)
insert into t select 'bench', id::text from x;
with x as (
  insert into public.gym_routines (couple_id, name) values ((select v::uuid from t where k = 'couple'), 'Push day')
  returning id
)
insert into t select 'push', id::text from x;
insert into public.gym_routine_exercises (routine_id, couple_id, exercise_id, position, target_sets)
values ((select v::uuid from t where k = 'push'), (select v::uuid from t where k = 'couple'), (select v::uuid from t where k = 'bench'), 0, 4);

select throws_ok(
  $$ insert into public.gym_routine_exercises (routine_id, couple_id, exercise_id)
     values ((select v::uuid from t where k = 'push'), (select v::uuid from t where k = 'couple'), (select v::uuid from t where k = 'bench')) $$,
  '23505', null, 'an exercise is in a routine once'
);
select throws_ok(
  $$ update public.gym_routine_exercises set target_sets = 11 where routine_id = (select v::uuid from t where k = 'push') $$,
  '23514', null, 'at most 10 sets'
);
select throws_ok(
  $$ insert into public.gym_routines (couple_id, name) values ((select v::uuid from t where k = 'couple'), '   ') $$,
  '23514', null, 'a routine needs a name'
);
select throws_ok(
  $$ insert into public.gym_routines (couple_id, name, created_by)
     values ((select v::uuid from t where k = 'couple'), 'Sneaky', 'b2b2b2b2-0000-4000-8000-00000000000b') $$,
  '42501', null, 'you can''t add a routine in your partner''s name'
);
select throws_ok(
  $$ insert into public.gym_routine_exercises (routine_id, couple_id, exercise_id)
     values ((select v::uuid from t where k = 'push'), (select v::uuid from t where k = 'couple'), (select v::uuid from t where k = 'their_ex')) $$,
  '23503', null, 'a routine can''t include another workspace''s exercise'
);

-- ---------------------------------------------------------------- B, the partner
set local request.jwt.claims to '{"sub":"b2b2b2b2-0000-4000-8000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.gym_routines), 1, 'your partner sees the routine');
select is(
  (select target_sets from public.gym_routine_exercises where routine_id = (select v::uuid from t where k = 'push')),
  4::smallint, 'and its exercises'
);
select lives_ok(
  $$ update public.gym_routines set name = 'Push' where id = (select v::uuid from t where k = 'push') $$,
  'and can rename it'
);

-- ---------------------------------------------------------------- the outsider
set local request.jwt.claims to '{"sub":"c2c2c2c2-0000-4000-8000-00000000000c","role":"authenticated"}';
select is((select count(*)::int from public.gym_routines), 0, 'an outsider sees no routines');
select is((select count(*)::int from public.gym_routine_exercises), 0, 'or their exercises');
select throws_ok(
  $$ insert into public.gym_routines (couple_id, name) values ((select v::uuid from t where k = 'couple'), 'Mine now') $$,
  '42501', null, 'and can''t add one to your workspace'
);

-- ---------------------------------------------------------------- deleting an exercise
set local request.jwt.claims to '{"sub":"a2a2a2a2-0000-4000-8000-00000000000a","role":"authenticated"}';
delete from public.gym_exercises where id = (select v::uuid from t where k = 'bench');
select is(
  (select count(*)::int from public.gym_routine_exercises where routine_id = (select v::uuid from t where k = 'push')),
  0, 'deleting an exercise takes it out of routines'
);

select * from finish();
rollback;
