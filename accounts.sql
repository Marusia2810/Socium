-- SOCIUM: preserve the existing profiles, user_roles and invitation system.
-- Only verified Auth users granted a SOCIUM role can read/write their own progress.
create table public.socium_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  ticket_id text not null check (ticket_id ~ '^(1-([1-9]|[1-5][0-9]|6[0-5])|2-([1-9]|1[0-9]|2[0-5])|3-([1-9]|[12][0-9])|4-([1-9]|1[0-9]|20)|5-([1-9]|[12][0-9]|30)|6-([1-9]|1[0-9]|2[0-8])|7-([1-9]|1[0-6]))$'),
  completed_at timestamptz not null default now(),
  primary key(user_id,ticket_id)
);
alter table public.socium_progress enable row level security;
revoke all on public.socium_progress from public, anon, authenticated;
grant select, insert, delete on public.socium_progress to authenticated;
grant select, insert, update, delete on public.socium_progress to service_role;
create policy socium_progress_select on public.socium_progress for select to authenticated
  using (user_id = (select auth.uid()) and exists (
    select 1 from public.user_roles r where r.user_id = (select auth.uid())
      and r.role in ('super_admin','admin','moderator','member')
  ));
create policy socium_progress_insert on public.socium_progress for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.user_roles r where r.user_id = (select auth.uid())
      and r.role in ('super_admin','admin','moderator','member')
  ));
create policy socium_progress_delete on public.socium_progress for delete to authenticated
  using (user_id = (select auth.uid()) and exists (
    select 1 from public.user_roles r where r.user_id = (select auth.uid())
      and r.role in ('super_admin','admin','moderator','member')
  ));
