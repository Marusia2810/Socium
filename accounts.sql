-- SOCIUM: run on a dedicated Supabase project as a migration.
-- Auth passwords are handled exclusively by Supabase Auth.
-- A user is authorized only when an administrator creates an active membership.
begin;
create table if not exists public.socium_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 100),
  role text not null default 'member' check (role in ('member','admin')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.socium_progress (
  user_id uuid not null references public.socium_members(user_id) on delete cascade,
  ticket_id text not null check (ticket_id ~ '^(1-([1-9]|[1-5][0-9]|6[0-5])|2-([1-9]|1[0-9]|2[0-5])|3-([1-9]|[12][0-9])|4-([1-9]|1[0-9]|20)|5-([1-9]|[12][0-9]|30)|6-([1-9]|1[0-9]|2[0-8])|7-([1-9]|1[0-6]))$'),
  completed_at timestamptz not null default now(),
  primary key(user_id,ticket_id)
);
alter table public.socium_members enable row level security;
alter table public.socium_progress enable row level security;
revoke all on public.socium_members, public.socium_progress from anon, authenticated;
grant select on public.socium_members to authenticated;
grant select, insert, delete on public.socium_progress to authenticated;
-- The service role (server-side administration only) may provision memberships.
grant select, insert, update, delete on public.socium_members, public.socium_progress to service_role;
drop policy if exists socium_member_own on public.socium_members;
create policy socium_member_own on public.socium_members for select to authenticated
  using (user_id = (select auth.uid()) and active);
drop policy if exists socium_progress_select on public.socium_progress;
create policy socium_progress_select on public.socium_progress for select to authenticated
  using (user_id = (select auth.uid()) and exists (
    select 1 from public.socium_members m where m.user_id = (select auth.uid()) and m.active
  ));
drop policy if exists socium_progress_insert on public.socium_progress;
create policy socium_progress_insert on public.socium_progress for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.socium_members m where m.user_id = (select auth.uid()) and m.active
  ));
drop policy if exists socium_progress_delete on public.socium_progress;
create policy socium_progress_delete on public.socium_progress for delete to authenticated
  using (user_id = (select auth.uid()) and exists (
    select 1 from public.socium_members m where m.user_id = (select auth.uid()) and m.active
  ));
commit;
