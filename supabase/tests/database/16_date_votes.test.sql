-- Date deck: private answers, shared matches.
begin;
create extension if not exists pgtap with schema extensions;

select plan(11);

insert into auth.users (id, email, aud, role) values
  ('a7a7a7a7-0000-4000-8000-00000000000a', 'dv-a@test.local', 'authenticated', 'authenticated'),
  ('b7b7b7b7-0000-4000-8000-00000000000b', 'dv-b@test.local', 'authenticated', 'authenticated'),
  ('c7c7c7c7-0000-4000-8000-00000000000c', 'dv-c@test.local', 'authenticated', 'authenticated');

create temp table t (k text primary key, v text);
grant all on t to authenticated;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a7a7a7a7-0000-4000-8000-00000000000a","role":"authenticated"}';
insert into t values ('couple', public.create_workspace('Us', 'UTC')::text);
insert into t select 'token', token from public.create_invitation();
set local request.jwt.claims to '{"sub":"b7b7b7b7-0000-4000-8000-00000000000b","role":"authenticated"}';
select public.accept_invitation((select v from t where k = 'token'));
set local request.jwt.claims to '{"sub":"c7c7c7c7-0000-4000-8000-00000000000c","role":"authenticated"}';
insert into t values ('other', public.create_workspace('Them', 'UTC')::text);

-- ---------------------------------------------------------------- A votes
set local request.jwt.claims to '{"sub":"a7a7a7a7-0000-4000-8000-00000000000a","role":"authenticated"}';
select lives_ok(
  $$ insert into public.date_votes (couple_id, idea_id, yes) values
     ((select v::uuid from t where k = 'couple'), 'blanket-fort', true),
     ((select v::uuid from t where k = 'couple'), 'mini-golf', false),
     ((select v::uuid from t where k = 'couple'), 'sunrise', true) $$,
  'you can answer date ideas');
select throws_ok(
  $$ insert into public.date_votes (couple_id, idea_id, yes)
     values ((select v::uuid from t where k = 'couple'), 'Not An Id!', true) $$,
  '23514', null, 'idea ids are plain slugs');
select throws_ok(
  $$ insert into public.date_votes (couple_id, user_id, idea_id, yes)
     values ((select v::uuid from t where k = 'couple'), 'b7b7b7b7-0000-4000-8000-00000000000b', 'kayak', true) $$,
  '42501', null, 'you can''t answer for your partner');
select is((select count(*)::int from public.date_matches()), 0, 'no matches on your own');

-- ---------------------------------------------------------------- B votes
set local request.jwt.claims to '{"sub":"b7b7b7b7-0000-4000-8000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.date_votes), 0, 'your partner''s answers are private');
insert into public.date_votes (couple_id, idea_id, yes) values
  ((select v::uuid from t where k = 'couple'), 'blanket-fort', true),
  ((select v::uuid from t where k = 'couple'), 'mini-golf', true),
  ((select v::uuid from t where k = 'couple'), 'sunrise', false);
select is((select array_agg(idea_id) from public.date_matches()), array['blanket-fort'],
  'a match is when you both said yes');
select is((select count(*)::int from public.notifications where kind = 'date_match'), 1,
  'and you hear about it');

update public.date_votes set yes = true where idea_id = 'sunrise';
select is((select count(*)::int from public.date_matches()), 2, 'changing your mind can make a match');
update public.date_votes set yes = false where idea_id = 'sunrise';
update public.date_votes set yes = true where idea_id = 'sunrise';
select is((select count(*)::int from public.notifications where kind = 'date_match'), 2,
  'but flipping back and forth doesn''t notify again');

-- ---------------------------------------------------------------- A sees the matches
set local request.jwt.claims to '{"sub":"a7a7a7a7-0000-4000-8000-00000000000a","role":"authenticated"}';
select is((select count(*)::int from public.date_matches()), 2, 'matches show for both of you');

-- ---------------------------------------------------------------- the outsider
set local request.jwt.claims to '{"sub":"c7c7c7c7-0000-4000-8000-00000000000c","role":"authenticated"}';
select throws_ok(
  $$ insert into public.date_votes (couple_id, idea_id, yes)
     values ((select v::uuid from t where k = 'couple'), 'kayak', true) $$,
  '42501', null, 'outsiders can''t vote in your deck');

select * from finish();
rollback;
