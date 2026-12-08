-- Workspace, invitation, profile, theme and avatar security.
-- Users: A and B pair up; C is an outsider who later makes a workspace; D is another outsider.
begin;
create extension if not exists pgtap with schema extensions;

select plan(35);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@test.local', 'authenticated', 'authenticated'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@test.local', 'authenticated', 'authenticated'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'c@test.local', 'authenticated', 'authenticated'),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'd@test.local', 'authenticated', 'authenticated');

create temp table t (k text primary key, v text);
grant all on t to authenticated;

-- ---------------------------------------------------------------- baseline
select is(
  (select count(*)::int from public.profiles where id in (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd')),
  4, 'a profile is created for every new auth user'
);

select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity),
  0, 'every public table has RLS enabled'
);

select is(
  (select count(*)::int from information_schema.role_table_grants
   where grantee = 'anon' and table_schema = 'public'),
  0, 'anonymous role has no table grants in public'
);

-- ---------------------------------------------------------------- A creates a workspace
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","role":"authenticated"}';

select lives_ok(
  $$ insert into t values ('couple', public.create_workspace('Us', 'Europe/London')::text) $$,
  'A creates a workspace'
);
select throws_ok(
  $$ select public.create_workspace('Again', 'UTC') $$,
  '23505', 'already in a workspace', 'A cannot create a second workspace'
);
select is(
  (select count(*)::int from public.workspace_theme_preferences),
  1, 'a new workspace starts with a default theme'
);
select lives_ok(
  $$ insert into t select 'token', token from public.create_invitation() $$,
  'A creates an invitation'
);
select throws_ok(
  $$ select token_hash from public.invitations $$,
  '42501', null, 'invitation token hashes are not readable'
);
select throws_ok(
  $$ insert into public.couple_members (couple_id, user_id) values ((select v from t where k = 'couple')::uuid, 'dddddddd-dddd-4ddd-8ddd-dddddddddddd') $$,
  '42501', null, 'members cannot add people to the workspace directly'
);

-- ---------------------------------------------------------------- C (outsider) sees nothing
set local request.jwt.claims to '{"sub":"cccccccc-cccc-4ccc-8ccc-cccccccccccc","role":"authenticated"}';

select is((select count(*)::int from public.couples), 0, 'outsider sees no workspaces');
select is((select count(*)::int from public.couple_members), 0, 'outsider sees no members');
select is((select count(*)::int from public.invitations), 0, 'outsider sees no invitations');
select is((select count(*)::int from public.workspace_theme_preferences), 0, 'outsider sees no workspace theme');
select is(
  (select count(*)::int from public.profiles where id <> 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'),
  0, 'outsider sees no other profiles'
);
select is(
  public.accept_invitation('xxxxxxxxxxxxxxxxxxxxxx') ->> 'error',
  'invalid_or_expired', 'a wrong token is rejected'
);

-- ---------------------------------------------------------------- B joins
set local request.jwt.claims to '{"sub":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","role":"authenticated"}';

select is(
  public.accept_invitation((select v from t where k = 'token')) ->> 'couple_id',
  (select v from t where k = 'couple'), 'B joins with a valid token'
);
select is((select count(*)::int from public.profiles), 2, 'B sees own and partner profile only');
select lives_ok(
  $$ update public.workspace_theme_preferences set mode = 'dark' $$,
  'B can change the shared workspace theme'
);

-- ---------------------------------------------------------------- C tries again
set local request.jwt.claims to '{"sub":"cccccccc-cccc-4ccc-8ccc-cccccccccccc","role":"authenticated"}';

select is(
  public.accept_invitation((select v from t where k = 'token')) ->> 'error',
  'invalid_or_expired', 'a used token cannot be reused'
);
update public.workspace_theme_preferences set mode = 'light';

-- ---------------------------------------------------------------- full workspace
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","role":"authenticated"}';

select throws_ok(
  $$ select * from public.create_invitation() $$,
  '23514', 'workspace already has two members', 'no new invitations once the workspace is full'
);

reset role;

select is(
  (select mode::text from public.workspace_theme_preferences
   where couple_id = (select v from t where k = 'couple')::uuid),
  'dark', 'an outsider cannot change another workspace''s theme'
);
select throws_ok(
  format(
    $$ insert into public.couple_members (couple_id, user_id) values (%L, 'cccccccc-cccc-4ccc-8ccc-cccccccccccc') $$,
    (select v from t where k = 'couple')
  ),
  '23514', 'workspace already has two members', 'the database blocks a third active member'
);

-- ---------------------------------------------------------------- expired and revoked tokens
set local role authenticated;
set local request.jwt.claims to '{"sub":"cccccccc-cccc-4ccc-8ccc-cccccccccccc","role":"authenticated"}';
insert into t values ('couple2', public.create_workspace('C space', 'UTC')::text);
insert into t select 'token2', token from public.create_invitation();

reset role;
update public.invitations
set created_at = now() - interval '4 days', expires_at = now() - interval '1 day'
where couple_id = (select v from t where k = 'couple2')::uuid;

set local role authenticated;
set local request.jwt.claims to '{"sub":"dddddddd-dddd-4ddd-8ddd-dddddddddddd","role":"authenticated"}';
select is(
  public.accept_invitation((select v from t where k = 'token2')) ->> 'error',
  'invalid_or_expired', 'an expired token is rejected'
);

set local request.jwt.claims to '{"sub":"cccccccc-cccc-4ccc-8ccc-cccccccccccc","role":"authenticated"}';
insert into t select 'token3', token from public.create_invitation();
select lives_ok($$ select public.revoke_invitation() $$, 'a member can revoke the live invitation');

set local request.jwt.claims to '{"sub":"dddddddd-dddd-4ddd-8ddd-dddddddddddd","role":"authenticated"}';
select is(
  public.accept_invitation((select v from t where k = 'token3')) ->> 'error',
  'invalid_or_expired', 'a revoked token is rejected'
);

-- D has made 2 attempts; 8 more reach the limit of 10 per 15 minutes.
select is(
  (select count(*)::int from generate_series(1, 8)
   where public.accept_invitation('bad-token-bad-token-xx') ->> 'error' = 'invalid_or_expired'),
  8, 'failed attempts are counted'
);
select is(
  public.accept_invitation((select v from t where k = 'token3')) ->> 'error',
  'rate_limited', 'repeated join attempts are rate limited'
);

-- ---------------------------------------------------------------- avatars
reset role;
insert into storage.objects (bucket_id, name) values
  ('avatars', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/me.jpg');

set local role authenticated;
set local request.jwt.claims to '{"sub":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","role":"authenticated"}';
select is(
  (select count(*)::int from storage.objects where bucket_id = 'avatars'),
  1, 'a partner can see the other partner''s avatar'
);

set local request.jwt.claims to '{"sub":"cccccccc-cccc-4ccc-8ccc-cccccccccccc","role":"authenticated"}';
select is(
  (select count(*)::int from storage.objects where bucket_id = 'avatars'),
  0, 'an outsider cannot see avatars'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('avatars', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/evil.jpg') $$,
  '42501', null, 'nobody can upload into another user''s avatar folder'
);

-- ---------------------------------------------------------------- sign-up allowlist
reset role;
insert into private.allowed_signup_emails (email) values ('allowed@test.local');

select is(
  private.before_user_created('{"user":{"email":"Allowed@Test.Local"}}'::jsonb),
  '{}'::jsonb, 'an allowlisted email may sign up (case-insensitive)'
);
select is(
  private.before_user_created('{"user":{"email":"someone@else.test"}}'::jsonb) -> 'error' ->> 'http_code',
  '403', 'any other email is rejected'
);

set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","role":"authenticated"}';
select throws_ok(
  $$ select private.before_user_created('{}'::jsonb) $$,
  '42501', null, 'users cannot call the sign-up hook'
);
select throws_ok(
  $$ select * from private.allowed_signup_emails $$,
  '42501', null, 'users cannot read the allowlist'
);

set local role anon;
select throws_ok(
  $$ select * from public.profiles $$,
  '42501', null, 'anonymous requests cannot read profiles'
);

select * from finish();
rollback;
