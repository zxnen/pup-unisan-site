-- PUP Unisan Website — Step 6: faculty edit their own profile
-- Run in the NEW Supabase project AFTER 001–003: SQL Editor → paste → Run.
-- Safe to re-run.
--
-- Rule (Ian, 2026-11-30): faculty CANNOT switch their own publicity.
-- A profile goes public AUTOMATICALLY only when all five are filled:
--   name, position, department, email, and profile picture (photo_url).
-- If any of the five is missing, is_visible stays false and the public
-- Faculty page does not show the account. The app computes is_visible
-- from those five fields on every save — it is never a manual toggle.
--
-- Photo storage: Supabase Storage bucket `faculty-photos`, public read.
-- Free plan includes 1 GB of storage, so faculty photos are free.

-- Grants: RLS policies alone do not grant access (see the 401 lesson).
grant select, insert, update on public.faculty to authenticated;

alter table public.faculty enable row level security;

-- A faculty member can insert only their own row.
drop policy if exists "Faculty can insert their own row" on public.faculty;
create policy "Faculty can insert their own row" on public.faculty
  for insert with check (auth.uid() = auth_user_id);

-- A faculty member can update only their own row.
drop policy if exists "Faculty can update their own row" on public.faculty;
create policy "Faculty can update their own row" on public.faculty
  for update using (auth.uid() = auth_user_id)
  with check (auth.uid() = auth_user_id);

-- A faculty member can read their own row even while it is not public yet.
-- Without this, an incomplete profile (is_visible = false) is invisible to
-- its owner: the page reloads empty and the next save takes the INSERT path
-- and fails on the unique auth_user_id constraint. RLS policies are OR-ed,
-- so the public still only sees is_visible = true rows and a faculty member
-- still cannot read anyone else's row.
drop policy if exists "Faculty can read their own row" on public.faculty;
create policy "Faculty can read their own row" on public.faculty
  for select using (auth.uid() = auth_user_id);

-- ---------- Storage bucket: faculty-photos ----------
insert into storage.buckets (id, name, public)
values ('faculty-photos', 'faculty-photos', true)
on conflict (id) do nothing;

-- Anyone can view a faculty photo (public bucket, public read policy).
drop policy if exists "Public can read faculty photos" on storage.objects;
create policy "Public can read faculty photos" on storage.objects
  for select using (bucket_id = 'faculty-photos');

-- A signed-in user can upload only into their own folder
-- (folder name = their auth user id, e.g. <user-id>/photo.jpg).
drop policy if exists "Faculty can upload their own photo" on storage.objects;
create policy "Faculty can upload their own photo" on storage.objects
  for insert with check (
    bucket_id = 'faculty-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Faculty can update their own photo" on storage.objects;
create policy "Faculty can update their own photo" on storage.objects
  for update using (
    bucket_id = 'faculty-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Faculty can delete their own photo" on storage.objects;
create policy "Faculty can delete their own photo" on storage.objects
  for delete using (
    bucket_id = 'faculty-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
