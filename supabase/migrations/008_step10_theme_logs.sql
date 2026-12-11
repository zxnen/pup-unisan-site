-- PUP Unisan Website — Step 10: theme editor + log review
-- Run in the Supabase project AFTER 001–007: SQL Editor → paste → Run.
-- Safe to re-run (IF NOT EXISTS / drop policy if exists / on conflict).
--
-- What this adds:
--   * Admin can UPDATE (and, if the row is ever missing, INSERT) the
--     single site_settings row — until now it was public-read only.
--   * media_assets: every uploaded logo/banner, kept forever until the
--     admin deletes one manually. Public read, admin write.
--   * Storage bucket `site-media` (public read, admin upload/delete),
--     created the same SQL way as faculty-photos (004) and
--     article-covers (005).
--   * activity_logs (last 30 days in the panel), activity_logs_archive
--     and log_backups, plus backup_old_activity_logs() which copies
--     >30-day rows to the archive, records the backup, and only then
--     removes them from the live table. Admin read; a signed-in user
--     can insert only their own actor row; no public access.
--   * Admin can INSERT a profiles row from the dashboard (account
--     creation step 2 no longer needs the SQL Editor).
--
-- Helper: public.current_role() from 007_admin.sql (SECURITY DEFINER).
-- If 007 was never run this migration will fail on that function —
-- run 007 first. (Re-running 007 is safe; it no longer undoes the
-- Dec 4 RLS fix.)

-- ---------- site_settings: admin write ----------
grant insert, update on public.site_settings to authenticated;

drop policy if exists "Admin can insert site settings" on public.site_settings;
create policy "Admin can insert site settings" on public.site_settings
  for insert with check (public.current_role() = 'admin' and id = 1);

drop policy if exists "Admin can update site settings" on public.site_settings;
create policy "Admin can update site settings" on public.site_settings
  for update using (public.current_role() = 'admin')
  with check (public.current_role() = 'admin' and id = 1);

-- ---------- media_assets (logo/banner library) ----------
create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('logo', 'banner')),
  url text not null,
  storage_path text not null unique,
  uploaded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

grant select on public.media_assets to anon, authenticated;
grant insert, delete on public.media_assets to authenticated;

alter table public.media_assets enable row level security;

drop policy if exists "Public can read media assets" on public.media_assets;
create policy "Public can read media assets" on public.media_assets
  for select using (true);

drop policy if exists "Admin can insert media assets" on public.media_assets;
create policy "Admin can insert media assets" on public.media_assets
  for insert with check (public.current_role() = 'admin');

drop policy if exists "Admin can delete media assets" on public.media_assets;
create policy "Admin can delete media assets" on public.media_assets
  for delete using (public.current_role() = 'admin');

-- ---------- Storage bucket: site-media ----------
insert into storage.buckets (id, name, public)
values ('site-media', 'site-media', true)
on conflict (id) do nothing;

drop policy if exists "Public can read site media" on storage.objects;
create policy "Public can read site media" on storage.objects
  for select using (bucket_id = 'site-media');

drop policy if exists "Admin can upload site media" on storage.objects;
create policy "Admin can upload site media" on storage.objects
  for insert with check (
    bucket_id = 'site-media' and public.current_role() = 'admin'
  );

drop policy if exists "Admin can update site media" on storage.objects;
create policy "Admin can update site media" on storage.objects
  for update using (
    bucket_id = 'site-media' and public.current_role() = 'admin'
  )
  with check (
    bucket_id = 'site-media' and public.current_role() = 'admin'
  );

drop policy if exists "Admin can delete site media" on storage.objects;
create policy "Admin can delete site media" on storage.objects
  for delete using (
    bucket_id = 'site-media' and public.current_role() = 'admin'
  );

-- ---------- activity_logs + archive + backups ----------
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  actor_email text,
  actor_role text,
  action text not null,
  target_type text not null,
  target_id text,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists activity_logs_created_at_idx
  on public.activity_logs (created_at desc);
create index if not exists activity_logs_actor_idx
  on public.activity_logs (actor_email);
create index if not exists activity_logs_action_idx
  on public.activity_logs (action);

create table if not exists public.activity_logs_archive (
  id uuid primary key,
  actor_id uuid,
  actor_email text,
  actor_role text,
  action text not null,
  target_type text not null,
  target_id text,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null,
  archived_at timestamptz not null default now()
);

create table if not exists public.log_backups (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  row_count int not null default 0,
  oldest_at timestamptz,
  newest_at timestamptz,
  note text,
  created_by uuid references auth.users (id) on delete set null
);

-- No grants to anon at all: the log is never public.
grant select, insert on public.activity_logs to authenticated;
grant select on public.activity_logs_archive to authenticated;
grant select on public.log_backups to authenticated;

alter table public.activity_logs enable row level security;
alter table public.activity_logs_archive enable row level security;
alter table public.log_backups enable row level security;

drop policy if exists "Admin can read activity logs" on public.activity_logs;
create policy "Admin can read activity logs" on public.activity_logs
  for select using (public.current_role() = 'admin');

-- A signed-in user records only their own actions. No update/delete
-- policies: log rows are append-only from the browser; the archive
-- function below (SECURITY DEFINER) is the only thing that removes
-- rows, and only after copying them to the archive.
drop policy if exists "Users can log their own activity" on public.activity_logs;
create policy "Users can log their own activity" on public.activity_logs
  for insert with check (actor_id = auth.uid());

drop policy if exists "Admin can read archived logs" on public.activity_logs_archive;
create policy "Admin can read archived logs" on public.activity_logs_archive
  for select using (public.current_role() = 'admin');

drop policy if exists "Admin can read log backups" on public.log_backups;
create policy "Admin can read log backups" on public.log_backups
  for select using (public.current_role() = 'admin');

-- ---------- Backup + archive older than 30 days ----------
-- Copies >30-day rows to the archive, records a log_backups row, then
-- deletes the copied rows from the live table — in one transaction,
-- so no entry is ever deleted without an archived copy. Callable from
-- the Log review page (admin only) and from pg_cron (no auth user).
create or replace function public.backup_old_activity_logs()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int := 0;
  v_oldest timestamptz;
  v_newest timestamptz;
  v_backup_id uuid;
begin
  if auth.uid() is not null and public.current_role() is distinct from 'admin' then
    raise exception 'Only the admin can back up and archive logs.';
  end if;

  with moved as (
    insert into public.activity_logs_archive
      (id, actor_id, actor_email, actor_role, action, target_type, target_id, detail, created_at)
    select id, actor_id, actor_email, actor_role, action, target_type, target_id, detail, created_at
    from public.activity_logs
    where created_at < now() - interval '30 days'
    on conflict (id) do nothing
    returning id, created_at
  ),
  deleted as (
    delete from public.activity_logs
    where id in (select id from moved)
    returning id
  )
  select count(*), min(created_at), max(created_at)
    into v_count, v_oldest, v_newest
  from moved;

  insert into public.log_backups (row_count, oldest_at, newest_at, note, created_by)
  values (
    v_count,
    v_oldest,
    v_newest,
    case when auth.uid() is null then 'Scheduled backup (pg_cron)'
         else 'Manual backup from Log review' end,
    auth.uid()
  )
  returning id into v_backup_id;

  return jsonb_build_object('archived', v_count, 'backup_id', v_backup_id);
end;
$$;

revoke all on function public.backup_old_activity_logs() from public, anon;
grant execute on function public.backup_old_activity_logs() to authenticated;

-- ---------- OPTIONAL: nightly auto-backup via pg_cron ----------
-- This section is guarded: if the pg_cron extension is not enabled in
-- this Supabase project, the migration still succeeds and simply
-- skips scheduling (the manual button on /dashboard/logs still works).
-- To enable automatic nightly backups later:
--   Supabase dashboard → Database → Extensions → enable `pg_cron`,
--   then re-run this migration (it is safe to re-run).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'pup-backup-old-activity-logs') then
      perform cron.unschedule('pup-backup-old-activity-logs');
    end if;
    perform cron.schedule(
      'pup-backup-old-activity-logs',
      '17 3 * * *',
      'select public.backup_old_activity_logs();'
    );
    raise notice 'pg_cron found: nightly log backup scheduled (03:17 UTC).';
  else
    raise notice 'pg_cron not enabled: skipping schedule. Enable it in Database → Extensions, then re-run 008. The manual backup button works either way.';
  end if;
exception when others then
  raise notice 'pg_cron scheduling skipped (%). The manual backup button still works.', sqlerrm;
end;
$$;

-- ---------- Profiles: admin can insert (dashboard account creation) ----------
-- Grant for insert already exists from 003; this adds the missing
-- policy so Manage accounts can create the profiles row after the
-- admin creates the Auth user — no SQL Editor step needed anymore.
drop policy if exists "Admin can insert profiles" on public.profiles;
create policy "Admin can insert profiles" on public.profiles
  for insert with check (public.current_role() = 'admin');
