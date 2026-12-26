alter table public.demo_events add column if not exists player_limit integer;
alter table public.demo_events drop constraint if exists demo_events_player_limit_check;
alter table public.demo_events add constraint demo_events_player_limit_check
  check (player_limit is null or player_limit between 1 and 500);
