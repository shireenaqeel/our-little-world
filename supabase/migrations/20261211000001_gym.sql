-- Gym tracker: one shared log for both partners.
--
-- Exercises are the machines and lifts at your gym (shared). A workout is one
-- visit by one of you on a day; either partner may log or edit it. Sets hold
-- the numbers. Weights are stored in kilograms and converted for display
-- using each person's `profiles.weight_unit`.

-- ===========================================================================
-- Weight unit per person
-- ===========================================================================
alter table public.profiles
  add column weight_unit text not null default 'kg' check (weight_unit in ('kg', 'lb'));

grant update (weight_unit) on public.profiles to authenticated;

-- ===========================================================================
-- gym_exercises
-- ===========================================================================
create table public.gym_exercises (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  kind text not null default 'machine'
    check (kind in ('machine', 'free_weight', 'cable', 'bodyweight', 'cardio')),
  muscle_group text not null default 'other' check (muscle_group in (
    'chest', 'back', 'shoulders', 'arms', 'legs', 'glutes', 'core', 'full_body', 'cardio', 'other')),
  -- Seat height, pin position and the like.
  setting_note text not null default '' check (char_length(setting_note) <= 200),
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, couple_id)
);

create unique index gym_exercises_name_idx on public.gym_exercises (couple_id, lower(btrim(name)));
create index gym_exercises_created_by_idx on public.gym_exercises (created_by);

create trigger gym_exercises_set_updated_at
before update on public.gym_exercises
for each row execute function private.set_updated_at();

create trigger gym_exercises_guard
before update on public.gym_exercises
for each row execute function private.guard_owner_fields();

-- ===========================================================================
-- gym_workouts
-- ===========================================================================
create table public.gym_workouts (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  -- Who trained. Either partner can log a workout for either of you.
  person_id uuid not null references public.profiles (id) on delete cascade,
  performed_on date not null default current_date
    check (performed_on between date '2000-01-01' and date '2200-01-01'),
  title text not null default '' check (char_length(title) <= 60),
  notes text not null default '' check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, couple_id)
);

create index gym_workouts_couple_idx on public.gym_workouts (couple_id, performed_on desc);
create index gym_workouts_person_idx on public.gym_workouts (person_id, performed_on desc);
create index gym_workouts_created_by_idx on public.gym_workouts (created_by);

create trigger gym_workouts_set_updated_at
before update on public.gym_workouts
for each row execute function private.set_updated_at();

create trigger gym_workouts_guard
before update on public.gym_workouts
for each row execute function private.guard_owner_fields();

create function private.gym_workout_checks()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not private.is_member_user(new.couple_id, new.person_id) then
    raise exception 'the person must be in this workspace' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger gym_workouts_checks
before insert or update of person_id, couple_id on public.gym_workouts
for each row execute function private.gym_workout_checks();

-- ===========================================================================
-- gym_sets
-- ===========================================================================
create table public.gym_sets (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null,
  couple_id uuid not null,
  exercise_id uuid not null,
  position smallint not null default 0 check (position between 0 and 500),
  weight_kg numeric(6, 2) check (weight_kg between 0 and 1000),
  reps smallint check (reps between 0 and 1000),
  duration_seconds integer check (duration_seconds between 0 and 86400),
  distance_m integer check (distance_m between 0 and 1000000),
  created_at timestamptz not null default now(),
  foreign key (workout_id, couple_id) references public.gym_workouts (id, couple_id) on delete cascade,
  foreign key (exercise_id, couple_id) references public.gym_exercises (id, couple_id) on delete cascade
);

create index gym_sets_workout_idx on public.gym_sets (workout_id, position);
create index gym_sets_exercise_idx on public.gym_sets (exercise_id, couple_id);
create index gym_sets_couple_idx on public.gym_sets (couple_id);

-- ===========================================================================
-- Views (run with the caller's permissions, so row level security applies)
-- ===========================================================================
create view public.gym_set_history
with (security_invoker = true)
as
select
  s.id,
  s.couple_id,
  s.exercise_id,
  s.workout_id,
  w.person_id,
  w.performed_on,
  s.position,
  s.weight_kg,
  s.reps,
  s.duration_seconds,
  s.distance_m
from public.gym_sets s
join public.gym_workouts w on w.id = s.workout_id and w.couple_id = s.couple_id;

create view public.gym_exercise_bests
with (security_invoker = true)
as
select
  s.couple_id,
  s.exercise_id,
  w.person_id,
  max(s.weight_kg) as best_weight_kg,
  max(s.reps) as best_reps,
  max(s.distance_m) as best_distance_m,
  max(w.performed_on) as last_performed_on,
  count(distinct w.id)::integer as sessions
from public.gym_sets s
join public.gym_workouts w on w.id = s.workout_id and w.couple_id = s.couple_id
group by s.couple_id, s.exercise_id, w.person_id;

-- ===========================================================================
-- Row level security: everything is shared by the two of you
-- ===========================================================================
alter table public.gym_exercises enable row level security;
alter table public.gym_workouts enable row level security;
alter table public.gym_sets enable row level security;

grant select, insert, update, delete on public.gym_exercises, public.gym_workouts, public.gym_sets
  to authenticated;
grant select on public.gym_set_history, public.gym_exercise_bests to authenticated;

create policy "gym_exercises: read" on public.gym_exercises for select to authenticated
  using ((select private.is_member(couple_id)));
create policy "gym_exercises: add" on public.gym_exercises for insert to authenticated
  with check ((select private.is_member(couple_id)) and created_by = (select auth.uid()));
create policy "gym_exercises: edit" on public.gym_exercises for update to authenticated
  using ((select private.is_member(couple_id)))
  with check ((select private.is_member(couple_id)));
create policy "gym_exercises: delete" on public.gym_exercises for delete to authenticated
  using ((select private.is_member(couple_id)));

create policy "gym_workouts: read" on public.gym_workouts for select to authenticated
  using ((select private.is_member(couple_id)));
create policy "gym_workouts: add" on public.gym_workouts for insert to authenticated
  with check ((select private.is_member(couple_id)) and created_by = (select auth.uid()));
create policy "gym_workouts: edit" on public.gym_workouts for update to authenticated
  using ((select private.is_member(couple_id)))
  with check ((select private.is_member(couple_id)));
create policy "gym_workouts: delete" on public.gym_workouts for delete to authenticated
  using ((select private.is_member(couple_id)));

create policy "gym_sets: read" on public.gym_sets for select to authenticated
  using ((select private.is_member(couple_id)));
create policy "gym_sets: add" on public.gym_sets for insert to authenticated
  with check ((select private.is_member(couple_id)));
create policy "gym_sets: edit" on public.gym_sets for update to authenticated
  using ((select private.is_member(couple_id)))
  with check ((select private.is_member(couple_id)));
create policy "gym_sets: delete" on public.gym_sets for delete to authenticated
  using ((select private.is_member(couple_id)));
