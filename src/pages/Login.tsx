import { useCallback, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import Turnstile, { TURNSTILE_CONFIGURED } from '../components/Turnstile'
import { SITE } from '../content/site'
import { GOOGLE_AUTH_ENABLED, useAuth } from '../lib/auth'
import { useTheme } from '../theme/ThemeContext'

/** Staff login only — faculty, managers, admin/dev. No public
 *  registration: accounts are created by the admin (see 003_profiles.sql).
 *  Public visitors never need to log in to read the site.
 *
 *  Redesigned Dec 11, 2026 (Ian) as a split staff-portal login: campus
 *  banner panel on the left (top strip on mobile), form on the right.
 *  Styling uses the semantic theme tokens (surface/ink/muted/line),
 *  which flip with the Light/Dark/System appearance setting via the
 *  CSS variables in index.css. Logo, banner, site name and motto come
 *  from the admin Site appearance settings. Auth behavior is unchanged:
 *  email + password, Turnstile token required when configured (tokens
 *  are single-use, reset after a failed attempt), Google only when
 *  VITE_GOOGLE_AUTH_ENABLED is on. */

const iconProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const

function MailIcon() {
  return (
    <svg {...iconProps} className="h-5 w-5">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </svg>
  )
}

function LockIcon() {
  return (
    <svg {...iconProps} className="h-5 w-5">
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  )
}

function EyeIcon({ off = false }: { off?: boolean }) {
  return (
    <svg {...iconProps} className="h-5 w-5">
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
      {off ? <path d="m4 4 16 16" /> : null}
    </svg>
  )
}

export default function Login() {
  const { user, profile, loading, configured, signIn, signInWithGoogle } = useAuth()
  const settings = useTheme()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [turnstileToken, setTurnstileToken] = useState('')
  const [turnstileReset, setTurnstileReset] = useState(0)
  const onTurnstileToken = useCallback((token: string) => setTurnstileToken(token), [])
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/dashboard'

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!email.trim() || !password) {
      setError('Enter your email address and password.')
      return
    }
    if (TURNSTILE_CONFIGURED && !turnstileToken) {
      setError('Please complete the security check below before logging in.')
      return
    }
    setBusy(true)
    const result = await signIn(email.trim(), password, turnstileToken || undefined)
    setBusy(false)
    if (result.error) {
      setError(result.error)
      // Tokens are single-use — get a fresh one for the next attempt.
      setTurnstileToken('')
      setTurnstileReset((n) => n + 1)
      return
    }
    navigate(from, { replace: true })
  }

  async function onGoogle() {
    setError('')
    const result = await signInWithGoogle()
    if (result.error) setError(result.error)
  }

  if (loading) return <p className="py-10 text-center text-muted">Loading…</p>
  if (user) return <Navigate to={profile?.must_onboard ? '/onboarding' : '/dashboard'} replace />

  const inputClass =
    'w-full rounded-xl border border-line bg-surface py-3 pl-11 pr-3 text-ink shadow-sm ' +
    'placeholder:text-muted/60 focus:border-gold-500 focus:outline-none ' +
    'focus:ring-2 focus:ring-gold-500/40 disabled:opacity-60'
  const labelClass = 'mt-5 block text-sm font-semibold text-ink'
  const iconWrapClass =
    'pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-muted'

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:py-10">
      <div className="grid overflow-hidden rounded-3xl border border-line bg-surface shadow-xl md:grid-cols-[1.05fr_1fr]">
        {/* Campus panel — banner photo under a maroon overlay. Becomes a
            top strip on mobile. */}
        <section className="relative isolate flex min-h-56 flex-col justify-between gap-8 overflow-hidden p-6 text-white sm:p-8 md:min-h-[600px]">
          <img
            src={settings.banner_url || '/banner.jpg'}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 -z-20 h-full w-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-gradient-to-b from-maroon-900/85 via-maroon-900/70 to-maroon-700/85"
          />

          <div className="flex items-center gap-3">
            <img
              src={settings.logo_url || '/logo.png'}
              alt={`${settings.site_name} seal`}
              className="h-14 w-14 shrink-0 rounded-full bg-white object-contain p-1 shadow-lg ring-2 ring-gold-500/70"
            />
            <div className="leading-tight">
              <p className="font-serif text-lg font-bold">{settings.site_name}</p>
              <p className="text-sm text-gold-300">{SITE.campus}</p>
            </div>
          </div>

          <div>
            <p className="font-serif text-3xl italic leading-snug sm:text-4xl">
              “{settings.motto}”
            </p>
            <p className="mt-1 text-sm uppercase tracking-widest text-gold-300">
              {SITE.mottoTranslation}
            </p>
            <p className="mt-4 max-w-md text-white/90">
              Staff portal for the faculty, managers, and admin/dev who keep the campus website
              running — profiles, articles, announcements, and requests in one place.
            </p>
            <ul className="mt-5 hidden flex-wrap gap-2 text-xs font-semibold md:flex" aria-label="Who can sign in">
              {['Faculty', 'Managers', 'Admin / Dev'].map((role) => (
                <li
                  key={role}
                  className="rounded-full border border-gold-500/60 bg-maroon-900/50 px-3 py-1 text-gold-300"
                >
                  {role}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Form panel */}
        <section className="flex flex-col justify-center p-6 sm:p-10">
          <Link
            to="/"
            className="self-start text-sm font-semibold text-muted no-underline transition hover:text-maroon-700 dark:hover:text-gold-300"
          >
            ← Back to home
          </Link>

          <p className="mt-6 text-xs font-bold uppercase tracking-[0.2em] text-gold-500">
            Staff portal
          </p>
          <h1 className="mt-1 text-3xl sm:text-4xl">Welcome back</h1>
          <p className="mt-2 text-muted">
            Sign in with the account the admin created for you. The public site needs no account.
          </p>

          {!configured ? (
            <p
              className="mt-4 rounded-xl border border-gold-500/60 bg-amber-50 p-3 text-ink dark:bg-amber-950/60"
              role="status"
            >
              Supabase is not connected yet, so log in is not available. Connect Supabase first
              (see README).
            </p>
          ) : null}

          <form onSubmit={onSubmit} noValidate>
            <label htmlFor="login-email" className={labelClass}>
              Email address
            </label>
            <div className="relative mt-1.5">
              <span className={iconWrapClass}>
                <MailIcon />
              </span>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="you@example.com"
                disabled={busy}
                className={inputClass}
              />
            </div>

            <label htmlFor="login-password" className={labelClass}>
              Password
            </label>
            <div className="relative mt-1.5">
              <span className={iconWrapClass}>
                <LockIcon />
              </span>
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="Your password"
                disabled={busy}
                className={`${inputClass} pr-12`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 flex items-center rounded-r-xl px-3.5 text-muted transition hover:text-maroon-700 focus:outline-none focus:ring-2 focus:ring-gold-500/60 dark:hover:text-gold-300"
              >
                <EyeIcon off={showPassword} />
              </button>
            </div>

            <Turnstile onToken={onTurnstileToken} resetKey={turnstileReset} />

            {error ? (
              <p
                className="mt-3 rounded-xl border border-red-300 bg-red-50 p-3 text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
                role="alert"
              >
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={busy || !configured}
              className="mt-5 w-full rounded-xl bg-maroon-700 px-5 py-3.5 font-semibold text-white shadow-md transition hover:bg-maroon-600 focus:outline-none focus:ring-2 focus:ring-gold-500/60 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? 'Logging in…' : 'Log in'}
            </button>
          </form>

          {GOOGLE_AUTH_ENABLED ? (
            <>
              <div className="my-5 flex items-center gap-3 text-sm text-muted" aria-hidden="true">
                <span className="h-px flex-1 bg-line" />
                or
                <span className="h-px flex-1 bg-line" />
              </div>
              <button
                type="button"
                onClick={onGoogle}
                disabled={!configured}
                className="w-full rounded-xl border border-line bg-surface px-5 py-3 font-semibold text-ink transition hover:border-gold-500 focus:outline-none focus:ring-2 focus:ring-gold-500/60 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Continue with Google
              </button>
              <p className="mt-3 text-sm text-muted">
                Google sign-in works only after it is enabled in Supabase → Authentication →
                Providers → Google (see README, Step 5 setup). If you signed in with a temporary
                email, use the email + password form first, then link Google from onboarding.
              </p>
            </>
          ) : null}

          <p className="mt-6 border-t border-line pt-4 text-sm text-muted">
            No account yet? Accounts are created by the admin — faculty, managers, and admin/dev
            only. Visitors can read everything on the public site without signing in.
          </p>
        </section>
      </div>
    </div>
  )
}
