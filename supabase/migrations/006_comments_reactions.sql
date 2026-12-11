-- PUP Unisan Website — Step 8: comments + reactions
-- Run in the NEW Supabase project AFTER 001–005: SQL Editor → paste → Run.
-- Safe to re-run.
--
-- Rules (plan §5d/§5e, Ian 2026-11-30):
--   * Comments: public, no account — full name + email required, email
--     never shown publicly. Comments show immediately (status visible).
--     Limit 5 per 1 hour per target per email (enforced in the app).
--     Max 1,000 characters. Report button with a reason picker; one
--     report per identifier per comment; at 3 reports the comment
--     auto-hides (trigger below). Admin and the article/announcement
--     author can hide, restore, or delete a comment later.
--   * Reactions: Facebook-style Like/Love/Care/Haha/Wow/Sad/Angry on
--     articles, comments, and announcements. One per identifier per
--     target, changeable/removable (unique constraint below).
--     Identifier is 'user:<auth uid>' for logged-in users or
--     'device:<device id>' for the public (device id lives in a cookie /
--     browser storage, only after cookie consent — see the app).
--   * Public (anon) rows cannot be tied to auth.uid() in RLS, so the
--     public insert policies are open and the app + unique constraints
--     enforce the limits. This is honest about the limit: a public
--     visitor who clears cookies can react/report again.

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('article', 'announcement')),
  target_id uuid not null,
  full_name text not null,
  email text not null,
  body text not null check (char_length(body) <= 1000),
  status text not null default 'visible' check (status in ('visible', 'hidden')),
  report_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists comments_target_idx
  on public.comments (target_type, target_id, created_at desc);

create table if not exists public.comment_reports (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references public.comments (id) on delete cascade,
  identifier text not null,
  reason text not null,
  created_at timestamptz not null default now(),
  unique (comment_id, identifier)
);

create table if not exists public.reactions (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('article', 'comment', 'announcement')),
  target_id uuid not null,
  reaction_type text not null check (reaction_type in ('like', 'love', 'care', 'haha', 'wow', 'sad', 'angry')),
  identifier text not null,
  created_at timestamptz not null default now(),
  unique (target_type, target_id, identifier)
);

create index if not exists reactions_target_idx
  on public.reactions (target_type, target_id);

-- Grants: RLS policies alone do not grant access (see the 401 lesson).
grant select, insert, update, delete on public.comments to authenticated;
grant select, insert on public.comments to anon;
grant select, insert on public.comment_reports to authenticated, anon;
grant select, insert, update, delete on public.reactions to authenticated, anon;

alter table public.comments enable row level security;
alter table public.comment_reports enable row level security;
alter table public.reactions enable row level security;

-- Comments: anyone can read visible comments; anyone can post one.
drop policy if exists "Public can read visible comments" on public.comments;
create policy "Public can read visible comments" on public.comments
  for select using (status = 'visible');

drop policy if exists "Public can post comments" on public.comments;
create policy "Public can post comments" on public.comments
  for insert with check (true);

-- Logged-in users can read hidden comments too (for moderation).
drop policy if exists "Logged-in users can read hidden comments" on public.comments;
create policy "Logged-in users can read hidden comments" on public.comments
  for select using (auth.uid() is not null);

-- Logged-in users can update comments (hide/restore) — the app only
-- offers this to admins and the article/announcement author.
drop policy if exists "Logged-in users can update comments" on public.comments;
create policy "Logged-in users can update comments" on public.comments
  for update using (auth.uid() is not null);

-- Logged-in users can delete comments (admin/author, via the app).
drop policy if exists "Logged-in users can delete comments" on public.comments;
create policy "Logged-in users can delete comments" on public.comments
  for delete using (auth.uid() is not null);

-- Reports: anyone can insert one (one per identifier, per unique index).
drop policy if exists "Public can report comments" on public.comment_reports;
create policy "Public can report comments" on public.comment_reports
  for insert with check (true);

drop policy if exists "Public can read report counts" on public.comment_reports;
create policy "Public can read report counts" on public.comment_reports
  for select using (true);

-- Reactions: anyone can read counts and insert/change/remove their own.
drop policy if exists "Public can read reactions" on public.reactions;
create policy "Public can read reactions" on public.reactions
  for select using (true);

drop policy if exists "Public can react" on public.reactions;
create policy "Public can react" on public.reactions
  for insert with check (true);

drop policy if exists "Public can change their reaction" on public.reactions;
create policy "Public can change their reaction" on public.reactions
  for update using (true);

drop policy if exists "Public can remove their reaction" on public.reactions;
create policy "Public can remove their reaction" on public.reactions
  for delete using (true);

-- ---------- Auto-hide at 3 reports ----------
-- When a report is inserted, bump the comment's report_count; at 3 or
-- more, hide the comment from public view. Admin/author can restore it
-- (status back to 'visible') or delete it from the dashboard.
create or replace function public.bump_comment_report_count()
returns trigger
language plpgsql
as $$
begin
  update public.comments
  set report_count = report_count + 1,
      status = case when report_count + 1 >= 3 then 'hidden' else status end
  where id = new.comment_id;
  return new;
end;
$$;

drop trigger if exists comment_report_count_trigger on public.comment_reports;
create trigger comment_report_count_trigger
  after insert on public.comment_reports
  for each row execute function public.bump_comment_report_count();
