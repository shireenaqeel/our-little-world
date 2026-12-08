-- Memories, media, tags, favourites, milestones and the media bucket.
-- A and B pair up; C is an outsider with a workspace of their own.
begin;
create extension if not exists pgtap with schema extensions;

select plan(36);

insert into auth.users (id, email, aud, role) values
  ('a2a2a2a2-a2a2-4a2a-8a2a-a2a2a2a2a2a2', 'a2@test.local', 'authenticated', 'authenticated'),
  ('b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2', 'b2@test.local', 'authenticated', 'authenticated'),
  ('c2c2c2c2-c2c2-4c2c-8c2c-c2c2c2c2c2c2', 'c2@test.local', 'authenticated', 'authenticated');

create temp table t (k text primary key, v text);
grant all on t to authenticated;

-- ---------------------------------------------------------------- setup
set local role authenticated;
set local request.jwt.claims to '{"sub":"a2a2a2a2-a2a2-4a2a-8a2a-a2a2a2a2a2a2","role":"authenticated"}';
insert into t values ('couple', public.create_workspace('Us', 'UTC')::text);
insert into t select 'token', token from public.create_invitation();

set local request.jwt.claims to '{"sub":"b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2","role":"authenticated"}';
select public.accept_invitation((select v from t where k = 'token'));

set local request.jwt.claims to '{"sub":"c2c2c2c2-c2c2-4c2c-8c2c-c2c2c2c2c2c2","role":"authenticated"}';
insert into t values ('c_couple', public.create_workspace('Them', 'UTC')::text);
with x as (
  insert into public.memory_albums (couple_id, title)
  values ((select v::uuid from t where k = 'c_couple'), 'Theirs') returning id
)
insert into t select 'c_album', id::text from x;

-- A makes a shared memory (a year ago today), a private one and an album.
set local request.jwt.claims to '{"sub":"a2a2a2a2-a2a2-4a2a-8a2a-a2a2a2a2a2a2","role":"authenticated"}';
with x as (
  insert into public.memories (couple_id, title, caption, happened_on)
  values ((select v::uuid from t where k = 'couple'), 'Beach day', 'Sandy sandwiches',
          (current_date - interval '1 year')::date)
  returning id
)
insert into t select 'shared', id::text from x;
with x as (
  insert into public.memories (couple_id, title, visibility, happened_on)
  values ((select v::uuid from t where k = 'couple'), 'Secret plan', 'private',
          (current_date - interval '2 years')::date)
  returning id
)
insert into t select 'private', id::text from x;
with x as (
  insert into public.memory_albums (couple_id, title)
  values ((select v::uuid from t where k = 'couple'), 'Summer') returning id
)
insert into t select 'album', id::text from x;

-- ---------------------------------------------------------------- reading
select is((select count(*)::int from public.memories), 2, 'the author sees both of their memories');

set local request.jwt.claims to '{"sub":"b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2","role":"authenticated"}';
select is((select count(*)::int from public.memories), 1, 'the partner sees only the shared memory');
select is((select title from public.memories), 'Beach day', 'and it is the right one');
select is((select count(*)::int from public.memory_albums), 1, 'the partner sees the album');

set local request.jwt.claims to '{"sub":"c2c2c2c2-c2c2-4c2c-8c2c-c2c2c2c2c2c2","role":"authenticated"}';
select is((select count(*)::int from public.memories), 0, 'an outsider sees no memories');
select is((select count(*)::int from public.memory_albums where couple_id = (select v::uuid from t where k = 'couple')),
          0, 'an outsider sees no albums');
select throws_ok(
  $$ insert into public.memories (couple_id, title) values ((select v::uuid from t where k = 'couple'), 'Sneaky') $$,
  '42501', null, 'an outsider cannot add a memory to someone else''s space'
);

-- ---------------------------------------------------------------- editing
set local request.jwt.claims to '{"sub":"b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2","role":"authenticated"}';
select lives_ok(
  $$ update public.memories set caption = 'Sandy sandwiches and sunburn'
     where id = (select v::uuid from t where k = 'shared') $$,
  'the partner can edit a shared memory'
);
select throws_ok(
  $$ update public.memories set visibility = 'private' where id = (select v::uuid from t where k = 'shared') $$,
  '42501', null, 'only the author can make a memory private'
);
select throws_ok(
  $$ update public.memories set created_by = 'b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2'
     where id = (select v::uuid from t where k = 'shared') $$,
  '42501', null, 'nobody can take over authorship'
);
update public.memories set title = 'Hacked' where id = (select v::uuid from t where k = 'private');
delete from public.memories where id = (select v::uuid from t where k = 'shared');

set local request.jwt.claims to '{"sub":"a2a2a2a2-a2a2-4a2a-8a2a-a2a2a2a2a2a2","role":"authenticated"}';
select is((select title from public.memories where id = (select v::uuid from t where k = 'private')),
          'Secret plan', 'the partner cannot edit a private memory');
select is((select count(*)::int from public.memories where id = (select v::uuid from t where k = 'shared')),
          1, 'the partner cannot delete the author''s memory');
select throws_ok(
  $$ update public.memories set album_id = (select v::uuid from t where k = 'c_album')
     where id = (select v::uuid from t where k = 'shared') $$,
  '23503', null, 'an album from another space cannot be used'
);
select lives_ok(
  $$ update public.memories set album_id = (select v::uuid from t where k = 'album')
     where id = (select v::uuid from t where k = 'shared') $$,
  'an album from your own space can be used'
);

-- ---------------------------------------------------------------- media rows
select lives_ok(
  format($$ insert into public.memory_media (memory_id, couple_id, kind, storage_path, thumb_path)
            values (%L, %L, 'image', %L, %L) $$,
         (select v from t where k = 'shared'), (select v from t where k = 'couple'),
         (select v from t where k = 'couple') || '/memories/' || (select v from t where k = 'shared') || '/one.jpg',
         (select v from t where k = 'couple') || '/memories/' || (select v from t where k = 'shared') || '/one_t.jpg'),
  'the author attaches a photo'
);
select throws_ok(
  format($$ insert into public.memory_media (memory_id, couple_id, kind, storage_path)
            values (%L, %L, 'image', %L) $$,
         (select v from t where k = 'shared'), (select v from t where k = 'couple'),
         (select v from t where k = 'couple') || '/memories/' || (select v from t where k = 'private') || '/two.jpg'),
  '23514', null, 'a file outside the memory''s folder is refused'
);

set local request.jwt.claims to '{"sub":"b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2","role":"authenticated"}';
select is((select count(*)::int from public.memory_media), 1, 'the partner sees the shared memory''s photo');
select throws_ok(
  format($$ insert into public.memory_media (memory_id, couple_id, kind, storage_path)
            values (%L, %L, 'image', %L) $$,
         (select v from t where k = 'shared'), (select v from t where k = 'couple'),
         (select v from t where k = 'couple') || '/memories/' || (select v from t where k = 'shared') || '/b.jpg'),
  '42501', null, 'the partner cannot attach files to the author''s memory'
);

-- ---------------------------------------------------------------- storage access
select ok(
  private.can_read_object('media',
    (select v from t where k = 'couple') || '/memories/' || (select v from t where k = 'shared') || '/one.jpg'),
  'the partner can read a shared memory''s file'
);
select ok(
  not private.can_read_object('media',
    (select v from t where k = 'couple') || '/memories/' || (select v from t where k = 'private') || '/x.jpg'),
  'the partner cannot read a private memory''s file'
);
select ok(
  not private.can_write_object('media',
    (select v from t where k = 'couple') || '/memories/' || (select v from t where k = 'shared') || '/b.jpg'),
  'the partner cannot upload into the author''s memory'
);
select ok(
  not private.can_read_object('media', (select v from t where k = 'couple') || '/memories/../../etc.jpg'),
  'a malformed path is refused'
);
select ok(
  not private.can_read_object('avatars',
    (select v from t where k = 'couple') || '/memories/' || (select v from t where k = 'shared') || '/one.jpg'),
  'the helpers only answer for the media bucket'
);

set local request.jwt.claims to '{"sub":"a2a2a2a2-a2a2-4a2a-8a2a-a2a2a2a2a2a2","role":"authenticated"}';
select ok(
  private.can_write_object('media',
    (select v from t where k = 'couple') || '/memories/' || (select v from t where k = 'private') || '/x.jpg'),
  'the author can upload into their own memory'
);

set local request.jwt.claims to '{"sub":"c2c2c2c2-c2c2-4c2c-8c2c-c2c2c2c2c2c2","role":"authenticated"}';
select ok(
  not private.can_read_object('media',
    (select v from t where k = 'couple') || '/memories/' || (select v from t where k = 'shared') || '/one.jpg'),
  'an outsider cannot read the file'
);
select is((select count(*)::int from public.memory_media), 0, 'an outsider sees no media rows');

-- ---------------------------------------------------------------- favourites and tags
set local request.jwt.claims to '{"sub":"a2a2a2a2-a2a2-4a2a-8a2a-a2a2a2a2a2a2","role":"authenticated"}';
insert into public.memory_favourites (memory_id) values ((select v::uuid from t where k = 'shared'));
with x as (
  insert into public.memory_tags (couple_id, name) values ((select v::uuid from t where k = 'couple'), 'Beach')
  returning id
)
insert into t select 'tag', id::text from x;
select throws_ok(
  $$ insert into public.memory_tags (couple_id, name) values ((select v::uuid from t where k = 'couple'), 'beach') $$,
  '23505', null, 'tag names are unique regardless of case'
);

set local request.jwt.claims to '{"sub":"b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2","role":"authenticated"}';
select is((select count(*)::int from public.memory_favourites), 0, 'favourites are personal');
select throws_ok(
  $$ insert into public.memory_favourites (memory_id) values ((select v::uuid from t where k = 'private')) $$,
  '42501', null, 'you cannot favourite a memory you cannot see'
);
select lives_ok(
  $$ insert into public.memory_tag_links (memory_id, tag_id, couple_id)
     values ((select v::uuid from t where k = 'shared'), (select v::uuid from t where k = 'tag'),
             (select v::uuid from t where k = 'couple')) $$,
  'the partner can tag a shared memory'
);

set local request.jwt.claims to '{"sub":"c2c2c2c2-c2c2-4c2c-8c2c-c2c2c2c2c2c2","role":"authenticated"}';
select throws_ok(
  $$ insert into public.memory_tag_links (memory_id, tag_id, couple_id)
     values ((select v::uuid from t where k = 'shared'), (select v::uuid from t where k = 'tag'),
             (select v::uuid from t where k = 'couple')) $$,
  '42501', null, 'an outsider cannot tag'
);

-- ---------------------------------------------------------------- daily picks
set local request.jwt.claims to '{"sub":"b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2","role":"authenticated"}';
select is((select title from public.memory_of_the_day()), 'Beach day',
          'memory of the day picks a shared, older memory');
select is((select count(*)::int from public.on_this_day()), 1, 'on this day finds last year''s memory');
select is((select count(*)::int from public.random_memory()), 1, 'random memory returns one');

-- ---------------------------------------------------------------- milestones
set local request.jwt.claims to '{"sub":"a2a2a2a2-a2a2-4a2a-8a2a-a2a2a2a2a2a2","role":"authenticated"}';
insert into public.milestones (couple_id, title, kind, occurred_on)
values ((select v::uuid from t where k = 'couple'), 'First date', 'first', '2024-02-14');

set local request.jwt.claims to '{"sub":"c2c2c2c2-c2c2-4c2c-8c2c-c2c2c2c2c2c2","role":"authenticated"}';
select is((select count(*)::int from public.milestones), 0, 'an outsider sees no milestones');

-- ---------------------------------------------------------------- anon
reset role;
set local role anon;
select throws_ok($$ select * from public.memories $$, '42501', null, 'anonymous users cannot read memories');

select * from finish();
rollback;
