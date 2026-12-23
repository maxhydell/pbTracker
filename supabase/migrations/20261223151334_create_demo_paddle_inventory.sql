create table if not exists public.demo_paddles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 160),
  brand text,
  category text,
  image_url text,
  is_active boolean not null default true,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists demo_paddles_active_sort_idx
  on public.demo_paddles(is_active, sort_order, name);

create or replace function public.set_demo_paddle_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists demo_paddles_set_updated_at on public.demo_paddles;
create trigger demo_paddles_set_updated_at
before update on public.demo_paddles
for each row execute function public.set_demo_paddle_updated_at();

alter table public.demo_paddles enable row level security;
revoke all on table public.demo_paddles from anon, authenticated;
grant select on table public.demo_paddles to anon, authenticated;
grant insert, update, delete on table public.demo_paddles to authenticated;

drop policy if exists "Anyone can read active demo paddles" on public.demo_paddles;
create policy "Anyone can read active demo paddles"
on public.demo_paddles for select to anon, authenticated
using (is_active);

drop policy if exists "PBTRKR admins can read all demo paddles" on public.demo_paddles;
create policy "PBTRKR admins can read all demo paddles"
on public.demo_paddles for select to authenticated
using ((select public.pbtrkr_is_admin()));

drop policy if exists "PBTRKR admins can create demo paddles" on public.demo_paddles;
create policy "PBTRKR admins can create demo paddles"
on public.demo_paddles for insert to authenticated
with check ((select public.pbtrkr_is_admin()));

drop policy if exists "PBTRKR admins can update demo paddles" on public.demo_paddles;
create policy "PBTRKR admins can update demo paddles"
on public.demo_paddles for update to authenticated
using ((select public.pbtrkr_is_admin()))
with check ((select public.pbtrkr_is_admin()));

drop policy if exists "PBTRKR admins can delete demo paddles" on public.demo_paddles;
create policy "PBTRKR admins can delete demo paddles"
on public.demo_paddles for delete to authenticated
using ((select public.pbtrkr_is_admin()));

-- A stable identifier snapshot for the chosen paddle lineup.
alter table public.demo_events
  add column if not exists paddle_ids uuid[] not null default '{}';
