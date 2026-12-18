-- Rep range per exercise, used by the progression coach. Null means the app
-- uses a default for the exercise's type.
alter table public.gym_exercises
  add column rep_min smallint check (rep_min between 1 and 100),
  add column rep_max smallint check (rep_max between 1 and 100),
  add constraint gym_exercises_rep_range_check
    check ((rep_min is null) = (rep_max is null) and (rep_min is null or rep_min <= rep_max));
