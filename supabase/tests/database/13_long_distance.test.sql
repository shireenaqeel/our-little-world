-- Long-distance mode: settings shared by the two of you, nobody else.
begin;
create extension if not exists pgtap with schema extensions;

select plan(10);

insert into auth.users (id, email, aud, role) values
  ('a4a4a4a4-0000-4000-8000-00000000000a', 'ld-a@test.local', 'authenticated', 'authenticated'),
  ('b4b4b4b4-0000-4000-8000-00000000000b', 'ld-b@test.local', 'authenticated', 'authenticated'),
  ('c4c4c4c4-0000-4000-8000-00000000000c', 'ld-c@test.local', 'authenticated', 'authenticated');

create temp table t (k text primary key, v text);
grant all on t to authenticated;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a4a4a4a4-0000-4000-8000-00000000000a","role":"authenticated"}';
insert into t values ('couple', public.create_workspace('Us', 'UTC')::text);
insert into t select 'token', token from public.create_invitation();
set local request.jwt.claims to '{"sub":"b4b4b4b4-0000-4000-8000-00000000000b","role":"authenticated"}';
select public.accept_invitation((select v from t where k = 'token'));
set local request.jwt.claims to '{"sub":"c4c4c4c4-0000-4000-8000-00000000000c","role":"authenticated"}';
select public.create_workspace('Them', 'UTC');

-- ---------------------------------------------------------------- A sets a city and turns it on
set local request.jwt.claims to '{"sub":"a4a4a4a4-0000-4000-8000-00000000000a","role":"authenticated"}';
select lives_ok(
  $$ update public.profiles set city = 'London', city_lat = 51.5, city_lng = -0.1
     where id = 'a4a4a4a4-0000-4000-8000-00000000000a' $$,
  'you can set your city'
);
select throws_ok(
  $$ update public.profiles set city_lat = 95 where id = 'a4a4a4a4-0000-4000-8000-00000000000a' $$,
  '23514', null, 'with a real latitude'
);
select throws_ok(
  $$ update public.profiles set city = null, city_lat = 10, city_lng = 10
     where id = 'a4a4a4a4-0000-4000-8000-00000000000a' $$,
  '23514', null, 'and a point only comes with a city name'
);
select lives_ok(
  $$ update public.couples set distance_mode = true, next_meet_on = current_date + 12
     where id = (select v::uuid from t where k = 'couple') $$,
  'either of you can turn on long-distance mode and set when you next meet'
);

select lives_ok(
  $$ update public.couples set room_theme = 'cottage' where id = (select v::uuid from t where k = 'couple') $$,
  'either of you can change the room theme'
);
select throws_ok(
  $$ update public.couples set room_theme = '<script>' where id = (select v::uuid from t where k = 'couple') $$,
  '23514', null, 'to a theme name, nothing else'
);

-- ---------------------------------------------------------------- B sees it
set local request.jwt.claims to '{"sub":"b4b4b4b4-0000-4000-8000-00000000000b","role":"authenticated"}';
select is((select city from public.profiles where id = 'a4a4a4a4-0000-4000-8000-00000000000a'), 'London',
  'your partner sees your city');
select is((select distance_mode from public.couples where id = (select v::uuid from t where k = 'couple')), true,
  'and that the mode is on');

-- ---------------------------------------------------------------- the outsider
set local request.jwt.claims to '{"sub":"c4c4c4c4-0000-4000-8000-00000000000c","role":"authenticated"}';
select is((select count(*)::int from public.profiles where city is not null), 0,
  'an outsider can''t see where you live');
update public.couples set distance_mode = false where id = (select v::uuid from t where k = 'couple');
reset role;
select is((select distance_mode from public.couples where id = (select v::uuid from t where k = 'couple')), true,
  'or turn your mode off');

select * from finish();
rollback;
