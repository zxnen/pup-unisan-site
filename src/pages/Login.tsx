import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'

/** Staff login only — faculty, managers, admin/dev. No public
 *  registration: accounts are created by the admin (see 003_profiles.sql).
 *  Public visitors never need to log in to read the site. */
export default function Login() {
  const { user, profile, loading, configured, signIn, signInWithGoogle } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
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
    setBusy(true)
    const result = await signIn(email.trim(), password)
    setBusy(false)
    if (result.error) {
      setError(result.error)
      return
    }
    navigate(from, { replace: true })
  }

  async function onGoogle() {
    setError('')
    const result = await signInWithGoogle()
    if (result.error) setError(result.error)
  }

  if (loading) return <p className="text-black">Loading…</p>
  if (user) return <Navigate to={profile?.must_onboard ? '/onboarding' : '/dashboard'} replace />

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-3xl">Log in</h1>
      <p className="text-black">Faculty, managers, and admin/dev only. The public site needs no account.</p>

      {!configured ? (
        <p className="rounded-lg bg-amber-50 p-3 text-black" role="status">
          Supabase is not connected yet, so log in is not available. Connect Supabase first (see README).
        </p>
      ) : null}

      <form onSubmit={onSubmit} noValidate>
        <label htmlFor="login-email" className="mt-3 block font-semibold">
          Email address
        </label>
        <input
          id="login-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
        />
        <label htmlFor="login-password" className="mt-3 block font-semibold">
          Password
        </label>
        <input
          id="login-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
        />
        {error ? (
          <p className="mt-3 rounded-lg bg-red-50 p-3 text-red-800" role="alert">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={busy || !configured}
          className="mt-4 w-full rounded-lg bg-[#6e1124] px-5 py-3 font-semibold text-white disabled:opacity-60"
        >
          {busy ? 'Logging in…' : 'Log in'}
        </button>
      </form>

      <button
        type="button"
        onClick={onGoogle}
        disabled={!configured}
        className="mt-3 w-full rounded-lg border border-gray-300 bg-white px-5 py-3 font-semibold text-black disabled:opacity-60"
      >
        Continue with Google
      </button>
      <p className="text-sm text-black/70">
        Google sign-in works only after it is enabled in Supabase → Authentication → Providers →
        Google (see README, Step 5 setup). If you signed in with a temporary email, use the
        email + password form first, then link Google from onboarding.
      </p>
    </div>
  )
}
