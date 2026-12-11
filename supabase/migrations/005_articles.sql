-- PUP Unisan Website — Step 7: faculty articles
-- Run in the NEW Supabase project AFTER 001–004: SQL Editor → paste → Run.
-- Safe to re-run.
--
-- Rules (plan §5d, Ian 2026-11-30):
--   * Faculty write articles: title, rich-text body (stored as HTML,
--     max 10,000 characters of text), category (free text), cover image
--     (optional, uploaded to Storage).
--   * Save as draft, then publish. Goes live once published — NO admin
--     approval. Faculty can edit and unpublish their own article after
--     it is live. Admin can also unpublish any article.
--   * Faculty can delete their own articles, but only after typing a
--     random code the system shows (accidental-deletion protection) —
--     that check lives in the app, not in SQL.
--   * Public can read published articles only.
--   * Cover images: Supabase Storage bucket `article-covers`, public
--     read. Free plan includes 1 GB of storage.

create table if not exists public.articles (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  body text not null default '',
  category text,
  cover_image_url text,
  is_published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists articles_author_idx on public.articles (author_id);
create index if not exists articles_published_idx
  on public.articles (is_published, published_at desc);

-- Grants: RLS policies alone do not grant access (see the 401 lesson).
grant select, insert, update, delete on public.articles to authenticated;
grant select on public.articles to anon;

alter table public.articles enable row level security;

-- Public can read published articles only.
drop policy if exists "Public can read published articles" on public.articles;
create policy "Public can read published articles" on public.articles
  for select using (is_published = true);

-- Faculty can insert their own articles.
drop policy if exists "Faculty can insert their own articles" on public.articles;
create policy "Faculty can insert their own articles" on public.articles
  for insert with check (auth.uid() = author_id);

-- Faculty can update their own articles.
drop policy if exists "Faculty can update their own articles" on public.articles;
create policy "Faculty can update their own articles" on public.articles
  for update using (auth.uid() = author_id)
  with check (auth.uid() = author_id);

-- Faculty can delete their own articles.
drop policy if exists "Faculty can delete their own articles" on public.articles;
create policy "Faculty can delete their own articles" on public.articles
  for delete using (auth.uid() = author_id);

-- Admin can update any article (e.g. unpublish it). Admin is checked
-- through the profiles table.
drop policy if exists "Admin can update any article" on public.articles;
create policy "Admin can update any article" on public.articles
  for update using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

-- ---------- Storage bucket: article-covers ----------
insert into storage.buckets (id, name, public)
values ('article-covers', 'article-covers', true)
on conflict (id) do nothing;

drop policy if exists "Public can read article covers" on storage.objects;
create policy "Public can read article covers" on storage.objects
  for select using (bucket_id = 'article-covers');

drop policy if exists "Faculty can upload article covers" on storage.objects;
create policy "Faculty can upload article covers" on storage.objects
  for insert with check (
    bucket_id = 'article-covers'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Faculty can update article covers" on storage.objects;
create policy "Faculty can update article covers" on storage.objects
  for update using (
    bucket_id = 'article-covers'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Faculty can delete article covers" on storage.objects;
create policy "Faculty can delete article covers" on storage.objects
  for delete using (
    bucket_id = 'article-covers'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
