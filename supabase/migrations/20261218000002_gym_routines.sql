-- Gym routines: a named list of exercises ("Push day") with how many sets of
-- each, to start a workout from in one tap. Shared by both of you.

create table public.gym_routines (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, couple_id)
);

create index gym_routines_couple_idx on public.gym_routines (couple_id, name);
create index gym_routines_created_by_idx on public.gym_routines (created_by);

create trigger gym_routines_set_updated_at
before update on public.gym_routines
for each row execute function private.set_updated_at();

create trigger gym_routines_guard
before update on public.gym_routines
for each row execute function private.guard_owner_fields();

create table public.gym_routine_exercises (
  id uuid primary key default gen_random_uuid(),
  routine_id uuid not null,
  couple_id uuid not null,
  exercise_id uuid not null,
  position smallint not null default 0 check (position between 0 and 100),
  target_sets smallint not null default 3 check (target_sets between 1 and 10),
  foreign key (routine_id, couple_id) references public.gym_routines (id, couple_id) on delete cascade,
  foreign key (exercise_id, couple_id) references public.gym_exercises (id, couple_id) on delete cascade,
  unique (routine_id, exercise_id)
);

create index gym_routine_exercises_routine_idx on public.gym_routine_exercises (routine_id, position);
create index gym_routine_exercises_exercise_idx on public.gym_routine_exercises (exercise_id, couple_id);
create index gym_routine_exercises_couple_idx on public.gym_routine_exercises (couple_id);

alter table public.gym_routines enable row level security;
alter table public.gym_routine_exercises enable row level security;

grant select, insert, update, delete on public.gym_routines, public.gym_routine_exercises
  to authenticated;

create policy "gym_routines: read" on public.gym_routines for select to authenticated
  using ((select private.is_member(couple_id)));
create policy "gym_routines: add" on public.gym_routines for insert to authenticated
  with check ((select private.is_member(couple_id)) and created_by = (select auth.uid()));
create policy "gym_routines: edit" on public.gym_routines for update to authenticated
  using ((select private.is_member(couple_id)))
  with check ((select private.is_member(couple_id)));
create policy "gym_routines: delete" on public.gym_routines for delete to authenticated
  using ((select private.is_member(couple_id)));

create policy "gym_routine_exercises: read" on public.gym_routine_exercises for select to authenticated
  using ((select private.is_member(couple_id)));
create policy "gym_routine_exercises: add" on public.gym_routine_exercises for insert to authenticated
  with check ((select private.is_member(couple_id)));
create policy "gym_routine_exercises: edit" on public.gym_routine_exercises for update to authenticated
  using ((select private.is_member(couple_id)))
  with check ((select private.is_member(couple_id)));
create policy "gym_routine_exercises: delete" on public.gym_routine_exercises for delete to authenticated
  using ((select private.is_member(couple_id)));
