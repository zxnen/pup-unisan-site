-- PUP Unisan Website — Step 9: admin / manager pages
-- Run in the NEW Supabase project AFTER 001–006: SQL Editor → paste → Run.
-- Safe to re-run.
--
-- Decisions (Ian 2026-11-30):
--   * Account creation stays MANUAL (option A): the dashboard generates
--     the temp email (temp.<first>.<last>.<code>@pup-unisan.temp) and a
--     temp password to copy; the admin creates the Auth user in
--     Supabase → Authentication. The dashboard manages the profiles
--     row, roles, and the reset trigger (sets must_onboard = true).
--     Creating Auth users / resetting passwords needs the service-role
--     key, which must never go in the website code.
--   * Inquiries gain 'duplicate' and 'spam' statuses.
--   * Announcements: admin + Lead Manager + Managers can post/edit.
--   * Programs, faculty, accounts: admin only.
--   * Inquiries: admin + Lead Manager + Managers can read/respond.
--   * Admin can read all articles (for the "All articles" page) and
--     hide/show any faculty profile (override of the auto-public rule).
--
-- Helper: a tiny function so the policies read cleanly.
create or replace function public.current_role()
returns text
language sql
stable
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- ---------- Inquiries: duplicate / spam statuses ----------
alter table public.inquiries drop constraint if exists inquiries_status_check;
alter table public.inquiries
  add constraint inquiries_status_check
  check (status in ('new', 'in_progress', 'replied', 'closed', 'duplicate', 'spam'));

-- Grants for staff work on inquiries (public INSERT was granted in 002).
grant select, update on public.inquiries to authenticated;

-- Staff can read all inquiries.
drop policy if exists "Staff can read inquiries" on public.inquiries;
create policy "Staff can read inquiries" on public.inquiries
  for select using (public.current_role() in ('admin', 'lead_manager', 'manager'));

-- Staff can update inquiries (respond, change status).
drop policy if exists "Staff can update inquiries" on public.inquiries;
create policy "Staff can update inquiries" on public.inquiries
  for update using (public.current_role() in ('admin', 'lead_manager', 'manager'));

-- ---------- Profiles: admin reads/updates all ----------
grant select, update, delete on public.profiles to authenticated;

drop policy if exists "Admin can read all profiles" on public.profiles;
create policy "Admin can read all profiles" on public.profiles
  for select using (public.current_role() = 'admin');

drop policy if exists "Admin can update any profile" on public.profiles;
create policy "Admin can update any profile" on public.profiles
  for update using (public.current_role() = 'admin');

drop policy if exists "Admin can delete any profile" on public.profiles;
create policy "Admin can delete any profile" on public.profiles
  for delete using (public.current_role() = 'admin');

-- ---------- Programs: admin only ----------
grant insert, update, delete on public.programs to authenticated;

drop policy if exists "Admin can insert programs" on public.programs;
create policy "Admin can insert programs" on public.programs
  for insert with check (public.current_role() = 'admin');

drop policy if exists "Admin can update programs" on public.programs;
create policy "Admin can update programs" on public.programs
  for update using (public.current_role() = 'admin');

drop policy if exists "Admin can delete programs" on public.programs;
create policy "Admin can delete programs" on public.programs
  for delete using (public.current_role() = 'admin');

-- ---------- Announcements: admin + managers ----------
grant insert, update, delete on public.announcements to authenticated;

drop policy if exists "Staff can insert announcements" on public.announcements;
create policy "Staff can insert announcements" on public.announcements
  for insert with check (public.current_role() in ('admin', 'lead_manager', 'manager'));

drop policy if exists "Staff can update announcements" on public.announcements;
create policy "Staff can update announcements" on public.announcements
  for update using (public.current_role() in ('admin', 'lead_manager', 'manager'));

drop policy if exists "Staff can delete announcements" on public.announcements;
create policy "Staff can delete announcements" on public.announcements
  for delete using (public.current_role() in ('admin', 'lead_manager', 'manager'));

-- ---------- Faculty: admin reads all + can hide/show any profile ----------
drop policy if exists "Admin can read all faculty" on public.faculty;
create policy "Admin can read all faculty" on public.faculty
  for select using (public.current_role() = 'admin');

drop policy if exists "Admin can update any faculty" on public.faculty;
create policy "Admin can update any faculty" on public.faculty
  for update using (public.current_role() = 'admin');

-- ---------- Articles: admin reads all (for the "All articles" page) ----------
drop policy if exists "Admin can read all articles" on public.articles;
create policy "Admin can read all articles" on public.articles
  for select using (public.current_role() = 'admin');
