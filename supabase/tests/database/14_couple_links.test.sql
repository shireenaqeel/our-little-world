-- Our places: shared by the two of you, https links only.
begin;
create extension if not exists pgtap with schema extensions;

select plan(9);

insert into auth.users (id, email, aud, role) values
  ('a5a5a5a5-0000-4000-8000-00000000000a', 'cl-a@test.local', 'authenticated', 'authenticated'),
  ('b5b5b5b5-0000-4000-8000-00000000000b', 'cl-b@test.local', 'authenticated', 'authenticated'),
  ('c5c5c5c5-0000-4000-8000-00000000000c', 'cl-c@test.local', 'authenticated', 'authenticated');

create temp table t (k text primary key, v text);
grant all on t to authenticated;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a5a5a5a5-0000-4000-8000-00000000000a","role":"authenticated"}';
insert into t values ('couple', public.create_workspace('Us', 'UTC')::text);
insert into t select 'token', token from public.create_invitation();
set local request.jwt.claims to '{"sub":"b5b5b5b5-0000-4000-8000-00000000000b","role":"authenticated"}';
select public.accept_invitation((select v from t where k = 'token'));
set local request.jwt.claims to '{"sub":"c5c5c5c5-0000-4000-8000-00000000000c","role":"authenticated"}';
select public.create_workspace('Them', 'UTC');

set local request.jwt.claims to '{"sub":"a5a5a5a5-0000-4000-8000-00000000000a","role":"authenticated"}';
select lives_ok(
  $$ insert into public.couple_links (couple_id, kind, url)
     values ((select v::uuid from t where k = 'couple'), 'call', 'https://meet.google.com/abc-defg-hij') $$,
  'you can save your call link'
);
select throws_ok(
  $$ insert into public.couple_links (couple_id, kind, url)
     values ((select v::uuid from t where k = 'couple'), 'call', 'https://zoom.us/j/1') $$,
  '23505', null, 'one call link at a time'
);
select throws_ok(
  $$ insert into public.couple_links (couple_id, kind, url)
     values ((select v::uuid from t where k = 'couple'), 'watch', 'http://example.com/room') $$,
  '23514', null, 'only https links'
);
select throws_ok(
  $$ insert into public.couple_links (couple_id, kind, url)
     values ((select v::uuid from t where k = 'couple'), 'watch', 'javascript:alert(1)') $$,
  '23514', null, 'and nothing that runs code'
);
select throws_ok(
  $$ insert into public.couple_links (couple_id, kind, url)
     values ((select v::uuid from t where k = 'couple'), 'party', 'https://example.com') $$,
  '23514', null, 'only the three kinds'
);

set local request.jwt.claims to '{"sub":"b5b5b5b5-0000-4000-8000-00000000000b","role":"authenticated"}';
select is((select url from public.couple_links where kind = 'call'), 'https://meet.google.com/abc-defg-hij',
  'your partner sees the link');
select lives_ok(
  $$ update public.couple_links set url = 'https://meet.google.com/new-link-xyz' where kind = 'call' $$,
  'and can change it'
);

set local request.jwt.claims to '{"sub":"c5c5c5c5-0000-4000-8000-00000000000c","role":"authenticated"}';
select is((select count(*)::int from public.couple_links), 0, 'an outsider sees no links');
select throws_ok(
  $$ insert into public.couple_links (couple_id, kind, url)
     values ((select v::uuid from t where k = 'couple'), 'watch', 'https://evil.example/room') $$,
  '42501', null, 'and can''t add one to your space'
);

select * from finish();
rollback;
