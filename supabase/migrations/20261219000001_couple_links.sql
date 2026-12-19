-- Our places: the links you keep going back to, saved once for both of you.
-- One each for a call room, a watch-together room and something to listen to.

create table public.couple_links (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  kind text not null check (kind in ('call', 'watch', 'listen')),
  url text not null check (url ~ '^https://[^\s/$.?#][^\s]*$' and char_length(url) <= 2048),
  label text not null default '' check (char_length(label) <= 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (couple_id, kind)
);

create index couple_links_created_by_idx on public.couple_links (created_by);

create trigger couple_links_set_updated_at
before update on public.couple_links
for each row execute function private.set_updated_at();

create trigger couple_links_guard
before update on public.couple_links
for each row execute function private.guard_owner_fields();

alter table public.couple_links enable row level security;

grant select, insert, delete on public.couple_links to authenticated;
grant update (url, label) on public.couple_links to authenticated;

create policy "couple_links: read" on public.couple_links for select to authenticated
  using ((select private.is_member(couple_id)));
create policy "couple_links: add" on public.couple_links for insert to authenticated
  with check ((select private.is_member(couple_id)) and created_by = (select auth.uid()));
create policy "couple_links: edit" on public.couple_links for update to authenticated
  using ((select private.is_member(couple_id)))
  with check ((select private.is_member(couple_id)));
create policy "couple_links: delete" on public.couple_links for delete to authenticated
  using ((select private.is_member(couple_id)));
