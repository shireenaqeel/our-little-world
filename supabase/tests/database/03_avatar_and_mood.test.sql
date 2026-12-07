-- Avatar looks, pronouns and mood weather.
-- A and B pair up; C is an outsider.
begin;
create extension if not exists pgtap with schema extensions;

select plan(22);

insert into auth.users (id, email, aud, role) values
  ('a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1', 'a1@test.local', 'authenticated', 'authenticated'),
  ('b1b1b1b1-b1b1-4b1b-8b1b-b1b1b1b1b1b1', 'b1@test.local', 'authenticated', 'authenticated'),
  ('c1c1c1c1-c1c1-4c1c-8c1c-c1c1c1c1c1c1', 'c1@test.local', 'authenticated', 'authenticated');

create temp table t (k text primary key, v text);
grant all on t to authenticated;

create temp table looks (k text primary key, v jsonb);
grant all on looks to authenticated;
insert into looks values ('good', '{"skin":"#8d5a35","face":"round","hair":"curly","hairColor":"#1f1a1a",
  "eyes":"round","brows":"soft","mouth":"smile","facial":"none","glasses":"round","top":"hoodie",
  "topColor":"#ffd23f","extra":"none"}');

-- ---------------------------------------------------------------- pair A and B
set local role authenticated;
set local request.jwt.claims to '{"sub":"a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1","role":"authenticated"}';
select public.create_workspace('Us', 'UTC');
insert into t select 'token', token from public.create_invitation();

set local request.jwt.claims to '{"sub":"b1b1b1b1-b1b1-4b1b-8b1b-b1b1b1b1b1b1","role":"authenticated"}';
select public.accept_invitation((select v from t where k = 'token'));

-- ---------------------------------------------------------------- A sets a look
set local request.jwt.claims to '{"sub":"a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1","role":"authenticated"}';

select lives_ok(
  $$ update public.profiles set avatar_look = (select v from looks where k = 'good')
     where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1' $$,
  'a valid look can be saved'
);
select is(
  (select avatar_look ->> 'hair' from public.profiles where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1'),
  'curly', 'the saved look reads back'
);
select lives_ok(
  $$ update public.profiles set avatar_look = (select v || '{"hairColor":"#2fbf4a"}' from looks where k = 'good')
     where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1' $$,
  'bright green hair is allowed'
);
select lives_ok(
  $$ update public.profiles set avatar_look = (select v || '{"hairColor":"#e0262f"}' from looks where k = 'good')
     where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1' $$,
  'bright red hair is allowed'
);
select throws_ok(
  $$ update public.profiles set avatar_look = (select v || '{"hair":"<script>"}' from looks where k = 'good')
     where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1' $$,
  '23514', null, 'an unknown value is rejected'
);
select throws_ok(
  $$ update public.profiles set avatar_look = (select v || '{"skin":"#000000"}' from looks where k = 'good')
     where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1' $$,
  '23514', null, 'a colour outside the palette is rejected'
);
select throws_ok(
  $$ update public.profiles set avatar_look = (select v || '{"note":"hi"}' from looks where k = 'good')
     where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1' $$,
  '23514', null, 'an extra key is rejected'
);
select throws_ok(
  $$ update public.profiles set avatar_look = (select v - 'extra' from looks where k = 'good')
     where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1' $$,
  '23514', null, 'a missing key is rejected'
);
select throws_ok(
  $$ update public.profiles set avatar_look = (select v || '{"hair":{"x":"curly"}}' from looks where k = 'good')
     where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1' $$,
  '23514', null, 'a nested object is rejected'
);
select throws_ok(
  $$ update public.profiles set avatar_look = '["curly"]'
     where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1' $$,
  '23514', null, 'a non-object look is rejected'
);

-- ---------------------------------------------------------------- pronouns
select lives_ok(
  $$ update public.profiles set pronouns = 'they/them' where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1' $$,
  'pronouns can be saved'
);
select throws_ok(
  $$ update public.profiles set pronouns = repeat('x', 25) where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1' $$,
  '23514', null, 'pronouns longer than 24 characters are rejected'
);
select throws_ok(
  $$ update public.profiles set pronouns = ' she/her ' where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1' $$,
  '23514', null, 'untrimmed pronouns are rejected'
);

-- ---------------------------------------------------------------- mood
select lives_ok(
  $$ update public.profiles set mood = 'rainbow' where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1' $$,
  'a mood can be set'
);
select ok(
  (select mood_set_at between now() - interval '1 minute' and now() + interval '1 minute'
   from public.profiles where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1'),
  'the server stamps when the mood was set'
);
select throws_ok(
  $$ update public.profiles set mood_set_at = now() - interval '1 day'
     where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1' $$,
  '42501', null, 'the mood time cannot be set by the user'
);
select throws_ok(
  $$ update public.profiles set mood = 'furious' where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1' $$,
  '22P02', null, 'an unknown mood is rejected'
);

-- ---------------------------------------------------------------- B, the partner
set local request.jwt.claims to '{"sub":"b1b1b1b1-b1b1-4b1b-8b1b-b1b1b1b1b1b1","role":"authenticated"}';

select is(
  (select avatar_look ->> 'hair' || ' ' || mood || ' ' || pronouns from public.profiles
   where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1'),
  'curly rainbow they/them', 'the partner sees the look, mood and pronouns'
);

update public.profiles set mood = 'storm', avatar_look = null where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1';
reset role;
select is(
  (select mood::text || ' ' || (avatar_look is not null)::text from public.profiles
   where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1'),
  'rainbow true', 'the partner cannot change someone else''s mood or look'
);
set local role authenticated;

-- ---------------------------------------------------------------- C, an outsider
set local request.jwt.claims to '{"sub":"c1c1c1c1-c1c1-4c1c-8c1c-c1c1c1c1c1c1","role":"authenticated"}';

select is(
  (select count(*)::int from public.profiles where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1'),
  0, 'an outsider cannot see the look or mood'
);

-- ---------------------------------------------------------------- clearing
set local request.jwt.claims to '{"sub":"a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1","role":"authenticated"}';
update public.profiles set mood = null where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1';
select is(
  (select mood_set_at from public.profiles where id = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1'),
  null, 'clearing the mood clears its time'
);

set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select throws_ok(
  $$ select avatar_look from public.profiles $$,
  '42501', null, 'anonymous users cannot read profiles'
);

select * from finish();
rollback;
