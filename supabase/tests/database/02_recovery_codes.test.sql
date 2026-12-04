-- Recovery codes: creating, using, locking out, and what other roles can see.
-- R has a password and a confirmed email; U never confirmed theirs.
begin;
create extension if not exists pgtap with schema extensions;

select plan(22);

insert into auth.users (id, email, aud, role, encrypted_password, email_confirmed_at) values
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'r@test.local', 'authenticated', 'authenticated',
   extensions.crypt('oldpassword1', extensions.gen_salt('bf')), now()),
  ('ffffffff-ffff-4fff-8fff-ffffffffffff', 'u@test.local', 'authenticated', 'authenticated',
   extensions.crypt('oldpassword1', extensions.gen_salt('bf')), null);

insert into auth.sessions (id, user_id) values
  ('12121212-1212-4212-8212-121212121212', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee');

create temp table t (k text primary key, v text);
grant all on t to anon, authenticated;

-- ---------------------------------------------------------------- outsiders
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select throws_ok(
  $$ select * from private.recovery_codes $$,
  '42501', null, 'anonymous users cannot read recovery codes'
);
select throws_ok(
  $$ select public.create_recovery_code('oldpassword1') $$,
  '42501', null, 'anonymous users cannot create a recovery code'
);

-- ---------------------------------------------------------------- R creates a code
set local role authenticated;
set local request.jwt.claims to '{"sub":"eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee","role":"authenticated"}';

select throws_ok(
  $$ select * from private.recovery_codes $$,
  '42501', null, 'signed-in users cannot read recovery codes either'
);
select is(public.recovery_code_created_at(), null, 'no code to begin with');
select is(
  public.create_recovery_code('wrongpassword1'),
  '{"error": "wrong_password"}'::jsonb,
  'creating a code needs the current password'
);
select lives_ok(
  $$ insert into t values ('code1', public.create_recovery_code('oldpassword1') ->> 'code') $$,
  'R creates a code with the right password'
);
select matches(
  (select v from t where k = 'code1'),
  '^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$',
  'the code is 12 characters without look-alikes, in groups of four'
);
select isnt(public.recovery_code_created_at(), null, 'R can see when the code was made');

-- ---------------------------------------------------------------- using it, signed out
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select is(
  public.reset_password_with_recovery_code('r@test.local', 'AAAA-AAAA-AAAA', 'newpassword1'),
  '{"error": "invalid"}'::jsonb,
  'a wrong code is refused'
);
select is(
  public.reset_password_with_recovery_code('nobody@test.local', (select v from t where k = 'code1'), 'newpassword1'),
  '{"error": "invalid"}'::jsonb,
  'an unknown email gets the same answer as a wrong code'
);
select is(
  public.reset_password_with_recovery_code('u@test.local', (select v from t where k = 'code1'), 'newpassword1'),
  '{"error": "invalid"}'::jsonb,
  'an unconfirmed account gets the same answer'
);
select is(
  public.reset_password_with_recovery_code('r@test.local', (select v from t where k = 'code1'), 'short1'),
  '{"error": "weak_password"}'::jsonb,
  'the new password must follow the password rules'
);
select lives_ok(
  $$ insert into t values ('code2', public.reset_password_with_recovery_code(
       ' R@test.local ', lower(replace((select v from t where k = 'code1'), '-', ' ')), 'newpassword1') ->> 'code') $$,
  'the right code works, ignoring case, spaces and dashes'
);
select isnt((select v from t where k = 'code2'), null, 'a fresh code is returned');
select isnt((select v from t where k = 'code2'), (select v from t where k = 'code1'), 'the fresh code is different');
select is(
  public.reset_password_with_recovery_code('r@test.local', (select v from t where k = 'code1'), 'anotherpass1'),
  '{"error": "invalid"}'::jsonb,
  'a used code no longer works'
);

-- ---------------------------------------------------------------- effects
reset role;

select is(
  (select encrypted_password = extensions.crypt('newpassword1', encrypted_password)
   from auth.users where id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'),
  true, 'the password was changed'
);
select is(
  (select count(*)::int from auth.sessions where user_id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'),
  0, 'every device was signed out'
);
select ok(
  (select position(replace((select v from t where k = 'code2'), '-', '') in code_hash) = 0
     and code_hash like '$2a$10$%'
   from private.recovery_codes where user_id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'),
  'only a bcrypt hash of the code is stored'
);

-- ---------------------------------------------------------------- lockout
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select public.reset_password_with_recovery_code('r@test.local', 'AAAA-AAAA-AAA' || n, 'newpassword2')
from generate_series(2, 6) as n;

select is(
  public.reset_password_with_recovery_code('r@test.local', (select v from t where k = 'code2'), 'newpassword2'),
  '{"error": "locked"}'::jsonb,
  'after five wrong codes even the right one is refused for a while'
);

set local role authenticated;
set local request.jwt.claims to '{"sub":"eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee","role":"authenticated"}';

select is(
  public.create_recovery_code('newpassword1'),
  '{"error": "locked"}'::jsonb,
  'the lock also stops password guessing through create_recovery_code'
);

reset role;
update private.recovery_codes set locked_until = now() - interval '1 second'
where user_id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select ok(
  public.reset_password_with_recovery_code('r@test.local', (select v from t where k = 'code2'), 'newpassword2') ? 'code',
  'once the lock expires the code works again'
);

select * from finish();
rollback;
