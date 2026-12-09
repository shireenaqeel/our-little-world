-- Inspiration board. A and B pair up; C is an outsider with their own workspace.
begin;
create extension if not exists pgtap with schema extensions;

select plan(22);

insert into auth.users (id, email, aud, role) values
  ('a7a7a7a7-a7a7-4a7a-8a7a-a7a7a7a7a7a7', 'a7@test.local', 'authenticated', 'authenticated'),
  ('b7b7b7b7-b7b7-4b7b-8b7b-b7b7b7b7b7b7', 'b7@test.local', 'authenticated', 'authenticated'),
  ('c7c7c7c7-c7c7-4c7c-8c7c-c7c7c7c7c7c7', 'c7@test.local', 'authenticated', 'authenticated');

create temp table t (k text primary key, v text);
grant all on t to authenticated;

set local role authenticated;
set local request.jwt.claims to '{"sub":"a7a7a7a7-a7a7-4a7a-8a7a-a7a7a7a7a7a7","role":"authenticated"}';
insert into t values ('couple', public.create_workspace('Us', 'UTC')::text);
insert into t select 'token', token from public.create_invitation();
set local request.jwt.claims to '{"sub":"b7b7b7b7-b7b7-4b7b-8b7b-b7b7b7b7b7b7","role":"authenticated"}';
select public.accept_invitation((select v from t where k = 'token'));
set local request.jwt.claims to '{"sub":"c7c7c7c7-c7c7-4c7c-8c7c-c7c7c7c7c7c7","role":"authenticated"}';
insert into t values ('other', public.create_workspace('Them', 'UTC')::text);
with x as (
  insert into public.calendar_events (couple_id, title, starts_at, ends_at, timezone)
  values ((select v::uuid from t where k = 'other'), 'Their event', now(), now() + interval '1 hour', 'UTC')
  returning id
)
insert into t select 'their_event', id::text from x;

-- Previews are written by the Edge Function (service role) only.
reset role;
insert into public.link_previews (id, couple_id, url_hash, url, provider, title)
values ('11111111-1111-4111-8111-111111111111', (select v::uuid from t where k = 'couple'),
        repeat('a', 64), 'https://example.com/a', 'web', 'Example'),
       ('22222222-2222-4222-8222-222222222222', (select v::uuid from t where k = 'other'),
        repeat('b', 64), 'https://example.com/b', 'web', 'Theirs');
set local role authenticated;

-- ---------------------------------------------------------------- A saves things
set local request.jwt.claims to '{"sub":"a7a7a7a7-a7a7-4a7a-8a7a-a7a7a7a7a7a7","role":"authenticated"}';
select throws_ok(
  $$ insert into public.link_previews (couple_id, url_hash, url)
     values ((select v::uuid from t where k = 'couple'), repeat('c', 64), 'https://x.test') $$,
  '42501', null, 'the app cannot write previews itself'
);
select is((select count(*)::int from public.link_previews), 1, 'members see only their own workspace''s previews');

with x as (
  insert into public.inspiration_collections (couple_id, title)
  values ((select v::uuid from t where k = 'couple'), 'Anniversary trip') returning id
)
insert into t select 'collection', id::text from x;
with x as (
  insert into public.inspiration_items (couple_id, collection_id, url, provider, title, tags, preview_id)
  values ((select v::uuid from t where k = 'couple'), (select v::uuid from t where k = 'collection'),
          'https://example.com/a', 'web', 'Cabin by a lake', '{cosy,lake}',
          '11111111-1111-4111-8111-111111111111')
  returning id
)
insert into t select 'idea', id::text from x;
select isnt((select v from t where k = 'idea'), null, 'a member saves an idea with a preview');

select throws_ok(
  $$ insert into public.inspiration_items (couple_id, title, preview_id)
     values ((select v::uuid from t where k = 'couple'), 'Borrowed preview',
             '22222222-2222-4222-8222-222222222222') $$,
  '23503', null, 'an idea cannot point at another workspace''s preview'
);
select throws_ok(
  $$ insert into public.inspiration_items (couple_id, title, converted_event_id)
     values ((select v::uuid from t where k = 'couple'), 'Sneaky', (select v::uuid from t where k = 'their_event')) $$,
  '23503', null, 'an idea cannot link to another workspace''s event'
);
select throws_ok(
  $$ insert into public.inspiration_items (couple_id, title, url)
     values ((select v::uuid from t where k = 'couple'), 'Bad link', 'javascript:alert(1)') $$,
  '23514', null, 'only web links are accepted'
);
select throws_ok(
  $$ insert into public.inspiration_items (couple_id, title, tags)
     values ((select v::uuid from t where k = 'couple'), 'Too many tags',
             (select array_agg('t' || g) from generate_series(1, 21) g)) $$,
  '23514', null, 'at most 20 tags'
);
select throws_ok(
  $$ insert into public.inspiration_items (couple_id, title, tags)
     values ((select v::uuid from t where k = 'couple'), 'Long tag', array[repeat('x', 31)]) $$,
  '23514', null, 'tags are short'
);
select throws_ok(
  $$ insert into public.inspiration_items (couple_id, title, photo_path)
     values ((select v::uuid from t where k = 'couple'), 'Wrong folder',
             (select v from t where k = 'other') || '/inspiration/x/y.jpg') $$,
  '23514', null, 'a photo must live in the idea''s own folder'
);

-- ---------------------------------------------------------------- B, the partner
set local request.jwt.claims to '{"sub":"b7b7b7b7-b7b7-4b7b-8b7b-b7b7b7b7b7b7","role":"authenticated"}';
select is((select title from public.inspiration_items where id = (select v::uuid from t where k = 'idea')),
          'Cabin by a lake', 'the partner sees the board');
update public.inspiration_items set status = 'planned' where id = (select v::uuid from t where k = 'idea');
select is((select status::text from public.inspiration_items where id = (select v::uuid from t where k = 'idea')),
          'planned', 'the partner can update an idea');
select throws_ok(
  $$ update public.inspiration_items set created_by = 'b7b7b7b7-b7b7-4b7b-8b7b-b7b7b7b7b7b7'
     where id = (select v::uuid from t where k = 'idea') $$,
  '42501', null, 'who saved it cannot be changed'
);
select ok(private.can_read_object('media',
            (select v from t where k = 'couple') || '/inspiration/' || (select v from t where k = 'idea') || '/p.jpg'),
          'the partner can read the idea''s photo');
select ok(private.can_write_object('media',
            (select v from t where k = 'couple') || '/inspiration/' || (select v from t where k = 'idea') || '/p.jpg'),
          'and replace it');
select ok(private.can_read_object('media',
            (select v from t where k = 'couple') || '/link_previews/11111111-1111-4111-8111-111111111111/thumb.jpg'),
          'members can read preview thumbnails');
select ok(not private.can_write_object('media',
            (select v from t where k = 'couple') || '/link_previews/11111111-1111-4111-8111-111111111111/thumb.jpg'),
          'but cannot write them');

-- ---------------------------------------------------------------- C, outsider
set local request.jwt.claims to '{"sub":"c7c7c7c7-c7c7-4c7c-8c7c-c7c7c7c7c7c7","role":"authenticated"}';
select is((select count(*)::int from public.inspiration_items), 0, 'an outsider sees no ideas');
select is((select count(*)::int from public.inspiration_collections), 0, 'or collections');
select ok(not private.can_read_object('media',
            (select v from t where k = 'couple') || '/inspiration/' || (select v from t where k = 'idea') || '/p.jpg'),
          'or their photos');
select throws_ok(
  $$ insert into public.inspiration_items (couple_id, title)
     values ((select v::uuid from t where k = 'couple'), 'Drive-by') $$,
  '42501', null, 'an outsider cannot add to the board'
);

-- ---------------------------------------------------------------- deleting a collection
set local request.jwt.claims to '{"sub":"a7a7a7a7-a7a7-4a7a-8a7a-a7a7a7a7a7a7","role":"authenticated"}';
delete from public.inspiration_collections where id = (select v::uuid from t where k = 'collection');
select is((select collection_id from public.inspiration_items where id = (select v::uuid from t where k = 'idea')),
          null, 'deleting a collection keeps its ideas');

reset role;
set local role anon;
select throws_ok($$ select * from public.inspiration_items $$, '42501', null, 'anonymous users read nothing');

select * from finish();
rollback;
