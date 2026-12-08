-- Avatars, pronouns and mood weather on profiles.
-- The avatar is stored as a small description of parts that the app draws.
-- Every key and value is checked here, so a look can only ever contain known options.

create type public.mood_weather_t as enum ('sun', 'part', 'rain', 'storm', 'rainbow', 'sleepy');

create function private.is_valid_avatar_look(look jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    jsonb_typeof(look) = 'object'
    and (select count(*) from jsonb_object_keys(look)) = 12
    and look ?& array['skin', 'face', 'hair', 'hairColor', 'eyes', 'brows', 'mouth',
                      'facial', 'glasses', 'top', 'topColor', 'extra']
    and look ->> 'skin' = any (array['#ffe0c7', '#f6c9a3', '#e8b088', '#d39a6a',
                                    '#b5774a', '#8d5a35', '#6b4226', '#4a2e1d'])
    and look ->> 'face' = any (array['round', 'oval', 'square'])
    and look ->> 'hair' = any (array['buzz', 'crop', 'side', 'curly', 'long', 'bun',
                                    'afro', 'braids', 'bob'])
    and look ->> 'hairColor' = any (array['#1f1a1a', '#4a2f1f', '#8a5a2b', '#d9a441', '#b8462f',
                                         '#c9c9d1', '#ff6fa8', '#4f7bff', '#8a5cf6'])
    and look ->> 'eyes' = any (array['round', 'happy', 'lashes', 'sleepy'])
    and look ->> 'brows' = any (array['soft', 'straight', 'bold', 'raised'])
    and look ->> 'mouth' = any (array['smile', 'grin', 'laugh', 'smirk'])
    and look ->> 'facial' = any (array['none', 'stubble', 'moustache', 'beard'])
    and look ->> 'glasses' = any (array['none', 'round', 'square'])
    and look ->> 'top' = any (array['tee', 'hoodie', 'stripes', 'overalls'])
    and look ->> 'topColor' = any (array['#ff5a5f', '#2346ff', '#ffd23f', '#2fb67c',
                                        '#ff8fc7', '#1d1535', '#f4f1ea', '#8a5cf6'])
    and look ->> 'extra' = any (array['none', 'cap', 'headphones', 'flower', 'earrings'])
    -- ->> turns a nested object or number into text, which the lists above reject;
    -- this also rejects strings that only look like an option, such as JSON null.
    and not exists (select 1 from jsonb_each(look) e where jsonb_typeof(e.value) <> 'string'),
    false
  );
$$;

grant execute on function private.is_valid_avatar_look(jsonb) to authenticated, service_role;

alter table public.profiles
  add column avatar_look jsonb
    constraint profiles_avatar_look_valid
    check (avatar_look is null or private.is_valid_avatar_look(avatar_look)),
  add column pronouns text
    constraint profiles_pronouns_valid
    check (pronouns is null or (char_length(pronouns) between 1 and 24 and pronouns = btrim(pronouns))),
  add column mood public.mood_weather_t,
  add column mood_set_at timestamptz;

-- The time a mood was set always comes from the server, so "today's mood" can be trusted.
create function private.stamp_mood()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.mood is distinct from old.mood then
    new.mood_set_at := case when new.mood is null then null else now() end;
  else
    new.mood_set_at := old.mood_set_at;
  end if;
  return new;
end;
$$;

create trigger profiles_stamp_mood
before update on public.profiles
for each row execute function private.stamp_mood();

-- Existing policies already limit updates to your own row and reads to you and your partner.
grant update (avatar_look, pronouns, mood) on public.profiles to authenticated;
