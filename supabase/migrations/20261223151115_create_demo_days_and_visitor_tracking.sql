-- PBTRKR Demo Days: event storage and visitor attribution.
create table if not exists public.demo_events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  event_date date not null,
  start_time time not null,
  duration_minutes integer not null check (duration_minutes between 15 and 720),
  location text not null check (char_length(btrim(location)) between 1 and 160),
  address text,
  description text not null default '' check (char_length(description) <= 4000),
  paddles jsonb not null default '[]'::jsonb check (jsonb_typeof(paddles) = 'array'),
  status text not null default 'draft' check (status in ('draft','published')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  constraint demo_events_published_at_check check (status <> 'published' or published_at is not null)
);

create index if not exists demo_events_published_date_idx
  on public.demo_events(event_date, start_time)
  where status = 'published';
create index if not exists demo_events_created_at_idx
  on public.demo_events(created_at desc);

create or replace function public.set_demo_event_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists demo_events_set_updated_at on public.demo_events;
create trigger demo_events_set_updated_at
before update on public.demo_events
for each row execute function public.set_demo_event_updated_at();

alter table public.demo_events enable row level security;
revoke all on table public.demo_events from anon, authenticated;
grant select on table public.demo_events to anon, authenticated;
grant insert, update, delete on table public.demo_events to authenticated;

drop policy if exists "Anyone can read published demo events" on public.demo_events;
create policy "Anyone can read published demo events"
on public.demo_events for select to anon, authenticated
using (status = 'published');

drop policy if exists "PBTRKR admins can read all demo events" on public.demo_events;
create policy "PBTRKR admins can read all demo events"
on public.demo_events for select to authenticated
using ((select public.pbtrkr_is_admin()));

drop policy if exists "PBTRKR admins can create demo events" on public.demo_events;
create policy "PBTRKR admins can create demo events"
on public.demo_events for insert to authenticated
with check ((select public.pbtrkr_is_admin()));

drop policy if exists "PBTRKR admins can update demo events" on public.demo_events;
create policy "PBTRKR admins can update demo events"
on public.demo_events for update to authenticated
using ((select public.pbtrkr_is_admin()))
with check ((select public.pbtrkr_is_admin()));

drop policy if exists "PBTRKR admins can delete demo events" on public.demo_events;
create policy "PBTRKR admins can delete demo events"
on public.demo_events for delete to authenticated
using ((select public.pbtrkr_is_admin()));

comment on table public.demo_events is
'PBTRKR public Demo Day events. Public users can read published events; trusted PBTRKR admins manage drafts and published records.';

alter table public.visitors
  add column if not exists demo_event_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.visitors'::regclass
      and conname = 'visitors_demo_event_id_fkey'
  ) then
    alter table public.visitors
      add constraint visitors_demo_event_id_fkey
      foreign key (demo_event_id)
      references public.demo_events(id)
      on delete cascade;
  end if;
end;
$$;

create index if not exists visitors_demo_event_id_time_idx
  on public.visitors(demo_event_id, "time" desc)
  where demo_event_id is not null;

-- Preserve existing clinic and legacy tracking while validating linked demo IDs.
drop policy if exists "PBTRKR visitor tracking inserts" on public.visitors;
create policy "PBTRKR visitor tracking inserts"
on public.visitors for insert to anon, authenticated
with check (
  (clinic_event_id is null or exists (
    select 1 from public.clinic_events clinic_event
    where clinic_event.id = visitors.clinic_event_id
      and clinic_event.status = 'published'
  ))
  and
  (demo_event_id is null or exists (
    select 1 from public.demo_events demo_event
    where demo_event.id = visitors.demo_event_id
      and demo_event.status = 'published'
  ))
);
