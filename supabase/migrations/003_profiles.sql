-- PUP Unisan Website — Step 5: auth profiles (roles + forced onboarding)
-- Run in the NEW Supabase project AFTER 001 and 002: SQL Editor → paste → Run.
-- Safe to re-run.
--
-- Roles: admin (admin/dev), lead_manager, manager, faculty.
-- must_onboard = true until the user finishes first-login onboarding
-- (real email, new password, Google link, profile confirm).
--
-- How accounts are created (no public registration):
--   1. Admin creates the user in Supabase → Authentication → Add user,
--      with the temporary email, e.g. temp.juan.delacruz.4821@pup-unisan.temp
--      and a temporary password. (That email is not a real mailbox.)
--   2. Admin inserts one row here for that user:
--        insert into public.profiles (id, email, role, must_onboard)
--        values ('<auth user id>', 'temp.juan.delacruz.4821@pup-unisan.temp',
--                'faculty', true);
--      The auth user id is shown in Authentication → Users → the user.
--   3. The faculty member logs in with the temp credentials, is forced
--      to /onboarding, and updates to their real email + new password.
-- Full admin account management in the dashboard arrives in step 10;
-- until then, steps 1–2 above are the way accounts are made.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  role text not null default 'faculty'
    check (role in ('admin', 'lead_manager', 'manager', 'faculty')),
  display_name text,
  must_onboard boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Grants: RLS policies alone do not grant access (see the 401 lesson in
-- 001 — tables created by raw SQL need explicit grants).
grant select, insert, update on public.profiles to authenticated;
grant select on public.profiles to anon;

alter table public.profiles enable row level security;

-- A signed-in user can read and update only their own profile row.
drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Insert is done by the admin (service role bypasses RLS) or by the
-- onboarding flow for the user's own row. No public insert policy.
