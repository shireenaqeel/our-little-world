-- Check-ins: stamped by the server, readable by your partner, with a gentle nudge.
begin;
create extension if not exists pgtap with schema extensions;

select plan(11);

insert into auth.users (id, email, aud, role) values
  ('a6a6a6a6-0000-4000-8000-00000000000a', 'ci-a@test.local', 'authenticated', 'authenticated'),
  ('b6b6b6b6-0000-4000-8000-00000000000b', 'ci-b@test.local', 'authenticated', 'authenticated'),
  ('c6c6c6c6-0000-4000-8000-00000000000c', 'ci-c@test.local', 'authenticated', 'authenticated');

create temp table t (k text primary key, v text);
grant all on t to authenticated;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a6a6a6a6-0000-4000-8000-00000000000a","role":"authenticated"}';
insert into t values ('couple', public.create_workspace('Us', 'UTC')::text);
insert into t select 'token', token from public.create_invitation();
set local request.jwt.claims to '{"sub":"b6b6b6b6-0000-4000-8000-00000000000b","role":"authenticated"}';
select public.accept_invitation((select v from t where k = 'token'));

-- ---------------------------------------------------------------- A checks in
set local request.jwt.claims to '{"sub":"a6a6a6a6-0000-4000-8000-00000000000a","role":"authenticated"}';
select lives_ok($$ select public.check_in('sun', 4::smallint, 'working', '  Big meeting at 3  ') $$,
  'you can check in');
select is((select status_text from public.profiles where id = 'a6a6a6a6-0000-4000-8000-00000000000a'),
  'Big meeting at 3', 'the line is trimmed');
select isnt((select status_set_at from public.profiles where id = 'a6a6a6a6-0000-4000-8000-00000000000a'),
  null, 'and stamped');
select throws_ok($$ select public.check_in('sun', 9::smallint) $$, '22023', null, 'energy is 1 to 5');
select throws_ok($$ select public.check_in('sun', 3::smallint, 'Not An Activity!') $$, '23514', null,
  'activities are plain names');
select throws_ok(
  $$ update public.profiles set mood_set_at = now() - interval '1 day'
     where id = 'a6a6a6a6-0000-4000-8000-00000000000a' $$,
  '42501', null, 'you can''t backdate a check-in');
select throws_ok(
  $$ update public.profiles set energy = 2 where id = 'a6a6a6a6-0000-4000-8000-00000000000a' $$,
  '42501', null, 'check-ins only go through check_in()');

select lives_ok($$ select public.check_in('rain', 2::smallint, null, 'Rough one') $$, 'a low day');
select public.check_in('storm', 1::smallint, null, 'Even worse');

-- ---------------------------------------------------------------- B, the partner
set local request.jwt.claims to '{"sub":"b6b6b6b6-0000-4000-8000-00000000000b","role":"authenticated"}';
select is((select status_text from public.profiles where id = 'a6a6a6a6-0000-4000-8000-00000000000a'),
  'Even worse', 'your partner sees how you''re doing');
select is((select count(*)::int from public.notifications where kind = 'check_in'), 1,
  'and gets one nudge, not one per check-in');

-- ---------------------------------------------------------------- the outsider
set local request.jwt.claims to '{"sub":"c6c6c6c6-0000-4000-8000-00000000000c","role":"authenticated"}';
select is((select count(*)::int from public.profiles where id = 'a6a6a6a6-0000-4000-8000-00000000000a'), 0,
  'an outsider sees nothing');

select * from finish();
rollback;
