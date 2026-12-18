-- Long-distance mode.
--
-- Each person can set a home city (picked from a built-in list, so only a
-- city-level point to one decimal place is stored; nothing tracks location).
-- The couple turns the mode on and sets the next day they'll see each other.

alter table public.profiles
  add column city text check (char_length(btrim(city)) between 1 and 80),
  add column city_lat numeric(4, 1) check (city_lat between -90 and 90),
  add column city_lng numeric(4, 1) check (city_lng between -180 and 180),
  add constraint profiles_city_point_check
    check ((city_lat is null) = (city_lng is null) and (city_lat is null or city is not null));

grant update (city, city_lat, city_lng) on public.profiles to authenticated;

alter table public.couples
  add column distance_mode boolean not null default false,
  add column next_meet_on date check (next_meet_on between date '2000-01-01' and date '2200-01-01');

grant update (distance_mode, next_meet_on) on public.couples to authenticated;
