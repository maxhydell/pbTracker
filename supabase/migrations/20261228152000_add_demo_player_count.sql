alter table public.demo_events add column if not exists player_count integer not null default 14;
alter table public.demo_events drop constraint if exists demo_events_player_count_check;
alter table public.demo_events add constraint demo_events_player_count_check
  check (player_count between 1 and 500);
