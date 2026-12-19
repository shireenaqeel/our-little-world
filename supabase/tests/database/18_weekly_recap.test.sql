-- Weekly recap: counts for the couple only, private things stay private.
begin;
create extension if not exists pgtap with schema extensions;

select plan(13);

insert into auth.users (id, email, aud, role) values
  ('a9a9a9a9-0000-4000-8000-00000000000a', 'wr-a@test.local', 'authenticated', 'authenticated'),
  ('b9b9b9b9-0000-4000-8000-00000000000b', 'wr-b@test.local', 'authenticated', 'authenticated'),
  ('c9c9c9c9-0000-4000-8000-00000000000c', 'wr-c@test.local', 'authenticated', 'authenticated');

create temp table t (k text primary key, v text);
grant all on t to authenticated;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a9a9a9a9-0000-4000-8000-00000000000a","role":"authenticated"}';
insert into t values ('couple', public.create_workspace('Us', 'UTC')::text);
insert into t select 'token', token from public.create_invitation();
-- Monday of this week, in UTC.
insert into t values ('week', (current_date - (extract(isodow from current_date)::int - 1))::text);
set local request.jwt.claims to '{"sub":"b9b9b9b9-0000-4000-8000-00000000000b","role":"authenticated"}';
select public.accept_invitation((select v from t where k = 'token'));

-- ---------------------------------------------------------------- a week of things
set local request.jwt.claims to '{"sub":"a9a9a9a9-0000-4000-8000-00000000000a","role":"authenticated"}';
select public.check_in('sun', 4::smallint, 'working', null);
insert into public.memories (couple_id, title) values ((select v::uuid from t where k = 'couple'), 'Picnic');
insert into public.little_notes (couple_id, recipient_id, body)
values ((select v::uuid from t where k = 'couple'), 'b9b9b9b9-0000-4000-8000-00000000000b', 'Hi');
insert into public.daily_answers (couple_id, day, question_id, answer)
values ((select v::uuid from t where k = 'couple'), current_date, 'best-day', 'Today');
insert into public.date_votes (couple_id, idea_id, yes) values ((select v::uuid from t where k = 'couple'), 'kayak', true);

set local request.jwt.claims to '{"sub":"b9b9b9b9-0000-4000-8000-00000000000b","role":"authenticated"}';
select public.check_in('rain', 2::smallint, 'studying', null);
insert into public.memories (couple_id, title, visibility)
values ((select v::uuid from t where k = 'couple'), 'Secret gift idea', 'private');
insert into public.daily_answers (couple_id, day, question_id, answer)
values ((select v::uuid from t where k = 'couple'), current_date, 'best-day', 'Also today');
insert into public.date_votes (couple_id, idea_id, yes) values ((select v::uuid from t where k = 'couple'), 'kayak', true);

select is((select count(*)::int from public.check_in_log), 2, 'check-ins are kept for the recap');

-- ---------------------------------------------------------------- A's recap
set local request.jwt.claims to '{"sub":"a9a9a9a9-0000-4000-8000-00000000000a","role":"authenticated"}';
insert into t select 'r', public.weekly_recap((select v::date from t where k = 'week'))::text;
select is(((select v from t where k = 'r')::jsonb ->> 'memories')::int, 1,
  'your partner''s private memory isn''t counted');
select is(((select v from t where k = 'r')::jsonb #>> '{notes,me}')::int, 1, 'notes you sent');
select is(((select v from t where k = 'r')::jsonb ->> 'questions')::int, 1, 'questions you both answered');
select is((select v from t where k = 'r')::jsonb -> 'matches', '["kayak"]'::jsonb, 'date matches');
select is(jsonb_array_length((select v from t where k = 'r')::jsonb #> '{moods,me}'), 7, 'a mood slot for every day');
select ok(((select v from t where k = 'r')::jsonb #> '{moods,partner}') ? 'rain', 'your partner''s week in weather');
select is((select v from t where k = 'r')::jsonb #>> '{top_activity,partner}', 'studying', 'what they did most');
select ok(((select v from t where k = 'r')::jsonb::text) !~ 'Also today|Secret gift', 'no answers or private titles leak');

-- ---------------------------------------------------------------- B sees their own private memory
set local request.jwt.claims to '{"sub":"b9b9b9b9-0000-4000-8000-00000000000b","role":"authenticated"}';
select is((public.weekly_recap((select v::date from t where k = 'week')) ->> 'memories')::int, 2,
  'your own private memory counts for you');

-- ---------------------------------------------------------------- outsider and the nudge
set local request.jwt.claims to '{"sub":"c9c9c9c9-0000-4000-8000-00000000000c","role":"authenticated"}';
select throws_ok($$ select public.weekly_recap(current_date) $$, '42501', null,
  'no recap without a couple');

reset role;
select private.send_weekly_recaps('2026-12-20 18:10:00+00');
select is((select count(*)::int from public.notifications where kind = 'weekly_recap'
           and user_id in ('a9a9a9a9-0000-4000-8000-00000000000a', 'b9b9b9b9-0000-4000-8000-00000000000b')),
  2, 'Sunday 6pm: both of you get the recap nudge');
select private.send_weekly_recaps('2026-12-20 18:40:00+00');
select is((select count(*)::int from public.notifications where kind = 'weekly_recap'
           and user_id in ('a9a9a9a9-0000-4000-8000-00000000000a', 'b9b9b9b9-0000-4000-8000-00000000000b')),
  2, 'only once');

select * from finish();
rollback;
