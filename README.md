# PUP Unisan Campus Website — Rebuild (Phase 2)

React + Vite + TypeScript + Tailwind CSS + Supabase. Local-first: develop on
localhost, database in Supabase cloud, Netlify only at the end.

## Status

**Step 1 done:** scaffold, Tailwind theme (maroon/gold defaults), Layout +
routing, Home page with the old site's content, Supabase client from env
vars (safe fallback when not configured). Nothing pushed to GitHub,
nothing deployed to Netlify.

**Step 2 done:** live Programs, Announcements, and Faculty pages. They
read `programs`, `announcements`, `faculty`, and `site_settings` from
Supabase when configured, and fall back to the 8 legacy programs /
sample announcements / empty faculty list when not. Theme now loads
`site_settings` from Supabase too. Search works on Programs and
Announcements. SQL is in `supabase/migrations/001_public_content.sql`.

## Supabase setup (do this once, in the Supabase dashboard)

1. Create a NEW Supabase project (Free plan is fine for development).
2. SQL Editor → New query → paste `supabase/migrations/001_public_content.sql` → Run.
   This creates the 4 tables, enables RLS (public read of published rows
   only), and seeds the 8 programs + 2 sample announcements.
3. Project Settings → API → copy the Project URL and the anon /
   publishable key (never the service-role key).
4. In this folder: copy `.env.example` to `.env.local` and fill in
   `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
5. Restart `npm run dev`. Programs / Announcements should now say
   "Live list from Supabase" instead of the fallback notice.
6. For the request forms (step 3), also run
   `supabase/migrations/002_inquiries.sql` in the SQL Editor.

**Step 3 done:** public request forms on Admission (defaults to Admission)
and Contact (defaults to General), sharing one `RequestForm` component:
name + email only, no account, Admission / Enrollment / General, 1-hour
duplicate check (same email + same type), 3-per-day limit per email,
and a "check your email / check your spam" notice after sending.
When Supabase is not connected yet, the form saves locally on the device
(demo mode, clearly labelled) with the same dedup/limit rules.
Students, Privacy, and 404 pages were already in place.

**Step 4 done (code only — not live-tested yet, it needs the accounts):**
Edge Function `supabase/functions/submit-inquiry/index.ts` — one function
verifies Turnstile, checks dedup/limits server-side, saves the inquiry,
and emails the client a confirmation via Resend. The form now shows the
Turnstile widget when `VITE_TURNSTILE_SITE_KEY` is set, and calls the
Edge Function first, falling back to a direct insert when the function
isn't deployed yet. See "Step 4 setup" below.

## Step 4 setup (do this once, after the Supabase project exists)

1. **Resend** (free, 3,000/month, 100/day): create an account at
   resend.com, verify a sending domain, create an API key. Note the
   verified "from" email you will use, e.g. `PUP Unisan <noreply@... >`.
2. **Cloudflare Turnstile**: dash.cloudflare.com → Turnstile → Add site
   (Managed widget), add `localhost` and your Netlify domain, copy the
   Site Key (public) and Secret Key (server only).
3. **Supabase CLI** (on your machine): `npm i -g supabase` then
   `supabase login`, `supabase link --project-ref <your-ref>`.
4. **Secrets** (never in Git / frontend / Netlify):
`supabase secrets set RESEND_API_KEY=YOUR_RESEND_KEY TURNSTILE_SECRET_KEY=YOUR_TURNSTILE_SECRET RESEND_FROM_EMAIL=YOUR_FROM_EMAIL`
   (The service-role key is auto-provisioned by Supabase — do not set it; the CLI refuses SUPABASE_* names.)
5. **Deploy the function:** `supabase functions deploy submit-inquiry`
6. **Frontend:** in `.env.local`, set `VITE_TURNSTILE_SITE_KEY=<site key>`,
   restart `npm run dev`, and send a test request — you should get the
   Resend confirmation email.

## Step 5 setup (login + onboarding)

**Run the SQL:** in Supabase → SQL Editor, run
`supabase/migrations/003_profiles.sql`. It creates the `profiles` table
(role + `must_onboard`) with RLS and the grants — the same grant lesson
as Step 2 applies here: RLS alone does not grant access.

**Make a test account** (no public registration — admin creates accounts):
1. Supabase → Authentication → Add user, with a temporary email such as
   `temp.juan.delacruz.4821@pup-unisan.temp` and a temporary password.
   That `.temp` address is not a real mailbox.
2. Copy the new user's id (Authentication → Users → the user), then in
   SQL Editor run:
   `insert into public.profiles (id, email, role, must_onboard) values ('<user id>', 'temp.juan.delacruz.4821@pup-unisan.temp', 'faculty', true);`
3. Log in at `http://localhost:5173/login` with the temp credentials —
   you are forced to `/onboarding`, where you set a real email, a new
   password, and (optionally) link Google. After that, `/dashboard` opens.
   **Password rule (2026-11-30, clarified): the admin NEVER changes a
   password directly, and nobody changes their own password on
   `/dashboard/account`. The admin only TRIGGERS a reset.**
   How a reset works:
   1. Admin sets the user's password back to the default in Supabase →
      Authentication → the user (until accounts management in step 10
      adds a "Reset password" button for this).
   2. Admin sets `must_onboard = true` for that user in SQL Editor:
      `update public.profiles set must_onboard = true where id = '<user id>';`
   3. The user logs in with the default password, is forced to
      `/onboarding`, and sets their OWN new password there — the new
      password is required in onboarding, the default cannot stay.

## Step 6 setup (faculty profile)

**Run the SQL:** in Supabase → SQL Editor, run
`supabase/migrations/004_faculty_self_edit.sql`. It adds the RLS
policies letting a faculty member insert/update only their own row in
`faculty` (with the grants), and creates the public Storage bucket
`faculty-photos` with its policies. Photos upload to that bucket —
free plan includes 1 GB of storage.

**How publicity works:** there is no publicity switch. A profile goes
public automatically only when name, position, department, public email, and
profile picture are all filled in. The My Profile page (`/dashboard/profile`)
shows exactly which of the five are still missing. Bio is capped at
500 characters; department is free text.

## Step 7 setup (faculty articles)

**Run the SQL:** in Supabase → SQL Editor, run
`supabase/migrations/005_articles.sql`. It creates the `articles`
table (title, rich-text body as HTML, category, cover image, published
flag), the RLS policies (public reads published only; faculty write
only their own; admin can unpublish any), and the public Storage bucket
`article-covers` for cover images — free plan includes 1 GB of storage.

**Important:** this step adds new dependencies (TipTap rich-text
editor). After unzipping, run `npm install` again in the project
folder before `npm run dev`, so the new packages are installed.

**How it works:** faculty write in `/dashboard/articles` with a rich-
text editor (bold, italic, headings, lists, links). Body is capped at
10,000 characters of text. Save as draft or publish — published
articles go live on `/articles` immediately, no admin approval.
Faculty can edit, unpublish, and delete their own articles; deleting
asks them to type a random code the system shows, to stop accidental
deletes. Comments and reactions arrive in Step 8.

## Step 8 setup (comments + reactions)

**Run the SQL:** in Supabase → SQL Editor, run
`supabase/migrations/006_comments_reactions.sql`. It creates the
`comments`, `comment_reports`, and `reactions` tables, the RLS
policies, and a trigger that auto-hides a comment at 3 reports.

**How it works:** public visitors comment with full name + email
(email never shown), max 1,000 characters, 5 per hour per item per
email, duplicates blocked, comments show immediately. Report opens a
reason picker (Spam, Harassment or hate speech, False information,
Inappropriate content, Other); one report per person; at 3 reports
the comment auto-hides and admin/author can restore or delete it
from `/dashboard/comments` (or on the article/announcement itself).
Reactions are the seven Facebook-style types on articles, comments,
and announcements — one per person per item, changeable/removable.
Logged-in users are identified by their account; the public by a
device cookie, which needs cookie consent — the banner appears on
first visit, and tapping a reaction or Report without consent re-opens
it. Honest limit: clearing cookies gives a new device id, so a
public visitor can react again.

**Turnstile on comments:** not in this step. The check on request
forms is verified by the submit-inquiry Edge Function; comments have
no Edge Function yet, so showing the widget there would be a check
that is never actually verified. It can be added with a small Edge
Function later, the same way as inquiries.

## Step 9 setup (admin pages + Resend)

**Run the SQL:** in Supabase → SQL Editor, run
`supabase/migrations/007_admin.sql`. It adds `duplicate` and `spam`
to the inquiry statuses and the RLS policies for admin/manager work
(read/update inquiries, manage programs/announcements/faculty/
accounts, admin reads all articles).

**Resend setup (so reply emails actually send):**
1. Create a Resend account at resend.com (free: 3,000 emails/month,
   100/day, no card).
2. Verify a sending domain: Resend → Domains → add
   `pup-unisan.edu.ph` and add the DNS records it shows to the
   domain's DNS settings. **Until the domain is verified, Resend only
   delivers email to the Resend account owner's own address** — so
   replies to clients will be saved in the dashboard but the email
   won't reach them. If nobody on the team can edit the domain's DNS,
   that is the limit for now.
3. Create an API key: Resend → API Keys → create one (sending
   access). Copy it — it is shown once.
4. In a terminal, from the project folder:
   ```fish
   npm i -g supabase
   supabase login
   supabase link --project-ref gqntbdxuguvtdmbzstpm
   supabase secrets set RESEND_API_KEY=YOUR_RESEND_KEY RESEND_FROM_EMAIL=YOUR_FROM_EMAIL
   supabase functions deploy submit-inquiry
   supabase functions deploy respond-inquiry
   ```
   The service-role key lives only in Supabase secrets — never in
   the frontend, in Git, or in chat. Deploying `submit-inquiry`
   again also turns on the confirmation email for new requests.

**Creating accounts (manual, option A):** Dashboard → Manage
accounts → generate a temp email + temp password → Supabase →
Authentication → Add user with those details (confirm the email
manually if asked) → copy the new User UID → SQL Editor:
```sql
insert into public.profiles (id, email, role, display_name, must_onboard)
values ('<user id>', '<email>', 'faculty', '<name>', true);
```
The user logs in with the temp details, is forced through
onboarding, and sets a real email + new password.

**Resetting a password (admin):** Dashboard → Manage accounts →
Reset password on that account (sets must_onboard = true) → then in
Supabase → Authentication, open the user and set their password to
the default `PUP-Unisan-2026`. The user logs in with the default and
is forced to onboarding, where they set their own new password.

**Google sign-in (optional, do it when ready):**
1. Google Cloud Console → create an OAuth client (Web application),
   add authorized redirect URI `https://<your-ref>.supabase.co/auth/v1/callback`.
2. Supabase → Authentication → Providers → Google → enable it, paste the
   Client ID and Client Secret from Google.
3. Supabase → Authentication → URL Configuration → Site URL:
   `http://localhost:5173` for local dev (add the Netlify URL later).
   Until this is done, the "Continue with Google" button will error —
   email + password login still works.

Note: the Vite template installed React 19 / Vite 8 / TypeScript 7 — newer
than the plan's React 18, but compatible with react-router-dom and
@supabase/supabase-js. No change to the plan was needed.

## Run locally

1. Create the NEW Supabase project first (see the system-structure doc,
   §13b). Copy `.env.example` to `.env.local` and fill in
   `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (public anon key only).
2. `npm install`
3. `npm run dev` → http://localhost:5173
4. `npm run build` to check the production build locally before any deploy.

## Deploy (only at the end)

Netlify, manual deploy, once for preview then once for production.
Do not turn on auto-deploy on every push during development — production
deploys cost Netlify credits (15 credits each on the current free plan).

Build: `npm run build`, publish `dist/`, Node 20.
Netlify env vars (public only): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.

## Structure

- `src/pages/` — the public pages + Dashboard placeholder
- `src/components/Layout.tsx` — header / nav / footer, mobile hamburger
- `src/content/site.ts` — static copy (Home, Vision, Mission, contact)
- `src/data/programs.ts` — legacy 8-program fallback list
- `src/lib/supabase.ts` — Supabase client, null when not configured
- `src/lib/types.ts` — shared types
- `src/theme/ThemeContext.tsx` — defaults now; loads site_settings later
