-- Reusable addresses for PBTRKR Demo Day creation.
create table if not exists public.demo_saved_locations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 160),
  address text not null check (char_length(btrim(address)) between 5 and 300),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index if not exists demo_saved_locations_name_unique
  on public.demo_saved_locations (lower(name));

alter table public.demo_saved_locations enable row level security;
revoke all on table public.demo_saved_locations from anon, authenticated;
grant select, insert, update, delete on table public.demo_saved_locations to authenticated;

drop policy if exists "PBTRKR admins can read saved demo locations" on public.demo_saved_locations;
create policy "PBTRKR admins can read saved demo locations"
on public.demo_saved_locations for select to authenticated
using ((select public.pbtrkr_is_admin()));

drop policy if exists "PBTRKR admins can create saved demo locations" on public.demo_saved_locations;
create policy "PBTRKR admins can create saved demo locations"
on public.demo_saved_locations for insert to authenticated
with check ((select public.pbtrkr_is_admin()));

drop policy if exists "PBTRKR admins can update saved demo locations" on public.demo_saved_locations;
create policy "PBTRKR admins can update saved demo locations"
on public.demo_saved_locations for update to authenticated
using ((select public.pbtrkr_is_admin()))
with check ((select public.pbtrkr_is_admin()));

drop policy if exists "PBTRKR admins can delete saved demo locations" on public.demo_saved_locations;
create policy "PBTRKR admins can delete saved demo locations"
on public.demo_saved_locations for delete to authenticated
using ((select public.pbtrkr_is_admin()));

comment on table public.demo_saved_locations is
'Reusable named addresses shown to PBTRKR admins when creating or editing Demo Days.';
