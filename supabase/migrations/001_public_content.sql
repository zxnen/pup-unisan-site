-- PUP Unisan Website — Step 2: public content tables
-- Run this in the NEW Supabase project: SQL Editor → paste → Run.
-- Safe to re-run: uses IF NOT EXISTS / ON CONFLICT.
--
-- Tables: programs, announcements, faculty, site_settings
-- RLS: public can read published rows only. No public inserts here.
-- Writes are done by logged-in staff in later steps (separate migration).

-- ---------- programs ----------
create table if not exists public.programs (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  description text,
  level text not null default 'Undergraduate'
    check (level in ('Undergraduate', 'Diploma', 'Graduate')),
  display_order int not null default 0,
  is_published boolean not null default true,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- announcements ----------
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text not null,
  is_published boolean not null default true,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- faculty ----------
create table if not exists public.faculty (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users (id) on delete set null,
  name text not null,
  position text not null,
  department text not null,
  email text not null,
  photo_url text,
  bio text,
  socials jsonb not null default '{}'::jsonb,
  display_order int not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- site_settings (single row) ----------
create table if not exists public.site_settings (
  id int primary key default 1 check (id = 1),
  logo_url text,
  banner_url text,
  primary_color text not null default '#6e1124',
  accent_color text not null default '#c99a1b',
  heading_font text not null default 'Georgia, "Times New Roman", serif',
  body_font text not null default 'system-ui, sans-serif',
  site_name text not null default 'Polytechnic University of the Philippines',
  motto text not null default 'Tanglaw ng Bayan',
  updated_at timestamptz not null default now()
);

insert into public.site_settings (id) values (1)
on conflict (id) do nothing;

-- ---------- seed: the 8 legacy programs ----------
insert into public.programs (code, title, level, display_order, is_published) values
  ('BEED',  'Bachelor of Elementary Education',                    'Undergraduate', 1, true),
  ('BSIT',  'Bachelor of Science in Information Technology',      'Undergraduate', 2, true),
  ('BPA',   'Bachelor of Public Administration',                   'Undergraduate', 3, true),
  ('BSENT', 'Bachelor of Science in Entrepreneurship',             'Undergraduate', 4, true),
  ('DIT',   'Diploma in Information Technology',                   'Diploma',       5, true),
  ('DOMT',  'Diploma in Office Management Technology',             'Diploma',       6, true),
  ('MEM',   'Master in Educational Management',                    'Graduate',      7, true),
  ('MPA',   'Master in Public Administration',                     'Graduate',      8, true)
on conflict (code) do nothing;

-- ---------- seed: 2 sample announcements (edit/delete in the dashboard later) ----------
insert into public.announcements (title, content, is_published, published_at) values
  ('Welcome to the new PUP Unisan website',
   'This is the new home of the Polytechnic University of the Philippines – Unisan Campus online. Browse our programs, meet our faculty, and send us a request — no account needed.',
   true, now()),
  ('Admissions inquiries are open',
   'You can now ask about Admission, Enrollment, or anything General through the Admissions and Contact pages. Give your full name and email, and we will email you the status of your request.',
   true, now())
on conflict do nothing;

-- ---------- Grants (required: RLS policies alone do not grant access) ----------
-- Tables created by raw SQL do not automatically grant anything to the
-- anon/authenticated roles, so without these, public reads return 401
-- "permission denied for table programs" even with a valid API key.
grant usage on schema public to anon, authenticated;
grant select on public.programs, public.announcements, public.faculty, public.site_settings
  to anon, authenticated;

-- ---------- RLS ----------
alter table public.programs enable row level security;
alter table public.announcements enable row level security;
alter table public.faculty enable row level security;
alter table public.site_settings enable row level security;

drop policy if exists "Public can read published programs" on public.programs;
create policy "Public can read published programs" on public.programs
  for select using (is_published = true);

drop policy if exists "Public can read published announcements" on public.announcements;
create policy "Public can read published announcements" on public.announcements
  for select using (is_published = true);

drop policy if exists "Public can read visible faculty" on public.faculty;
create policy "Public can read visible faculty" on public.faculty
  for select using (is_visible = true);

drop policy if exists "Public can read site settings" on public.site_settings;
create policy "Public can read site settings" on public.site_settings
  for select using (true);
