drop policy if exists "Anyone can read published demo events" on public.demo_events;
drop policy if exists "PBTRKR admins can read all demo events" on public.demo_events;
create policy "Public and PBTRKR admins can read demo events"
on public.demo_events for select to anon, authenticated
using (status = 'published' or (select public.pbtrkr_is_admin()));

drop policy if exists "Anyone can read active demo paddles" on public.demo_paddles;
drop policy if exists "PBTRKR admins can read all demo paddles" on public.demo_paddles;
create policy "Public and PBTRKR admins can read demo paddles"
on public.demo_paddles for select to anon, authenticated
using (is_active or (select public.pbtrkr_is_admin()));