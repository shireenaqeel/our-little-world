-- "How are you doing?": a check-in with how you feel (the weather moods), your
-- energy, what you're up to and a short line. Saved through check_in() so
-- every part is stamped with the server's clock, even when you pick the same
-- mood as yesterday. If you're having a rough day your partner gets a nudge,
-- at most every six hours.

alter type public.notification_kind_t add value if not exists 'check_in';

alter table public.profiles
  add column energy smallint check (energy between 1 and 5),
  add column energy_set_at timestamptz,
  add column activity text check (activity ~ '^[a-z_]{1,24}$'),
  add column status_text text check (char_length(status_text) <= 80),
  add column status_set_at timestamptz;

-- Re-stamping the mood with the same value is only allowed from check_in().
create or replace function private.stamp_mood()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.mood is distinct from old.mood then
    new.mood_set_at := case when new.mood is null then null else now() end;
  elsif coalesce(current_setting('app.check_in', true), '') <> 'on' then
    new.mood_set_at := old.mood_set_at;
  end if;
  if coalesce(current_setting('app.check_in', true), '') <> 'on' then
    new.energy_set_at := old.energy_set_at;
    new.status_set_at := old.status_set_at;
  end if;
  return new;
end;
$$;

create function public.check_in(
  p_mood public.mood_weather_t,
  p_energy smallint default null,
  p_activity text default null,
  p_text text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_text text := nullif(btrim(coalesce(p_text, '')), '');
  v_couple uuid;
  v_partner uuid;
begin
  if v_me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if p_energy is not null and p_energy not between 1 and 5 then
    raise exception 'Energy is 1 to 5' using errcode = '22023';
  end if;
  if char_length(v_text) > 80 then
    raise exception 'Keep it under 80 characters' using errcode = '22023';
  end if;

  perform set_config('app.check_in', 'on', true);
  update public.profiles set
    mood = p_mood,
    mood_set_at = case when p_mood is null then null else now() end,
    energy = p_energy,
    energy_set_at = case when p_energy is null then null else now() end,
    activity = p_activity,
    status_text = v_text,
    status_set_at = case when p_activity is null and v_text is null then null else now() end
  where id = v_me;
  perform set_config('app.check_in', 'off', true);

  if p_mood in ('rain', 'storm') then
    select m.couple_id into v_couple
    from public.couple_members m where m.user_id = v_me and m.left_at is null;
    select m.user_id into v_partner
    from public.couple_members m
    where m.couple_id = v_couple and m.left_at is null and m.user_id <> v_me;
    if v_partner is not null and not exists (
      select 1 from public.notifications n
      where n.user_id = v_partner and n.kind = 'check_in' and n.source_id = v_me
        and n.created_at > now() - interval '6 hours'
    ) then
      perform private.notify(v_partner, v_couple, 'check_in',
        private.display_name(v_me) || ' is having a ' ||
          case when p_mood = 'storm' then 'stressful' else 'low' end || ' day',
        coalesce(v_text, 'Maybe send a little hug?'), '/check-in', v_me);
    end if;
  end if;
end;
$$;

revoke all on function public.check_in(public.mood_weather_t, smallint, text, text) from public, anon;
grant execute on function public.check_in(public.mood_weather_t, smallint, text, text) to authenticated;
