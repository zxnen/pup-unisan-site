import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import SuccessModal from '../components/SuccessModal'
import { GOOGLE_AUTH_ENABLED, useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'

/** First-login / post-reset onboarding, forced by RequireAuth while
 *  must_onboard is true.
 *
 *  Password rule (Ian, 2026-11-30, clarified): the admin NEVER changes a
 *  password directly. The admin only TRIGGERS a reset — sets the user's
 *  password back to the default and sets must_onboard = true. The user
 *  then logs in with the default password, is forced here, and sets
 *  their OWN new password in this form. That is the only place a
 *  password is changed, and it only appears because the admin triggered
 *  it (account creation, or a reset).
 *
 *  Onboarding also sets:
 *    - real email (a verification email goes to the new address)
 *    - link Google account (optional; hidden while GOOGLE_AUTH_ENABLED
 *      is false — onboarding completes with email + password only)
 *    - confirm display name
 *  The temporary email is temp.<first>.<last>.<code>@pup-unisan.temp and
 *  is never a real mailbox — it is discarded once the real email is set. */
export default function Onboarding() {
  const { user, profile, loading, linkGoogle, refreshProfile } = useAuth()
  const [displayName, setDisplayName] = useState(profile?.display_name ?? '')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<null | { emailChanged: boolean }>(null)
  const navigate = useNavigate()

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setNotice('')
    if (!displayName.trim()) {
      setError('Enter your full name as it should appear on the site.')
      return
    }
    // A new password is REQUIRED here — this is the point of the reset:
    // the default password the admin gave you must not stay.
    if (!password) {
      setError('Set a new password — the default password cannot stay.')
      return
    }
    if (password.length < 8) {
      setError('Your new password must be at least 8 characters.')
      return
    }
    if (password !== confirm) {
      setError('The two passwords do not match.')
      return
    }
    if (!supabase || !user) {
      setError('Supabase is not connected.')
      return
    }
    setBusy(true)
    // New password + email + display name, in one update. An email
    // change sends a verification link to the NEW address; the old
    // address stays active until the new one is confirmed.
    const { error: updateError } = await supabase.auth.updateUser({
      password,
      ...(email.trim() ? { email: email.trim() } : {}),
      data: { display_name: displayName.trim() },
    })
    if (updateError) {
      setBusy(false)
      setError(updateError.message)
      return
    }
    // Clear the onboarding flag and store the new email/name in profiles.
    const { error: profileError } = await supabase
      .from('profiles')
      .update({
        display_name: displayName.trim(),
        ...(email.trim() ? { email: email.trim() } : {}),
        must_onboard: false,
      })
      .eq('id', user.id)
    setBusy(false)
    if (profileError) {
      setError(profileError.message)
      return
    }
    await refreshProfile()
    if (email.trim()) {
      setNotice(
        'We sent a verification link to your new email — open it to confirm the change.',
      )
    }
    // Show the success window instead of silently leaving the form on
    // screen. The dashboard opens when the user closes it.
    setDone({ emailChanged: Boolean(email.trim()) })
  }

  async function onLinkGoogle() {
    setError('')
    const result = await linkGoogle()
    if (result.error) setError(result.error)
  }

  if (loading) return <p className="text-black">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (profile && !profile.must_onboard) return <Navigate to="/dashboard" replace />

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-3xl">Set up your account</h1>
      <p className="text-black">
        You signed in with a temporary account. Replace it with your real details before you use
        the dashboard. Your temporary email was{' '}
        <strong>{profile?.email ?? user.email ?? ''}</strong> — it is not a real mailbox.
      </p>

      <form onSubmit={onSubmit} noValidate>
        <label htmlFor="onb-name" className="mt-3 block font-semibold">
          Full name
        </label>
        <input
          id="onb-name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          autoComplete="name"
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
        />

        <label htmlFor="onb-email" className="mt-3 block font-semibold">
          Real email address
        </label>
        <input
          id="onb-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
        />
        <p className="text-sm text-black/70">
          Leave blank to keep your current email. A change sends a verification link to the new
          address.
        </p>

        <p className="mt-3 rounded-lg bg-amber-50 p-3 text-black" role="status">
          The admin reset your password to the default. Set a new password below — the default
          cannot stay.
        </p>

        <label htmlFor="onb-password" className="mt-3 block font-semibold">
          New password
        </label>
        <input
          id="onb-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
        />
        <label htmlFor="onb-confirm" className="mt-3 block font-semibold">
          Confirm new password
        </label>
        <input
          id="onb-confirm"
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="new-password"
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-black"
        />

        {error ? (
          <p className="mt-3 rounded-lg bg-red-50 p-3 text-red-800" role="alert">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p className="mt-3 rounded-lg bg-green-50 p-3 text-green-900" role="status">
            {notice}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={busy}
          className="mt-4 w-full rounded-lg bg-[#6e1124] px-5 py-3 font-semibold text-white disabled:opacity-60"
        >
          {busy ? 'Saving…' : 'Finish setup'}
        </button>
      </form>

      {done ? (
        <SuccessModal
          title="Password successfully changed"
          message={
            'Your account is ready and your new password is now active. Use it the next time you log in.' +
            (done.emailChanged
              ? ' We sent a verification link to your new email — open it to confirm the change.'
              : '')
          }
          buttonText="Go to dashboard"
          onClose={() => navigate('/dashboard', { replace: true })}
        />
      ) : null}

      {GOOGLE_AUTH_ENABLED ? (
        <>
          <button
            type="button"
            onClick={onLinkGoogle}
            className="mt-3 w-full rounded-lg border border-gray-300 bg-white px-5 py-3 font-semibold text-black"
          >
            Link Google account
          </button>
          <p className="text-sm text-black/70">
            Linking Google needs it enabled in Supabase → Authentication → Providers → Google. You
            can finish setup now and link Google later from the dashboard.
          </p>
        </>
      ) : null}
    </div>
  )
}
