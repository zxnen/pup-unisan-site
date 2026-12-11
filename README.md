# PUP Unisan Campus Website — Phase 2

Website for the Polytechnic University of the Philippines (PUP) Unisan
Campus, rebuilt from scratch in Phase 2.

**Stack:** React + Vite + TypeScript + Tailwind CSS, with Supabase
(Postgres, Auth, Storage, Edge Functions) as the backend. The app is
Netlify-ready (`netlify.toml` + `public/_redirects` carry the build
settings and SPA fallback), but it is **not published to Netlify yet** —
current status is local development against the live Supabase project,
with browser checks still in progress before any publish.

## Branches

- `phase-2-ver.2.1` — current branch: Step 10 (site appearance + log
  review) plus the Dec 11, 2026 redesigns.
- `phase-2-ver.2.0` — pre-Step-10 snapshot (Steps 1–9). Kept as-is.
- `main` — legacy Phase 1 site. Untouched by Phase 2 work.

## Features

### Public site (no account needed)

- **Home, Students, Admission, Contact, Privacy** pages. Contact has a
  campus map at the bottom; Admission has the request form and a video.
- **Programs** (`/programs`) — search + level filter chips
  (Undergraduate / Diploma / Graduate); each card opens a program
  detail page (`/programs/:id`) with description and Apply / Ask
  buttons that preselect the program in the request form.
- **Faculty** (`/faculty`) — searchable directory with department
  filter chips; each card opens an immersive profile
  (`/faculty/:id`) with cover, avatar, intro, socials, stats, and the
  faculty member's articles as a feed.
- **Articles** (`/articles`, `/articles/:id`) — search + category
  filters, author cards linking to faculty profiles, reading view.
- **Announcements** (`/announcements`) — searchable feed; comments
  expand inline on each announcement (no separate detail page).
- **Anonymous requests** — Admission / Enrollment / General, full name
  + email only, no account. Deduplicated (same email + same type
  within 1 hour) with a 3-per-day limit per email; after sending, the
  visitor is told to check their email (and spam folder).
- **Comments, reactions, reports** — visitors comment with name +
  email (email never shown); seven Facebook-style reactions on
  articles, comments, and announcements (one per person per item,
  changeable/removable); Report with a reason picker, one report per
  person, comment auto-hides at 3 reports. Cookie consent banner
  covers the device id used for public reactions/reports.
- **Bot protection** — Cloudflare Turnstile on login, request forms,
  and comment forms, verified server-side in Edge Functions, plus a
  honeypot field on the public forms.
- **Per-page titles + Open Graph meta**, Light / Dark / System
  appearance (saved on the device, follows the system live).

### Dashboard (staff only, role-based)

Login is for faculty, managers, and admin/dev only — there is no
public registration; the admin creates accounts. Navigation adapts
to the role: an admin viewing the public site gets a "Return to
dashboard" bar (no Dashboard/Log out in the public nav), and faculty
get a Facebook-style Profile menu (avatar + name) with Log out inside
it. The dashboard itself is a separate workspace with its own sidebar.

- **Faculty**
  - *My Profile* (`/dashboard/profile`) — live-preview header mirroring
    the public profile, photo upload on the avatar, sectioned form
    (basic info, bio capped at 500 characters, social links), and a
    5-field completeness checklist. A profile is public only when
    name, position, department, public email, and profile picture are
    all filled; the page warns before a save would hide it.
  - *My Articles* (`/dashboard/articles`) — stat cards, status tabs +
    search, article cards, rich-text editor (TipTap, 10,000-character
    body cap), draft / publish / unpublish, delete protected by
    typing a random code. Published articles go live immediately, no
    admin approval.
  - *My Account* (`/dashboard/account`) — account details, appearance
    picker, Google linking (when enabled), and a **Request password
    change** button (see "Password rule" below).
- **Managers / Lead Manager** — handle client requests (reply, status
  including duplicate/spam) and post/edit announcements; comment
  moderation. They cannot view logs, delete accounts, customize the
  site, or add manager accounts.
- **Admin / dev** — everything above, plus:
  - *Manage accounts* — generate temp email/password, finish account
    creation, change roles, trigger password resets, delete profiles.
  - *Manage faculty* — public status, missing fields, Hide/Show
    override.
  - *Manage programs / announcements / requests*, *All articles*
    (publish/unpublish any article; also an admin Unpublish button on
    the public article page).
  - *Site appearance* (`/dashboard/settings`) — colors, fonts, site
    name/motto with live preview, logo/banner uploads with a media
    library for switch-back, reset to maroon/gold defaults.
  - *Log review* (`/dashboard/logs`) — activity log for the last
    30 days, filters/search, CSV/JSON export, manual
    backup-and-archive (older entries are archived before removal,
    never deleted without a copy; automatic nightly runs need the
    `pg_cron` extension enabled + migration 008 re-run).

## Password rule

The admin **never changes a password directly**, and there is no
direct password-change form anywhere. The admin only **triggers a
reset**: the account's password is set back to the default (configured
in `src/lib/admin.ts` — rotate before production) in Supabase Auth and
`must_onboard` is set, so at next login the user is forced through
onboarding and sets their own new password there.

A logged-in user who wants a change clicks **Request password
change** on My Account. That creates a request in *Manage requests*
for the admin (maximum one per user per day) and an entry in Log
review; the current password keeps working until the admin acts.

## Run locally

```fish
npm install
cp .env.example .env.local   # then fill in the values below
npm run dev                  # http://localhost:5173
npm run build                # production build check (tsc + vite)
npm run lint                 # oxlint
npm run preview              # preview the production build
```

### Environment variables (names only — see `.env.example`)

Public, ship to the browser, safe in `.env.local` and Netlify:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY` (anon / publishable key only)
- `VITE_TURNSTILE_SITE_KEY`
- `VITE_GOOGLE_AUTH_ENABLED` (`false` for now — see below)

**Never commit `.env.local`, and never put these in the frontend,
Netlify env vars, or Git:** the Supabase service-role key, database
password, Brevo/Resend API keys, the Turnstile secret key, or the
Google OAuth client secret. Server secrets live only in Supabase
Edge Function secrets. (The service-role key is auto-provisioned by
Supabase — never set `SUPABASE_*` secrets by hand.)

## Supabase setup

Run the migrations **in order** in the Supabase SQL Editor (001–008
in `supabase/migrations/`):

| # | File | What it adds |
|---|------|--------------|
| 001 | `001_public_content.sql` | programs, announcements, faculty, site_settings + RLS + seed |
| 002 | `002_inquiries.sql` | anonymous requests |
| 003 | `003_profiles.sql` | profiles (role, must_onboard) |
| 004 | `004_faculty_self_edit.sql` | faculty self-edit RLS + `faculty-photos` bucket |
| 005 | `005_articles.sql` | articles + `article-covers` bucket |
| 006 | `006_comments_reactions.sql` | comments, reports (auto-hide at 3), reactions |
| 007 | `007_admin.sql` | duplicate/spam statuses, staff/admin RLS |
| 008 | `008_step10_theme_logs.sql` | media library, activity logs, backups (idempotent, safe to re-run) |

Note: RLS alone does not grant table access — the migrations include
the needed grants; keep them when editing.

### Edge Functions (`supabase/functions/`)

- `submit-inquiry` — verifies Turnstile + honeypot, dedup/limits,
  saves the request, sends the confirmation email.
- `respond-inquiry` — staff-only; saves the reply, marks the request
  replied, emails the client. 403s distinguish "no profile" from
  "role not staff".
- `submit-comment` — Turnstile + honeypot + comment limits,
  server-side.
- `_shared/email.ts` — shared email sender (Brevo first, Resend
  fallback).

Deploy with the Supabase CLI (`npx -y supabase@latest` works if the
CLI isn't installed globally), after linking the project:

```fish
supabase functions deploy submit-inquiry
supabase functions deploy respond-inquiry
supabase functions deploy submit-comment
```

Function secret **names** (set via `supabase secrets set`, values
never in Git/chat): `TURNSTILE_SECRET_KEY`, `BREVO_API_KEY`,
`BREVO_SENDER_EMAIL`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, and
optionally `EMAIL_FROM_NAME` / `EMAIL_REPLY_TO`.

Turnstile is also enabled as Supabase Auth captcha protection, so
sign-in requires a valid token; the login page sends one. If the
Turnstile secret is ever rotated, update both the function secret
and the Auth captcha setting.

### Email status (honest limits)

Email sending code tries **Brevo first, Resend as fallback**, and an
email failure never blocks saving a request or reply — everything is
always visible in the dashboard. Activation is currently **paused**:
the campus has no verified sending domain, so Resend only delivers
to the account owner's own address; Brevo single-sender verification
(no DNS needed) is coded but its API-key creation asked for phone
verification, which is not available right now. To finish later:
verify a sender (or a real domain) in Brevo/Resend, set the secrets
above, redeploy the functions, and test to a non-owner address. No
code change is needed — only secrets.

### Google sign-in

The code is present but **disabled** via `VITE_GOOGLE_AUTH_ENABLED`
(login is email + password only). Setup is pending: Google Cloud
requires 2-step verification on the account before an OAuth client
can be created. To enable later: create the OAuth client (redirect
URI `https://<project-ref>.supabase.co/auth/v1/callback`), enable the
Google provider in Supabase Auth with the client ID/secret, set the
flag to `true`, and test linking + login.

### Creating accounts

No public registration. Admin: *Manage accounts* → generate a temp
email (`temp.<first>.<last>.<code>@pup-unisan.temp`, not a real
mailbox) + temp password → create the user in Supabase →
Authentication → copy the User UID → finish creation in Manage
accounts (UID + email + name + role). The user logs in with the temp
details and is forced through onboarding to set a real email and
their own password.

## Deploy (Netlify — not yet published)

Manual deploy, preview first, then one production deploy. Build
`npm run build`, publish `dist`, Node 20 (already in
`netlify.toml`). Set only the public `VITE_*` variables in Netlify.
After deploying: add the Netlify URL to Supabase Auth Site URL /
redirect URLs (keep `http://localhost:5173/**`), and make sure the
final domain is allowed on the Turnstile widget. Check deep links
(e.g. refreshing `/programs` and `/dashboard/settings`) on the
preview before going to production.

## Known pending items

- Browser checks before publish: request-reply end-to-end, article
  publish/unpublish (list + public page), comment moderation,
  Programs edit, theme editor, log review, redesigned pages.
- Campus confirmations: Privacy page placeholders, campus address
  spelling (Home vs Contact), program offerings/names (e.g. BPA
  offering, DIT vs DICT, exact program titles), official Facebook
  link and phone number.
- Faculty photos/bios (profiles currently show initials), per-faculty
  cover upload (cover is still the shared site banner).
- Google sign-in setup and email activation (above).
- Rotate the default reset password before production.

## Structure

- `src/pages/` — public pages + dashboard pages
- `src/components/` — layout/nav, comments, reactions, request form,
  rich-text editor, Turnstile, appearance picker
- `src/lib/` — Supabase client, auth, and data helpers (faculty,
  articles, inquiries, settings, logs, activity)
- `src/theme/` — site theme from `site_settings`, appearance mode
- `supabase/migrations/` — SQL 001–008, run in order
- `supabase/functions/` — Edge Functions + shared email sender
