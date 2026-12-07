-- Two more hair colours: bright green and bright red.
-- Only adds allowed values, so every look that was valid stays valid.

create or replace function private.is_valid_avatar_look(look jsonb)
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
                                         '#c9c9d1', '#ff6fa8', '#4f7bff', '#8a5cf6',
                                         '#2fbf4a', '#e0262f'])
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
