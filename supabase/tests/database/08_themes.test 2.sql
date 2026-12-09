-- Theme Store: shared theme, personal override and favourites.
begin;
create extension if not exists pgtap with schema extensions;

select plan(10);

insert into auth.users (id, email, aud, role) values
  ('a8a8a8a8-a8a8-4a8a-8a8a-a8a8a8a8a8a8', 'a8@test.local', 'authenticated', 'authenticated'),
  ('b8b8b8b8-b8b8-4b8b-8b8b-b8b8b8b8b8b8', 'b8@test.local', 'authenticated', 'authenticated'),
  ('c8c8c8c8-c8c8-4c8c-8c8c-c8c8c8c8c8c8', 'c8@test.local', 'authenticated', 'authenticated');

create temp table t (k text primary key, v text);
grant all on t to authenticated;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a8a8a8a8-a8a8-4a8a-8a8a-a8a8a8a8a8a8","role":"authenticated"}';
insert into t values ('couple', public.create_workspace('Us', 'UTC')::text);
insert into t select 'token', token from public.create_invitation();
set local request.jwt.claims to '{"sub":"b8b8b8b8-b8b8-4b8b-8b8b-b8b8b8b8b8b8","role":"authenticated"}';
select public.accept_invitation((select v from t where k = 'token'));

select is((select count(*)::int from public.themes), 6, 'the catalogue has the six bundled themes');

-- B switches the shared theme; A sees it.
update public.workspace_theme_preferences
set theme_id = (select id from public.themes where slug = 'midnight-letters')
where couple_id = (select v::uuid from t where k = 'couple');
set local request.jwt.claims to '{"sub":"a8a8a8a8-a8a8-4a8a-8a8a-a8a8a8a8a8a8","role":"authenticated"}';
select is((select th.slug from public.workspace_theme_preferences w join public.themes th on th.id = w.theme_id
           where w.couple_id = (select v::uuid from t where k = 'couple')),
          'midnight-letters', 'a theme applied by one partner is the shared theme for both');
select is((select updated_by from public.workspace_theme_preferences
           where couple_id = (select v::uuid from t where k = 'couple')),
          'b8b8b8b8-b8b8-4b8b-8b8b-b8b8b8b8b8b8'::uuid, 'and records who changed it');

-- A keeps a theme just for themselves.
insert into public.personal_theme_preferences (override_theme_id)
values ((select id from public.themes where slug = 'greenhouse'))
on conflict (user_id) do update set override_theme_id = excluded.override_theme_id;
select is((select count(*)::int from public.personal_theme_preferences), 1, 'you can set your own theme');
insert into public.theme_favourites (theme_id) values ((select id from public.themes where slug = 'sunny-picnic'));
select is((select count(*)::int from public.theme_favourites), 1, 'and favourite one');

set local request.jwt.claims to '{"sub":"b8b8b8b8-b8b8-4b8b-8b8b-b8b8b8b8b8b8","role":"authenticated"}';
select is((select count(*)::int from public.personal_theme_preferences), 0, 'your partner cannot see your own theme');
select is((select count(*)::int from public.theme_favourites), 0, 'or your favourites');
select throws_ok(
  $$ insert into public.theme_favourites (user_id, theme_id)
     values ('a8a8a8a8-a8a8-4a8a-8a8a-a8a8a8a8a8a8', (select id from public.themes where slug = 'greenhouse')) $$,
  '42501', null, 'nobody can favourite on someone else''s behalf'
);

set local request.jwt.claims to '{"sub":"c8c8c8c8-c8c8-4c8c-8c8c-c8c8c8c8c8c8","role":"authenticated"}';
update public.workspace_theme_preferences
set theme_id = (select id from public.themes where slug = 'greenhouse')
where couple_id = (select v::uuid from t where k = 'couple');
reset role;
select is((select th.slug from public.workspace_theme_preferences w join public.themes th on th.id = w.theme_id
           where w.couple_id = (select v::uuid from t where k = 'couple')),
          'midnight-letters', 'an outsider cannot change your theme');
set local role authenticated;
select throws_ok(
  $$ insert into public.themes (slug, name) values ('sneaky', 'Sneaky') $$,
  '42501', null, 'the catalogue is read-only'
);

select * from finish();
rollback;
