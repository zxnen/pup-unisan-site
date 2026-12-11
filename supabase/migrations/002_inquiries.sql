-- PUP Unisan Website — Step 3: public request / inquiry form
-- Run this in the NEW Supabase project AFTER 001: SQL Editor → paste → Run.
-- Safe to re-run: uses IF NOT EXISTS / ON CONFLICT.
--
-- Table: inquiries (no user_id — requests are anonymous, name + email only)
-- Dedup: same email + same category within 1 hour is a duplicate.
--   Enforced in the app (it checks before inserting) and by a unique
--   index on (email, category, hour_bucket) as a backstop.
--   duplicate_key = lower(email) || '|' || category || '|' || hour bucket
-- RLS: public can INSERT only (their own request). Public cannot read
--   other people's requests. Staff read/update is added in a later step.

create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null,
  category text not null check (category in ('Admission', 'Enrollment', 'General')),
  subject text,
  message text not null,
  phone text,
  program_of_interest text,
  preferred_contact text,
  status text not null default 'new'
    check (status in ('new', 'in_progress', 'replied', 'closed')),
  response text,
  duplicate_key text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists inquiries_email_created_idx
  on public.inquiries (email, created_at desc);

-- Grant INSERT to anon/authenticated (RLS policy alone does not grant it).
-- Without this, public form submissions return 401 "permission denied".
grant insert on public.inquiries to anon, authenticated;

alter table public.inquiries enable row level security;

drop policy if exists "Public can submit an inquiry" on public.inquiries;
create policy "Public can submit an inquiry" on public.inquiries
  for insert with check (true);

-- No public SELECT policy: other people's requests stay private.
-- Staff SELECT/UPDATE policies come with auth (step 5+).
