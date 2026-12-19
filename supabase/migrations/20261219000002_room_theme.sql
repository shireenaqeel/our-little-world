-- The room theme you both see. The app keeps the list of themes; the database
-- only checks the name's shape so new themes don't need a migration.
alter table public.couples
  add column room_theme text not null default 'playful' check (room_theme ~ '^[a-z_]{1,30}$');

grant update (room_theme) on public.couples to authenticated;
